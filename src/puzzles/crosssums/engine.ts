/**
 * Cross Sums: write 1-9 in the white cells so each run adds up to its clue,
 * with no digit repeated within a run.
 *
 * Candidates are bitmasks (bit d = digit d possible). Each step is labelled
 * with the technique a person would use to see it.
 */
import type { Deduction, Technique } from '../kit';

export interface CrossSumsData {
  rows: number;
  cols: number;
  /** 1 for a white cell, 0 for a block. */
  white: number[];
  /** Clues on blocks: [cell, down sum or 0, across sum or 0]. */
  clues: [number, number, number][];
}

export interface Run { sum: number; cells: number[]; clue: number; across: boolean }
export interface CrossSums extends CrossSumsData {
  runs: Run[];
  /** Runs each cell belongs to: [across, down]. */
  runsOf: number[][];
}

export const TECHNIQUES: Technique[] = [
  { id: 'last-cell', name: 'Last cell', tier: 1, summary: 'When a run has one empty cell left, it takes whatever is missing from the sum.' },
  { id: 'one-way', name: 'One way to add up', tier: 1, summary: 'Some sums can only be made one way: 3 in two cells is always 1 and 2, 24 in three is always 7, 8 and 9.' },
  { id: 'crossing', name: 'Crossing runs', tier: 2, summary: 'A cell sits in an across run and a down run. Only digits that work for both can go there.' },
  { id: 'must-have', name: 'Must-have digits', tier: 3, summary: 'If every way to make a run’s sum uses a certain digit, and only one cell can hold it, it goes there.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Try a digit and follow the easy steps. If a run can no longer add up, that digit is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const bit = (d: number) => 1 << d;
const pop = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const low = (m: number) => 31 - Math.clz32(m & -m);
const ALL = 0b1111111110;

/** Every set of `len` distinct digits 1-9 adding to `sum`, as bitmasks. */
const comboCache = new Map<string, number[]>();
export function combos(sum: number, len: number): number[] {
  const key = `${sum}/${len}`;
  const hit = comboCache.get(key);
  if (hit) return hit;
  const out: number[] = [];
  const rec = (start: number, left: number, s: number, m: number) => {
    if (left === 0) { if (s === sum) out.push(m); return; }
    for (let d = start; d <= 9; d++) { if (s + d > sum) break; rec(d + 1, left - 1, s + d, m | bit(d)); }
  };
  rec(1, len, 0, 0);
  comboCache.set(key, out);
  return out;
}

export function load(d: CrossSumsData): CrossSums {
  const { rows, cols, white } = d;
  const runs: Run[] = [];
  const runsOf: number[][] = white.map(() => []);
  for (const [cell, down, across] of d.clues) {
    const r = Math.floor(cell / cols), c = cell % cols;
    if (across) {
      const cells: number[] = [];
      for (let k = c + 1; k < cols && white[r * cols + k]; k++) cells.push(r * cols + k);
      runs.push({ sum: across, cells, clue: cell, across: true });
    }
    if (down) {
      const cells: number[] = [];
      for (let k = r + 1; k < rows && white[k * cols + c]; k++) cells.push(k * cols + c);
      runs.push({ sum: down, cells, clue: cell, across: false });
    }
  }
  runs.forEach((run, k) => run.cells.forEach((i) => runsOf[i].push(k)));
  return { ...d, runs, runsOf };
}

function base(p: CrossSums, v: ArrayLike<number>): Uint16Array {
  const c = new Uint16Array(p.white.length);
  for (let i = 0; i < c.length; i++) c[i] = !p.white[i] ? 0 : v[i] ? bit(v[i]) : ALL;
  return c;
}

/** Plain bookkeeping: a placed digit leaves the rest of its runs. */
function settle(p: CrossSums, c: Uint16Array): boolean {
  let changed = true;
  while (changed) {
    changed = false;
    for (const run of p.runs) for (const i of run.cells) {
      if (pop(c[i]) !== 1) continue;
      for (const j of run.cells) if (j !== i && c[j] & c[i]) { c[j] &= ~c[i]; changed = true; if (!c[j]) return false; }
    }
  }
  return true;
}

/** Digits each cell of a run could hold, using every combination still possible. */
function runFilter(run: Run, c: Uint16Array): { masks: number[]; must: number } | null {
  const len = run.cells.length;
  const masks = new Array(len).fill(0);
  let must = ALL;
  let anyCombo = false;
  for (const m of combos(run.sum, len)) {
    // Is there a way to assign this combination's digits to the cells?
    const per = run.cells.map((i) => c[i] & m);
    if (per.some((x) => !x)) continue;
    const assign = new Array(len).fill(0);
    const ok = matchAll(per, m, assign, masks);
    if (ok) { anyCombo = true; must &= m; }
  }
  if (!anyCombo) return null;
  return { masks, must };
}

/** Enumerate perfect assignments of combo digits to cells, OR-ing what each cell can take. */
function matchAll(per: number[], m: number, assign: number[], masks: number[]): boolean {
  let found = false, full = false;
  const rec = (k: number, left: number) => {
    if (k === per.length) {
      found = true;
      for (let j = 0; j < per.length; j++) masks[j] |= bit(assign[j]);
      // Once every cell has shown all of its digits, more matches can't add anything.
      full = per.every((x, j) => (masks[j] & x) === x);
      return;
    }
    let opts = per[k] & left;
    while (opts && !full) {
      const d = low(opts);
      opts &= opts - 1;
      assign[k] = d;
      rec(k + 1, left & ~bit(d));
    }
  };
  rec(0, m);
  return found;
}

type Found = { i: number; d: number; technique: string; run: number };

/** Run-level reasoning up to a tier. Returns false on contradiction. */
function reduce(p: CrossSums, c: Uint16Array, maxTier: number, used: Set<string>): boolean {
  for (let guard = 0; guard < 400; guard++) {
    if (!settle(p, c)) return false;
    let changed = false;
    for (const run of p.runs) {
      const filled = run.cells.filter((i) => pop(c[i]) === 1);
      const open = run.cells.filter((i) => pop(c[i]) > 1);
      if (open.length === 1) {
        const rest = run.sum - filled.reduce((a, i) => a + low(c[i]), 0);
        if (rest < 1 || rest > 9 || !(c[open[0]] & bit(rest))) return false;
        c[open[0]] = bit(rest);
        used.add('last-cell');
        changed = true;
      }
    }
    if (changed) continue;
    // One way to add up: a run whose sum has a single combination, on its own.
    for (const run of p.runs) {
      const cs = combos(run.sum, run.cells.length);
      if (cs.length !== 1) continue;
      for (const i of run.cells) if (c[i] & ~cs[0]) { c[i] &= cs[0]; changed = true; used.add('one-way'); if (!c[i]) return false; }
    }
    if (changed || maxTier < 2) { if (changed) continue; return true; }
    for (const run of p.runs) {
      const f = runFilter(run, c);
      if (!f) return false;
      run.cells.forEach((i, k) => { if (c[i] & ~f.masks[k]) { c[i] &= f.masks[k]; changed = true; used.add('crossing'); } });
    }
    if (changed) continue;
    if (maxTier < 3) return true;
    for (const run of p.runs) {
      const f = runFilter(run, c);
      if (!f) return false;
      let must = f.must;
      while (must) {
        const d = low(must);
        must &= must - 1;
        const spots = run.cells.filter((i) => c[i] & bit(d));
        if (spots.length === 1 && pop(c[spots[0]]) > 1) { c[spots[0]] = bit(d); changed = true; used.add('must-have'); }
      }
    }
    if (!changed) return true;
  }
  return true;
}

function whatIf(p: CrossSums, c: Uint16Array): boolean {
  for (let i = 0; i < c.length; i++) {
    if (pop(c[i]) < 2) continue;
    let m = c[i];
    while (m) {
      const d = low(m);
      m &= m - 1;
      const t = c.slice();
      t[i] = bit(d);
      if (!reduce(p, t, 3, new Set())) { c[i] &= ~bit(d); return true; }
    }
  }
  return false;
}

/** Digits that can be written now, with the easiest technique that finds them. */
export function deductions(p: CrossSums, v: ArrayLike<number>): Deduction[] {
  for (let tier = 1; tier <= 5; tier++) {
    const c = base(p, v);
    const used = new Set<string>();
    if (!reduce(p, c, Math.min(tier, 3), used)) return [];
    if (tier === 5) {
      let guard = 0;
      while (!singles(p, c, v).length && guard++ < 300 && whatIf(p, c)) { used.add('what-if'); if (!reduce(p, c, 3, used)) return []; }
    }
    const s = singles(p, c, v);
    if (s.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'last-cell';
      return s.map((f) => ({ technique: hardest, set: [{ i: f.i, v: f.d }], focus: p.runsOf[f.i].flatMap((k) => [p.runs[k].clue, ...p.runs[k].cells]) }));
    }
  }
  return [];
}
function singles(p: CrossSums, c: Uint16Array, v: ArrayLike<number>): Found[] {
  const out: Found[] = [];
  for (let i = 0; i < c.length; i++) if (p.white[i] && !v[i] && pop(c[i]) === 1) out.push({ i, d: low(c[i]), technique: '', run: p.runsOf[i][0] });
  return out;
}

export function grade(p: CrossSums, deadline = Infinity): { tier: number; steps: number } {
  const v = new Array(p.white.length).fill(0);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 300; guard++) {
    if (p.white.every((w, i) => !w || v[i])) return { tier, steps };
    if (Date.now() > deadline) return { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

/** Up to `limit` solutions, each as one digit per cell (0 on blocks). */
/** Up to `limit` solutions. Gives up (returning null) after `budget` search nodes. */
export function solutions(p: CrossSums, limit = 2, budget = Infinity): number[][] | null {
  let nodes = 0;
  const out: number[][] = [];
  const rec = (c: Uint16Array) => {
    if (out.length >= limit || nodes++ > budget) return;
    if (!reduce(p, c, 2, new Set())) return;
    let best = -1, bc = 99;
    for (let i = 0; i < c.length; i++) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) {
      for (const run of p.runs) if (run.cells.reduce((a, i) => a + low(c[i]), 0) !== run.sum) return;
      out.push(Array.from(c, (m) => (m ? low(m) : 0)));
      return;
    }
    let m = c[best];
    while (m) {
      const d = low(m);
      m &= m - 1;
      const t = c.slice();
      t[best] = bit(d);
      rec(t);
      if (out.length >= limit) return;
    }
  };
  rec(base(p, []));
  return nodes > budget ? null : out;
}
export const countSolutions = (p: CrossSums, limit = 2) => solutions(p, limit)!.length;
