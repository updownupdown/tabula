/**
 * Builds the numbered Islands pack, easiest first.
 *
 * Pack v2 (Dec 2026) swapped every board for ones shaped like published
 * Islands: about 40% land in fewer, larger islands, with few single cells
 * (v1 boards were two-thirds 1s). Each row's puzzles are picked from many
 * candidates by the same fun score Endless uses (steady flow, varied steps,
 * little or no guessing).
 *
 * Numbers are permanent: only rerun this to replace the whole pack, with a
 * matching migration in src/app/store.ts.
 *
 *   npx tsx scripts/gen-islands.ts --size 8 --out /tmp/isl8 [--part 0/2]   (one board size; run sizes, or parts, side by side)
 *   npx tsx scripts/gen-islands.ts --combine /tmp/isl-*.json  (write the pack)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { generate, SHAPES } from '../src/puzzles/islands/generator';
import * as engine from '../src/puzzles/islands/engine';
import { funScore, rulesFor, trace } from '../src/endless/fun';
import type { Pack, PackEntry } from '../src/puzzles/kit';
import type { IslandsData } from '../src/puzzles/islands/engine';

export const PLAN: { grade: number; size: number; tiers: number[]; maxGuesses: number; count: number; pool: number }[] = [
  { grade: 2, size: 6, tiers: [1, 2], maxGuesses: 0, count: 25, pool: 60 },
  { grade: 2, size: 7, tiers: [2, 3], maxGuesses: 0, count: 25, pool: 60 },
  { grade: 3, size: 7, tiers: [4], maxGuesses: 0, count: 25, pool: 60 },
  { grade: 3, size: 8, tiers: [2, 3], maxGuesses: 0, count: 25, pool: 60 },
  { grade: 4, size: 8, tiers: [4, 5], maxGuesses: 1, count: 25, pool: 60 },
  { grade: 4, size: 9, tiers: [2, 3, 4], maxGuesses: 0, count: 25, pool: 50 },
  { grade: 5, size: 9, tiers: [5], maxGuesses: 2, count: 25, pool: 50 },
  { grade: 5, size: 10, tiers: [4, 5], maxGuesses: 2, count: 25, pool: 50 },
];

const arg = (k: string) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : undefined; };
const rules = rulesFor('islands', engine);

interface Cand { e: PackEntry<IslandsData>; fun: number; tier: number; steps: number; guesses: number }

if (arg('--size') !== undefined) {
  // One stream of boards per size fills every row of that size, each board going to the row its difficulty fits.
  const size = Number(arg('--size'));
  const rows = PLAN.map((spec, k) => ({ spec, k, found: [] as Cand[] })).filter((r) => r.spec.size === size);
  const t0 = Date.now();
  const seen = new Set<string>();
  // --part a/b: this run takes every b-th seed from a, so b runs can share a size.
  const [a, b] = (arg('--part') ?? '0/1').split('/').map(Number);
  const want = (r: { spec: { pool: number } }) => Math.ceil(r.spec.pool / b);
  for (let s = a; s < 40000 && rows.some((r) => r.found.length < want(r)); s += b) {
    const seed = 104729 * size + s * 7919;
    const g = generate(size, size, seed, 5, SHAPES[size]);
    if (!g) continue;
    const guesses = g.techs.filter((t) => t === 'what-if').length;
    const row = rows.find((r) => r.found.length < want(r) && r.spec.tiers.includes(g.tier) && guesses <= r.spec.maxGuesses);
    const key = g.d.clues.join();
    if (!row || seen.has(key)) continue;
    seen.add(key);
    const fun = funScore(trace(rules, g.d, g.sol));
    row.found.push({ e: { n: 0, grade: row.spec.grade, seed, d: g.d, sol: g.sol }, fun, tier: g.tier, steps: g.steps, guesses });
    if (row.found.length % 10 === 0) console.log(`row ${row.k}: ${row.found.length}/${want(row)} after ${s + 1} seeds, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  for (const r of rows) writeFileSync(`${arg('--out')}-${r.k}.json`, JSON.stringify(r.found));
  console.log(`size ${size} done in ${((Date.now() - t0) / 1000).toFixed(0)}s: ${rows.map((r) => `row ${r.k} ${r.found.length}`).join(', ')}`);
} else if (process.argv.includes('--combine')) {
  const OUT = new URL('../src/packs/islands.json', import.meta.url);
  const files = process.argv.slice(process.argv.indexOf('--combine') + 1);
  const puzzles: PackEntry<IslandsData>[] = [];
  const keys = new Set<string>();
  PLAN.forEach((spec, k) => {
    const fs = files.filter((x) => x.endsWith(`-${k}.json`) && existsSync(x));
    if (!fs.length) throw new Error(`row ${k}: no candidates`);
    const all = fs.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as Cand[]).filter((c) => {
      const key = c.e.d.clues.join();
      if (keys.has(key)) return false;
      keys.add(key);
      return true;
    });
    if (all.length < spec.count) throw new Error(`row ${k}: only ${all.length}`);
    // The most fun, then easiest first within the row.
    const pick = all.sort((a, b) => b.fun - a.fun).slice(0, spec.count).sort((a, b) => a.tier - b.tier || a.steps - b.steps);
    for (const c of pick) puzzles.push(c.e);
    console.log(`row ${k}: fun ${(pick.reduce((a, c) => a + c.fun, 0) / pick.length).toFixed(2)}, guesses ${pick.reduce((a, c) => a + c.guesses, 0)}`);
  });
  puzzles.forEach((p, k) => (p.n = k + 1));
  const pack: Pack<IslandsData> = { type: 'islands', version: 2, puzzles };
  writeFileSync(OUT, JSON.stringify(pack));
  console.log('wrote', puzzles.length);
}
