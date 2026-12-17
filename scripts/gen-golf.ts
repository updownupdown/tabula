// Pack v3: puzzles were re-picked from many generated candidates by a fun score (steady flow,
// varied techniques, a real hardest step, no long guessing), so this script no longer rebuilds the pack as is.
/**
 * Builds the numbered Golf pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-golf.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/golf/generator';
import type { GolfData } from '../src/puzzles/golf/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/golf.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const PLAN: { grade: number; size: number; maxTier: number; tiers: number[]; count: number; balls: number; top: number }[] = [
  { grade: 2, size: 5, maxTier: 4, tiers: [1, 2, 3, 4], count: 25, balls: 4, top: 3 },
  { grade: 2, size: 6, maxTier: 4, tiers: [1, 2, 3, 4], count: 25, balls: 5, top: 4 },
  { grade: 3, size: 7, maxTier: 4, tiers: [1, 2, 3, 4], count: 50, balls: 7, top: 4 },
  { grade: 4, size: 8, maxTier: 4, tiers: [1, 2, 3, 4], count: 50, balls: 9, top: 5 },
  { grade: 5, size: 9, maxTier: 4, tiers: [1, 2, 3, 4], count: 25, balls: 11, top: 5 },
  { grade: 5, size: 10, maxTier: 4, tiers: [1, 2, 3, 4], count: 25, balls: 13, top: 5 },
];

const puzzles: PackEntry<GolfData>[] = [];
const seen = new Set<string>();
let seedBase = 1;
for (const spec of PLAN) {
  const t0 = Date.now();
  const found: { e: PackEntry<GolfData>; key: number }[] = [];
  for (let s = 0; found.length < spec.count && s < 30000; s++) {
    const seed = (seedBase++) * 7919 + spec.size * 31;
    const g = generate(spec.size, spec.size, seed, spec.maxTier, spec.balls, spec.top);
    if (!g || !spec.tiers.includes(g.tier)) continue;
    const key = JSON.stringify(g.sol);
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({ e: { n: 0, grade: spec.grade, seed, d: g.d, sol: g.sol }, key: g.tier * 1000 + g.steps });
  }
  if (found.length < spec.count) throw new Error(`size ${spec.size} tiers ${spec.tiers}: only ${found.length}`);
  found.sort((a, b) => a.key - b.key);
  for (const f of found) puzzles.push(f.e);
  console.log(`grade ${spec.grade} ${spec.size}x${spec.size} ${spec.tiers}: ${found.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
puzzles.sort((a, b) => a.grade - b.grade || a.d.rows - b.d.rows);
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<GolfData> = { type: 'golf', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
