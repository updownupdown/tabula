// Pack v3: puzzles were re-picked from many generated candidates by a fun score (steady flow,
// varied techniques, a real hardest step, no long guessing), so this script no longer rebuilds the pack as is.
/**
 * Builds the numbered Mines pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-mines.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/mines/generator';
import type { MinesData } from '../src/puzzles/mines/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/mines.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const PLAN: { grade: number; rows: number; cols: number; mines: number; tiers: number[]; count: number }[] = [
  { grade: 2, rows: 8, cols: 8, mines: 10, tiers: [1], count: 25 },
  { grade: 2, rows: 9, cols: 9, mines: 13, tiers: [1], count: 25 },
  { grade: 3, rows: 9, cols: 9, mines: 14, tiers: [2], count: 25 },
  { grade: 3, rows: 10, cols: 10, mines: 18, tiers: [2], count: 25 },
  { grade: 4, rows: 10, cols: 10, mines: 18, tiers: [3], count: 25 },
  { grade: 4, rows: 12, cols: 9, mines: 21, tiers: [3], count: 25 },
  { grade: 5, rows: 12, cols: 9, mines: 22, tiers: [5], count: 25 },
  { grade: 5, rows: 14, cols: 10, mines: 30, tiers: [5], count: 25 },
];

const puzzles: PackEntry<MinesData>[] = [];
const seen = new Set<string>();
let seedBase = 1;
for (const spec of PLAN) {
  const t0 = Date.now();
  const found: { e: PackEntry<MinesData>; key: number }[] = [];
  for (let s = 0; found.length < spec.count && s < 60000; s++) {
    const seed = (seedBase++) * 7907 + spec.rows * 17;
    const g = generate(spec.rows, spec.cols, spec.mines, seed);
    if (!g || !spec.tiers.includes(g.tier)) continue;
    const key = g.sol.join() + g.d.start;
    if (seen.has(key)) continue;
    seen.add(key);
    const clueCount = 0;
    found.push({ e: { n: 0, grade: spec.grade, seed, d: g.d, sol: g.sol }, key: g.tier * 1000 + g.steps - clueCount });
  }
  if (found.length < spec.count) throw new Error(`${spec.rows}x${spec.cols} tiers ${spec.tiers}: only ${found.length}`);
  found.sort((a, b) => a.key - b.key);
  for (const f of found) puzzles.push(f.e);
  console.log(`grade ${spec.grade} ${spec.rows}x${spec.cols}: ${found.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
puzzles.sort((a, b) => a.grade - b.grade || a.d.rows * a.d.cols - b.d.rows * b.d.cols);
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<MinesData> = { type: 'mines', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
