/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'vitest';
import { makeFresh, recipeFor } from './make';
import { RECIPES } from './recipes';
import { funScore, trace } from './fun';
import { cloneSt, type PackEntry, type PuzzleDef } from '../puzzles/kit';
import { readdirSync, readFileSync } from 'node:fs';

const DIR = new URL('../puzzles/', import.meta.url);
const KIT_IDS = readdirSync(DIR, { withFileTypes: true }).filter((e) => e.isDirectory())
  .map((e) => /id: '([a-z-]+)'/.exec(readFileSync(new URL(`${e.name}/def.tsx`, DIR), 'utf8'))![1]);

describe('Endless', () => {
  it('has a recipe for every puzzle, with all four levels', () => {
    for (const id of [...KIT_IDS, 'tents']) {
      const r = recipeFor(id);
      expect(r, id).toBeTruthy();
      for (const g of [2, 3, 4, 5]) expect(r!.rows.some((x) => x.grade === g), `${id} grade ${g}`).toBe(true);
    }
    expect(Object.keys(RECIPES).length).toBe(KIT_IDS.length);
  });

  // No time limit, so the comparison is the same on any machine.
  const FIXED = { count: 3, min: 3, ms: Infinity };

  it('makes the same puzzle from the same seed', async () => {
    const a = await makeFresh('binary', 3, 12345, true, FIXED);
    const b = await makeFresh('binary', 3, 12345, true, FIXED);
    expect(a).toEqual(b);
    expect(a.grade).toBe(3);
  });

  it('keeps the candidate that is most fun to solve', async () => {
    const rules = await RECIPES.binary.rules!();
    for (const seed of [5, 6, 7]) {
      const first = await makeFresh('binary', 4, seed, false, { count: 1, min: 1, ms: Infinity });
      const best = await makeFresh('binary', 4, seed, false, { count: 4, min: 4, ms: Infinity });
      // The first candidate is among the four compared, so the pick is at least as fun.
      expect(funScore(trace(rules, best.d, best.sol))).toBeGreaterThanOrEqual(funScore(trace(rules, first.d, first.sol)));
    }
  }, 120_000);

  it('measures fun with the same steps as each puzzle\'s hint', async () => {
    const dirs = readdirSync(DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    for (const dir of dirs) {
      const mod = await import(`../puzzles/${dir}/def.tsx`);
      const def = Object.values(mod).find((x: any) => x && typeof x.deductions === 'function') as PuzzleDef<any, any>;
      const rules = await recipeFor(def.id)!.rules!();
      const pack = JSON.parse(readFileSync(new URL(`../packs/${dir}.json`, import.meta.url), 'utf8')) as { puzzles: PackEntry<any>[] };
      // The first, middle and last puzzle of each grade: the hint's own steps, from the puzzle's own start, until it is solved.
      for (const g of [2, 3, 4, 5]) for (const e of ((ps) => [ps[0], ps[ps.length >> 1], ps[ps.length - 1]])(pack.puzzles.filter((x) => x.grade === g))) {
        const p = def.load(e), sol = Uint8Array.from(e.sol);
        let st = def.empty(p);
        const want: string[] = [];
        for (let k = 0; k < 4000 && !def.solved(p, st, sol); k++) {
          const d = def.deductions(p, st)[0];
          if (!d) break;
          want.push(d.technique);
          if (def.applyHint) st = def.applyHint(p, st, d);
          else { st = cloneSt(st); for (const x of d.set) st.v[x.i] = x.v; }
        }
        expect(def.solved(p, st, sol), `${dir} #${e.n} hint`).toBe(true);
        const t = trace(rules, e.d, e.sol);
        expect(t.done, `${dir} #${e.n}`).toBe(true);
        expect(t.techs, `${dir} #${e.n}`).toEqual(want);
        expect(funScore(t), `${dir} #${e.n}`).toBeGreaterThan(0);
      }
    }
  }, 300_000);

  it('makes an Easy puzzle of every kind', async () => {
    for (const id of [...KIT_IDS, 'tents']) {
      const f = await makeFresh(id, 2, 4242, true);
      expect(f.d, id).toBeTruthy();
      expect(f.grade).toBe(2);
    }
  }, 120_000);

  // Every kind at every level takes a couple of minutes: run with ENDLESS_ALL=1.
  it.skipIf(!process.env.ENDLESS_ALL)('makes a quick puzzle at every level', async () => {
    for (const id of [...KIT_IDS, 'tents']) {
      for (const g of [2, 3, 4, 5]) {
        const f = await makeFresh(id, g, 777 + g, true);
        expect(f.d, `${id} ${g}`).toBeTruthy();
      }
    }
  }, 900_000);
});
