// Pack v3: puzzles were re-picked from many generated candidates by a fun score (steady flow,
// varied techniques, a real hardest step, no long guessing), so this script no longer rebuilds the pack as is.
/**
 * Builds the numbered Killer sums pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-killer.ts
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/killer/generator';
import type { KSData } from '../src/puzzles/killer/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/killer.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');
// Bands can be built in parallel: --band k writes one band's puzzles; --merge joins them.
const bandArg = process.argv.indexOf('--band');
const band = bandArg > 0 ? Number(process.argv[bandArg + 1]) : -1;
const part = (k: number) => new URL(`../killer-band-${k}.json`, import.meta.url);

const PLAN: { grade: number; size: number; tiers: number[]; count: number; givens: number }[] = [
  { grade: 2, size: 6, tiers: [1, 2], count: 30, givens: 1 },
  { grade: 3, size: 6, tiers: [3, 4, 5], count: 20, givens: 1 },
  { grade: 3, size: 9, tiers: [1, 2, 3], count: 30, givens: 2 },
  { grade: 4, size: 9, tiers: [4], count: 60, givens: 2 },
  { grade: 5, size: 9, tiers: [5], count: 60, givens: 2 },
];

const puzzles: PackEntry<KSData>[] = [];
const seen = new Set<string>();
const merge = process.argv.includes('--merge');
for (const [bk, spec] of PLAN.entries()) {
  if (merge) { puzzles.push(...JSON.parse(readFileSync(part(bk), 'utf8'))); continue; }
  if (band >= 0 && bk !== band) continue;
  let seedBase = 1 + bk * 100000;
  const t0 = Date.now();
  const found: { e: PackEntry<KSData>; key: number }[] = [];
  for (let s = 0; found.length < spec.count && s < 20000; s++) {
    const seed = (seedBase++) * 7919 + spec.size * 13;
    const g = generate(spec.size, seed, spec.givens);
    if (!g || !spec.tiers.includes(g.tier)) continue;
    const key = g.d.cage.join() + g.d.sums.join();
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({ e: { n: 0, grade: spec.grade, seed, d: g.d, sol: g.sol }, key: g.tier * 1000 + g.steps + g.givens * 30 });
  }
  if (found.length < spec.count) throw new Error(`size ${spec.size} tiers ${spec.tiers}: only ${found.length}`);
  found.sort((a, b) => a.key - b.key);
  if (band >= 0) writeFileSync(part(bk), JSON.stringify(found.map((f) => f.e)));
  for (const f of found) puzzles.push(f.e);
  console.log(`grade ${spec.grade} ${spec.size}x${spec.size}: ${found.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
if (band >= 0) process.exit(0);
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<KSData> = { type: 'killer', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
