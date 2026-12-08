import { makeRng, shuffle } from '../../engine/rng';
import { blob } from '../pearls/generator';
import { countSolutions, grade, load, type CountryRoadData } from './engine';

export function generate(R: number, C: number, seed: number, maxTier: number, fill = 0.5, maxSeg = 5) {
  const rnd = makeRng(seed);
  const inside = blob(R - 1, C - 1, rnd, fill);
  if (!inside) return null;
  const blank = load({ rows: R, cols: C, region: new Array(R * C).fill(0), nums: [-1] });
  const face = (f: number) => (f < 0 ? 0 : inside[f]);
  const lines = blank.edgeCells.map(([a, b]) => (face(a) !== face(b) ? 1 : 2));
  // Walk the loop to get its cells in order.
  const first = lines.indexOf(1);
  const order: number[] = [];
  let v = blank.edgeVerts[first][0], e = first;
  for (let guard = 0; guard < R * C; guard++) {
    order.push(v);
    const [a, b] = blank.edgeVerts[e];
    v = a === v ? b : a;
    if (v === order[0]) break;
    e = blank.vertEdges[v].find((x) => x !== e && lines[x] === 1)!;
  }
  if (order.length < 8) return null;
  // Cut the loop into stretches; each stretch is the visited part of one region.
  const region = new Array(R * C).fill(-1);
  const off = Math.floor(rnd() * order.length);
  let k = 0, left = 0;
  for (let t = 0; t < order.length; t++) {
    if (left === 0) { left = 1 + Math.floor(rnd() * maxSeg); if (t) k++; }
    region[order[(t + off) % order.length]] = k;
    left--;
  }
  if (k < 2) return null;
  // The last stretch may be cut short; that is fine. Cells the loop skips join a neighbouring region in whole clumps.
  const seen = new Array(R * C).fill(false);
  const nb = (i: number) => {
    const r = Math.floor(i / C), c = i % C, o: number[] = [];
    if (r > 0) o.push(i - C); if (r < R - 1) o.push(i + C); if (c > 0) o.push(i - 1); if (c < C - 1) o.push(i + 1);
    return o;
  };
  for (let s = 0; s < R * C; s++) {
    if (region[s] >= 0 || seen[s]) continue;
    const clump = [s], st = [s];
    seen[s] = true;
    while (st.length) { const i = st.pop()!; for (const j of nb(i)) if (region[j] < 0 && !seen[j]) { seen[j] = true; clump.push(j); st.push(j); } }
    const touch = [...new Set(clump.flatMap(nb).filter((j) => region[j] >= 0).map((j) => region[j]))];
    if (!touch.length) return null;
    const g = touch[Math.floor(rnd() * touch.length)];
    for (const i of clump) region[i] = g;
  }
  const n = k + 1;
  const cnt = new Array(n).fill(0);
  for (const v2 of order) cnt[region[v2]]++;
  let nums = cnt.slice();
  const d = () => ({ rows: R, cols: C, region, nums } as CountryRoadData);
  const ok = () => { const p = load(d()); return countSolutions(p, 2, 20000) === 1 && grade(p, maxTier).tier > 0; };
  if (!ok()) return null;
  for (const i of shuffle([...Array(n).keys()], rnd)) {
    const was = nums[i];
    nums = nums.slice(); nums[i] = -1;
    if (!ok()) nums[i] = was;
  }
  const p = load(d());
  const g = grade(p, maxTier);
  if (!g.tier) return null;
  return { d: d(), sol: lines, tier: g.tier, steps: g.steps };
}
