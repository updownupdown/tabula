import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, EMPTY, grade, load, SHADED } from './engine';

/** A blobby random picture: noise smoothed by a few majority passes. */
function picture(N: number, rnd: () => number) {
  let g = Array.from({ length: N * N }, () => (rnd() < 0.5 ? 1 : 0));
  for (let pass = 0; pass < 2; pass++) {
    g = g.map((x, i) => {
      const r = Math.floor(i / N), c = i % N;
      let s = 0, k = 0;
      for (let rr = r - 1; rr <= r + 1; rr++) for (let cc = c - 1; cc <= c + 1; cc++) if (rr >= 0 && cc >= 0 && rr < N && cc < N) { s += g[rr * N + cc]; k++; }
      return 2 * s > k ? 1 : 2 * s < k ? 0 : x;
    });
  }
  return g;
}

export function generate(N: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  const pic = picture(N, rnd);
  const shaded = pic.filter((x) => x).length;
  if (shaded < N * N * 0.3 || shaded > N * N * 0.7) return null;
  const all = Array.from({ length: N * N }, (_, i) => {
    const r = Math.floor(i / N), c = i % N;
    let s = 0;
    for (let rr = r - 1; rr <= r + 1; rr++) for (let cc = c - 1; cc <= c + 1; cc++) if (rr >= 0 && cc >= 0 && rr < N && cc < N) s += pic[rr * N + cc];
    return s;
  });
  const clues = all.slice();
  const build = () => load({ size: N, clues });
  if (countSolutions(build()) !== 1) return null;
  // Take numbers away while the answer stays unique and within reach.
  for (const i of shuffle(Array.from({ length: N * N }, (_, k) => k), rnd)) {
    const keep = clues[i];
    clues[i] = -1;
    const p = build();
    if (countSolutions(p) !== 1) { clues[i] = keep; continue; }
    const g = grade(p).tier;
    if (!g || g > maxTier) clues[i] = keep;
  }
  const p = build();
  const g = grade(p);
  if (!g.tier || g.tier > maxTier) return null;
  return { d: { size: N, clues: clues.slice() }, sol: pic.map((x) => (x ? SHADED : EMPTY)), tier: g.tier, steps: g.steps };
}
