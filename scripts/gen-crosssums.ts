// Pack v3: puzzles were re-picked from many generated candidates by a fun score (steady flow,
// varied techniques, a real hardest step, no long guessing), so this script no longer rebuilds the pack as is.
/**
 * Builds the numbered Cross Sums pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-crosssums.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/crosssums/generator';
import type { CrossSumsData } from '../src/puzzles/crosssums/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/crosssums.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

// Size sets the band; within a band, the hardest technique and then the
// number of white cells order the puzzles. Harder bands lean less on the
// "one way to add up" sums.
const PLAN = [
  { grade: 2, size: 7, maxRun: 4, pull: 1.2, count: 50 },
  { grade: 3, size: 8, maxRun: 5, pull: 0.9, count: 50 },
  { grade: 4, size: 9, maxRun: 5, pull: 0.6, count: 50 },
  { grade: 5, size: 10, maxRun: 6, pull: 0.4, count: 50 },
];

const puzzles: PackEntry<CrossSumsData>[] = [];
let seed = 1;
for (const spec of PLAN) {
  const found: { e: PackEntry<CrossSumsData>; key: number }[] = [];
  const t0 = Date.now();
  for (let s = 0; found.length < spec.count && s < 200000; s++) {
    const sd = (seed++) * 7907 + spec.size;
    const g = generate(spec.size, spec.size, sd, spec.maxRun, spec.pull);
    if (!g) continue;
    const whites = g.d.white.reduce((a, b) => a + b, 0);
    found.push({ e: { n: 0, grade: spec.grade, seed: sd, d: g.d, sol: g.sol }, key: g.tier * 1000 + whites });
    if (found.length % 10 === 0) console.log(`  ${spec.size}: ${found.length} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  if (found.length < spec.count) throw new Error(`size ${spec.size}: only ${found.length}`);
  found.sort((a, b) => a.key - b.key);
  for (const f of found) puzzles.push(f.e);
  console.log(`grade ${spec.grade} ${spec.size}x${spec.size}: ${found.length}, tiers ${[...new Set(found.map((f) => Math.floor(f.key / 1000)))]}`);
}
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<CrossSumsData> = { type: 'cross-sums', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
