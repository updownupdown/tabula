/**
 * Builds the numbered Towers pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-towers.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/towers/generator';
import type { TowersData } from '../src/puzzles/towers/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/towers.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const PLAN: { grade: number; size: number; tiers: number[]; maxTier: number; keepClues?: boolean; count: number }[] = [
  { grade: 2, size: 4, tiers: [1, 2], maxTier: 2, keepClues: true, count: 25 },
  { grade: 2, size: 5, tiers: [1, 2], maxTier: 2, keepClues: true, count: 25 },
  { grade: 3, size: 5, tiers: [3], maxTier: 3, count: 25 },
  { grade: 3, size: 6, tiers: [2, 3], maxTier: 3, keepClues: true, count: 25 },
  { grade: 4, size: 5, tiers: [5], maxTier: 5, count: 20 },
  { grade: 4, size: 6, tiers: [3], maxTier: 3, count: 30 },
  { grade: 5, size: 6, tiers: [5], maxTier: 5, count: 25 },
  { grade: 5, size: 7, tiers: [5], maxTier: 5, count: 25 },
];

const puzzles: PackEntry<TowersData>[] = [];
const seen = new Set<string>();
let seedBase = 1;
for (const spec of PLAN) {
  const t0 = Date.now();
  const found: { e: PackEntry<TowersData>; key: number }[] = [];
  for (let s = 0; found.length < spec.count && s < 5000; s++) {
    const seed = (seedBase++) * 7907 + spec.size * 17;
    const g = generate(spec.size, seed, spec.maxTier, { givensFirst: true, keepClues: spec.keepClues });
    if (!g || !spec.tiers.includes(g.tier)) continue;
    const key = JSON.stringify([g.p.givens, g.p.clues]);
    if (seen.has(key)) continue;
    seen.add(key);
    const clueCount = g.p.clues.filter(Boolean).length + g.p.givens.filter(Boolean).length;
    found.push({ e: { n: 0, grade: spec.grade, seed, d: g.p, sol: g.sol }, key: g.tier * 1000 + g.steps - clueCount });
  }
  if (found.length < spec.count) throw new Error(`size ${spec.size} tiers ${spec.tiers}: only ${found.length}`);
  found.sort((a, b) => a.key - b.key);
  for (const f of found) puzzles.push(f.e);
  console.log(`grade ${spec.grade} ${spec.size}x${spec.size}: ${found.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
puzzles.sort((a, b) => a.grade - b.grade || a.d.size - b.d.size);
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<TowersData> = { type: 'towers', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
