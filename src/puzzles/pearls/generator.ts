import { makeRng, shuffle } from '../../engine/rng';
import { BLACK, countSolutions, grade, load, PearlsData, WHITE } from './engine';

/** A random loop: the outline of a blob of cells with no holes. Returns the inside mask. */
export function blob(rows: number, cols: number, rnd: () => number, fill: number): Uint8Array | null {
  const opts = { fill };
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
    const touching = at(r - 1, c) + at(r + 1, c) + at(r, c - 1) + at(r, c + 1);
    if (!touching) continue;
    // Grow in thin, branching arms: the outline then twists and turns a lot.
    if (touching > 1 && rnd() < 0.85) continue;
    inside[i] = 1;
    if (pinch(r, c) || !outsideConnected()) { inside[i] = 0; continue; }
    size++;
  }
  if (size < target * 0.8) return null;

  return inside;
}

/**
 * A thin random tree of rooms and corridors on an odd-sized cell grid. Its
 * outline is a loop that visits almost every dot and turns often.
 */
function maze(n: number, rnd: () => number, fill: number): Uint8Array {
  const m = (n + 1) / 2, inside = new Uint8Array(n * n);
  const want = Math.max(2, Math.round(m * m * fill));
  const start = Math.floor(rnd() * m) * 2 * n + Math.floor(rnd() * m) * 2;
  inside[start] = 1;
  const rooms = [start];
  for (let tries = 0; rooms.length < want && tries < 5000; tries++) {
    const from = rooms[Math.floor(rnd() * rooms.length)];
    const r = Math.floor(from / n), c = from % n;
    const [dr, dc] = [[0, 2], [2, 0], [0, -2], [-2, 0]][Math.floor(rnd() * 4)];
    const rr = r + dr, cc = c + dc;
    if (rr < 0 || cc < 0 || rr >= n || cc >= n || inside[rr * n + cc]) continue;
    inside[rr * n + cc] = 1;
    inside[(r + dr / 2) * n + c + dc / 2] = 1;
    rooms.push(rr * n + cc);
  }
  return inside;
}

/**
 * Draw a loop through the dots, put a pearl on every dot where one fits, then
 * take pearls away while the answer stays unique and easy enough.
 */
export function generate(size: number, seed: number, opts: { fill?: number; maxTier?: number; maze?: boolean } = {}) {
  const rnd = makeRng(seed);
  const R = size - 1, C = size - 1;
  const inside = size % 2 === 0 && (opts.maze ?? true) ? maze(R, rnd, opts.fill ?? 0.85) : blob(R, C, rnd, opts.fill ?? 0.5);
  if (!inside) return null;
  const p0 = load({ size, pearls: new Array(size * size).fill(0) });
  const sol = new Array(p0.nE).fill(0);
  for (let e = 0; e < p0.nE; e++) {
    const [a, b] = p0.edgeCells[e];
    if ((a < 0 ? 0 : inside[a]) !== (b < 0 ? 0 : inside[b])) sol[e] = 1;
  }
  const on = (e: number) => e >= 0 && sol[e] === 1;
  const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
  const pearls = new Array(size * size).fill(0);
  const straight = (v: number) => { const d = p0.dir[v]; return (on(d[0]) && on(d[2])) || (on(d[1]) && on(d[3])); };
  const visited = (v: number) => p0.dir[v].some(on);
  for (let v = 0; v < size * size; v++) {
    if (!visited(v)) continue;
    const r = Math.floor(v / size), c = v % size, d = p0.dir[v];
    const ks = [0, 1, 2, 3].filter((k) => on(d[k]));
    const nb = (k: number) => (r + DR[k]) * size + (c + DC[k]);
    if (straight(v)) {
      if (ks.some((k) => !straight(nb(k)))) pearls[v] = WHITE;
    } else if (ks.every((k) => straight(nb(k)))) pearls[v] = BLACK;
  }
  const maxTier = opts.maxTier ?? 5;
  for (const v of shuffle(Array.from({ length: size * size }, (_, i) => i).filter((i) => pearls[i]), rnd)) {
    const keep = pearls[v];
    pearls[v] = 0;
    const p = load({ size, pearls });
    let ok = countSolutions(p, 2, 30000) === 1;
    if (ok && maxTier < 5) { const t = grade(p).tier; ok = t > 0 && t <= maxTier; }
    if (!ok) pearls[v] = keep;
  }
  const d: PearlsData = { size, pearls };
  const p = load(d);
  if (countSolutions(p, 2, 200000) !== 1) return null;
  const g = grade(p);
  if (!g.tier) return null;
  return { d, sol, tier: g.tier, steps: g.steps, pearls: pearls.filter(Boolean).length };
}
