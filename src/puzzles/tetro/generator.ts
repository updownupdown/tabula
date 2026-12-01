import { makeRng, shuffle } from '../../engine/rng';
import { grade, load, solutions, TetroData } from './engine';

/** A random split of the grid into connected regions of lo..hi cells. */
function partition(R: number, C: number, rnd: () => number, lo: number, hi: number, nb: (i: number) => number[]): number[] | null {
  const n = R * C, region = new Array(n).fill(-1);
  let g = 0;
  for (const s of shuffle(Array.from({ length: n }, (_, i) => i), rnd)) {
    if (region[s] >= 0) continue;
    const t = lo + Math.floor(rnd() * (hi - lo + 1));
    const cells = [s];
    region[s] = g;
    while (cells.length < t) {
      const f = cells.flatMap(nb).filter((j) => region[j] < 0);
      if (!f.length) break;
      const j = f[Math.floor(rnd() * f.length)];
      region[j] = g;
      cells.push(j);
    }
    g++;
  }
  // Fold regions too small for a tetromino into a neighbour.
  for (let h = 0; h < g; h++) {
    const cs = region.map((x, i) => (x === h ? i : -1)).filter((i) => i >= 0);
    if (!cs.length || cs.length >= 4) continue;
    const o = cs.flatMap(nb).map((j) => region[j]).filter((x) => x !== h);
    if (!o.length) return null;
    const to = o[Math.floor(rnd() * o.length)];
    for (const i of cs) region[i] = to;
  }
  const ids = [...new Set(region)];
  return region.map((x) => ids.indexOf(x));
}

/**
 * Start from random small regions and nudge single cells across borders,
 * keeping a nudge when it leaves no more answers than before, until exactly
 * one answer is left.
 */
export function generate(R: number, C: number, seed: number, maxTier = 5, iters = 4000) {
  const rnd = makeRng(seed);
  const n = R * C;
  const nb = (i: number) => {
    const r = Math.floor(i / C), c = i % C;
    return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < R && b < C).map(([a, b]) => a * C + b);
  };
  let region: number[] | null = null;
  for (let k = 0; k < 20 && !region; k++) region = partition(R, C, rnd, 4, 7, nb);
  if (!region) return null;
  const reg = region;
  const size = (g: number) => reg.reduce((s, x) => s + (x === g ? 1 : 0), 0);
  const joined = (g: number) => {
    const cs = reg.map((x, i) => (x === g ? i : -1)).filter((i) => i >= 0);
    if (!cs.length) return false;
    const seen = new Set([cs[0]]), st = [cs[0]];
    while (st.length) for (const j of nb(st.pop()!)) if (reg[j] === g && !seen.has(j)) { seen.add(j); st.push(j); }
    return seen.size === cs.length;
  };
  const score = () => { const k = solutions(load({ rows: R, cols: C, region: reg }), 12).length; return k === 0 ? 20 : k; };
  let cur = score();
  for (let it = 0; it < iters && cur !== 1; it++) {
    const i = Math.floor(rnd() * n);
    const o = nb(i).filter((j) => reg[j] !== reg[i]);
    if (!o.length) continue;
    const from = reg[i], to = reg[o[Math.floor(rnd() * o.length)]];
    if (size(from) <= 4 || size(to) >= 8) continue;
    reg[i] = to;
    if (!joined(from)) { reg[i] = from; continue; }
    const s = score();
    if (s <= cur || rnd() < 0.05) cur = s; else reg[i] = from;
  }
  if (cur !== 1) return null;
  const d: TetroData = { rows: R, cols: C, region: reg };
  const p = load(d);
  const sol = solutions(p, 1)[0];
  const g = grade(p);
  if (!g.tier || g.tier > maxTier) return null;
  return { d, sol: Array.from(sol), tier: g.tier, steps: g.steps };
}
