// Pack v3: puzzles were re-picked from many generated candidates by a fun score (steady flow,
// varied techniques, a real hardest step, no long guessing), so this script no longer rebuilds the pack as is.
/**
 * Builds the numbered Lighthouses pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Pack v2 (Dec 2026) replaced the puzzles that needed "what if" with ones that don't,
 * keeping the hardest of each size by steps; the plan below no longer asks for guessing.
 * Run: npx tsx scripts/gen-lighthouses.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/lighthouses/generator';
import type { LHData } from '../src/puzzles/lighthouses/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/lighthouses.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const PLAN: { grade: number; size: number; maxTier: number; tiers: number[]; count: number }[] = [
  { grade: 2, size: 6, maxTier: 2, tiers: [1, 2], count: 25 },
  { grade: 2, size: 7, maxTier: 2, tiers: [1, 2], count: 25 },
  { grade: 3, size: 8, maxTier: 2, tiers: [1, 2], count: 50 },
  { grade: 4, size: 8, maxTier: 2, tiers: [2], count: 20 },
  { grade: 4, size: 9, maxTier: 2, tiers: [2], count: 30 },
  { grade: 5, size: 10, maxTier: 2, tiers: [2], count: 50 },
];

const puzzles: PackEntry<LHData>[] = [];
const seen = new Set<string>();
let seedBase = 1;
for (const spec of PLAN) {
  const t0 = Date.now();
  const found: { e: PackEntry<LHData>; key: number }[] = [];
  for (let s = 0; found.length < spec.count && s < 60000; s++) {
    const seed = (seedBase++) * 7717 + spec.size;
    const g = generate(spec.size, spec.size, seed, spec.maxTier);
    if (!g || !spec.tiers.includes(g.tier)) continue;
    const key = g.d.light.join();
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({ e: { n: 0, grade: spec.grade, seed, d: g.d, sol: g.sol }, key: g.tier * 1000 + g.steps });
  }
  if (found.length < spec.count) throw new Error(`size ${spec.size}: only ${found.length}`);
  found.sort((a, b) => a.key - b.key);
  for (const f of found) puzzles.push(f.e);
  console.log(`grade ${spec.grade} ${spec.size}x${spec.size}: ${found.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<LHData> = { type: 'lighthouses', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
