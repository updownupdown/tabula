/**
 * Re-picks a numbered pack's puzzles for a better solve, the way the v3 packs
 * were re-picked: for each level and board size, generate many candidates with
 * the pack's own recipe (src/endless/recipes.ts), score each with the fun score
 * (src/endless/fun.ts), and keep the best that need little or no guessing.
 *
 * A group of puzzles (one grade and size) is only replaced when the new picks
 * are clearly better: the old ones needed guessing the new ones don't, or the
 * new ones score well above them. Numbers keep their grade and size, so the
 * list looks the same; boards in progress on replaced numbers start afresh
 * (see the FUN ranges in src/app/store.ts).
 *
 *   npx tsx scripts/repick.ts --type weights --out /tmp/rp [--minutes 3] [--expert-guesses 1]   (candidates)
 *   npx tsx scripts/repick.ts --type weights --combine /tmp/rp                (write the pack)
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { recipeFor } from '../src/endless/make';
import { funScore, trace } from '../src/endless/fun';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : undefined; };
const type = arg('--type')!;
const file = type === 'cross-sums' ? 'crosssums' : type;
const PACK = new URL(`../src/packs/${file}.json`, import.meta.url);
const pack = JSON.parse(readFileSync(PACK, 'utf8')) as { type: string; version: number; puzzles: any[] };
const recipe = recipeFor(type)!;
const rules = await recipe.rules!();
const mod = await import(`../src/puzzles/${file}/def.tsx`);
const def: any = Object.values(mod).find((x: any) => x && x.Board && x.pack);
// Groups match on the board size alone (a wrap-round Network board takes the place of a plain one).
const label = (d: unknown, sol: number[]) => String(def.sizeLabel(def.load({ n: 0, grade: 0, seed: 0, d, sol }))).replace(' · wraps', '');
/** Grades whose boards are always replaced (a new kind of board for that level). */
const force = new Set((arg('--force-grades') ?? '').split(',').filter(Boolean).map(Number));

interface Cand { d: unknown; sol: number[]; seed: number; fun: number; guesses: number; hi: number; steps: number }
const score = (d: unknown, sol: number[], seed = 0): Cand => {
  const t = trace(rules, d, sol, performance.now() + 20000);
  return { d, sol, seed, fun: funScore(t), guesses: t.tiers.filter((x) => x >= 5).length, hi: Math.max(0, ...t.tiers), steps: t.tiers.length };
};
/** Guessing allowed per grade: none below Expert, one at most there. */
const maxGuesses = (grade: number) => (grade >= 5 ? Number(arg('--expert-guesses') ?? 1) : 0);

// Old puzzles, grouped by grade and size label.
const groups = new Map<string, number[]>();
pack.puzzles.forEach((e, k) => {
  const key = `${e.grade}|${label(e.d, e.sol)}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key)!.push(k);
});

if (arg('--out')) {
  const minutes = Number(arg('--minutes') ?? 3);
  const m = await recipe.load();
  const out: Record<string, Cand[]> = {};
  const seen = new Set(pack.puzzles.map((e) => JSON.stringify(e.d)));
  for (const [key, idx] of groups) {
    const grade = Number(key.split('|')[0]);
    const rows = recipe.rows.filter((r: any) => r.grade === grade);
    const want = idx.length * 3, list: Cand[] = (out[key] = []);
    const t0 = Date.now();
    for (let s = 1; list.length < want && Date.now() - t0 < minutes * 60000 && s < 200000; s++) {
      const seed = 900001 + s * 7919 + grade * 104729;
      const row = rows[s % rows.length];
      let g: any = null;
      try { g = recipe.make(m, row, seed); } catch { g = null; }
      if (!g || label(g.d, g.sol) !== key.split('|')[1]) continue;
      const k = JSON.stringify(g.d);
      if (seen.has(k)) continue;
      seen.add(k);
      const c = score(g.d, g.sol, seed);
      if (c.fun > 0 && c.guesses <= maxGuesses(grade)) list.push(c);
    }
    console.log(`${type} ${key}: ${list.length}/${want} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  writeFileSync(`${arg('--out')}-${file}.json`, JSON.stringify(out));
} else if (arg('--combine')) {
  const f = `${arg('--combine')}-${file}.json`;
  if (!existsSync(f)) throw new Error(`no candidates at ${f}`);
  const cands = JSON.parse(readFileSync(f, 'utf8')) as Record<string, Cand[]>;
  const replaced: number[] = [];
  for (const [key, idx] of groups) {
    const old = idx.map((k) => score(pack.puzzles[k].d, pack.puzzles[k].sol));
    const oldFun = old.reduce((a, c) => a + c.fun, 0) / old.length, oldGuess = old.reduce((a, c) => a + c.guesses, 0);
    const pick = (cands[key] ?? []).sort((a, b) => b.fun - a.fun).slice(0, idx.length);
    if (pick.length < idx.length) { console.log(`${key}: kept (only ${pick.length} candidates)`); continue; }
    const newFun = pick.reduce((a, c) => a + c.fun, 0) / pick.length, newGuess = pick.reduce((a, c) => a + c.guesses, 0);
    const better = force.has(Number(key.split('|')[0])) || (oldGuess > newGuess && newFun >= oldFun - 0.02) || newFun > oldFun + 0.05;
    console.log(`${key}: fun ${oldFun.toFixed(2)} -> ${newFun.toFixed(2)}, guesses ${oldGuess} -> ${newGuess}: ${better ? 'REPLACED' : 'kept'}`);
    if (!better) continue;
    // Easiest first within the group, in the old numbers' places.
    pick.sort((a, b) => a.hi - b.hi || a.steps - b.steps);
    idx.forEach((k, j) => { const e = pack.puzzles[k]; pack.puzzles[k] = { n: e.n, grade: e.grade, seed: pick[j].seed, d: pick[j].d, sol: pick[j].sol }; replaced.push(e.n); });
  }
  if (!replaced.length) { console.log('nothing replaced'); process.exit(0); }
  pack.version = Math.max(3, pack.version);
  writeFileSync(PACK, JSON.stringify(pack));
  // Number ranges replaced, for the store's migration.
  // A second pass on the same pack adds to the ranges the first pass replaced.
  const RF = new URL('../src/packs/fun-v3-replaced.json', import.meta.url);
  const all = JSON.parse(readFileSync(RF, 'utf8'));
  for (const [a, b] of (all[file] ?? []) as [number, number][]) for (let n = a; n <= b; n++) if (!replaced.includes(n)) replaced.push(n);
  replaced.sort((a, b) => a - b);
  const ranges: [number, number][] = [];
  for (const n of replaced) { const r = ranges[ranges.length - 1]; if (r && r[1] === n - 1) r[1] = n; else ranges.push([n, n]); }
  all[file] = ranges;
  writeFileSync(RF, JSON.stringify(all));
  console.log(`${type}: replaced ${replaced.length}, pack v${pack.version}, ranges ${JSON.stringify(ranges)}`);
}
