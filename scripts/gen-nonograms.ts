/**
 * Builds the numbered Nonograms pack, easiest first. Numbers are permanent:
 * only run this to create the pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-nonograms.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/nonograms/generator';
import type { NonogramData } from '../src/puzzles/nonograms/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/nonograms.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

// Difficulty in nonograms comes from size and from how many rounds of line
// reasoning it takes (each round unlocks the next), with "what if" on top.
const PLAN = [
  { grade: 2, size: 5, count: 20, density: 0.55, pick: 'easy' },
  { grade: 2, size: 8, count: 30, density: 0.55, pick: 'easy' },
  { grade: 3, size: 10, count: 50, density: 0.5, pick: 'mid' },
  { grade: 4, size: 12, count: 50, density: 0.48, pick: 'hard' },
  { grade: 5, size: 15, count: 50, density: 0.46, pick: 'hard' },
] as const;

const puzzles: PackEntry<NonogramData>[] = [];
const seen = new Set<string>();
let seed = 1;
for (const spec of PLAN) {
  const cands: { e: PackEntry<NonogramData>; score: number }[] = [];
  for (let s = 0; cands.length < spec.count * 4 && s < 40000; s++) {
    const sd = (seed++) * 104729 + spec.size;
    const g = generate(spec.size, spec.size, sd, spec.density);
    if (!g) continue;
    const key = g.sol.join('');
    if (seen.has(key)) continue;
    seen.add(key);
    cands.push({ e: { n: 0, grade: spec.grade, seed: sd, d: g.p, sol: g.sol }, score: g.steps + (g.tier >= 5 ? 100 : 0) });
  }
  cands.sort((a, b) => a.score - b.score);
  // Easy bands keep the gentlest, hard bands the toughest, the middle band the middle.
  const n = cands.length, k = spec.count;
  const chosen = spec.pick === 'easy' ? cands.slice(0, k) : spec.pick === 'hard' ? cands.slice(n - k) : cands.slice(Math.floor((n - k) / 2), Math.floor((n - k) / 2) + k);
  if (chosen.length < k) throw new Error(`size ${spec.size}: only ${chosen.length}`);
  for (const c of chosen) puzzles.push(c.e);
  console.log(`grade ${spec.grade} ${spec.size}x${spec.size}: ${chosen.length} (scores ${chosen[0].score}..${chosen[k - 1].score}, from ${n})`);
}
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<NonogramData> = { type: 'nonograms', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
