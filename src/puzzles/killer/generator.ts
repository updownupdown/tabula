import { makeRng, shuffle } from '../../engine/rng';
import { grade, KSData, load, solutions } from './engine';

function fullGrid(N: number, bw: number, bh: number, rnd: () => number): number[] {
  const v = new Array(N * N).fill(0);
  const box = (i: number) => Math.floor(Math.floor(i / N) / bh) * (N / bw) + Math.floor((i % N) / bw);
  const ok = (i: number, d: number) => {
    const r = Math.floor(i / N), c = i % N;
    for (let k = 0; k < N; k++) if (v[r * N + k] === d || v[k * N + c] === d) return false;
    for (let j = 0; j < N * N; j++) if (v[j] === d && box(j) === box(i)) return false;
    return true;
  };
  const fill = (i: number): boolean => {
    if (i === N * N) return true;
    for (const d of shuffle(Array.from({ length: N }, (_, k) => k + 1), rnd)) {
      if (!ok(i, d)) continue;
      v[i] = d;
      if (fill(i + 1)) return true;
    }
    v[i] = 0;
    return false;
  };
  fill(0);
  return v;
}

/** Connected cages with no repeated digit, mostly two to four cells. */
function partition(N: number, sol: number[], rnd: () => number, maxSize: number, singles: number): number[] {
  const owner = new Array(N * N).fill(-1);
  let n = 0, singlesLeft = singles;
  const nb = (i: number) => {
    const r = Math.floor(i / N), c = i % N, o: number[] = [];
    if (r > 0) o.push(i - N); if (r < N - 1) o.push(i + N); if (c > 0) o.push(i - 1); if (c < N - 1) o.push(i + 1);
    return o;
  };
  for (const start of shuffle(Array.from({ length: N * N }, (_, k) => k), rnd)) {
    if (owner[start] >= 0) continue;
    const roll = rnd();
    let want = roll < 0.4 ? 2 : roll < 0.78 ? 3 : roll < 0.94 ? 4 : 5;
    if (singlesLeft > 0 && rnd() < 0.3) { want = 1; singlesLeft--; }
    want = Math.min(want, maxSize);
    const cells = [start];
    owner[start] = n;
    while (cells.length < want) {
      const used = new Set(cells.map((i) => sol[i]));
      const opts = [...new Set(cells.flatMap(nb))].filter((j) => owner[j] < 0 && !used.has(sol[j]));
      if (!opts.length) break;
      const j = opts[Math.floor(rnd() * opts.length)];
      owner[j] = n;
      cells.push(j);
    }
    n++;
  }
  // Fold lone cells into a neighbouring cage where the digit is new to it (keeps singles rare).
  const sizes = new Array(n).fill(0);
  owner.forEach((k) => sizes[k]++);
  for (let i = 0; i < N * N; i++) {
    if (sizes[owner[i]] !== 1 || singles > 0) continue;
    for (const j of shuffle(nb(i), rnd)) {
      const k = owner[j];
      if (sizes[k] >= maxSize + 1) continue;
      if (owner.some((o, t) => o === k && sol[t] === sol[i])) continue;
      sizes[owner[i]]--; owner[i] = k; sizes[k]++;
      break;
    }
  }
  // Renumber in reading order of each cage's first cell.
  const map = new Map<number, number>();
  for (let i = 0; i < N * N; i++) if (!map.has(owner[i])) map.set(owner[i], map.size);
  return owner.map((k) => map.get(k)!);
}

export function generate(size: number, seed: number, maxGivens = 0, maxSize = 5) {
  const rnd = makeRng(seed);
  const [bw, bh] = size === 9 ? [3, 3] : size === 6 ? [3, 2] : [2, 2];
  const sol = fullGrid(size, bw, bh, rnd);
  const cage = partition(size, sol, rnd, maxSize, 0);
  const givens = new Array(size * size).fill(0);
  let t = 0;
  for (let round = 0; round < 40; round++) {
    const sums = new Array(Math.max(...cage) + 1).fill(0);
    cage.forEach((k, i) => (sums[k] += sol[i]));
    const p = load({ size, bw, bh, cage, sums, givens });
    const ss = solutions(p, 2, givens, 15000);
    if (!ss) return null;
    if (ss.length === 1) {
      const d: KSData = { size, bw, bh, cage: cage.slice(), sums, givens: givens.slice() };
      const g = grade(load(d));
      if (!g.tier) return null;
      return { d, sol, tier: g.tier, steps: g.steps, givens: t, singles: p.cages.filter((c) => c.length === 1).length };
    }
    if (!ss.length) return null;
    const diff = ss[0].map((x, i) => (x !== ss[1][i] ? i : -1)).filter((i) => i >= 0);
    // Prefer splitting a cage of three or more that holds a differing cell: it stays a pure killer.
    const big = shuffle(diff, rnd).find((i) => p.cages[cage[i]].length >= 3);
    if (big !== undefined && split(size, cage, cage[big], big, rnd)) continue;
    if (t >= maxGivens) return null;
    const i = diff[Math.floor(rnd() * diff.length)];
    givens[i] = sol[i];
    t++;
  }
  return null;
}

/** Split cage k in two connected parts, one of them grown from cell `from`. */
function split(N: number, cage: number[], k: number, from: number, rnd: () => number): boolean {
  const cells = cage.map((x, i) => (x === k ? i : -1)).filter((i) => i >= 0);
  const want = Math.max(1, Math.floor(cells.length / 2));
  const set = new Set(cells);
  const adj = (i: number) => [i - N, i + N, i % N ? i - 1 : -1, i % N < N - 1 ? i + 1 : -1].filter((j) => j >= 0 && set.has(j));
  for (let attempt = 0; attempt < 8; attempt++) {
    const part = new Set([from]);
    while (part.size < want) {
      const opts = [...part].flatMap(adj).filter((j) => !part.has(j));
      if (!opts.length) break;
      part.add(opts[Math.floor(rnd() * opts.length)]);
    }
    const rest = cells.filter((i) => !part.has(i));
    // The rest must stay connected.
    const seen = new Set([rest[0]]), stack = [rest[0]];
    while (stack.length) for (const j of adj(stack.pop()!)) if (!part.has(j) && !seen.has(j)) { seen.add(j); stack.push(j); }
    if (seen.size !== rest.length) continue;
    const nk = Math.max(...cage) + 1;
    for (const i of part) cage[i] = nk;
    // Renumber in reading order.
    const map = new Map<number, number>();
    for (let i = 0; i < cage.length; i++) if (!map.has(cage[i])) map.set(cage[i], map.size);
    for (let i = 0; i < cage.length; i++) cage[i] = map.get(cage[i])!;
    return true;
  }
  return false;
}
