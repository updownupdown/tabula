/**
 * Colour nonograms: like Nonograms, but each run has a colour. Runs of the
 * same colour need at least one empty cell between them; runs of different
 * colours may touch.
 *
 * Cell values: 0 unknown, 1..C a colour, X (9) known empty.
 */
import type { Deduction, Technique } from '../kit';

export const X = 9;
export type Run = [number, number]; // [length, colour]
export interface ColourNonoData {
  rows: number;
  cols: number;
  colours: number;
  /** Which palette the picture is painted in. */
  pal: number;
  rowClues: Run[][];
  colClues: Run[][];
}
export type ColourNono = ColourNonoData;

export const TECHNIQUES: Technique[] = [
  { id: 'overlap', name: 'Overlap', tier: 1, summary: 'Slide the runs as far one way as they go, then the other. Cells a run covers both times are its colour. Remember that runs of different colours can touch, so they pack tighter.' },
  { id: 'done-line', name: 'Finished line', tier: 1, summary: 'Once a line has all its coloured cells, every other cell in it is empty.' },
  { id: 'all-fits', name: 'Every fit', tier: 3, summary: 'Picture every way the runs can fit the line around the cells you know. A cell that is the same in all of them is decided.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Suppose a cell is one colour and follow the lines. If that breaks a clue, it isn’t that colour.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

export function cluesOf(cells: ArrayLike<number>): Run[] {
  const out: Run[] = [];
  let run = 0, col = 0;
  for (let i = 0; i <= cells.length; i++) {
    const v = i < cells.length && cells[i] !== X ? cells[i] : 0;
    if (v === col && v) { run++; continue; }
    if (col) out.push([run, col]);
    col = v; run = v ? 1 : 0;
  }
  return out;
}

export function lineIdx(p: ColourNono, k: number): number[] {
  if (k < p.rows) return Array.from({ length: p.cols }, (_, c) => k * p.cols + c);
  const c = k - p.rows;
  return Array.from({ length: p.rows }, (_, r) => r * p.cols + c);
}
export const clueOf = (p: ColourNono, k: number) => (k < p.rows ? p.rowClues[k] : p.colClues[k - p.rows]);

const maskOf = (v: number, C: number) => (v === 0 ? (1 << (C + 1)) - 1 : v === X ? 1 : 1 << v);

/**
 * Every arrangement of the runs that fits the known cells. Returns, for each
 * cell, its value if it's the same in all of them (a colour, or X), 0 if not
 * decided, or null when nothing fits.
 */
export function solveLine(clue: Run[], line: ArrayLike<number>, C: number): Int8Array | null {
  const n = line.length, K = clue.length;
  const allow = Array.from(line, (v) => maskOf(v, C));
  const memo = new Int8Array((n + 2) * (K + 1)).fill(-1);
  const fits = (pos: number, k: number) => {
    const e = pos + clue[k][0], b = 1 << clue[k][1];
    if (e > n) return false;
    for (let i = pos; i < e; i++) if (!(allow[i] & b)) return false;
    return true;
  };
  /** After run k ends at e: where the next run may start (same colour needs a gap). */
  const after = (e: number, k: number): number => {
    if (k + 1 < K && clue[k + 1][1] === clue[k][1]) return e < n && allow[e] & 1 ? e + 1 : -1;
    return e;
  };
  const can = (pos: number, k: number): boolean => {
    const key = pos * (K + 1) + k;
    if (memo[key] >= 0) return memo[key] === 1;
    let ok = false;
    if (k === K) {
      ok = true;
      for (let i = pos; i < n; i++) if (!(allow[i] & 1)) { ok = false; break; }
    } else {
      if (pos < n && allow[pos] & 1 && can(pos + 1, k)) ok = true;
      if (!ok && fits(pos, k)) { const a = after(pos + clue[k][0], k); if (a >= 0 && can(a, k + 1)) ok = true; }
    }
    memo[key] = ok ? 1 : 0;
    return ok;
  };
  if (!can(0, 0)) return null;
  const may = new Uint16Array(n);
  const seen = new Uint8Array((n + 2) * (K + 1));
  const walk = (pos: number, k: number) => {
    const key = pos * (K + 1) + k;
    if (seen[key]) return;
    seen[key] = 1;
    if (k === K) { for (let i = pos; i < n; i++) may[i] |= 1; return; }
    if (pos < n && allow[pos] & 1 && can(pos + 1, k)) { may[pos] |= 1; walk(pos + 1, k); }
    if (fits(pos, k)) {
      const e = pos + clue[k][0], a = after(e, k);
      if (a >= 0 && can(a, k + 1)) {
        for (let i = pos; i < e; i++) may[i] |= 1 << clue[k][1];
        if (a === e + 1) may[e] |= 1;
        walk(a, k + 1);
      }
    }
  };
  walk(0, 0);
  const out = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const m = may[i];
    if (m && !(m & (m - 1))) out[i] = m === 1 ? X : Math.log2(m);
  }
  return out;
}

type Found = { i: number; v: number; tier: number; technique: string; line: number };

function lineSteps(p: ColourNono, v: ArrayLike<number>, k: number): Found[] | null {
  const idx = lineIdx(p, k);
  const clue = clueOf(p, k);
  const line = idx.map((i) => v[i]);
  if (!line.some((x) => x === 0)) return [];
  const full = solveLine(clue, line, p.colours);
  if (!full) return null;
  const plain = solveLine(clue, new Array(line.length).fill(0), p.colours);
  const need = clue.reduce((a, r) => a + r[0], 0);
  const have = line.filter((x) => x && x !== X).length;
  const out: Found[] = [];
  for (let j = 0; j < idx.length; j++) {
    if (line[j] || !full[j]) continue;
    let technique = 'all-fits';
    if (plain && plain[j] === full[j] && full[j] !== X) technique = 'overlap';
    else if (full[j] === X && have === need) technique = 'done-line';
    out.push({ i: idx[j], v: full[j], tier: TIER[technique], technique, line: k });
  }
  return out;
}

function propagate(p: ColourNono, v: Uint8Array): boolean {
  const L = p.rows + p.cols;
  const dirty = new Uint8Array(L).fill(1);
  let any = true;
  while (any) {
    any = false;
    for (let k = 0; k < L; k++) {
      if (!dirty[k]) continue;
      dirty[k] = 0;
      const idx = lineIdx(p, k);
      const res = solveLine(clueOf(p, k), idx.map((i) => v[i]), p.colours);
      if (!res) return false;
      for (let j = 0; j < idx.length; j++) {
        if (res[j] && !v[idx[j]]) {
          v[idx[j]] = res[j];
          const i = idx[j];
          dirty[Math.floor(i / p.cols)] = 1; dirty[p.rows + (i % p.cols)] = 1; any = true;
        }
      }
    }
  }
  return true;
}

function whatIf(p: ColourNono, v: ArrayLike<number>): Found | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i]) continue;
    const options = [X, ...Array.from({ length: p.colours }, (_, k) => k + 1)];
    const alive = options.filter((g) => { const t = Uint8Array.from(v); t[i] = g; return propagate(p, t); });
    if (alive.length === 1) return { i, v: alive[0], tier: 5, technique: 'what-if', line: Math.floor(i / p.cols) };
  }
  return null;
}

export function deductions(p: ColourNono, v: ArrayLike<number>): Deduction[] {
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

export function grade(p: ColourNono): { tier: number; steps: number } {
  const v = new Uint8Array(p.rows * p.cols);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 3000; guard++) {
    if (v.every((x) => x)) return { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function fromImage(rows: number, cols: number, colours: number, pal: number, img: ArrayLike<number>): ColourNono {
  const rowClues = Array.from({ length: rows }, (_, r) => cluesOf(Array.from({ length: cols }, (_, c) => img[r * cols + c])));
  const colClues = Array.from({ length: cols }, (_, c) => cluesOf(Array.from({ length: rows }, (_, r) => img[r * cols + c])));
  return { rows, cols, colours, pal, rowClues, colClues };
}
