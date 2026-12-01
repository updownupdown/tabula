/**
 * Letters: place the letters A, B, C… once in every row and column of an
 * N×N grid; the remaining cells stay blank. A letter outside the grid says
 * which letter comes first in that line, looking in from that side.
 *
 * Cell values: 0 unknown, 1..L a letter, L + 1 blank.
 * The solver works on candidate bitmasks over 1..L + 1.
 */
import type { Deduction, Technique } from '../kit';

export interface LettersData {
  size: number;
  /** How many letters: A to the L-th letter. */
  letters: number;
  /** Clues around the edge, 0 for none: top (by column), bottom, left (by row), right. */
  top: number[];
  bottom: number[];
  left: number[];
  right: number[];
  /** Given cells, 0 for none. */
  givens: number[];
}

export interface Letters extends LettersData {
  /** Every line read from each end that has a clue: the cells nearest first. */
  views: { cells: number[]; clue: number }[];
}

export const LETTER = (k: number) => String.fromCharCode(64 + k);

export function load(d: LettersData): Letters {
  const N = d.size, views: Letters['views'] = [];
  for (let k = 0; k < N; k++) {
    const col = Array.from({ length: N }, (_, r) => r * N + k), row = Array.from({ length: N }, (_, c) => k * N + c);
    if (d.top[k]) views.push({ cells: col, clue: d.top[k] });
    if (d.bottom[k]) views.push({ cells: col.slice().reverse(), clue: d.bottom[k] });
    if (d.left[k]) views.push({ cells: row, clue: d.left[k] });
    if (d.right[k]) views.push({ cells: row.slice().reverse(), clue: d.right[k] });
  }
  return { ...d, views };
}

export const TECHNIQUES: Technique[] = [
  { id: 'last-option', name: 'Last option', tier: 1, summary: 'A cell has only one thing left it can be: one letter, or blank.' },
  { id: 'only-place', name: 'Only place', tier: 1, summary: 'A letter has one cell left in its row or column, or a line has used up its blanks.' },
  { id: 'clue-first', name: 'Clue comes first', tier: 2, summary: 'The clue letter is the first one seen, so no other letter can come before it, and it sits within reach of the edge.' },
  { id: 'line-fit', name: 'Fitting the line', tier: 3, summary: 'Try every way the letters could sit in one line with its clues. Anything that never turns up is ruled out.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Try a letter and follow the easier steps. If it leads to a clash, it’s ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const bit = (d: number) => 1 << d;
const pop = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const low = (m: number) => 31 - Math.clz32(m & -m);

export function lines(N: number): number[][] {
  const out: number[][] = [];
  for (let r = 0; r < N; r++) out.push(Array.from({ length: N }, (_, c) => r * N + c));
  for (let c = 0; c < N; c++) out.push(Array.from({ length: N }, (_, r) => r * N + c));
  return out;
}

const blankOf = (p: Letters) => p.letters + 1;

function baseCandidates(p: Letters, v: ArrayLike<number>): Uint16Array {
  const N = p.size, all = (1 << (p.letters + 2)) - 2;
  const c = new Uint16Array(N * N);
  for (let i = 0; i < N * N; i++) c[i] = v[i] ? bit(v[i]) : all;
  settle(p, c);
  return c;
}

/** Placed letters leave their lines; a line with all blanks placed has no more. */
function settle(p: Letters, c: Uint16Array) {
  const B = blankOf(p), blanks = p.size - p.letters;
  let changed = true;
  while (changed) {
    changed = false;
    for (const line of lines(p.size)) {
      let nb = 0;
      for (const i of line) if (c[i] === bit(B)) nb++;
      for (const i of line) {
        if (pop(c[i]) !== 1) continue;
        if (c[i] === bit(B)) continue;
        for (const j of line) if (j !== i && c[j] & c[i]) { c[j] &= ~c[i]; changed = true; }
      }
      if (nb >= blanks) for (const j of line) if (c[j] !== bit(B) && c[j] & bit(B)) { c[j] &= ~bit(B); changed = true; }
    }
  }
}

type Elim = { technique: string; cells: number[] };

function clueFirst(p: Letters, c: Uint16Array): Elim | null {
  const B = blankOf(p), reach = p.size - p.letters;
  for (const { cells, clue } of p.views) {
    // The clue letter can't be further in than the number of blanks.
    let changed = false;
    for (let k = reach + 1; k < cells.length; k++) if (c[cells[k]] & bit(clue)) { c[cells[k]] &= ~bit(clue); changed = true; }
    // Before the first cell that could hold the clue, nothing else but blank.
    for (let k = 0; k < cells.length; k++) {
      if (c[cells[k]] & bit(clue)) {
        // And at that cell itself, no other letter either.
        if (c[cells[k]] & ~(bit(clue) | bit(B))) { c[cells[k]] &= bit(clue) | bit(B); changed = true; }
        break;
      }
      if (c[cells[k]] & ~bit(B)) { c[cells[k]] &= bit(B); changed = true; }
    }
    if (changed) return { technique: 'clue-first', cells };
  }
  return null;
}

/** Every arrangement of one line that fits its candidates and both clues. */
function lineFit(p: Letters, c: Uint16Array): Elim | null {
  const N = p.size, B = blankOf(p), L = p.letters;
  const clueAt = (line: number[]) => {
    const fwd = p.views.find((x) => x.cells[0] === line[0] && x.cells[1] === line[1])?.clue ?? 0;
    const back = p.views.find((x) => x.cells[0] === line[N - 1] && x.cells[1] === line[N - 2])?.clue ?? 0;
    return { fwd, back };
  };
  for (const line of lines(N)) {
    const { fwd, back } = clueAt(line);
    const seen = new Uint16Array(N);
    const cur = new Array(N).fill(0);
    let used = 0, blanks = 0;
    const rec = (k: number) => {
      if (k === N) {
        const lettersOnly = cur.filter((x) => x !== B);
        if (fwd && lettersOnly[0] !== fwd) return;
        if (back && lettersOnly[lettersOnly.length - 1] !== back) return;
        for (let j = 0; j < N; j++) seen[j] |= bit(cur[j]);
        return;
      }
      const m = c[line[k]];
      for (let d = 1; d <= B; d++) {
        if (!(m & bit(d))) continue;
        if (d === B) { if (blanks >= N - L) continue; blanks++; cur[k] = d; rec(k + 1); blanks--; continue; }
        if (used & bit(d)) continue;
        used |= bit(d); cur[k] = d; rec(k + 1); used &= ~bit(d);
      }
    };
    rec(0);
    let changed = false;
    for (let j = 0; j < N; j++) if ((c[line[j]] & seen[j]) !== c[line[j]]) { c[line[j]] &= seen[j]; changed = true; }
    if (changed) return { technique: 'line-fit', cells: line };
  }
  return null;
}

const ELIMS: [number, (p: Letters, c: Uint16Array) => Elim | null][] = [[2, clueFirst], [3, lineFit]];

function contradiction(p: Letters, c: Uint16Array) {
  const B = blankOf(p);
  for (let i = 0; i < c.length; i++) if (!c[i]) return true;
  for (const line of lines(p.size)) {
    for (let d = 1; d <= p.letters; d++) if (!line.some((k) => c[k] & bit(d))) return true;
    if (line.filter((k) => c[k] & bit(B)).length < p.size - p.letters) return true;
    if (line.filter((k) => c[k] === bit(B)).length > p.size - p.letters) return true;
  }
  return false;
}

function reduce(p: Letters, c: Uint16Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 2000; guard++) {
    if (contradiction(p, c)) return;
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) {
      if (t > maxTier) continue;
      hit = f(p, c);
      if (hit) { used.add(hit.technique); settle(p, c); break; }
    }
    if (!hit) return;
  }
}

type Place = { i: number; d: number; kind: 'last-option' | 'only-place'; line?: number[] };
function placements(p: Letters, v: ArrayLike<number>, c: Uint16Array): Place[] {
  const N = p.size, B = blankOf(p), out: Place[] = [], seen = new Set<number>();
  for (let i = 0; i < N * N; i++) if (!v[i] && pop(c[i]) === 1) { out.push({ i, d: low(c[i]), kind: 'last-option' }); seen.add(i); }
  for (const line of lines(N)) {
    for (let d = 1; d <= p.letters; d++) {
      if (line.some((k) => v[k] === d)) continue;
      const spots = line.filter((k) => !v[k] && c[k] & bit(d));
      if (spots.length === 1 && !seen.has(spots[0])) { out.push({ i: spots[0], d, kind: 'only-place', line }); seen.add(spots[0]); }
    }
    // Blanks: if the open cells that could be blank are exactly the blanks still needed.
    const need = N - p.letters - line.filter((k) => v[k] === B).length;
    const spots = line.filter((k) => !v[k] && c[k] & bit(B));
    if (need > 0 && spots.length === need) for (const k of spots) if (!seen.has(k)) { out.push({ i: k, d: B, kind: 'only-place', line }); seen.add(k); }
  }
  return out;
}

function whatIf(p: Letters, v: ArrayLike<number>, c: Uint16Array): boolean {
  const N = p.size, B = blankOf(p);
  for (let i = 0; i < N * N; i++) {
    if (v[i] || pop(c[i]) < 2) continue;
    for (let d = 1; d <= B; d++) {
      if (!(c[i] & bit(d))) continue;
      const t = c.slice();
      t[i] = bit(d);
      settle(p, t);
      reduce(p, t, 3, new Set());
      if (contradiction(p, t)) { c[i] &= ~bit(d); return true; }
    }
  }
  return false;
}

function cross(N: number, i: number) {
  const r = Math.floor(i / N), col = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { out.push(r * N + k); if (k !== r) out.push(k * N + col); }
  return out;
}

export function deductions(p: Letters, v: ArrayLike<number>): Deduction[] {
  const N = p.size;
  const c = baseCandidates(p, v);
  const used = new Set<string>();
  for (let tier = 1; tier <= 5; tier++) {
    if (tier >= 2) reduce(p, c, Math.min(tier, 4), used);
    if (tier === 5) {
      let guard = 0;
      while (!placements(p, v, c).length && guard++ < N * N * 6 && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 4, used); }
    }
    const pl = placements(p, v, c);
    if (pl.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0];
      return pl.map((x) => ({
        technique: hardest && TIER[hardest] > 1 ? hardest : x.kind,
        set: [{ i: x.i, v: x.d }],
        focus: x.line ?? cross(N, x.i),
      }));
    }
  }
  return [];
}

export function grade(p: Letters): { tier: number; steps: number } {
  const v = p.givens.slice();
  let tier = 1, steps = 0;
  while (v.some((x) => !x)) {
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) { v[s.i] = s.v; steps++; }
    if (steps > 400) return { tier: 0, steps };
  }
  return { tier, steps };
}

export function countSolutions(p: Letters, limit = 2): number {
  const N = p.size, B = blankOf(p);
  let found = 0;
  const rec = (c: Uint16Array) => {
    if (found >= limit) return;
    reduce(p, c, 3, new Set());
    if (contradiction(p, c)) return;
    let best = -1, bc = 99;
    for (let i = 0; i < N * N; i++) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) { if (satisfies(p, Array.from(c, low))) found++; return; }
    for (let d = 1; d <= B; d++) {
      if (!(c[best] & bit(d))) continue;
      const t = c.slice();
      t[best] = bit(d);
      settle(p, t);
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(baseCandidates(p, p.givens));
  return found;
}

export function satisfies(p: Letters, v: ArrayLike<number>): boolean {
  const B = blankOf(p);
  for (const line of lines(p.size)) {
    for (let d = 1; d <= p.letters; d++) if (line.filter((k) => v[k] === d).length !== 1) return false;
    if (line.some((k) => !v[k] || v[k] > B)) return false;
  }
  return p.views.every(({ cells, clue }) => cells.map((k) => v[k]).find((x) => x !== B) === clue);
}
