/**
 * Nonograms: shade cells so each row and column shows its clue, the lengths
 * of its runs of shaded cells, in order.
 *
 * Cell values: 0 unknown, 1 shaded, 2 crossed (known empty). The solver works
 * line by line and labels each step with the simplest way to see it.
 */
import type { Deduction, Technique } from '../kit';

export interface NonogramData {
  rows: number;
  cols: number;
  rowClues: number[][];
  colClues: number[][];
}
export type Nonogram = NonogramData;

export const TECHNIQUES: Technique[] = [
  { id: 'overlap', name: 'Overlap', tier: 1, summary: 'Slide a run as far left as it can go, then as far right. Cells it covers both times must be shaded.' },
  { id: 'done-line', name: 'Finished line', tier: 1, summary: 'Once a line has all its shaded cells, every other cell in it is empty.' },
  { id: 'edges', name: 'Push from the edges', tier: 2, summary: 'Use the shaded and crossed cells already there to slide each run as far as it can go both ways, then overlap again.' },
  { id: 'all-fits', name: 'Every fit', tier: 3, summary: 'Picture every way the runs can fit the line. A cell that is shaded in all of them, or empty in all of them, is decided.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Suppose a cell is shaded and follow the lines. If that breaks a clue, the cell is empty (and the other way round).' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

export function cluesOf(cells: ArrayLike<number>): number[] {
  const out: number[] = [];
  let run = 0;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === 1) run++;
    else if (run) { out.push(run); run = 0; }
  }
  if (run) out.push(run);
  return out;
}

export function lineIdx(p: Nonogram, k: number): number[] {
  if (k < p.rows) return Array.from({ length: p.cols }, (_, c) => k * p.cols + c);
  const c = k - p.rows;
  return Array.from({ length: p.rows }, (_, r) => r * p.cols + c);
}
export const clueOf = (p: Nonogram, k: number) => (k < p.rows ? p.rowClues[k] : p.colClues[k - p.rows]);

/** All arrangements: returns the cells that are shaded in every one (1) or empty in every one (2), or null if none fit. */
export function solveLine(clue: number[], line: ArrayLike<number>): Int8Array | null {
  const n = line.length, K = clue.length;
  const memo = new Int8Array((n + 2) * (K + 1)).fill(-1);
  const can = (pos: number, k: number): boolean => {
    if (pos > n) pos = n;
    const key = pos * (K + 1) + k;
    if (memo[key] >= 0) return memo[key] === 1;
    let ok = false;
    if (k === K) {
      ok = true;
      for (let i = pos; i < n; i++) if (line[i] === 1) { ok = false; break; }
    } else {
      if (pos < n && line[pos] !== 1 && can(pos + 1, k)) ok = true;
      if (!ok && fits(pos, k) && can(pos + clue[k] + 1, k + 1)) ok = true;
    }
    memo[key] = ok ? 1 : 0;
    return ok;
  };
  const fits = (pos: number, k: number) => {
    const e = pos + clue[k];
    if (e > n) return false;
    for (let i = pos; i < e; i++) if (line[i] === 2) return false;
    return e === n || line[e] !== 1;
  };
  if (!can(0, 0)) return null;
  const canFill = new Uint8Array(n), canEmpty = new Uint8Array(n);
  const seen = new Uint8Array((n + 2) * (K + 1));
  const walk = (pos: number, k: number) => {
    if (pos > n) pos = n;
    const key = pos * (K + 1) + k;
    if (seen[key]) return;
    seen[key] = 1;
    if (k === K) { for (let i = pos; i < n; i++) canEmpty[i] = 1; return; }
    if (pos < n && line[pos] !== 1 && can(pos + 1, k)) { canEmpty[pos] = 1; walk(pos + 1, k); }
    if (fits(pos, k) && can(pos + clue[k] + 1, k + 1)) {
      for (let i = pos; i < pos + clue[k]; i++) canFill[i] = 1;
      if (pos + clue[k] < n) canEmpty[pos + clue[k]] = 1;
      walk(pos + clue[k] + 1, k + 1);
    }
  };
  walk(0, 0);
  const out = new Int8Array(n);
  for (let i = 0; i < n; i++) out[i] = canFill[i] && !canEmpty[i] ? 1 : !canFill[i] && canEmpty[i] ? 2 : 0;
  return out;
}

/** Leftmost starts of each run consistent with the line, or null. */
function leftmost(clue: number[], line: ArrayLike<number>): number[] | null {
  const n = line.length, K = clue.length;
  const starts: number[] = [];
  const memo = new Map<number, boolean>();
  const go = (pos: number, k: number): boolean => {
    const key = pos * 64 + k;
    if (memo.has(key)) return memo.get(key)!;
    let ok = false;
    if (k === K) {
      ok = true;
      for (let i = pos; i < n; i++) if (line[i] === 1) { ok = false; break; }
    } else {
      for (let s = pos; s + clue[k] <= n; s++) {
        let bad = false;
        for (let i = s; i < s + clue[k]; i++) if (line[i] === 2) { bad = true; break; }
        if (!bad && (s + clue[k] === n || line[s + clue[k]] !== 1) && go(Math.min(n, s + clue[k] + 1), k + 1)) { starts[k] = s; ok = true; break; }
        if (line[s] === 1) break; // can't skip a shaded cell
      }
    }
    memo.set(key, ok);
    return ok;
  };
  return go(0, 0) ? starts.slice(0, K) : null;
}

/** The left/right sliding method: sound, weaker than every arrangement. */
export function slideLine(clue: number[], line: ArrayLike<number>): Int8Array | null {
  const n = line.length;
  const L = leftmost(clue, line);
  const rev = Array.from(line).reverse();
  const Rr = leftmost(clue.slice().reverse(), rev);
  if (!L || !Rr) return null;
  const K = clue.length;
  const R = clue.map((len, k) => n - Rr[K - 1 - k] - len);
  const out = new Int8Array(n);
  for (let k = 0; k < K; k++) for (let i = R[k]; i < L[k] + clue[k]; i++) out[i] = 1;
  for (let i = 0; i < n; i++) {
    if (out[i]) continue;
    let covered = false;
    for (let k = 0; k < K && !covered; k++) if (i >= L[k] && i < R[k] + clue[k]) covered = true;
    if (!covered) out[i] = 2;
  }
  return out;
}

type Found = { i: number; v: number; tier: number; technique: string; line: number };

/** What each line gives on its own, labelled with the easiest technique. */
function lineSteps(p: Nonogram, v: ArrayLike<number>, k: number): Found[] | null {
  const idx = lineIdx(p, k);
  const clue = clueOf(p, k);
  const line = idx.map((i) => v[i]);
  if (!line.some((x) => x === 0)) return [];
  const full = solveLine(clue, line);
  if (!full) return null;
  const out: Found[] = [];
  const sum = clue.reduce((a, b) => a + b, 0);
  const shaded = line.filter((x) => x === 1).length;
  const plain = slideLine(clue, new Array(line.length).fill(0));
  const slid = slideLine(clue, line);
  for (let j = 0; j < idx.length; j++) {
    if (line[j] || !full[j]) continue;
    let technique = 'all-fits';
    if (plain && plain[j] === full[j] && full[j] === 1) technique = 'overlap';
    else if (full[j] === 2 && (shaded === sum || sum === 0)) technique = 'done-line';
    else if (slid && slid[j] === full[j]) technique = 'edges';
    out.push({ i: idx[j], v: full[j], tier: TIER[technique], technique, line: k });
  }
  return out;
}

/** Repeat line solving until nothing changes. Returns false on a contradiction. */
function propagate(p: Nonogram, v: Uint8Array): boolean {
  const L = p.rows + p.cols;
  const dirty = new Uint8Array(L).fill(1);
  let any = true;
  while (any) {
    any = false;
    for (let k = 0; k < L; k++) {
      if (!dirty[k]) continue;
      dirty[k] = 0;
      const idx = lineIdx(p, k);
      const res = solveLine(clueOf(p, k), idx.map((i) => v[i]));
      if (!res) return false;
      for (let j = 0; j < idx.length; j++) {
        if (res[j] && !v[idx[j]]) {
          v[idx[j]] = res[j];
          const i = idx[j];
          const r = Math.floor(i / p.cols), c = i % p.cols;
          dirty[r] = 1; dirty[p.rows + c] = 1; any = true;
        }
      }
    }
  }
  return true;
}

function whatIf(p: Nonogram, v: ArrayLike<number>): Found | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i]) continue;
    for (const guess of [1, 2]) {
      const t = Uint8Array.from(v);
      t[i] = guess;
      if (!propagate(p, t)) return { i, v: 3 - guess, tier: 5, technique: 'what-if', line: Math.floor(i / p.cols) };
    }
  }
  return null;
}

/**
 * The easiest steps available now. Each deduction is one line's worth of
 * cells found the same way, so a hint points at a single row or column.
 */
export function deductions(p: Nonogram, v: ArrayLike<number>): Deduction[] {
  const all: Found[] = [];
  for (let k = 0; k < p.rows + p.cols; k++) {
    const s = lineSteps(p, v, k);
    if (s) all.push(...s);
  }
  if (all.length) {
    const best = Math.min(...all.map((f) => f.tier));
    const groups = new Map<string, Found[]>();
    for (const f of all) if (f.tier === best) {
      const key = `${f.line}:${f.technique}`;
      groups.set(key, [...(groups.get(key) ?? []), f]);
    }
    // Prefer lines that decide the most.
    return [...groups.values()].sort((a, b) => b.length - a.length).map((g) => ({
      technique: g[0].technique,
      set: g.map((f) => ({ i: f.i, v: f.v })),
      focus: lineIdx(p, g[0].line),
    }));
  }
  const w = whatIf(p, v);
  if (!w) return [];
  const r = Math.floor(w.i / p.cols), c = w.i % p.cols;
  return [{ technique: 'what-if', set: [{ i: w.i, v: w.v }], focus: [...lineIdx(p, r), ...lineIdx(p, p.rows + c)] }];
}

/** Solve from empty like a person would. tier 0 means it can't be done by reasoning (so not unique). */
export function grade(p: Nonogram): { tier: number; steps: number } {
  const v = new Uint8Array(p.rows * p.cols);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (v.every((x) => x)) return { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    // Apply every step at this level, like a solver sweeping the board.
    for (const d of ds) for (const s of d.set) if (!v[s.i]) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function fromImage(rows: number, cols: number, img: ArrayLike<number>): Nonogram {
  const rowClues = Array.from({ length: rows }, (_, r) => cluesOf(Array.from({ length: cols }, (_, c) => img[r * cols + c])));
  const colClues = Array.from({ length: cols }, (_, c) => cluesOf(Array.from({ length: rows }, (_, r) => img[r * cols + c])));
  return { rows, cols, rowClues, colClues };
}
