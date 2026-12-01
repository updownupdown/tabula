import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, load, LoopData } from './engine';

/**
 * Grow a blob of cells with no holes; its outline is one loop. Number every
 * cell, then take numbers away while the answer stays unique.
 */
export function generate(rows: number, cols: number, seed: number, opts: { fill?: number; maxTier?: number; keep?: number } = {}) {
  const rnd = makeRng(seed);
  const N = rows * cols;
  const inside = new Uint8Array(N);
  const at = (r: number, c: number) => (r < 0 || c < 0 || r >= rows || c >= cols ? 0 : inside[r * cols + c]);
  const start = Math.floor(rnd() * N);
  inside[start] = 1;
  let size = 1;
  const target = Math.floor(N * (opts.fill ?? 0.55));

  const outsideConnected = () => {
    // Outside cells must all reach the border.
    const seen = new Uint8Array(N);
    const stack: number[] = [];
    for (let i = 0; i < N; i++) {
      const r = Math.floor(i / cols), c = i % cols;
      if (!inside[i] && (r === 0 || c === 0 || r === rows - 1 || c === cols - 1)) { seen[i] = 1; stack.push(i); }
    }
    while (stack.length) {
      const i = stack.pop()!;
      const r = Math.floor(i / cols), c = i % cols;
      for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const rr = r + dr, cc = c + dc;
        if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
        const j = rr * cols + cc;
        if (!inside[j] && !seen[j]) { seen[j] = 1; stack.push(j); }
      }
    }
    for (let i = 0; i < N; i++) if (!inside[i] && !seen[i]) return false;
    return true;
  };
  const pinch = (r: number, c: number) => {
    // No dot where the loop would touch itself (a checkerboard 2×2).
    for (const [dr, dc] of [[-1, -1], [-1, 0], [0, -1], [0, 0]]) {
      const a = at(r + dr, c + dc), b = at(r + dr, c + dc + 1), x = at(r + dr + 1, c + dc), y = at(r + dr + 1, c + dc + 1);
      if (a === y && b === x && a !== b) return true;
    }
    return false;
  };

  for (let tries = 0; size < target && tries < N * 40; tries++) {
    const i = Math.floor(rnd() * N);
    if (inside[i]) continue;
    const r = Math.floor(i / cols), c = i % cols;
    if (!(at(r - 1, c) || at(r + 1, c) || at(r, c - 1) || at(r, c + 1))) continue;
    inside[i] = 1;
    if (pinch(r, c) || !outsideConnected()) { inside[i] = 0; continue; }
    size++;
  }
  if (size < target * 0.8) return null;

  const all: number[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const me = at(r, c);
    all.push([at(r - 1, c), at(r + 1, c), at(r, c - 1), at(r, c + 1)].filter((x) => x !== me).length);
  }
  const p0 = load({ rows, cols, clues: all });
  const sol = new Array(p0.nE).fill(0);
  for (let e = 0; e < p0.nE; e++) {
    const [a, b] = p0.edgeCells[e];
    const ia = a < 0 ? 0 : inside[a], ib = b < 0 ? 0 : inside[b];
    if (ia !== ib) sol[e] = 1;
  }
  const clues = all.slice();
  const maxTier = opts.maxTier ?? 5;
  for (const k of shuffle(Array.from({ length: N }, (_, i) => i), rnd)) {
    const keep = clues[k];
    clues[k] = -1;
    const p = load({ rows, cols, clues });
    let ok = countSolutions(p, 2, 20000) === 1;
    if (ok && maxTier < 5) { const t = grade(p).tier; ok = t > 0 && t <= maxTier; }
    if (!ok) clues[k] = keep;
  }
  const d: LoopData = { rows, cols, clues };
  const g = grade(load(d));
  if (!g.tier) return null;
  return { d, sol, tier: g.tier, steps: g.steps };
}
