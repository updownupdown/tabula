import { makeRng, shuffle } from '../../engine/rng';
import { DOT, grade, load, solutions, STAR, StarsData } from './engine';

/** k stars in every row and column, none touching, or null if the search gives up. */
function placeStars(N: number, k: number, rnd: () => number): number[] | null {
  const star = new Uint8Array(N * N);
  const colCount = new Array(N).fill(0);
  let budget = 20000;
  const touches = (i: number) => {
    const r = Math.floor(i / N), c = i % N;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if ((dr || dc) && rr >= 0 && cc >= 0 && rr < N && cc < N && star[rr * N + cc]) return true;
    }
    return false;
  };
  const row = (r: number): boolean => {
    if (r === N) return colCount.every((x) => x === k);
    if (--budget < 0) return false;
    const opts: number[][] = [];
    const cols = shuffle(Array.from({ length: N }, (_, c) => c), rnd);
    if (k === 1) for (const c of cols) opts.push([c]);
    else for (const a of cols) for (const b of cols) if (b > a + 1) opts.push([a, b]);
    for (const cs of k === 1 ? opts : shuffle(opts, rnd)) {
      if (cs.some((c) => colCount[c] >= k || touches(r * N + c))) continue;
      for (const c of cs) { star[r * N + c] = 1; colCount[c]++; }
      if (row(r + 1)) return true;
      for (const c of cs) { star[r * N + c] = 0; colCount[c]--; }
    }
    return false;
  };
  return row(0) ? Array.from(star) : null;
}

/** Grow N regions around the stars, each ending with exactly k stars. */
function growRegions(N: number, k: number, star: number[], rnd: () => number): number[] | null {
  const region = new Array(N * N).fill(-1);
  const stars = star.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
  const starsIn = new Array(N).fill(0);
  const nb = (i: number) => {
    const r = Math.floor(i / N), c = i % N;
    return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => a * N + b);
  };
  if (k === 1) stars.forEach((i, g) => { region[i] = g; starsIn[g] = 1; });
  else {
    // Pair each star with the nearest free one, joined by a short path.
    let g = 0;
    for (const a of shuffle(stars, rnd)) {
      if (region[a] !== -1) continue;
      const prev = new Map<number, number>([[a, -1]]);
      const q = [a];
      let hit = -1;
      while (q.length && hit < 0) {
        const x = q.shift()!;
        for (const y of shuffle(nb(x), rnd)) {
          if (prev.has(y) || region[y] !== -1) continue;
          prev.set(y, x);
          if (star[y]) { hit = y; break; }
          q.push(y);
        }
      }
      if (hit < 0) return null;
      for (let x = hit; x !== -1; x = prev.get(x)!) region[x] = g;
      starsIn[g] = 2;
      g++;
    }
  }
  for (let guard = 0; guard < N * N * 40; guard++) {
    if (!region.includes(-1)) break;
    const g = Math.floor(rnd() * N);
    const frontier: number[] = [];
    for (let i = 0; i < N * N; i++) if (region[i] === g) for (const j of nb(i)) if (region[j] === -1 && (!star[j] || starsIn[g] < k)) frontier.push(j);
    if (!frontier.length) continue;
    const j = frontier[Math.floor(rnd() * frontier.length)];
    region[j] = g;
    if (star[j]) starsIn[g]++;
  }
  if (region.includes(-1) || starsIn.some((x) => x !== k)) return null;
  return region;
}

export function generate(N: number, k: number, seed: number) {
  const rnd = makeRng(seed);
  const star = placeStars(N, k, rnd);
  if (!star) return null;
  const region = growRegions(N, k, star, rnd);
  if (!region) return null;
  // Random regions usually allow other answers. Break each one by moving a
  // star of the other answer into a neighbouring region, until only ours fits.
  const nb4 = (i: number) => {
    const r = Math.floor(i / N), c = i % N;
    return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => a * N + b);
  };
  const joined = (g: number) => {
    const cells = region.map((x, i) => (x === g ? i : -1)).filter((i) => i >= 0);
    if (!cells.length) return false;
    const seen = new Set([cells[0]]);
    const st = [cells[0]];
    while (st.length) for (const j of nb4(st.pop()!)) if (region[j] === g && !seen.has(j)) { seen.add(j); st.push(j); }
    return seen.size === cells.length;
  };
  let d: StarsData = { size: N, k, region };
  for (let round = 0; ; round++) {
    const sols = solutions(load(d), 2);
    const other = sols.find((s) => s.some((x, i) => (x === 1) !== !!star[i]));
    if (!other) break;
    if (round > 80) return null;
    const cand = shuffle(Array.from(other).map((x, i) => (x === 1 && !star[i] ? i : -1)).filter((i) => i >= 0), rnd);
    let moved = false;
    for (const c of cand) {
      const from = region[c];
      for (const j of shuffle(nb4(c), rnd)) {
        const to = region[j];
        if (to === from) continue;
        region[c] = to;
        if (joined(from)) { moved = true; break; }
        region[c] = from;
      }
      if (moved) break;
    }
    if (!moved) return null;
    d = { size: N, k, region: region.slice() };
  }
  const p = load(d);
  const g = grade(p);
  if (!g.tier) return null;
  return { d, sol: star.map((x) => (x ? STAR : DOT)), tier: g.tier, steps: g.steps };
}
