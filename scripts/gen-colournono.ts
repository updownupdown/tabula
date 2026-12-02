/**
 * Builds the numbered Colour Nonograms pack, easiest first. Numbers are
 * permanent: only run this to create the pack, never to reshuffle it.
 * Run: npx tsx scripts/gen-colournono.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { generate } from '../src/puzzles/colournono/generator';
import type { ColourNonoData } from '../src/puzzles/colournono/engine';
import type { Pack, PackEntry } from '../src/puzzles/kit';

const OUT = new URL('../src/packs/colournono.json', import.meta.url);
if (existsSync(OUT) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');

const PLAN = [
  { grade: 2, size: 5, colours: 2, count: 20, pick: 'easy' },
  { grade: 2, size: 8, colours: 2, count: 30, pick: 'easy' },
  { grade: 3, size: 10, colours: 2, count: 25, pick: 'mid' },
  { grade: 3, size: 10, colours: 3, count: 25, pick: 'mid' },
  { grade: 4, size: 12, colours: 3, count: 50, pick: 'hard' },
  { grade: 5, size: 15, colours: 3, count: 50, pick: 'hard' },
] as const;

const puzzles: PackEntry<ColourNonoData>[] = [];
const seen = new Set<string>();
let seed = 1;
for (const spec of PLAN) {
  const cands: { e: PackEntry<ColourNonoData>; score: number }[] = [];
  for (let s = 0; cands.length < spec.count * 4 && s < 40000; s++) {
    const sd = (seed++) * 104729 + spec.size * 3 + spec.colours;
    const g = generate(spec.size, spec.size, spec.colours, sd);
    if (!g) continue;
    const key = g.sol.join('');
    if (seen.has(key)) continue;
    seen.add(key);
    cands.push({ e: { n: 0, grade: spec.grade, seed: sd, d: g.p, sol: g.sol }, score: g.steps + (g.tier >= 5 ? 100 : 0) });
  }
  cands.sort((a, b) => a.score - b.score);
  const n = cands.length, k = spec.count;
  const chosen = spec.pick === 'easy' ? cands.slice(0, k) : spec.pick === 'hard' ? cands.slice(n - k) : cands.slice(Math.floor((n - k) / 2), Math.floor((n - k) / 2) + k);
  if (chosen.length < k) throw new Error(`size ${spec.size}: only ${chosen.length}`);
  chosen.sort((a, b) => a.score - b.score);
  for (const c of chosen) puzzles.push(c.e);
  console.log(`grade ${spec.grade} ${spec.size}x${spec.size} ${spec.colours}c: ${chosen.length} (scores ${chosen[0].score}..${chosen[k - 1].score}, from ${n})`);
}
puzzles.forEach((p, k) => (p.n = k + 1));
const pack: Pack<ColourNonoData> = { type: 'colournono', version: 1, puzzles };
writeFileSync(OUT, JSON.stringify(pack));
console.log('wrote', puzzles.length);
