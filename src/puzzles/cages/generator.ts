import { makeRng, shuffle } from '../../engine/rng';
import { Cage, CagesData, countSolutions, grade, load, Op } from './engine';

function latin(N: number, rnd: () => number): number[] {
  // A shuffled cyclic square: permute rows, columns and symbols.
  const rows = shuffle(Array.from({ length: N }, (_, k) => k), rnd);
  const cols = shuffle(Array.from({ length: N }, (_, k) => k), rnd);
  const sym = shuffle(Array.from({ length: N }, (_, k) => k + 1), rnd);
  const g = new Array(N * N).fill(0);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) g[r * N + c] = sym[(rows[r] + cols[c]) % N];
  // Mix further with a few random intercalate swaps so it isn't always cyclic.
  for (let t = 0; t < N * 6; t++) {
    const r1 = Math.floor(rnd() * N), r2 = Math.floor(rnd() * N), c1 = Math.floor(rnd() * N), c2 = Math.floor(rnd() * N);
    const a = g[r1 * N + c1], b = g[r1 * N + c2];
    if (r1 !== r2 && c1 !== c2 && g[r2 * N + c1] === b && g[r2 * N + c2] === a) {
      g[r1 * N + c1] = b; g[r1 * N + c2] = a; g[r2 * N + c1] = a; g[r2 * N + c2] = b;
    }
  }
  return g;
}

/** Split the grid into connected cages of 1..maxSize cells. */
function partition(N: number, rnd: () => number, singles: number, maxSize: number): number[][] {
  const owner = new Array(N * N).fill(-1);
  const cages: number[][] = [];
  const order = shuffle(Array.from({ length: N * N }, (_, k) => k), rnd);
  const nb = (i: number) => {
    const r = Math.floor(i / N), c = i % N, o: number[] = [];
    if (r > 0) o.push(i - N); if (r < N - 1) o.push(i + N); if (c > 0) o.push(i - 1); if (c < N - 1) o.push(i + 1);
    return o;
  };
  let singlesLeft = singles;
  for (const start of order) {
    if (owner[start] >= 0) continue;
    const roll = rnd();
    let want = singlesLeft > 0 ? 1 : roll < 0.45 ? 2 : roll < 0.85 ? 3 : maxSize;
    if (want === 1) singlesLeft--;
    want = Math.min(want, maxSize);
    const cells = [start];
    owner[start] = cages.length;
    while (cells.length < want) {
      const opts = shuffle(cells.flatMap(nb).filter((j) => owner[j] < 0), rnd);
      if (!opts.length) break;
      owner[opts[0]] = cages.length;
      cells.push(opts[0]);
    }
    cages.push(cells.sort((a, b) => a - b));
  }
  // Fold stray singles (beyond the ones asked for) into a neighbouring cage.
  return cages;
}

function opFor(ds: number[], rnd: () => number, ops: Op[]): { op: Op; target: number } {
  if (ds.length === 1) return { op: '', target: ds[0] };
  const opts: { op: Op; target: number }[] = [];
  if (ops.includes('+')) opts.push({ op: '+', target: ds.reduce((a, b) => a + b, 0) });
  if (ops.includes('×')) opts.push({ op: '×', target: ds.reduce((a, b) => a * b, 1) });
  if (ds.length === 2) {
    const [a, b] = [Math.max(...ds), Math.min(...ds)];
    if (ops.includes('−')) opts.push({ op: '−', target: a - b }, { op: '−', target: a - b });
    if (ops.includes('÷') && a % b === 0) opts.push({ op: '÷', target: a / b }, { op: '÷', target: a / b });
  }
  return opts[Math.floor(rnd() * opts.length)];
}

export function generate(N: number, seed: number, o: { ops: Op[]; singles: number; maxSize: number; maxTier: number }) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 40; attempt++) {
    const sol = latin(N, rnd);
    const parts = partition(N, rnd, o.singles, o.maxSize);
    if (parts.filter((c) => c.length === 1).length > o.singles + 1) continue;
    const cages: Cage[] = parts.map((cells) => ({ cells, ...opFor(cells.map((i) => sol[i]), rnd, o.ops) }));
    const d: CagesData = { size: N, cages };
    const p = load(d);
    if (countSolutions(p) !== 1) continue;
    const g = grade(p);
    if (!g.tier || g.tier > o.maxTier) continue;
    return { d, sol, tier: g.tier, steps: g.steps };
  }
  return null;
}
