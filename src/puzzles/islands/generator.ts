import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, IslandsData, LAND, load, SEA } from './engine';

/**
 * Start with all sea and break up every 2×2 pool by adding land, either
 * growing an island or starting a new one, while islands stay apart and the
 * sea stays connected. Then number each island at a random cell.
 */
export function generate(rows: number, cols: number, seed: number, maxIsland = 7) {
  const rnd = makeRng(seed);
  const N = rows * cols;
  const base = load({ rows, cols, clues: new Array(N).fill(0) });
  const isl = new Int32Array(N).fill(-1);
  const size: number[] = [];
  const seaConnected = () => {
    const start = isl.indexOf(-1);
    if (start < 0) return false;
    const seen = new Uint8Array(N);
    const st = [start];
    seen[start] = 1;
    let n = 0;
    while (st.length) { const i = st.pop()!; n++; for (const j of base.nb[i]) if (!seen[j] && isl[j] < 0) { seen[j] = 1; st.push(j); } }
    return n === isl.filter((x) => x < 0).length;
  };
  const pools = () => {
    const out: number[][] = [];
    for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) {
      const q = [r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1];
      if (q.every((i) => isl[i] < 0)) out.push(q);
    }
    return out;
  };
  for (let guard = 0; guard < N * 6; guard++) {
    const ps = pools();
    if (!ps.length) break;
    const q = ps[Math.floor(rnd() * ps.length)];
    let placed = false;
    for (const i of shuffle(q.slice(), rnd)) {
      const near = new Set(base.nb[i].map((j) => isl[j]).filter((x) => x >= 0));
      if (near.size > 1) continue;
      const k = near.size ? [...near][0] : size.length;
      if (near.size && size[k] >= maxIsland) continue;
      isl[i] = k;
      if (!seaConnected()) { isl[i] = -1; continue; }
      if (!near.size) size.push(1); else size[k]++;
      placed = true;
      break;
    }
    if (!placed) return null;
  }
  if (pools().length) return null;
  // Occasionally grow islands a little more for variety.
  for (let k = 0; k < size.length; k++) {
    const grow = Math.floor(rnd() * 3);
    for (let g = 0; g < grow && size[k] < maxIsland; g++) {
      const edge = shuffle(Array.from({ length: N }, (_, i) => i).filter((i) => isl[i] < 0 && base.nb[i].some((j) => isl[j] === k) && !base.nb[i].some((j) => isl[j] >= 0 && isl[j] !== k)), rnd);
      if (!edge.length) break;
      isl[edge[0]] = k;
      if (!seaConnected()) { isl[edge[0]] = -1; break; }
      size[k]++;
    }
  }
  const clues = new Array(N).fill(0);
  for (let k = 0; k < size.length; k++) {
    const cells = Array.from({ length: N }, (_, i) => i).filter((i) => isl[i] === k);
    clues[cells[Math.floor(rnd() * cells.length)]] = cells.length;
  }
  const d: IslandsData = { rows, cols, clues };
  const p = load(d);
  if (countSolutions(p) !== 1) return null;
  const g = grade(p);
  if (!g.tier) return null;
  return { d, sol: Array.from(isl, (x) => (x >= 0 ? LAND : SEA)), tier: g.tier, steps: g.steps };
}
