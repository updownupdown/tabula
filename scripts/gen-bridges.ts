/**
 * Builds the numbered Bridges pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-bridges.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/bridges/generator';
import type { BridgesData } from '../src/puzzles/bridges/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/bridges.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const PLAN = [
  { grade: 2, size: 7, islands: 10, tiers: [1, 2], count: 25 },
  { grade: 2, size: 9, islands: 15, tiers: [1, 2], count: 25 },
  { grade: 3, size: 9, islands: 16, tiers: [3], count: 25 },
  { grade: 3, size: 10, islands: 20, tiers: [2, 3], count: 25 },
  { grade: 4, size: 11, islands: 24, tiers: [3], count: 25 },
  { grade: 4, size: 12, islands: 30, tiers: [3], count: 25 },
  { grade: 5, size: 11, islands: 26, tiers: [5], count: 20 },
  { grade: 5, size: 12, islands: 32, tiers: [5], count: 30 },
];

const puzzles: PackEntry<BridgesData>[] = [];
const seen = new Set<string>();
let seed = 1;
for (const spec of PLAN) {
  const found: { e: PackEntry<BridgesData>; steps: number }[] = [];
  for (let s = 0; found.length < spec.count && s < 60000; s++) {
    const sd = (seed++) * 9973 + spec.size;
    const g = generate(spec.size, spec.size, sd, spec.islands);
    if (!g || !spec.tiers.includes(g.tier)) continue;
    const key = JSON.stringify(g.d.islands);
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({ e: { n: 0, grade: spec.grade, seed: sd, d: g.d, sol: g.sol }, steps: g.steps * 10 + g.tier });
  }
  if (found.length < spec.count) throw new Error(`size ${spec.size}: only ${found.length}`);
  found.sort((a, b) => a.steps - b.steps);
  for (const f of found) puzzles.push(f.e);
  console.log(`grade ${spec.grade} ${spec.size}: ${found.length}`);
}
puzzles.sort((a, b) => a.grade - b.grade || a.d.rows - b.d.rows);
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<BridgesData> = { type: 'bridges', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
