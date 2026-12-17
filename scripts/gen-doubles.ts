// Pack v3: puzzles were re-picked from many generated candidates by a fun score (steady flow,
// varied techniques, a real hardest step, no long guessing), so this script no longer rebuilds the pack as is.
/**
 * Builds the numbered Doubles pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-doubles.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/doubles/generator';
import type { DoublesData } from '../src/puzzles/doubles/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/doubles.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const PLAN: { grade: number; size: number; maxTier: number; tiers: number[]; count: number }[] = [
  { grade: 2, size: 6, maxTier: 1, tiers: [1], count: 25 },
  { grade: 2, size: 7, maxTier: 1, tiers: [1], count: 25 },
  { grade: 3, size: 6, maxTier: 5, tiers: [2, 3], count: 25 },
  { grade: 3, size: 7, maxTier: 5, tiers: [2, 3], count: 25 },
  { grade: 4, size: 8, maxTier: 5, tiers: [2, 3], count: 50 },
  { grade: 5, size: 9, maxTier: 5, tiers: [3, 5], count: 25 },
  { grade: 5, size: 9, maxTier: 5, tiers: [3, 5], count: 25 },
];

const puzzles: PackEntry<DoublesData>[] = [];
const seen = new Set<string>();
let seedBase = 1;
const PART = process.env.PART?.split(',').map(Number);
const S = new URL('../node_modules/.doubles-parts/', import.meta.url);
for (const [si, spec] of PLAN.entries()) {
  if (process.env.MERGE) { for (const e of JSON.parse(readFileSync(new URL(`p${si}.json`, S), 'utf8'))) puzzles.push(e); continue; }
  if (PART && !PART.includes(si)) continue;
  seedBase = si * 100000 + 1;
  const t0 = Date.now();
  const found: { e: PackEntry<DoublesData>; key: number }[] = [];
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
  mkdirSync(S, { recursive: true });
  writeFileSync(new URL(`p${si}.json`, S), JSON.stringify(found.map((f) => f.e)));
  console.log(`grade ${spec.grade} ${spec.size}x${spec.size} ${spec.tiers}: ${found.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
if (PART) process.exit(0);
puzzles.sort((a, b) => a.grade - b.grade || a.d.size - b.d.size);
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<DoublesData> = { type: 'doubles', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
