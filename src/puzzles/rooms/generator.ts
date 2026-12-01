import { makeRng, shuffle } from '../../engine/rng';
import { grade, load, RoomsData, SHADED, solutions } from './engine';

/** Tile the grid with rectangles of 1..maxSide cells a side, few of them single cells. */
function rooms(R: number, C: number, rnd: () => number, maxSide: number): number[] {
  const room = new Array(R * C).fill(-1);
  let g = 0;
  for (let i = 0; i < R * C; i++) {
    if (room[i] >= 0) continue;
    const r = Math.floor(i / C), c = i % C;
    let maxW = 0;
    while (c + maxW < C && room[r * C + c + maxW] < 0 && maxW < maxSide) maxW++;
    for (let tries = 0; ; tries++) {
      const w = 1 + Math.floor(rnd() * maxW);
      let h = 1 + Math.floor(rnd() * Math.min(maxSide, R - r));
      // Shrink until the rectangle is free.
      const free = (hh: number) => { for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) if (room[(r + y) * C + c + x] >= 0) return false; return true; };
      while (h > 1 && !free(h)) h--;
      if (w * h === 1 && tries < 4 && (maxW > 1 || r + 1 < R)) continue;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) room[(r + y) * C + c + x] = g;
      g++;
      break;
    }
  }
  return room;
}

export function generate(R: number, C: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 20; attempt++) {
    const room = rooms(R, C, rnd, R >= 8 ? 4 : 3);
    const G = Math.max(...room) + 1;
    const blank: RoomsData = { rows: R, cols: C, room, clues: new Array(G).fill(-1) };
    const sol = solutions(load(blank), 1, rnd)[0];
    if (!sol) continue;
    const pb = load(blank);
    const d: RoomsData = { ...blank, clues: pb.cells.map((cs) => cs.filter((x) => sol[x] === SHADED).length) };
    if (solutions(load(d), 2).length !== 1) continue;
    if (maxTier < 5) { const t0 = grade(load(d)).tier; if (!t0 || t0 > maxTier) continue; }
    for (const g of shuffle(Array.from({ length: G }, (_, k) => k), rnd)) {
      const keep = d.clues[g];
      d.clues[g] = -1;
      const p = load(d);
      if (solutions(p, 2).length !== 1) { d.clues[g] = keep; continue; }
      if (maxTier < 5) { const t = grade(p).tier; if (!t || t > maxTier) { d.clues[g] = keep; continue; } }
    }
    const g = grade(load(d));
    if (!g.tier) continue;
    return { d, sol: Array.from(sol), tier: g.tier, steps: g.steps, clues: d.clues.filter((k) => k >= 0).length };
  }
  return null;
}
