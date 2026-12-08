import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, load, seenBy, type MirrorsData } from './engine';

export function generate(R: number, C: number, seed: number, maxTier: number, mirrorShare = 0.42) {
  const rnd = makeRng(seed);
  const mirror = Array.from({ length: R * C }, () => (rnd() < mirrorShare ? (rnd() < 0.5 ? 1 : 2) : 0));
  const sol = mirror.map((m) => (m ? 0 : 1 + Math.floor(rnd() * 3)));
  const totals: [number, number, number] = [1, 2, 3].map((v) => sol.filter((x) => x === v).length) as [number, number, number];
  if (totals.some((t) => t === 0)) return null;
  const blank = { rows: R, cols: C, mirror, totals, givens: new Array(R * C).fill(0), clues: new Array(2 * (R + C)).fill(-1) };
  const full = load(blank);
  // Every monster must be in some lookout's view, or nothing could pin it down.
  if (full.open.some((i) => !full.sights.some((s) => s.some((x) => x.cell === i)))) return null;
  let clues = full.clues.map((_, k) => seenBy(full, sol, k));
  const givens = new Array(R * C).fill(0);
  const build = () => load({ ...blank, givens, clues });
  const ok = () => { const p = build(); return countSolutions(p) === 1 && grade(p, maxTier).tier > 0; };
  // Show a few monsters if the lookouts alone don't settle the room.
  for (const i of shuffle(full.open.slice(), rnd)) {
    if (ok()) break;
    givens[i] = sol[i];
  }
  if (!ok()) return null;
  for (const i of shuffle(full.open.filter((i) => givens[i]), rnd)) {
    const was = givens[i]; givens[i] = 0;
    if (!ok()) givens[i] = was;
  }
  for (const k of shuffle(clues.map((_, k) => k), rnd)) {
    const was = clues[k]; clues = clues.slice(); clues[k] = -1;
    if (!ok()) clues[k] = was;
  }
  if (givens.filter((g) => g).length > full.open.length / 4) return null;
  const p = build();
  const g = grade(p, maxTier);
  if (!g.tier) return null;
  const d: MirrorsData = { rows: R, cols: C, mirror, totals, givens: givens.slice(), clues };
  return { d, sol, tier: g.tier, steps: g.steps };
}
