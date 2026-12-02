import { makeRng, shuffle } from '../../engine/rng';
import { DoublesData, EMPTY, grade, load, quickTier, SHADED, solutions } from './engine';

/** Dominoes placed at random, never touching each other side by side. */
function placeDominoes(N: number, want: number, rnd: () => number): Uint8Array {
  const on = new Uint8Array(N * N);
  const nb = (i: number) => {
    const r = Math.floor(i / N), c = i % N;
    return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => a * N + b);
  };
  let placed = 0;
  for (const i of shuffle([...Array(N * N).keys()], rnd)) {
    if (placed >= want || on[i] || nb(i).some((j) => on[j])) continue;
    const opts = shuffle(nb(i), rnd).filter((j) => !on[j] && nb(j).every((k) => k === i || !on[k]));
    if (!opts.length) continue;
    on[i] = on[opts[0]] = 1;
    placed++;
  }
  return on;
}

const nb4 = (N: number, i: number) => {
  const r = Math.floor(i / N), c = i % N;
  return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => a * N + b);
};

/** Shortest path of free, unclaimed cells from a to b (at most `max` cells between), or null. */
function link(N: number, on: Uint8Array, region: number[], a: number, b: number, max: number, rnd: () => number): number[] | null {
  const prev = new Map<number, number>([[a, -1]]);
  let layer = [a];
  for (let d = 0; d <= max && layer.length; d++) {
    const next: number[] = [];
    for (const x of layer) for (const y of shuffle(nb4(N, x), rnd)) {
      if (prev.has(y)) continue;
      if (y === b) { const path: number[] = []; for (let z = x; z !== a; z = prev.get(z)!) path.push(z); return path; }
      if (on[y] || region[y] !== -1) continue;
      prev.set(y, x);
      next.push(y);
    }
    layer = next;
  }
  return null;
}

/**
 * Pair up the shaded cells into regions. Usually a domino is its own pair;
 * sometimes two neighbouring dominoes swap partners, so each region holds
 * half of one and half of the other.
 */
function pairRegions(N: number, on: Uint8Array, rnd: () => number): number[] {
  const region = new Array(N * N).fill(-1);
  const doms: [number, number][] = [];
  for (let i = 0; i < N * N; i++) if (on[i]) for (const j of nb4(N, i)) if (j > i && on[j]) doms.push([i, j]);
  let g = 0;
  const done = new Set<number>();
  for (const k of shuffle([...doms.keys()], rnd)) {
    if (done.has(k)) continue;
    const [a1, a2] = doms[k];
    done.add(k);
    let swapped = false;
    if (rnd() < 0.55) {
      for (const m of shuffle([...doms.keys()].filter((m) => !done.has(m)), rnd)) {
        for (const [b1, b2] of [doms[m], [doms[m][1], doms[m][0]] as [number, number]]) {
          const p1 = link(N, on, region, a1, b1, 2, rnd);
          if (!p1) continue;
          for (const x of p1) region[x] = -2;
          const p2 = link(N, on, region, a2, b2, 2, rnd);
          for (const x of p1) region[x] = -1;
          if (!p2 || p2.some((x) => p1.includes(x))) continue;
          for (const x of [a1, b1, ...p1]) region[x] = g;
          for (const x of [a2, b2, ...p2]) region[x] = g + 1;
          g += 2;
          done.add(m);
          swapped = true;
          break;
        }
        if (swapped) break;
      }
    }
    if (!swapped) { region[a1] = region[a2] = g++; }
  }
  return region;
}

export function generate(N: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 10; attempt++) {
    const on = placeDominoes(N, N * N, rnd);
    const base = pairRegions(N, on, rnd);
    let region = base.slice();
    // Hand out the other cells one at a time, each to a neighbouring region that
    // keeps our answer the only one. Cells not handed out yet count as empty.
    const check = (strict: boolean) => {
      const p = load({ size: N, region });
      const start = Uint8Array.from(region, (g) => (g < 0 ? EMPTY : 0));
      if (!strict || maxTier >= 5) return solutions(p, 2, start).length === 1;
      const g = quickTier(p, start);
      return g > 0 && g <= maxTier;
    };
    let ok = check(false);
    if (!ok) continue;
    for (let tryNo = 0; tryNo < 5; tryNo++) {
    if (tryNo) { region = base.slice(); ok = true; }
    for (let guard = 0; ok && region.includes(-1) && guard < N * N * 4; guard++) {
      const open = shuffle([...region.keys()].filter((i) => region[i] < 0 && nb4(N, i).some((j) => region[j] >= 0)), rnd);
      let placed = false;
      // Prefer placements that keep it easy enough; otherwise any that keep it unique.
      for (const strict of maxTier >= 5 ? [false] : [true, false]) {
        for (const c of open) {
          for (const j of shuffle(nb4(N, c).filter((j) => region[j] >= 0), rnd)) {
            region[c] = region[j];
            if (check(strict)) { placed = true; break; }
            region[c] = -1;
          }
          if (placed) break;
        }
        if (placed) break;
      }
      if (!placed) ok = false;
    }
    if (ok) break;
    }
    if (!ok) continue;
    const d: DoublesData = { size: N, region: region.slice() };
    const g = grade(load(d));
    return { d, sol: Array.from(on, (x) => (x ? SHADED : EMPTY)), tier: g.tier, steps: g.steps };
  }
  return null;
}
