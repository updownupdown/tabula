/**
 * Thermometers: an N×N grid is covered by thermometers, each a path of cells
 * from its bulb. Fill some cells with mercury. Mercury always starts at the
 * bulb and rises without gaps, so a thermometer is filled up to some level.
 * The numbers beside each row and column say how many of its cells are
 * filled. A few cells may be given.
 *
 * Cell values: 0 unknown, 1 filled, 2 empty.
 */
import type { Deduction, Technique } from '../kit';

export interface ThermoData {
  size: number;
  /** Each thermometer as its cells, bulb first. */
  therms: number[][];
  rows: number[];
  cols: number[];
  /** Given cells: 0 none, 1 filled, 2 empty. */
  givens: number[];
}
export interface Thermo extends ThermoData {
  /** Thermometer and position of each cell. */
  tOf: number[];
  kOf: number[];
}

export function load(d: ThermoData): Thermo {
  const n = d.size * d.size;
  const tOf = new Array(n).fill(-1), kOf = new Array(n).fill(-1);
  d.therms.forEach((t, j) => t.forEach((i, k) => { tOf[i] = j; kOf[i] = k; }));
  return { ...d, tOf, kOf };
}

export const FILL = 1, EMPTY = 2;

export const TECHNIQUES: Technique[] = [
  { id: 'from-bulb', name: 'From the bulb', tier: 1, summary: 'Mercury fills from the bulb without gaps: below a filled cell everything is filled, and above an empty cell everything is empty.' },
  { id: 'count', name: 'Count is met', tier: 1, summary: 'A row or column already has its number of filled cells, so the rest are empty. Or it needs every cell it has left, so they are all filled.' },
  { id: 'line-ways', name: 'Every way to fill a line', tier: 2, summary: 'Try every way to fill a row or column that fits its number and its thermometers. A cell that is filled (or empty) in all of them is settled.' },
  { id: 'levels', name: 'How high can it go', tier: 3, summary: 'Work out which levels a thermometer can reach without breaking a row or column it passes through. Cells below the lowest level are filled; cells above the highest are empty.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Suppose a cell is filled and follow the easier steps. If a row or column breaks, the cell must be empty (and the other way round).' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

function linesOf(N: number) {
  const out: { cells: number[]; target: (p: Thermo) => number }[] = [];
  for (let r = 0; r < N; r++) out.push({ cells: Array.from({ length: N }, (_, c) => r * N + c), target: (p) => p.rows[r] });
  for (let c = 0; c < N; c++) out.push({ cells: Array.from({ length: N }, (_, r) => r * N + c), target: (p) => p.cols[c] });
  return out;
}

type Hit = { technique: string; cells: number[] } | null;

/** Fill below filled cells and empty above empty ones. Returns false on a clash. */
function fromBulb(p: Thermo, s: Int8Array): { ok: boolean; hit: Hit } {
  let hit: Hit = null;
  for (const t of p.therms) {
    let top = -1, low = t.length;
    t.forEach((i, k) => { if (s[i] === FILL) top = k; if (s[i] === EMPTY && k < low) low = k; });
    if (top >= low) return { ok: false, hit };
    for (let k = 0; k < t.length; k++) {
      const want = k <= top ? FILL : k >= low ? EMPTY : 0;
      if (want && s[t[k]] !== want) { s[t[k]] = want; hit = { technique: 'from-bulb', cells: t }; }
    }
  }
  return { ok: true, hit };
}

function countMet(p: Thermo, s: Int8Array): Hit {
  for (const L of linesOf(p.size)) {
    const goal = L.target(p);
    const f = L.cells.filter((i) => s[i] === FILL).length, u = L.cells.filter((i) => !s[i]);
    if (!u.length) continue;
    if (f === goal) { for (const i of u) s[i] = EMPTY; return { technique: 'count', cells: L.cells }; }
    if (f + u.length === goal) { for (const i of u) s[i] = FILL; return { technique: 'count', cells: L.cells }; }
  }
  return null;
}

/** All fills of a line's open cells that fit its count and the thermometers along it. */
function lineWays(p: Thermo, s: Int8Array): Hit {
  for (const L of linesOf(p.size)) {
    const goal = L.target(p);
    const u = L.cells.filter((i) => !s[i]);
    if (!u.length) continue;
    const need = goal - L.cells.filter((i) => s[i] === FILL).length;
    if (need < 0 || need > u.length) continue;
    let allF = (1 << u.length) - 1, allE = (1 << u.length) - 1, any = false;
    for (let m = 0; m < 1 << u.length; m++) {
      let bits = 0; for (let x = m; x; x &= x - 1) bits++;
      if (bits !== need) continue;
      // Within this line, a filled cell needs every earlier cell of its thermometer filled.
      let ok = true;
      for (let a = 0; a < u.length && ok; a++) for (let b = 0; b < u.length && ok; b++) {
        if (p.tOf[u[a]] !== p.tOf[u[b]] || p.kOf[u[a]] >= p.kOf[u[b]]) continue;
        if (m & (1 << b) && !(m & (1 << a))) ok = false;
      }
      if (!ok) continue;
      any = true; allF &= m; allE &= ~m;
    }
    if (!any) continue;
    let changed = false;
    u.forEach((i, k) => { if (allF & (1 << k)) { s[i] = FILL; changed = true; } else if (allE & (1 << k)) { s[i] = EMPTY; changed = true; } });
    if (changed) return { technique: 'line-ways', cells: L.cells };
  }
  return null;
}

/** Levels a thermometer can sit at without breaking a line it crosses. */
function levels(p: Thermo, s: Int8Array): Hit {
  const N = p.size;
  for (const t of p.therms) {
    if (t.every((i) => s[i])) continue;
    let lo = Infinity, hi = -1;
    for (let L = 0; L <= t.length; L++) {
      let ok = true;
      for (let k = 0; k < t.length && ok; k++) {
        const v = k < L ? FILL : EMPTY;
        if (s[t[k]] && s[t[k]] !== v) ok = false;
      }
      if (!ok) continue;
      const trial = s.slice();
      for (let k = 0; k < t.length; k++) trial[t[k]] = k < L ? FILL : EMPTY;
      for (const ln of linesOf(N)) {
        if (!ln.cells.some((i) => p.tOf[i] === p.tOf[t[0]])) continue;
        const f = ln.cells.filter((i) => trial[i] === FILL).length, u = ln.cells.filter((i) => !trial[i]).length;
        const g = ln.target(p);
        if (f > g || f + u < g) { ok = false; break; }
      }
      if (ok) { lo = Math.min(lo, L); hi = Math.max(hi, L); }
    }
    if (hi < 0) continue;
    let changed = false;
    for (let k = 0; k < t.length; k++) {
      if (s[t[k]]) continue;
      if (k < lo) { s[t[k]] = FILL; changed = true; } else if (k >= hi) { s[t[k]] = EMPTY; changed = true; }
    }
    if (changed) return { technique: 'levels', cells: t };
  }
  return null;
}

function broken(p: Thermo, s: Int8Array) {
  if (!fromBulb(p, s.slice()).ok) return true;
  for (const L of linesOf(p.size)) {
    const g = L.target(p);
    const f = L.cells.filter((i) => s[i] === FILL).length, u = L.cells.filter((i) => !s[i]).length;
    if (f > g || f + u < g) return true;
  }
  return false;
}

const STEPS: [number, (p: Thermo, s: Int8Array) => Hit][] = [[1, countMet], [2, lineWays], [3, levels]];

/** Apply steps up to a tier until nothing changes. Returns false on a clash. */
function reduce(p: Thermo, s: Int8Array, maxTier: number, used: Set<string>): boolean {
  for (let guard = 0; guard < 4000; guard++) {
    const b = fromBulb(p, s);
    if (!b.ok) return false;
    if (b.hit) { used.add('from-bulb'); continue; }
    let hit: Hit = null;
    for (const [t, f] of STEPS) {
      if (t > maxTier) continue;
      hit = f(p, s);
      if (hit) { used.add(hit.technique); break; }
    }
    if (!hit) return !broken(p, s);
  }
  return !broken(p, s);
}

function whatIf(p: Thermo, s: Int8Array): boolean {
  for (let i = 0; i < s.length; i++) {
    if (s[i]) continue;
    for (const v of [FILL, EMPTY]) {
      const t = s.slice();
      t[i] = v;
      if (!reduce(p, t, 3, new Set())) { s[i] = v === FILL ? EMPTY : FILL; return true; }
    }
  }
  return false;
}

/** The cells decided now, by the easiest technique that gets there. */
export function deductions(p: Thermo, v: ArrayLike<number>): Deduction[] {
  const base = Int8Array.from(p.givens.map((g, i) => g || (v[i] === FILL ? FILL : 0)));
  for (let tier = 1; tier <= 5; tier++) {
    const s = base.slice();
    const used = new Set<string>();
    if (!reduce(p, s, Math.min(tier, 3), used)) return [];
    if (tier === 5) {
      let guard = 0;
      while (guard++ < 200) {
        const open = [...s.keys()].filter((i) => s[i] && s[i] !== (v[i] === FILL ? FILL : v[i] === EMPTY ? EMPTY : -1));
        if (open.length) break;
        if (!whatIf(p, s)) break;
        used.add('what-if');
        reduce(p, s, 3, used);
      }
    }
    const out: Deduction[] = [];
    for (let i = 0; i < s.length; i++) if (s[i] && !p.givens[i] && v[i] !== s[i]) {
      if (v[i] === EMPTY && s[i] === EMPTY) continue;
      out.push({ technique: '', set: [{ i, v: s[i] }], focus: p.therms[p.tOf[i]] });
    }
    if (out.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'from-bulb';
      // Group a thermometer's cells into one step.
      const byT = new Map<number, Deduction>();
      for (const d of out) {
        const t = p.tOf[d.set[0].i];
        const g = byT.get(t);
        if (g) g.set.push(d.set[0]); else byT.set(t, { technique: hardest, set: [d.set[0]], focus: d.focus });
      }
      return [...byT.values()];
    }
  }
  return [];
}

export function grade(p: Thermo): { tier: number; steps: number } {
  const v = new Array(p.size * p.size).fill(0);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 400; guard++) {
    if (v.every((x, i) => x || p.givens[i])) break;
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) { v[s.i] = s.v; steps++; }
  }
  return { tier, steps };
}

/** Count solutions by trying thermometer levels, with line bounds pruning. */
export function countSolutions(p: Thermo, limit = 2, out?: number[][]): number {
  let found = 0;
  const rec = (s: Int8Array) => {
    if (found >= limit) return;
    if (!reduce(p, s, 1, new Set())) return;
    const open = p.therms.findIndex((t) => t.some((i) => !s[i]));
    if (open < 0) {
      const ok = linesOf(p.size).every((L) => L.cells.filter((i) => s[i] === FILL).length === L.target(p));
      if (ok) { found++; out?.push(Array.from(s)); }
      return;
    }
    const t = p.therms[open];
    for (let L = 0; L <= t.length; L++) {
      const trial = s.slice();
      let ok = true;
      for (let k = 0; k < t.length; k++) { const v = k < L ? FILL : EMPTY; if (trial[t[k]] && trial[t[k]] !== v) { ok = false; break; } trial[t[k]] = v; }
      if (ok) rec(trial);
      if (found >= limit) return;
    }
  };
  rec(Int8Array.from(p.givens));
  return found;
}
