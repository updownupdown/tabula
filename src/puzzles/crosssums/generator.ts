import { makeRng } from '../../engine/rng';
import { CrossSumsData, grade, load, solutions } from './engine';

/**
 * Block pattern: row 0 and column 0 are blocks (they hold the first clues).
 * The interior is symmetric under a half turn, every run is 2 to maxRun long,
 * and all white cells connect.
 */
export function layout(rows: number, cols: number, rnd: () => number, maxRun: number, sprinkle = 0.12): number[] | null {
  const white = new Array(rows * cols).fill(0);
  for (let r = 1; r < rows; r++) for (let c = 1; c < cols; c++) white[r * cols + c] = 1;
  const set = (r: number, c: number, v: number) => { white[r * cols + c] = v; white[(rows - r) * cols + (cols - c)] = v; };
  for (let r = 1; r < rows; r++) for (let c = 1; c < cols; c++) if (rnd() < sprinkle) set(r, c, 0);

  const runs = () => {
    const out: [number, number][][] = [];
    for (let r = 1; r < rows; r++) {
      let cur: [number, number][] = [];
      for (let c = 1; c <= cols; c++) {
        if (c < cols && white[r * cols + c]) cur.push([r, c]);
        else { if (cur.length) out.push(cur); cur = []; }
      }
    }
    for (let c = 1; c < cols; c++) {
      let cur: [number, number][] = [];
      for (let r = 1; r <= rows; r++) {
        if (r < rows && white[r * cols + c]) cur.push([r, c]);
        else { if (cur.length) out.push(cur); cur = []; }
      }
    }
    return out;
  };

  const component = (start: number) => {
    const seen = new Set([start]);
    const stack = [start];
    while (stack.length) {
      const i = stack.pop()!;
      const c = i % cols;
      for (const j of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, i - cols, i + cols]) if (j >= 0 && j < white.length && white[j] && !seen.has(j)) { seen.add(j); stack.push(j); }
    }
    return seen;
  };
  for (let round = 0; round < 6; round++) {
    for (let guard = 0; guard < 400; guard++) {
      const all = runs();
      const short = all.find((x) => x.length === 1);
      if (short) { set(short[0][0], short[0][1], 0); continue; }
      const long = all.filter((x) => x.length > maxRun);
      if (!long.length) break;
      const run = long[Math.floor(rnd() * long.length)];
      // Split leaving pieces of 2+ on both sides.
      const n = run.length;
      const k = 2 + Math.floor(rnd() * Math.max(1, n - 4));
      const [r, c] = run[Math.min(n - 3, k)];
      set(r, c, 0);
    }
    if (runs().some((x) => x.length === 1 || x.length > maxRun)) return null;
    const cells = white.map((w, i) => (w ? i : -1)).filter((i) => i >= 0);
    if (cells.length < (rows - 1) * (cols - 1) * 0.4) return null;
    // Keep the largest connected area; block off any islands.
    let best = new Set<number>();
    const done = new Set<number>();
    for (const i of cells) {
      if (done.has(i)) continue;
      const comp = component(i);
      comp.forEach((x) => done.add(x));
      if (comp.size > best.size) best = comp;
    }
    if (best.size === cells.length) return white;
    for (const i of cells) if (!best.has(i)) white[i] = 0;
    // Symmetry: a cell whose partner was blocked goes too.
    for (const i of cells) {
      const r = Math.floor(i / cols), c = i % cols;
      if (!white[(rows - r) * cols + (cols - c)]) white[i] = 0;
    }
  }
  return null;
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

/** Digits in random order, leaning toward the extremes: sums made from them have fewer ways to add up. */
function leaning(rnd: () => number, pull: number): number[] {
  const ds = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({ d, k: rnd() * (1 + Math.abs(d - 5) * pull) }));
  return ds.sort((a, b) => b.k - a.k).map((x) => x.d);
}

/**
 * Fill the pattern with digits, then repair: while a second answer exists,
 * re-roll the cells where it differs from ours. Keep it only if unique and
 * solvable by reasoning.
 */
export function generate(rows: number, cols: number, seed: number, maxRun = 5, pull = 0.9) {
  const rnd = makeRng(seed);
  const W = layout(rows, cols, rnd, maxRun);
  if (!W) return null;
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
  const deadline = Date.now() + 4000;
  const fill = (cells: number[], pl: number) => {
    let budget = 20000;
    const rec = (k: number): boolean => {
      if (k === cells.length) return true;
      if (budget-- < 0 || Date.now() > deadline) return false;
      for (const d of leaning(rnd, pl)) {
        if (P.get(cells[k])!.some((j) => digits[j] === d)) continue;
        digits[cells[k]] = d;
        if (rec(k + 1)) return true;
        digits[cells[k]] = 0;
      }
      return false;
    };
    return rec(0);
  };
  if (!fill(order, pull)) return null;
  for (let attempt = 0; attempt < 80 && Date.now() < deadline; attempt++) {
    const d: CrossSumsData = { rows, cols, white: W, clues: cluesFor(rows, cols, W, digits) };
    const p = load(d);
    const sols = solutions(p, 2, 4000);
    if (!sols || !sols.length) return null;
    if (sols.length === 1) {
      const g = grade(p, deadline);
      if (!g.tier) return null;
      return { d, sol: digits.slice(), tier: g.tier, steps: g.steps };
    }
    const alt = sols.find((s) => order.some((i) => s[i] !== digits[i]))!;
    const diff = order.filter((i) => alt[i] !== digits[i]);
    const redo = new Set(diff);
    for (const i of diff) if (rnd() < 0.5) { const ps = P.get(i)!; redo.add(ps[Math.floor(rnd() * ps.length)]); }
    const cells = [...redo];
    const saved = cells.map((i) => digits[i]);
    for (const i of cells) digits[i] = 0;
    if (!fill(cells, pull + 1 + attempt * 0.5)) cells.forEach((i, k) => (digits[i] = saved[k]));
  }
  return null;
}
