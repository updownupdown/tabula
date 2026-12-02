/**
 * Magnets: the grid is cut into dominoes. Each domino is either a magnet,
 * with a + end and a − end, or blank. Numbers around the edge count the +
 * and − ends in each row and column (a missing number means no clue). Two
 * like poles never sit side by side.
 *
 * Cell values: 0 unknown, 1 plus, 2 minus, 3 blank. The solver works on
 * candidate masks over those three.
 */
import type { Deduction, Technique } from '../kit';

export interface MagnetsData {
  rows: number;
  cols: number;
  /** The other half of each cell's domino. */
  pair: number[];
  /** Counts per row and column; -1 for no clue. */
  rowPlus: number[];
  rowMinus: number[];
  colPlus: number[];
  colMinus: number[];
}
export interface Magnets extends MagnetsData {
  lines: { cells: number[]; plus: number; minus: number }[];
  nbrs: number[][];
}

export const PLUS = 1, MINUS = 2, BLANK = 3;
const bit = (d: number) => 1 << d;
const ALL = bit(PLUS) | bit(MINUS) | bit(BLANK);
const pop = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const low = (m: number) => 31 - Math.clz32(m & -m);

export function load(d: MagnetsData): Magnets {
  const { rows: R, cols: C } = d;
  const lines: Magnets['lines'] = [];
  for (let r = 0; r < R; r++) lines.push({ cells: Array.from({ length: C }, (_, c) => r * C + c), plus: d.rowPlus[r], minus: d.rowMinus[r] });
  for (let c = 0; c < C; c++) lines.push({ cells: Array.from({ length: R }, (_, r) => r * C + c), plus: d.colPlus[c], minus: d.colMinus[c] });
  const nbrs = Array.from({ length: R * C }, (_, i) => {
    const r = Math.floor(i / C), c = i % C, out: number[] = [];
    if (r > 0) out.push(i - C);
    if (r + 1 < R) out.push(i + C);
    if (c > 0) out.push(i - 1);
    if (c + 1 < C) out.push(i + 1);
    return out;
  });
  return { ...d, lines, nbrs };
}

export const TECHNIQUES: Technique[] = [
  { id: 'other-end', name: 'Other end', tier: 1, summary: 'A magnet’s ends are opposite and a blank domino is blank at both ends, so one end tells you the other.' },
  { id: 'like-repel', name: 'Like poles repel', tier: 1, summary: 'Two + ends or two − ends can’t touch, so the neighbours of a + can’t be +.' },
  { id: 'count-done', name: 'Count reached', tier: 1, summary: 'A line already has all the + (or −) its number asks for, so no other cell there can be one. Or it needs every cell that’s left.' },
  { id: 'line-fit', name: 'Fitting the line', tier: 2, summary: 'Try every way one row or column could be filled to match its counts. Anything that never turns up is ruled out.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine an end is + and follow the easier steps. If that breaks a rule, it can’t be.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

/** The partner's mask given a cell's mask. */
const mirror = (m: number) => (m & bit(PLUS) ? bit(MINUS) : 0) | (m & bit(MINUS) ? bit(PLUS) : 0) | (m & bit(BLANK) ? bit(BLANK) : 0);

type Elim = { technique: string; cells: number[] };

function otherEnd(p: Magnets, c: Uint8Array): Elim | null {
  for (let i = 0; i < c.length; i++) {
    const j = p.pair[i], m = c[j] & mirror(c[i]);
    if (m !== c[j]) { c[j] = m; return { technique: 'other-end', cells: [i, j] }; }
  }
  return null;
}

function likeRepel(p: Magnets, c: Uint8Array): Elim | null {
  for (let i = 0; i < c.length; i++) {
    if (c[i] !== bit(PLUS) && c[i] !== bit(MINUS)) continue;
    for (const j of p.nbrs[i]) if (c[j] & c[i]) { c[j] &= ~c[i]; return { technique: 'like-repel', cells: [i, j] }; }
  }
  return null;
}

function countDone(p: Magnets, c: Uint8Array): Elim | null {
  for (const ln of p.lines) {
    for (const [pole, want] of [[PLUS, ln.plus], [MINUS, ln.minus]] as const) {
      if (want < 0) continue;
      const have = ln.cells.filter((k) => c[k] === bit(pole)).length;
      const maybe = ln.cells.filter((k) => c[k] !== bit(pole) && c[k] & bit(pole));
      if (!maybe.length) continue;
      if (have === want) { for (const k of maybe) c[k] &= ~bit(pole); return { technique: 'count-done', cells: ln.cells }; }
      if (have + maybe.length === want) { for (const k of maybe) c[k] = bit(pole); return { technique: 'count-done', cells: ln.cells }; }
    }
  }
  return null;
}

function lineFit(p: Magnets, c: Uint8Array): Elim | null {
  for (const ln of p.lines) {
    const n = ln.cells.length, seen = new Uint8Array(n), cur = new Uint8Array(n);
    const idx = new Map(ln.cells.map((k, j) => [k, j]));
    const rec = (j: number, pl: number, mi: number) => {
      if ((ln.plus >= 0 && pl > ln.plus) || (ln.minus >= 0 && mi > ln.minus)) return;
      if (j === n) {
        if ((ln.plus >= 0 && pl !== ln.plus) || (ln.minus >= 0 && mi !== ln.minus)) return;
        for (let k = 0; k < n; k++) seen[k] |= bit(cur[k]);
        return;
      }
      const cell = ln.cells[j];
      for (let v = 1; v <= 3; v++) {
        if (!(c[cell] & bit(v))) continue;
        if (v !== BLANK && j > 0 && cur[j - 1] === v) continue;
        // A partner inside the line, already chosen, fixes this end.
        const pj = idx.get(p.pair[cell]);
        if (pj !== undefined && pj < j && !(mirror(bit(cur[pj])) & bit(v))) continue;
        cur[j] = v;
        rec(j + 1, pl + (v === PLUS ? 1 : 0), mi + (v === MINUS ? 1 : 0));
      }
    };
    rec(0, 0, 0);
    let changed = false;
    for (let k = 0; k < n; k++) if ((c[ln.cells[k]] & seen[k]) !== c[ln.cells[k]]) { c[ln.cells[k]] &= seen[k]; changed = true; }
    if (changed) return { technique: 'line-fit', cells: ln.cells };
  }
  return null;
}

const ELIMS: [number, (p: Magnets, c: Uint8Array) => Elim | null][] = [[1, otherEnd], [1, likeRepel], [1, countDone], [2, lineFit]];

export function contradiction(p: Magnets, c: Uint8Array): boolean {
  for (let i = 0; i < c.length; i++) {
    if (!c[i]) return true;
    if ((c[i] === bit(PLUS) || c[i] === bit(MINUS)) && p.nbrs[i].some((j) => c[j] === c[i])) return true;
  }
  for (const ln of p.lines) {
    for (const [pole, want] of [[PLUS, ln.plus], [MINUS, ln.minus]] as const) {
      if (want < 0) continue;
      const have = ln.cells.filter((k) => c[k] === bit(pole)).length, can = ln.cells.filter((k) => c[k] & bit(pole)).length;
      if (have > want || can < want) return true;
    }
  }
  return false;
}

function reduce(p: Magnets, c: Uint8Array, maxTier: number, used: Set<string>): boolean {
  for (let guard = 0; guard < 5000; guard++) {
    if (contradiction(p, c)) return false;
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) if (t <= maxTier && (hit = f(p, c))) { used.add(hit.technique); break; }
    if (!hit) return true;
  }
  return true;
}

function candidates(p: Magnets, v: ArrayLike<number>) {
  return Uint8Array.from({ length: p.rows * p.cols }, (_, i) => (v[i] ? bit(v[i]) : ALL));
}

function whatIf(p: Magnets, v: ArrayLike<number>, c: Uint8Array): boolean {
  for (let i = 0; i < c.length; i++) {
    if (v[i] || pop(c[i]) < 2) continue;
    for (let d = 1; d <= 3; d++) {
      if (!(c[i] & bit(d))) continue;
      const t = c.slice();
      t[i] = bit(d);
      if (!reduce(p, t, 2, new Set())) { c[i] &= ~bit(d); return true; }
    }
  }
  return false;
}

export function deductions(p: Magnets, v: ArrayLike<number>): Deduction[] {
  const c = candidates(p, v);
  if (contradiction(p, c)) return [];
  const used = new Set<string>();
  for (const maxTier of [1, 2, 5]) {
    reduce(p, c, Math.min(maxTier, 2), used);
    if (maxTier === 5) {
      let guard = 0;
      while (!c.some((m, i) => !v[i] && pop(m) === 1) && guard++ < 300 && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 2, used); }
    }
    // Hand out whole dominoes: an end that is known, with its partner.
    const out: Deduction[] = [];
    const done = new Set<number>();
    const tech = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'other-end';
    for (let i = 0; i < c.length; i++) {
      if (v[i] || pop(c[i]) !== 1 || done.has(i)) continue;
      const j = p.pair[i], val = low(c[i]), pv = low(mirror(c[i]));
      done.add(i); done.add(j);
      const set = [{ i, v: val }];
      if (!v[j]) set.push({ i: j, v: pv });
      out.push({ technique: tech, set, focus: [i, j] });
    }
    if (out.length) return out;
  }
  return [];
}

export function grade(p: Magnets): { tier: number; steps: number } {
  const v = new Uint8Array(p.rows * p.cols);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 400; guard++) {
    if (v.every((x) => x)) return { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function countSolutions(p: Magnets, limit = 2): number {
  let found = 0;
  const rec = (c: Uint8Array) => {
    if (found >= limit) return;
    if (!reduce(p, c, 2, new Set())) return;
    let best = -1, bc = 9;
    for (let i = 0; i < c.length; i++) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) { if (isSolved(p, Array.from(c, low))) found++; return; }
    for (let d = 1; d <= 3; d++) {
      if (!(c[best] & bit(d))) continue;
      const t = c.slice();
      t[best] = bit(d);
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(candidates(p, []));
  return found;
}

export function isSolved(p: Magnets, v: ArrayLike<number>): boolean {
  for (let i = 0; i < v.length; i++) {
    if (!v[i]) return false;
    if (v[p.pair[i]] !== low(mirror(bit(v[i])))) return false;
    if (v[i] !== BLANK && p.nbrs[i].some((j) => v[j] === v[i])) return false;
  }
  return p.lines.every((ln) => (ln.plus < 0 || ln.cells.filter((k) => v[k] === PLUS).length === ln.plus)
    && (ln.minus < 0 || ln.cells.filter((k) => v[k] === MINUS).length === ln.minus));
}
