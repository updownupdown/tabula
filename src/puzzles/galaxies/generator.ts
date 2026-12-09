import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, load } from './engine';

/** Split the grid into random galaxies, each grown in mirrored pairs around its dot. */
export function partition(N: number, rnd: () => number, maxSize: number) {
  const n = N * N, own = new Int16Array(n).fill(-1);
  const dots: [number, number][] = [];
  const free = (r: number, c: number) => r >= 0 && c >= 0 && r < N && c < N && own[r * N + c] < 0;
  for (const s of shuffle(Array.from({ length: n }, (_, i) => i), rnd)) {
    if (own[s] >= 0) continue;
    const r0 = Math.floor(s / N), c0 = s % N, d = dots.length;
    // Core: one cell, two side by side, or a 2×2 block, as room allows.
    const kinds = shuffle([0, 1, 1, 2, 2, 3], rnd);
    let core: number[] = [s], Y = 2 * r0 + 1, X = 2 * c0 + 1;
    for (const k of kinds) {
      if (k === 1 && free(r0, c0 + 1)) { core = [s, s + 1]; X = 2 * c0 + 2; break; }
      if (k === 2 && free(r0 + 1, c0)) { core = [s, s + N]; Y = 2 * r0 + 2; break; }
      if (k === 3 && free(r0, c0 + 1) && free(r0 + 1, c0) && free(r0 + 1, c0 + 1)) { core = [s, s + 1, s + N, s + N + 1]; Y = 2 * r0 + 2; X = 2 * c0 + 2; break; }
      if (k === 0) break;
    }
    for (const i of core) own[i] = d;
    dots.push([Y, X]);
    const twin = (i: number) => { const r = Y - 1 - Math.floor(i / N), c = X - 1 - (i % N); return free(r, c) || (r >= 0 && c >= 0 && r < N && c < N && r * N + c === i) ? r * N + c : -1; };
    const target = 2 + Math.floor(rnd() * maxSize);
    let size = core.length;
    while (size < target) {
      const opts: number[] = [];
      for (let i = 0; i < n; i++) {
        if (own[i] !== d) continue;
        const r = Math.floor(i / N), c = i % N;
        for (const [rr, cc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
          if (!free(rr, cc)) continue;
          const j = rr * N + cc, t = twin(j);
          if (t >= 0 && (t === j || own[t] < 0)) opts.push(j);
        }
      }
      if (!opts.length) break;
      const j = opts[Math.floor(rnd() * opts.length)], t = twin(j);
      own[j] = d; own[t] = d;
      size += j === t ? 1 : 2;
    }
  }
  merge(N, rnd, dots, own, maxSize + 4);
  return { dots, own };
}

/**
 * Join neighbouring galaxies whose union is still symmetric, so stray single
 * cells become dominoes and larger shapes. The new dot is the union's centre.
 */
function merge(N: number, rnd: () => number, dots: [number, number][], own: Int16Array, cap: number) {
  const n = N * N;
  for (let pass = 0; pass < 4; pass++) {
    let merged = false;
    const pairs: [number, number][] = [];
    for (let i = 0; i < n; i++) for (const j of [i + 1, i + N]) {
      if ((j === i + 1 && i % N === N - 1) || j >= n || own[i] === own[j]) continue;
      pairs.push([Math.min(own[i], own[j]), Math.max(own[i], own[j])]);
    }
    for (const [a, b] of shuffle(pairs, rnd)) {
      if (!dots[a] || !dots[b] || a === b) continue;
      const cells: number[] = [];
      for (let i = 0; i < n; i++) if (own[i] === a || own[i] === b) cells.push(i);
      if (cells.length > cap) continue;
      let sy = 0, sx = 0;
      for (const i of cells) { sy += 2 * Math.floor(i / N) + 1; sx += 2 * (i % N) + 1; }
      if (sy % cells.length || sx % cells.length) continue;
      const Y = sy / cells.length, X = sx / cells.length;
      const set = new Set(cells);
      if (!cells.every((i) => { const r = Y - 1 - Math.floor(i / N), c = X - 1 - (i % N); return set.has(r * N + c); })) continue;
      // The dot must touch the galaxy: its core cells have to be inside.
      const rs = Y % 2 ? [(Y - 1) / 2] : [Y / 2 - 1, Y / 2], cs = X % 2 ? [(X - 1) / 2] : [X / 2 - 1, X / 2];
      if (!rs.every((r) => cs.every((c) => set.has(r * N + c)))) continue;
      dots[a] = [Y, X];
      for (const i of cells) own[i] = a;
      (dots as ([number, number] | null)[])[b] = null;
      merged = true;
    }
    if (!merged) break;
  }
  // Renumber without the merged-away dots.
  const map = new Int16Array(dots.length).fill(-1);
  const kept: [number, number][] = [];
  dots.forEach((d, k) => { if (d) { map[k] = kept.length; kept.push(d); } });
  for (let i = 0; i < n; i++) own[i] = map[own[i]];
  dots.length = 0;
  dots.push(...kept);
}

/**
 * Plain stripes and blocks make a board you solve at a glance: a rectangle
 * is symmetric round any centre, so it teaches nothing. Turn down boards
 * where rectangles of three or more cells cover much of the grid, or where
 * a few huge galaxies fill it.
 */
export function dull(N: number, own: ArrayLike<number>, D: number) {
  const n = N * N;
  if (D < Math.ceil(n / 7)) return true;
  const lo = Array.from({ length: D }, () => [N, N]), hi = Array.from({ length: D }, () => [-1, -1]), size = new Array(D).fill(0);
  for (let i = 0; i < n; i++) {
    const d = own[i], r = Math.floor(i / N), c = i % N;
    size[d]++;
    lo[d][0] = Math.min(lo[d][0], r); lo[d][1] = Math.min(lo[d][1], c);
    hi[d][0] = Math.max(hi[d][0], r); hi[d][1] = Math.max(hi[d][1], c);
  }
  let boxed = 0, shaped = 0;
  for (let d = 0; d < D; d++) {
    const rect = (hi[d][0] - lo[d][0] + 1) * (hi[d][1] - lo[d][1] + 1) === size[d];
    if (rect && size[d] >= 3) boxed += size[d];
    if (!rect) shaped++;
  }
  return boxed > n * 0.3 || shaped < Math.max(2, Math.floor(D / 3));
}

export function generate(N: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 60; attempt++) {
    const { dots, own } = partition(N, rnd, N + 2);
    // Lone one-cell galaxies are dull: allow very few.
    const sizes = new Array(dots.length).fill(0);
    for (const d of own) sizes[d]++;
    if (sizes.filter((s) => s === 1).length > Math.floor(N / 4)) continue;
    if (dull(N, own, dots.length)) continue;
    const p = load({ size: N, dots });
    if (countSolutions(p) !== 1) continue;
    const g = grade(p);
    if (!g.tier || g.tier > maxTier) continue;
    return { d: { size: N, dots }, sol: Array.from(own, (d) => d + 1), tier: g.tier, steps: g.steps };
  }
  return null;
}
