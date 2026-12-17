// Pack v3: puzzles were re-picked from many generated candidates by a fun score (steady flow,
// varied techniques, a real hardest step, no long guessing), so this script no longer rebuilds the pack as is.
/**
 * Builds the numbered Loop pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Pack v2 (Dec 2026) replaced the puzzles that needed "what if" with ones that don't,
 * keeping the hardest of each size by steps; the plan below no longer asks for guessing.
 * Run: npx tsx scripts/gen-loop.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/loop/generator';
import type { LoopData } from '../src/puzzles/loop/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/loop.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const PLAN = [
  { grade: 2, size: 5, maxTier: 2, tiers: [1, 2], count: 25 },
  { grade: 2, size: 6, maxTier: 2, tiers: [1, 2], count: 25 },
  { grade: 3, size: 7, maxTier: 3, tiers: [2, 3], count: 50 },
  { grade: 4, size: 8, maxTier: 3, tiers: [3], count: 30 },
  { grade: 4, size: 7, maxTier: 3, tiers: [3], count: 20 },
  { grade: 5, size: 8, maxTier: 3, tiers: [3], count: 25 },
  { grade: 5, size: 10, maxTier: 3, tiers: [3], count: 25 },
];

const puzzles: PackEntry<LoopData>[] = [];
const seen = new Set<string>();
let seed = 1;
for (const spec of PLAN) {
  const found: { e: PackEntry<LoopData>; key: number }[] = [];
  const t0 = Date.now();
  for (let s = 0; found.length < spec.count && s < 20000; s++) {
    const sd = (seed++) * 6151 + spec.size;
    const g = generate(spec.size, spec.size, sd, { maxTier: spec.maxTier });
    if (!g || !spec.tiers.includes(g.tier)) continue;
    const key = g.d.clues.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    // Fewer clues reads as harder within a band.
    found.push({ e: { n: 0, grade: spec.grade, seed: sd, d: g.d, sol: g.sol }, key: g.tier * 1000 + g.steps * 10 - g.d.clues.filter((c) => c >= 0).length });
  }
  if (found.length < spec.count) throw new Error(`size ${spec.size}: only ${found.length}`);
  found.sort((a, b) => a.key - b.key);
  for (const f of found) puzzles.push(f.e);
  console.log(`grade ${spec.grade} ${spec.size}x${spec.size}: ${found.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
puzzles.sort((a, b) => a.grade - b.grade || a.d.rows - b.d.rows);
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<LoopData> = { type: 'loop', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
