// Pack v3: puzzles were re-picked from many generated candidates by a fun score (steady flow,
// varied techniques, a real hardest step, no long guessing), so this script no longer rebuilds the pack as is.
/**
 * Builds the numbered Futoshiki pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-futoshiki.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/futoshiki/generator';
import type { FutoshikiData } from '../src/puzzles/futoshiki/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/futoshiki.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

// band grade (index into GRADE_NAMES), size, wanted tiers, count
const PLAN: { grade: number; size: number; tiers: number[]; maxTier: number; count: number }[] = [
  { grade: 2, size: 4, tiers: [1, 2], maxTier: 2, count: 20 },
  { grade: 2, size: 5, tiers: [1, 2], maxTier: 2, count: 30 },
  { grade: 3, size: 6, tiers: [2], maxTier: 2, count: 35 },
  { grade: 3, size: 7, tiers: [2], maxTier: 2, count: 25 },
  { grade: 4, size: 5, tiers: [5], maxTier: 5, count: 15 },
  { grade: 4, size: 6, tiers: [3, 4], maxTier: 4, count: 20 },
  { grade: 4, size: 7, tiers: [3, 4], maxTier: 4, count: 20 },
  { grade: 5, size: 6, tiers: [5], maxTier: 5, count: 15 },
  { grade: 5, size: 7, tiers: [5], maxTier: 5, count: 20 },
];

const puzzles: PackEntry<FutoshikiData>[] = [];
const seen = new Set<string>();
let seedBase = 1;
for (const spec of PLAN) {
  const found: { e: PackEntry<FutoshikiData>; steps: number }[] = [];
  for (let s = 0; found.length < spec.count && s < 20000; s++) {
    const seed = (seedBase++) * 7919 + spec.size * 31;
    const g = generate(spec.size, seed, spec.maxTier);
    if (!g || !spec.tiers.includes(g.tier)) continue;
    const key = JSON.stringify([g.p.givens, g.p.lt]);
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({ e: { n: 0, grade: spec.grade, seed, d: g.p, sol: g.sol }, steps: g.steps + g.p.givens.filter((x) => !x).length });
  }
  if (found.length < spec.count) throw new Error(`size ${spec.size} tiers ${spec.tiers}: only ${found.length}`);
  found.sort((a, b) => a.steps - b.steps);
  for (const f of found) puzzles.push(f.e);
  console.log(`grade ${spec.grade} ${spec.size}x${spec.size}: ${found.length}`);
}
// Within a band, smaller boards first.
puzzles.sort((a, b) => a.grade - b.grade || a.d.size - b.d.size);
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<FutoshikiData> = { type: 'futoshiki', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
