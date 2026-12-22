import { makeRng, shuffle } from '../../engine/rng';
import { grade, load, shine, solve, type LasersData } from './engine';

function makeRooms(size: number, n: number, rng: () => number) {
  const N = size * size, room = new Array(N).fill(-1);
  shuffle([...Array(N).keys()], rng).slice(0, n).forEach((i, k) => { room[i] = k; });
  let left = N - n;
  while (left) {
    const i = Math.floor(rng() * N);
    if (room[i] < 0) continue;
    const d = Math.floor(rng() * 4), r = Math.floor(i / size) + [0, 1, 0, -1][d], c = (i % size) + [1, 0, -1, 0][d];
    if (r < 0 || c < 0 || r >= size || c >= size || room[r * size + c] >= 0) continue;
    room[r * size + c] = room[i]; left--;
  }
  return room as number[];
}

export function generate(size: number, rooms: number, seed: number, maxTier = 4, maxBeams = 12) {
  const rng = makeRng(seed);
  const room = makeRooms(size, rooms, rng);
  const base = load({ rows: size, cols: size, room, beams: [] });
  const v = new Array(size * size).fill(0);
  for (const cs of base.rooms) v[cs[Math.floor(rng() * cs.length)]] = 1 + Math.floor(rng() * 2);
  let beams: LasersData['beams'] = [];
  const lit = new Set<number>();
  base.ports.forEach((_, a) => { const s = shine(base, v, a); if (s.end > a && s.hits.length) { beams.push([a, s.end, s.hits.length]); s.hits.forEach((i) => lit.add(i)); } });
  if (lit.size < rooms) return null;
  const good = (b: LasersData['beams']) => {
    const p = load({ rows: size, cols: size, room, beams: b }), seen = new Set(b.flatMap(([a]) => shine(p, v, a).hits));
    return seen.size === rooms && solve(p).count === 1;
  };
  if (!good(beams)) return null;
  // Take away beams that aren't needed, as long as every mirror stays lit.
  for (const b of shuffle(beams.slice(), rng)) { const less = beams.filter((x) => x !== b); if (good(less)) beams = less; }
  if (beams.length > maxBeams) return null;
  const d: LasersData = { rows: size, cols: size, room, beams }, p = load(d);
  const g = grade(p, maxTier);
  return g.tier ? { d, sol: v as number[], tier: g.tier, steps: g.steps, hard: g.hard } : null;
}
