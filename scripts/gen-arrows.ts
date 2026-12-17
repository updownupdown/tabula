// Pack v3: puzzles were re-picked from many generated candidates by a fun score (steady flow,
// varied techniques, a real hardest step, no long guessing), so this script no longer rebuilds the pack as is.
/**
 * Builds the numbered Arrows pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Pack v2 (Dec 2026) kept "what if" for the hard puzzles but swapped any that needed more than
 * two of them, or one longer than six steps, for ones that need fewer and shorter.
 * Run: npx tsx scripts/gen-arrows.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/arrows/generator';
import type { ArrowsData } from '../src/puzzles/arrows/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/arrows.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const PLAN: { grade: number; size: number; maxTier: number; tiers: number[]; count: number }[] = [
  { grade: 2, size: 3, maxTier: 1, tiers: [1], count: 25 },
  { grade: 2, size: 4, maxTier: 1, tiers: [1], count: 25 },
  { grade: 3, size: 5, maxTier: 1, tiers: [1], count: 25 },
  { grade: 3, size: 6, maxTier: 1, tiers: [1], count: 25 },
  { grade: 4, size: 4, maxTier: 5, tiers: [5], count: 25 },
  { grade: 4, size: 5, maxTier: 5, tiers: [5], count: 25 },
  { grade: 5, size: 6, maxTier: 5, tiers: [5], count: 25 },
  { grade: 5, size: 7, maxTier: 5, tiers: [5], count: 25 },
];

const puzzles: PackEntry<ArrowsData>[] = [];
const seen = new Set<string>();
let seedBase = 1;
for (const spec of PLAN) {
  const t0 = Date.now();
  const found: { e: PackEntry<ArrowsData>; key: number }[] = [];
  for (let s = 0; found.length < spec.count && s < 4000; s++) {
    const seed = (seedBase++) * 7919 + spec.size * 31;
    const g = generate(spec.size, seed, spec.maxTier);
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
puzzles.sort((a, b) => a.grade - b.grade || a.d.size - b.d.size);
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<ArrowsData> = { type: 'arrows', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
