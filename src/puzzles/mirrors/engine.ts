/**
 * Mirrors: a haunted room of R×C cells. Some cells hold a two-way mirror
 * ("/" or "\"); every other cell holds one monster: a ghost, a vampire or a
 * zombie. Lookouts around the edge each count the monsters they can see
 * along their line of sight, which bounces off mirrors. Ghosts show up only
 * in a mirror (after the first bounce), vampires only when seen directly
 * (before it), and zombies always. A monster seen twice counts twice.
 * The totals of each monster are given.
 */
import type { Deduction, Technique } from '../kit';

export const GHOST = 1, VAMPIRE = 2, ZOMBIE = 3;
export const NAMES = ['', 'ghost', 'vampire', 'zombie'];

export interface MirrorsData {
  rows: number;
  cols: number;
  /** Per cell: 0 empty (a monster goes here), 1 "/", 2 "\". */
  mirror: number[];
  /** Ghosts, vampires, zombies. */
  totals: [number, number, number];
  /** Monsters shown from the start (0 for none). */
  givens: number[];
  /** Clues round the edge, clockwise from the top-left: top (cols), right (rows), bottom (cols, right to left), left (rows, bottom to top). -1 for none. */
  clues: number[];
}

export interface Sight { cell: number; bounced: boolean }
export interface Mirrors extends MirrorsData {
  /** For each clue position, what the lookout sees in order. */
  sights: Sight[][];
  /** For each clue position, the position at the far end of its line. */
  far: number[];
  /** Cells that hold a monster. */
  open: number[];
}

/** Where clue k stands and which way it looks: [row, col, dr, dc] of the first cell. */
export function entry(R: number, C: number, k: number): [number, number, number, number] {
  if (k < C) return [0, k, 1, 0];
  k -= C;
  if (k < R) return [k, C - 1, 0, -1];
  k -= R;
  if (k < C) return [R - 1, C - 1 - k, -1, 0];
  k -= C;
  return [R - 1 - k, 0, 0, 1];
}

/** The clue position a line leaves by, from the last cell and direction. */
function exitAt(R: number, C: number, r: number, c: number, dr: number, dc: number): number {
  if (dr === -1) return c;
  if (dc === 1) return C + r;
  if (dr === 1) return C + R + (C - 1 - c);
  return 2 * C + R + (R - 1 - r);
}

export function load(d: MirrorsData): Mirrors {
  const R = d.rows, C = d.cols, sights: Sight[][] = [], far: number[] = [];
  for (let k = 0; k < 2 * (R + C); k++) {
    let [r, c, dr, dc] = entry(R, C, k);
    let bounced = false;
    const seen: Sight[] = [];
    for (;;) {
      const i = r * C + c, m = d.mirror[i];
      if (m === 1) { [dr, dc] = [-dc, -dr]; bounced = true; }
      else if (m === 2) { [dr, dc] = [dc, dr]; bounced = true; }
      else seen.push({ cell: i, bounced });
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr >= R || nc < 0 || nc >= C) { far.push(exitAt(R, C, r, c, dr, dc)); break; }
      r = nr; c = nc;
    }
    sights.push(seen);
  }
  const open = d.mirror.map((m, i) => (m ? -1 : i)).filter((i) => i >= 0);
  return { ...d, sights, far, open };
}

/** Is a monster of kind v visible at this point of the line? */
export const visible = (v: number, bounced: boolean) => v === ZOMBIE || (v === GHOST ? bounced : v === VAMPIRE ? !bounced : false);

export const TECHNIQUES: Technique[] = [
  { id: 'nothing-more', name: 'Nothing more to see', tier: 1, summary: 'A lookout already sees as many monsters as its number, or its number is 0. Every other cell on its line must hold a monster it can’t see: no vampire before the first mirror, no ghost after it, no zombie at all.' },
  { id: 'all-seen', name: 'All in view', tier: 1, summary: 'A lookout needs every cell left on its line to be a monster it can see. Before the first mirror that rules out ghosts; after it, vampires.' },
  { id: 'head-count', name: 'Head count', tier: 2, summary: 'All the ghosts (or vampires, or zombies) are placed, so no other cell can hold one. Or the cells that could hold one are exactly as many as there are left, so they all do.' },
  { id: 'line-fit', name: 'Fitting the line', tier: 3, summary: 'Try every way the open cells on one line of sight could be filled to match both its lookouts. A monster that never fits in a cell is ruled out there.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Try a monster in a cell and follow the easier steps. If some lookout can no longer get its number, that monster is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const ALL = 0b1110;
const bit = (v: number) => 1 << v;
const pop = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const low = (m: number) => 31 - Math.clz32(m & -m);
const can = (m: number, bounced: boolean) => (m & bit(ZOMBIE) ? 1 : 0) | (m & bit(bounced ? GHOST : VAMPIRE) ? 1 : 0);
const must = (m: number, bounced: boolean) => (m & ~(bit(ZOMBIE) | bit(bounced ? GHOST : VAMPIRE))) === 0;

/** Least and most this lookout can see now. */
function range(p: Mirrors, c: Uint8Array, k: number) {
  let lo = 0, hi = 0;
  for (const s of p.sights[k]) { if (must(c[s.cell], s.bounced)) lo++; if (can(c[s.cell], s.bounced)) hi++; }
  return [lo, hi];
}

type Elim = { technique: string; cells: number[] };

function sightBounds(p: Mirrors, c: Uint8Array, tierOne: 'nothing-more' | 'all-seen'): Elim | null {
  for (let k = 0; k < p.clues.length; k++) {
    const n = p.clues[k];
    if (n < 0) continue;
    const [lo, hi] = range(p, c, k);
    let changed = false;
    for (const s of p.sights[k]) {
      const m = c[s.cell];
      if (tierOne === 'nothing-more' && lo === n && !must(m, s.bounced) && can(m, s.bounced)) {
        const keep = m & ~(bit(ZOMBIE) | bit(s.bounced ? GHOST : VAMPIRE));
        if (keep !== m) { c[s.cell] = keep; changed = true; }
      }
      if (tierOne === 'all-seen' && hi === n && !must(m, s.bounced) && can(m, s.bounced)) {
        const keep = m & (bit(ZOMBIE) | bit(s.bounced ? GHOST : VAMPIRE));
        if (keep !== m) { c[s.cell] = keep; changed = true; }
      }
    }
    if (changed) return { technique: tierOne, cells: p.sights[k].map((s) => s.cell) };
  }
  return null;
}

function headCount(p: Mirrors, c: Uint8Array): Elim | null {
  for (let v = 1; v <= 3; v++) {
    const total = p.totals[v - 1];
    const sure = p.open.filter((i) => c[i] === bit(v));
    const maybe = p.open.filter((i) => c[i] & bit(v));
    if (sure.length === total && maybe.length > total) {
      for (const i of maybe) if (c[i] !== bit(v)) c[i] &= ~bit(v);
      return { technique: 'head-count', cells: maybe };
    }
    if (maybe.length === total && sure.length < total) {
      for (const i of maybe) c[i] = bit(v);
      return { technique: 'head-count', cells: maybe };
    }
  }
  return null;
}

/** Both lookouts of a line, and all fillings of its open cells. */
function lineFit(p: Mirrors, c: Uint8Array): Elim | null {
  const done = new Set<number>();
  for (let k = 0; k < p.clues.length; k++) {
    const j = p.far[k];
    if (done.has(k)) continue;
    done.add(k); done.add(j);
    if (p.clues[k] < 0 && p.clues[j] < 0) continue;
    const cells = [...new Set(p.sights[k].map((s) => s.cell))].filter((i) => pop(c[i]) > 1);
    if (!cells.length || cells.length > 9) continue;
    const idx = new Map(cells.map((x, n) => [x, n]));
    const pick = new Array(cells.length).fill(0), ok = new Array(cells.length).fill(0);
    const val = (i: number) => (idx.has(i) ? pick[idx.get(i)!] : low(c[i]));
    const count = (kk: number) => p.sights[kk].reduce((a, s) => a + (visible(val(s.cell), s.bounced) ? 1 : 0), 0);
    const rec = (n: number) => {
      if (n === cells.length) {
        if ((p.clues[k] < 0 || count(k) === p.clues[k]) && (p.clues[j] < 0 || count(j) === p.clues[j])) pick.forEach((v, x) => (ok[x] |= bit(v)));
        return;
      }
      for (let m = c[cells[n]]; m; m &= m - 1) { pick[n] = low(m); rec(n + 1); }
    };
    rec(0);
    let changed = false;
    cells.forEach((i, n) => { if ((c[i] & ok[n]) !== c[i]) { c[i] &= ok[n]; changed = true; } });
    if (changed) return { technique: 'line-fit', cells: p.sights[k].map((s) => s.cell) };
  }
  return null;
}

const ELIMS: [number, (p: Mirrors, c: Uint8Array) => Elim | null][] = [
  [1, (p, c) => sightBounds(p, c, 'nothing-more')],
  [1, (p, c) => sightBounds(p, c, 'all-seen')],
  [2, headCount],
  [3, lineFit],
];

export function contradiction(p: Mirrors, c: Uint8Array) {
  for (const i of p.open) if (!c[i]) return true;
  for (let k = 0; k < p.clues.length; k++) {
    if (p.clues[k] < 0) continue;
    const [lo, hi] = range(p, c, k);
    if (p.clues[k] < lo || p.clues[k] > hi) return true;
  }
  for (let v = 1; v <= 3; v++) {
    const sure = p.open.filter((i) => c[i] === bit(v)).length, maybe = p.open.filter((i) => c[i] & bit(v)).length;
    if (sure > p.totals[v - 1] || maybe < p.totals[v - 1]) return true;
  }
  return false;
}

export function reduce(p: Mirrors, c: Uint8Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 2000; guard++) {
    if (contradiction(p, c)) return;
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) {
      if (t > maxTier) continue;
      hit = f(p, c);
      if (hit) { used.add(hit.technique); break; }
    }
    if (!hit) return;
  }
}

export function baseCandidates(p: Mirrors, v: ArrayLike<number>): Uint8Array {
  return Uint8Array.from({ length: p.rows * p.cols }, (_, i) => (p.mirror[i] ? 0 : p.givens[i] ? bit(p.givens[i]) : v[i] ? bit(v[i]) : ALL));
}

function whatIf(p: Mirrors, v: ArrayLike<number>, c: Uint8Array): boolean {
  for (const i of p.open) {
    if (v[i] || pop(c[i]) < 2) continue;
    for (let m = c[i]; m; m &= m - 1) {
      const d = low(m), t = c.slice();
      t[i] = bit(d);
      reduce(p, t, 3, new Set());
      if (contradiction(p, t)) { c[i] &= ~bit(d); return true; }
    }
  }
  return false;
}

export function deductions(p: Mirrors, v: ArrayLike<number>, maxTier = 4): Deduction[] {
  const c = baseCandidates(p, v), used = new Set<string>();
  const singles = () => p.open.filter((i) => !v[i] && pop(c[i]) === 1);
  for (let tier = 1; tier <= maxTier; tier++) {
    reduce(p, c, Math.min(tier, 3), used);
    if (tier === 4) {
      let guard = 0;
      while (!singles().length && guard++ < 200 && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 3, used); }
    }
    const s = singles();
    if (s.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'nothing-more';
      return s.map((i) => ({ technique: hardest, set: [{ i, v: low(c[i]) }], focus: [i] }));
    }
  }
  return [];
}

export function grade(p: Mirrors, maxTier = 4): { tier: number; steps: number } {
  const v = p.givens.slice();
  let tier = 1, steps = 0;
  while (p.open.some((i) => !v[i])) {
    const ds = deductions(p, v, maxTier);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) { v[s.i] = s.v; steps++; }
  }
  return { tier, steps };
}

export function countSolutions(p: Mirrors, limit = 2): number {
  let found = 0;
  const rec = (c: Uint8Array) => {
    if (found >= limit) return;
    reduce(p, c, 2, new Set());
    if (contradiction(p, c)) return;
    let best = -1, bc = 9;
    for (const i of p.open) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) { if (satisfies(p, Array.from(c, (m) => (m ? low(m) : 0)))) found++; return; }
    for (let m = c[best]; m; m &= m - 1) { const t = c.slice(); t[best] = bit(low(m)); rec(t); if (found >= limit) return; }
  };
  rec(baseCandidates(p, []));
  return found;
}

/** How many monsters lookout k sees with this filling. */
export const seenBy = (p: Mirrors, v: ArrayLike<number>, k: number) => p.sights[k].reduce((a, s) => a + (visible(v[s.cell], s.bounced) ? 1 : 0), 0);

export function satisfies(p: Mirrors, v: ArrayLike<number>): boolean {
  const n = [0, 0, 0, 0];
  for (const i of p.open) { if (!v[i]) return false; n[v[i]]++; }
  if (n[1] !== p.totals[0] || n[2] !== p.totals[1] || n[3] !== p.totals[2]) return false;
  return p.clues.every((x, k) => x < 0 || seenBy(p, v, k) === x);
}
