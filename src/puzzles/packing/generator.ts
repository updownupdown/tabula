import { makeRng, shuffle } from '../../engine/rng';
import { grade, load, solve, type PackingData } from './engine';
import { LIES } from './shapes';

/** Fill a tray at random with different pieces, then keep it if it fills only one way. */
export function generate(rows: number, cols: number, count: number, seed: number, maxTier = 4) {
  const rng = makeRng(seed), N = rows * cols;
  const g = new Uint8Array(N), blocks = shuffle([...Array(N).keys()], rng).slice(0, N - 5 * count).sort((a, b) => a - b);
  for (const i of blocks) g[i] = 99;
  const order = shuffle(Array.from({ length: 12 }, (_, k) => k + 1), rng), used = new Set<number>();
  let nodes = 0;
  const fill = (): boolean => {
    if (++nodes > 3000) return false;
    const at = g.indexOf(0);
    if (at < 0) return true;
    for (const pc of shuffle(order.slice(), rng)) {
      if (used.has(pc)) continue;
      for (const lie of shuffle(LIES[pc - 1].slice(), rng)) {
        const r0 = Math.floor(at / cols), c0 = (at % cols) - lie[0][1], cells: number[] = [];
        for (const [a, b] of lie) { const r = r0 + a, c = c0 + b; if (r >= rows || c < 0 || c >= cols || g[r * cols + c]) break; cells.push(r * cols + c); }
        if (cells.length < 5) continue;
        for (const i of cells) g[i] = pc;
        used.add(pc);
        if (fill()) return true;
        used.delete(pc);
        for (const i of cells) g[i] = 0;
      }
    }
    return false;
  };
  if (!fill()) return null;
  const d: PackingData = { rows, cols, blocks, pieces: [...used].sort((a, b) => a - b) };
  const p = load(d);
  const s = solve(p);
  if (s.count !== 1) return null;
  const q = grade(p, maxTier);
  return q.tier ? { d, sol: s.first!, tier: q.tier, steps: q.steps, hard: q.hard } : null;
}
