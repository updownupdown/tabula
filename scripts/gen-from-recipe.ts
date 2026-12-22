/**
 * Builds a numbered pack from a puzzle's Endless recipe, easiest first: each
 * level gets 50 puzzles, shared between its board settings, and each setting
 * keeps the most fun of several times as many candidates. Numbers are
 * permanent: only run this to create a pack, never to reshuffle a published one.
 * Run: npx tsx scripts/gen-from-recipe.ts <id>
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync, writeFileSync } from 'node:fs';
import { funScore, trace } from '../src/endless/fun';
import { RECIPES } from '../src/endless/recipes';

const PER_LEVEL = 50, POOL = 4;
const TIME = 25000;

async function build(id: string) {
  const out = new URL(`../src/packs/${id}.json`, import.meta.url);
  if (existsSync(out) && !process.argv.includes('--force')) throw new Error('Pack exists; numbers are permanent.');
  const r = RECIPES[id], m = await r.load(), rules = await r.rules!();
  const puzzles: any[] = [], seen = new Set<string>();
  let seed = 1;
  for (const grade of [2, 3, 4, 5]) {
    const rows = r.rows.filter((x) => x.grade === grade);
    for (const [k, row] of rows.entries()) {
      const want = Math.floor((PER_LEVEL * (k + 1)) / rows.length) - Math.floor((PER_LEVEL * k) / rows.length);
      const found: { e: any; fun: number; key: number }[] = [], t0 = Date.now();
      while (found.length < want * POOL && (found.length < want || Date.now() - t0 < TIME)) {
        const s = (seed++) * 7919 + grade, g = r.make(m, row, s);
        if (!g) continue;
        const key = JSON.stringify([g.sol, g.d]);
        if (seen.has(key)) continue;
        seen.add(key);
        const t = trace(rules, g.d, g.sol);
        if (!t.done) throw new Error(`${id} seed ${s}: hints don't finish`);
        found.push({ e: { n: 0, grade, seed: s, d: g.d, sol: Array.from(g.sol) }, fun: funScore(t), key: Math.max(...t.tiers) * 1000 + t.tiers.reduce((a, x) => a + x, 0) });
      }
      const best = found.sort((a, b) => b.fun - a.fun).slice(0, want).sort((a, b) => a.key - b.key);
      puzzles.push(...best.map((x) => x.e));
      const tiers: Record<number, number> = {};
      for (const b of best) { const t = Math.floor(b.key / 1000); tiers[t] = (tiers[t] ?? 0) + 1; }
      console.log(id, JSON.stringify(row), `${want} of ${found.length}`, `fun ${(best.reduce((a, x) => a + x.fun, 0) / want).toFixed(2)}`, 'tiers', JSON.stringify(tiers), `${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
  }
  puzzles.forEach((p, k) => { p.n = k + 1; });
  writeFileSync(out, JSON.stringify({ type: id, version: 1, puzzles }));
}
build(process.argv[2]);
