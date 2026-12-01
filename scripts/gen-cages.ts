/**
 * Builds the numbered Cages pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-cages.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/cages/generator';
import type { CagesData, Op } from '../src/puzzles/cages/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/cages.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const ADD: Op[] = ['+'], ALL: Op[] = ['+', '−', '×', '÷'];
const PLAN: { grade: number; size: number; ops: Op[]; singles: number; maxSize: number; tiers: number[]; count: number }[] = [
  { grade: 2, size: 4, ops: ADD, singles: 2, maxSize: 3, tiers: [1, 2], count: 25 },
  { grade: 2, size: 4, ops: ALL, singles: 1, maxSize: 3, tiers: [1, 2], count: 25 },
  { grade: 3, size: 5, ops: ALL, singles: 1, maxSize: 3, tiers: [2, 3], count: 25 },
  { grade: 3, size: 6, ops: ALL, singles: 2, maxSize: 3, tiers: [2], count: 25 },
  { grade: 4, size: 6, ops: ALL, singles: 1, maxSize: 4, tiers: [3, 4], count: 25 },
  { grade: 4, size: 7, ops: ALL, singles: 1, maxSize: 3, tiers: [2, 3], count: 25 },
  { grade: 5, size: 6, ops: ALL, singles: 0, maxSize: 4, tiers: [5], count: 25 },
  { grade: 5, size: 7, ops: ALL, singles: 1, maxSize: 4, tiers: [4, 5], count: 25 },
];

const puzzles: PackEntry<CagesData>[] = [];
const seen = new Set<string>();
let seedBase = 1;
for (const spec of PLAN) {
  const t0 = Date.now();
  const found: { e: PackEntry<CagesData>; key: number }[] = [];
  for (let s = 0; found.length < spec.count && s < 20000; s++) {
    const seed = (seedBase++) * 7919 + spec.size * 31;
    const g = generate(spec.size, seed, { ops: spec.ops, singles: spec.singles, maxSize: spec.maxSize, maxTier: Math.max(...spec.tiers) });
    if (!g || !spec.tiers.includes(g.tier)) continue;
    const key = JSON.stringify(g.d.cages);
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
const pack: Pack<CagesData> = { type: 'cages', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
