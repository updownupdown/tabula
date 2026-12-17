// Pack v3: puzzles were re-picked from many generated candidates by a fun score (steady flow,
// varied techniques, a real hardest step, no long guessing), so this script no longer rebuilds the pack as is.
/**
 * Builds the numbered Shade pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-shade.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/shade/generator';
import type { ShadeData } from '../src/puzzles/shade/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/shade.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const PLAN: { grade: number; size: number; tiers: number[]; count: number }[] = [
  { grade: 2, size: 5, tiers: [1, 2], count: 25 },
  { grade: 2, size: 6, tiers: [1, 2], count: 25 },
  { grade: 3, size: 7, tiers: [2, 3], count: 25 },
  { grade: 3, size: 8, tiers: [2, 3], count: 25 },
  { grade: 4, size: 6, tiers: [5], count: 20 },
  { grade: 4, size: 9, tiers: [3], count: 30 },
  { grade: 5, size: 8, tiers: [5], count: 25 },
  { grade: 5, size: 10, tiers: [5], count: 25 },
];

const puzzles: PackEntry<ShadeData>[] = [];
const seen = new Set<string>();
let seedBase = 1;
for (const spec of PLAN) {
  const t0 = Date.now();
  const found: { e: PackEntry<ShadeData>; key: number }[] = [];
  for (let s = 0; found.length < spec.count && s < 40000; s++) {
    const seed = (seedBase++) * 7907 + spec.size * 17;
    const g = generate(spec.size, seed, 0.35);
    if (!g || !spec.tiers.includes(g.tier)) continue;
    const key = g.d.n.join();
    if (seen.has(key)) continue;
    seen.add(key);
    const clueCount = 0;
    found.push({ e: { n: 0, grade: spec.grade, seed, d: g.d, sol: g.sol }, key: g.tier * 1000 + g.steps - clueCount });
  }
  if (found.length < spec.count) throw new Error(`size ${spec.size} tiers ${spec.tiers}: only ${found.length}`);
  found.sort((a, b) => a.key - b.key);
  for (const f of found) puzzles.push(f.e);
  console.log(`grade ${spec.grade} ${spec.size}x${spec.size}: ${found.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
puzzles.sort((a, b) => a.grade - b.grade || a.d.size - b.d.size);
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<ShadeData> = { type: 'shade', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
