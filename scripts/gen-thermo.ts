/**
 * Builds the numbered Thermometers pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-thermo.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/thermo/generator';
import type { ThermoData } from '../src/puzzles/thermo/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/thermo.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const PLAN: { grade: number; size: number; maxLen: number; bend: number; tiers: number[]; count: number }[] = [
  { grade: 2, size: 5, maxLen: 4, bend: 0, tiers: [1, 2], count: 25 },
  { grade: 2, size: 6, maxLen: 5, bend: 0.1, tiers: [1, 2], count: 25 },
  { grade: 3, size: 6, maxLen: 5, bend: 0.3, tiers: [2], count: 25 },
  { grade: 3, size: 7, maxLen: 5, bend: 0.2, tiers: [2], count: 25 },
  { grade: 4, size: 7, maxLen: 6, bend: 0.4, tiers: [2], count: 25 },
  { grade: 4, size: 8, maxLen: 6, bend: 0.3, tiers: [2], count: 25 },
  { grade: 5, size: 7, maxLen: 6, bend: 0.4, tiers: [3, 5], count: 25 },
  { grade: 5, size: 8, maxLen: 6, bend: 0.4, tiers: [3, 5], count: 25 },
];

const puzzles: PackEntry<ThermoData>[] = [];
const seen = new Set<string>();
let seedBase = 1;
for (const spec of PLAN) {
  const t0 = Date.now();
  const found: { e: PackEntry<ThermoData>; key: number }[] = [];
  for (let s = 0; found.length < spec.count && s < 8000; s++) {
    const seed = (seedBase++) * 7919 + spec.size * 31;
    const g = generate(spec.size, seed, { maxLen: spec.maxLen, bend: spec.bend, maxTier: Math.max(...spec.tiers) });
    if (!g || !spec.tiers.includes(g.tier)) continue;
    const key = JSON.stringify([g.d.therms, g.d.rows, g.d.cols]);
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({ e: { n: 0, grade: spec.grade, seed, d: g.d, sol: g.sol }, key: g.tier * 1000 + g.steps - g.givens * 3 });
  }
  if (found.length < spec.count) throw new Error(`size ${spec.size} tiers ${spec.tiers}: only ${found.length}`);
  found.sort((a, b) => a.key - b.key);
  for (const f of found) puzzles.push(f.e);
  console.log(`grade ${spec.grade} ${spec.size}x${spec.size} ${spec.tiers}: ${found.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
puzzles.sort((a, b) => a.grade - b.grade || a.d.size - b.d.size);
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<ThermoData> = { type: 'thermo', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
