import { makeRng } from '../../engine/rng';
import { CrossSumsData, grade, load, solutions } from './engine';

/** A symmetric block pattern where every white cell sits in an across and a down run of 2+. */
export function layout(rows: number, cols: number, rnd: () => number, black = 0.3): number[] | null {
  const white = new Array(rows * cols).fill(0);
  for (let r = 1; r < rows; r++) for (let c = 1; c < cols; c++) {
    const sr = rows - r, sc = cols - c; // 180° partner inside the interior
    if (r * cols + c > sr * cols + sc) continue;
    const w = rnd() >= black ? 1 : 0;
    white[r * cols + c] = w;
    white[sr * cols + sc] = w;
  }
  const runLen = (i: number, dr: number, dc: number) => {
    let n = 1, r = Math.floor(i / cols) + dr, c = (i % cols) + dc;
    while (r < rows && c < cols && r > 0 && c > 0 && white[r * cols + c]) { n++; r += dr; c += dc; }
    r = Math.floor(i / cols) - dr; c = (i % cols) - dc;
    while (r > 0 && c > 0 && white[r * cols + c]) { n++; r -= dr; c -= dc; }
    return n;
  };
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < white.length; i++) {
      if (!white[i]) continue;
      if (runLen(i, 0, 1) < 2 || runLen(i, 1, 0) < 2) {
        const r = Math.floor(i / cols), c = i % cols;
        white[i] = 0;
        white[(rows - r) * cols + (cols - c)] = 0;
        changed = true;
      }
    }
  }
  const cells = white.map((w, i) => (w ? i : -1)).filter((i) => i >= 0);
  if (cells.length < (rows - 1) * (cols - 1) * 0.4) return null;
  // All white cells connected.
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length) {
    const i = stack.pop()!;
    for (const j of [i - 1, i + 1, i - cols, i + cols]) if (j >= 0 && j < white.length && white[j] && !seen.has(j) && (Math.abs((j % cols) - (i % cols)) <= 1)) { seen.add(j); stack.push(j); }
  }
  return seen.size === cells.length ? white : null;
}

function cluesFor(rows: number, cols: number, white: number[], digits: number[]): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 0; i < white.length; i++) {
    if (white[i]) continue;
    const r = Math.floor(i / cols), c = i % cols;
    let down = 0, across = 0;
    for (let k = c + 1; k < cols && white[r * cols + k]; k++) across += digits[r * cols + k];
    for (let k = r + 1; k < rows && white[k * cols + c]; k++) down += digits[k * cols + c];
    if (down || across) out.push([i, down, across]);
  }
  return out;
}

/** Digits in random order, leaning toward 1, 2, 8 and 9: sums made from them have fewer ways to add up. */
function leaning(rnd: () => number, pull = 0.9): number[] {
  const ds = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({ d, k: rnd() * (1 + Math.abs(d - 5) * pull) }));
  return ds.sort((a, b) => b.k - a.k).map((x) => x.d);
}

/** Break any run longer than maxRun with a symmetric block, then re-tidy. */
function shorten(rows: number, cols: number, white: number[], maxRun: number) {
  for (let pass = 0; pass < 20; pass++) {
    let changed = false;
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      for (let i = 0; i < white.length; i++) {
        const r = Math.floor(i / cols), c = i % cols;
        if (!white[i] || (dr === 0 ? c > 0 && white[i - 1] : r > 0 && white[i - cols])) continue;
        let n = 0;
        while (r + dr * n < rows && c + dc * n < cols && white[(r + dr * n) * cols + c + dc * n]) n++;
        if (n > maxRun) {
          const k = 2 + Math.floor((n - 4) / 2);
          const rr = r + dr * k, cc = c + dc * k;
          white[rr * cols + cc] = 0;
          white[(rows - rr) * cols + (cols - cc)] = 0;
          changed = true;
        }
      }
    }
    if (!changed) return;
  }
}

export const stats: Record<string, number> = {};
const bump = (k: string) => (stats[k] = (stats[k] ?? 0) + 1);
export function generate(rows: number, cols: number, seed: number, black = 0.2, maxRun = 6) {
  const rnd = makeRng(seed);
  let white = layout(rows, cols, rnd, black);
  if (!white) return null;
  shorten(rows, cols, white, maxRun);
  white = layout2(rows, cols, white);
  if (!white) bump("layout2");
  if (!white) return null;
  const W = white;
  const order = W.map((w, i) => (w ? i : -1)).filter((i) => i >= 0);
  const peers = (i: number) => {
    const out: number[] = [];
    const r = Math.floor(i / cols), c = i % cols;
    for (let k = c - 1; k > 0 && W[r * cols + k]; k--) out.push(r * cols + k);
    for (let k = c + 1; k < cols && W[r * cols + k]; k++) out.push(r * cols + k);
    for (let k = r - 1; k > 0 && W[k * cols + c]; k--) out.push(k * cols + c);
    for (let k = r + 1; k < rows && W[k * cols + c]; k++) out.push(k * cols + c);
    return out;
  };
  const P = new Map(order.map((i) => [i, peers(i)]));
  const digits = new Array(rows * cols).fill(0);
  const fill = (cells: number[], pull = 0.9) => {
    let budget = 20000;
    const rec = (k: number): boolean => {
      if (k === cells.length) return true;
      if (budget-- < 0) return false;
      for (const d of leaning(rnd, pull)) {
        if (P.get(cells[k])!.some((j) => digits[j] === d)) continue;
        digits[cells[k]] = d;
        if (rec(k + 1)) return true;
        digits[cells[k]] = 0;
      }
      return false;
    };
    return rec(0);
  };
  if (!fill(order)) { bump("fill"); return null; }
  for (let attempt = 0; attempt < 60; attempt++) {
    const d: CrossSumsData = { rows, cols, white: W, clues: cluesFor(rows, cols, W, digits) };
    const p = load(d);
    const sols = solutions(p, 2);
    if (sols.length === 1) {
      const g = grade(p);
      if (!g.tier) { bump("grade0"); return null; }
      return { d, sol: digits.slice(), tier: g.tier, steps: g.steps };
    }
    if (sols.length === 0) { bump("nosol"); return null; }
    // Re-roll the cells where two answers disagree, plus a neighbour or two.
    const alt = sols.find((s) => order.some((i) => s[i] !== digits[i]))!;
    const diff = order.filter((i) => alt[i] !== digits[i]);
    const redo = new Set(diff);
    for (const i of diff) if (rnd() < 0.5) { const ps = P.get(i)!; redo.add(ps[Math.floor(rnd() * ps.length)]); }
    const cells = [...redo];
    const saved = cells.map((i) => digits[i]);
    for (const i of cells) digits[i] = 0;
    if (!fill(cells, 2 + attempt)) cells.forEach((i, k) => (digits[i] = saved[k]));
  }
  bump("repair"); return null;
}

/** Re-apply the run-length tidy after shortening. */
function layout2(rows: number, cols: number, white: number[]): number[] | null {
  const runLen = (i: number, dr: number, dc: number) => {
    let n = 1, r = Math.floor(i / cols) + dr, c = (i % cols) + dc;
    while (r < rows && c < cols && white[r * cols + c]) { n++; r += dr; c += dc; }
    r = Math.floor(i / cols) - dr; c = (i % cols) - dc;
    while (r > 0 && c > 0 && white[r * cols + c]) { n++; r -= dr; c -= dc; }
    return n;
  };
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < white.length; i++) {
      if (!white[i]) continue;
      if (runLen(i, 0, 1) < 2 || runLen(i, 1, 0) < 2) {
        const r = Math.floor(i / cols), c = i % cols;
        white[i] = 0;
        white[(rows - r) * cols + (cols - c)] = 0;
        changed = true;
      }
    }
  }
  const cells = white.map((w, i) => (w ? i : -1)).filter((i) => i >= 0);
  if (cells.length < (rows - 1) * (cols - 1) * 0.4) return null;
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length) {
    const i = stack.pop()!;
    for (const j of [i - 1, i + 1, i - cols, i + cols]) if (j >= 0 && j < white.length && white[j] && !seen.has(j) && Math.abs((j % cols) - (i % cols)) <= 1) { seen.add(j); stack.push(j); }
  }
  return seen.size === cells.length ? white : null;
}
