import { describe, expect, it } from 'vitest';
import { makeFresh, recipeFor } from './make';
import { RECIPES } from './recipes';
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

  it('makes the same puzzle from the same seed', async () => {
    const a = await makeFresh('binary', 3, 12345, true);
    const b = await makeFresh('binary', 3, 12345, true);
    expect(a).toEqual(b);
    expect(a.grade).toBe(3);
  });

  // Every puzzle, every level, quick settings: each must come out in a few seconds.
  it('makes a quick puzzle at every level', async () => {
    for (const id of [...KIT_IDS, 'tents']) {
      for (const g of [2, 3, 4, 5]) {
        const f = await makeFresh(id, g, 777 + g, true);
        expect(f.d, `${id} ${g}`).toBeTruthy();
      }
    }
  }, 900_000);
});
