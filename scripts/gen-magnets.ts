/**
 * Builds the numbered Magnets pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-magnets.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/magnets/generator';
import type { MagnetsData } from '../src/puzzles/magnets/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/magnets.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const PLAN: { grade: number; rows: number; cols: number; hide: number; maxTier: number; tiers: number[]; count: number }[] = [
  { grade: 2, rows: 4, cols: 4, hide: 0, maxTier: 2, tiers: [1, 2], count: 25 },
  { grade: 2, rows: 5, cols: 6, hide: 0, maxTier: 2, tiers: [1, 2], count: 25 },
  { grade: 3, rows: 6, cols: 6, hide: 0, maxTier: 2, tiers: [2], count: 25 },
  { grade: 3, rows: 7, cols: 8, hide: 0, maxTier: 2, tiers: [2], count: 25 },
  { grade: 4, rows: 8, cols: 8, hide: 0, maxTier: 2, tiers: [2], count: 25 },
  { grade: 4, rows: 8, cols: 8, hide: 8, maxTier: 2, tiers: [2], count: 25 },
  { grade: 5, rows: 6, cols: 6, hide: 8, maxTier: 5, tiers: [5], count: 25 },
  { grade: 5, rows: 8, cols: 8, hide: 12, maxTier: 5, tiers: [5], count: 25 },
];

const puzzles: PackEntry<MagnetsData>[] = [];
const seen = new Set<string>();
let seedBase = 1;
for (const spec of PLAN) {
  const t0 = Date.now();
  const found: { e: PackEntry<MagnetsData>; key: number }[] = [];
  for (let s = 0; found.length < spec.count && s < 4000; s++) {
    const seed = (seedBase++) * 7919 + spec.rows * 31 + spec.hide;
    const g = generate(spec.rows, spec.cols, seed, spec.maxTier, spec.hide);
    if (!g || !spec.tiers.includes(g.tier)) continue;
    const key = JSON.stringify(g.sol);
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({ e: { n: 0, grade: spec.grade, seed, d: g.d, sol: g.sol }, key: g.tier * 1000 + g.steps });
  }
  if (found.length < spec.count) throw new Error(`size ${spec.rows}x${spec.cols} tiers ${spec.tiers}: only ${found.length}`);
  found.sort((a, b) => a.key - b.key);
  for (const f of found) puzzles.push(f.e);
  console.log(`grade ${spec.grade} ${spec.rows}x${spec.cols} h${spec.hide} ${spec.tiers}: ${found.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
puzzles.sort((a, b) => a.grade - b.grade || a.d.rows * a.d.cols - b.d.rows * b.d.cols);
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<MagnetsData> = { type: 'magnets', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
