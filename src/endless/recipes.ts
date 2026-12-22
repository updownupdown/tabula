/**
 * How to make one puzzle of each difficulty, for Endless. Each recipe is the
 * pack script's plan (scripts/gen-*.ts): the board sizes and settings of each
 * difficulty, and the test a generated puzzle must pass to count as that
 * difficulty. Rows marked slow take seconds on a phone; they are made ahead
 * of time in the background, never while the player waits.
 *
 * Where a pack was later reworked (less guessing in v2, more fun in v3), each
 * row's test asks for the technique tiers the published pack's puzzles of
 * that level and size actually need, so Endless plays like the numbered
 * puzzles. rules gives make.ts the hint steps it uses to pick the most fun
 * of a few candidates (see fun.ts).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { rulesFor } from './fun';
import type { Recipe } from './types';

const ADD = ['+'], ALL = ['+', '−', '×', '÷'];
const FLEET: Record<number, number[]> = { 6: [3, 2, 2, 1, 1, 1], 7: [4, 3, 2, 2, 1, 1, 1], 8: [4, 3, 3, 2, 2, 1, 1, 1], 9: [4, 3, 3, 2, 2, 2, 1, 1, 1] };

export const RECIPES: Record<string, Recipe> = {
  // scripts/gen-arrows.ts
  "arrows": {
    load: () => import('../puzzles/arrows/generator'),
    rules: () => import('../puzzles/arrows/engine').then((e) => rulesFor('arrows', e)),
    rows: [
      { grade: 2, size: 3, maxTier: 4, tiers: [4] },
      { grade: 2, size: 4, maxTier: 4, tiers: [4] },
      { grade: 3, size: 5, maxTier: 4, tiers: [4] },
      { grade: 3, size: 6, maxTier: 4, tiers: [4] },
      { grade: 4, size: 4, maxTier: 4, tiers: [4] },
      { grade: 4, size: 5, maxTier: 4, tiers: [4] },
      { grade: 5, size: 6, maxTier: 4, tiers: [4] },
      { grade: 5, size: 7, maxTier: 4, tiers: [4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-balloons.ts
  "balloons": {
    load: () => import('../puzzles/balloons/generator'),
    rules: () => import('../puzzles/balloons/engine').then((e) => rulesFor('balloons', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 7, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 4, size: 8, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 5, size: 9, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 5, size: 10, maxTier: 4, tiers: [2, 3, 4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-between.ts
  "between": {
    load: () => import('../puzzles/between/generator'),
    rules: () => import('../puzzles/between/engine').then((e) => rulesFor('between', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 5, maxTier: 3, tiers: [3] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 6, maxTier: 4, tiers: [3, 4] },
      { grade: 4, size: 7, maxTier: 4, tiers: [3, 4] },
      { grade: 5, size: 6, maxTier: 5, tiers: [5] },
      { grade: 5, size: 7, maxTier: 5, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-binary.ts
  "binary": {
    load: () => import('../puzzles/binary/generator'),
    rules: () => import('../puzzles/binary/engine').then((e) => rulesFor('binary', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 2, size: 8, maxTier: 3, tiers: [2, 3] },
      { grade: 3, size: 8, maxTier: 3, tiers: [3] },
      { grade: 3, size: 10, maxTier: 3, tiers: [3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 4, size: 10, maxTier: 3, tiers: [3] },
      { grade: 5, size: 10, maxTier: 3, tiers: [3] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-blocks.ts
  "blocks": {
    load: () => import('../puzzles/blocks/generator'),
    rules: () => import('../puzzles/blocks/engine').then((e) => rulesFor('blocks', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 2, size: 7, maxTier: 1, tiers: [1] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 3, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 4, size: 9, maxTier: 3, tiers: [3] },
      { grade: 5, size: 8, maxTier: 3, tiers: [3] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-bridges.ts
  "bridges": {
    load: () => import('../puzzles/bridges/generator'),
    rules: () => import('../puzzles/bridges/engine').then((e) => rulesFor('bridges', e)),
    rows: [
      { grade: 2, size: 7, islands: 10, tiers: [1, 2] },
      { grade: 2, size: 9, islands: 15, tiers: [1, 2] },
      { grade: 3, size: 9, islands: 16, tiers: [3] },
      { grade: 3, size: 10, islands: 20, tiers: [2, 3] },
      { grade: 4, size: 11, islands: 24, tiers: [3] },
      { grade: 4, size: 12, islands: 30, tiers: [3] },
      { grade: 5, size: 11, islands: 26, tiers: [5] },
      { grade: 5, size: 12, islands: 32, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.islands);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-cages.ts
  "cages": {
    load: () => import('../puzzles/cages/generator'),
    rules: () => import('../puzzles/cages/engine').then((e) => rulesFor('cages', e)),
    rows: [
      { grade: 2, size: 4, ops: ADD, singles: 2, maxSize: 3, tiers: [1, 2] },
      { grade: 2, size: 4, ops: ALL, singles: 1, maxSize: 3, tiers: [1, 2] },
      { grade: 3, size: 5, ops: ALL, singles: 1, maxSize: 3, tiers: [2, 3] },
      { grade: 3, size: 6, ops: ALL, singles: 2, maxSize: 3, tiers: [2] },
      { grade: 4, size: 6, ops: ALL, singles: 1, maxSize: 4, tiers: [3, 4] },
      { grade: 4, size: 7, ops: ALL, singles: 1, maxSize: 3, tiers: [2, 3] },
      { grade: 5, size: 6, ops: ALL, singles: 0, maxSize: 4, tiers: [5] },
      { grade: 5, size: 7, ops: ALL, singles: 1, maxSize: 4, tiers: [4, 5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, { ops: spec.ops, singles: spec.singles, maxSize: spec.maxSize, maxTier: Math.max(...spec.tiers) });
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-from-recipe.ts cipher
  "cipher": {
    load: () => import('../puzzles/cipher/generator'),
    rules: () => import('../puzzles/cipher/engine').then((e) => rulesFor('cipher', e)),
    rows: [
      { grade: 2, lens: [3, 3], least: 6, maxTier: 3, tiers: [2, 3], known: 2 },
      { grade: 2, lens: [4, 3], least: 6, maxTier: 2, tiers: [2], known: 2 },
      { grade: 3, lens: [4, 3], least: 7, maxTier: 3, tiers: [3], known: 1 },
      { grade: 3, lens: [4, 4], least: 7, maxTier: 3, tiers: [3], known: 1 },
      { grade: 4, lens: [4, 4], least: 7, maxTier: 4, tiers: [4], known: 1 },
      { grade: 4, lens: [5, 4], least: 8, maxTier: 3, tiers: [3], known: 0 },
      { grade: 5, lens: [4, 4], least: 7, maxTier: 4, tiers: [4], known: 0 },
      { grade: 5, lens: [5, 5], least: 8, maxTier: 4, tiers: [4], known: 0 },
      { grade: 5, lens: [4, 4, 4], least: 8, maxTier: 4, tiers: [4], known: 1 },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.lens, spec.least, seed, spec.maxTier, spec.known);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-from-recipe.ts code
  "code": {
    load: () => import('../puzzles/code/generator'),
    rules: () => import('../puzzles/code/engine').then((e) => rulesFor('code', e)),
    rows: [
      { grade: 2, len: 3, top: 6, maxTier: 3, tiers: [2, 3] },
      { grade: 2, len: 4, top: 6, maxTier: 2, tiers: [2] },
      { grade: 3, len: 4, top: 6, maxTier: 3, tiers: [3] },
      { grade: 3, len: 4, top: 7, maxTier: 3, tiers: [2, 3] },
      { grade: 4, len: 4, top: 8, maxTier: 4, tiers: [3, 4] },
      { grade: 5, len: 5, top: 8, maxTier: 4, tiers: [4] },
      { grade: 5, len: 5, top: 9, maxTier: 4, tiers: [4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.len, spec.top, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-colournono.ts
  "colournono": {
    load: () => import('../puzzles/colournono/generator'),
    rules: () => import('../puzzles/colournono/engine').then((e) => rulesFor('colournono', e)),
    rows: [
      { grade: 2, size: 5, colours: 2, pick: 'easy' },
      { grade: 2, size: 8, colours: 2, pick: 'easy' },
      { grade: 3, size: 10, colours: 2, pick: 'mid' },
      { grade: 3, size: 10, colours: 3, pick: 'mid' },
      { grade: 4, size: 12, colours: 3, pick: 'hard' },
      { grade: 5, size: 15, colours: 3, pick: 'hard' },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, spec.colours, seed);
      if (!g) return null;
      return { d: g.p, sol: g.sol, score: g.steps + (g.tier >= 5 ? 100 : 0) };
    }, pick: true,
  },
  // scripts/gen-countryroad.ts
  "countryroad": {
    load: () => import('../puzzles/countryroad/generator'),
    rules: () => import('../puzzles/countryroad/engine').then((e) => rulesFor('countryroad', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 3, tiers: [1, 2, 3] },
      { grade: 2, size: 6, maxTier: 3, tiers: [1, 2, 3] },
      { grade: 3, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 6, maxTier: 4, tiers: [4] },
      { grade: 4, size: 7, maxTier: 4, tiers: [4] },
      { grade: 5, size: 8, maxTier: 4, tiers: [4] },
      { grade: 5, size: 9, maxTier: 4, tiers: [4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-crosssums.ts
  "cross-sums": {
    load: () => import('../puzzles/crosssums/generator'),
    rules: () => import('../puzzles/crosssums/engine').then((e) => rulesFor('crosssums', e)),
    rows: [
      { grade: 2, size: 7, maxRun: 4, pull: 1.2 },
      { grade: 3, size: 8, maxRun: 5, pull: 0.9 },
      { grade: 4, size: 9, maxRun: 5, pull: 0.6 },
      { grade: 5, size: 10, maxRun: 6, pull: 0.4, slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxRun, spec.pull);
      if (!g) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-detour.ts
  "detour": {
    load: () => import('../puzzles/detour/generator'),
    rules: () => import('../puzzles/detour/engine').then((e) => rulesFor('detour', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 3, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 2, tiers: [2] },
      { grade: 5, size: 9, maxTier: 2, tiers: [2] },
      { grade: 5, size: 10, maxTier: 2, tiers: [2], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-dominoes.ts
  "dominoes": {
    load: () => import('../puzzles/dominoes/generator'),
    rules: () => import('../puzzles/dominoes/engine').then((e) => rulesFor('dominoes', e)),
    rows: [
      { grade: 2, size: 3, maxTier: 3, tiers: [2, 3] },
      { grade: 2, size: 4, maxTier: 3, tiers: [2, 3] },
      { grade: 3, size: 5, maxTier: 4, tiers: [4] },
      { grade: 3, size: 6, maxTier: 4, tiers: [4] },
      { grade: 4, size: 5, maxTier: 4, tiers: [4] },
      { grade: 4, size: 7, maxTier: 4, tiers: [4] },
      { grade: 5, size: 6, maxTier: 4, tiers: [4] },
      { grade: 5, size: 7, maxTier: 4, tiers: [4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-dotpairs.ts
  "dotpairs": {
    load: () => import('../puzzles/dotpairs/generator'),
    rules: () => import('../puzzles/dotpairs/engine').then((e) => rulesFor('dotpairs', e)),
    rows: [
      { grade: 2, size: 4, maxTier: 2, tiers: [2] },
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 3, tiers: [2, 3] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 5, size: 8, maxTier: 5, tiers: [5] },
      { grade: 5, size: 9, maxTier: 5, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-doubles.ts
  "doubles": {
    load: () => import('../puzzles/doubles/generator'),
    rules: () => import('../puzzles/doubles/engine').then((e) => rulesFor('doubles', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 3, tiers: [3] },
      { grade: 2, size: 7, maxTier: 3, tiers: [2, 3], slow: true },
      { grade: 3, size: 6, maxTier: 3, tiers: [3] },
      { grade: 3, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 8, maxTier: 5, tiers: [2, 3], slow: true }, // as before: the pack's are all tier 3, but asking the generator for that takes 15 times longer
      { grade: 5, size: 9, maxTier: 3, tiers: [3], slow: true },
      { grade: 5, size: 9, maxTier: 3, tiers: [3], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-fleet.ts
  "fleet": {
    load: () => import('../puzzles/fleet/generator'),
    rules: () => import('../puzzles/fleet/engine').then((e) => rulesFor('fleet', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 2, size: 7, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 3, tiers: [3] },
      { grade: 3, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 5, size: 8, maxTier: 3, tiers: [3] },
      { grade: 5, size: 9, maxTier: 3, tiers: [3] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, FLEET[spec.size], seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-fourcolours.ts
  "fourcolours": {
    load: () => import('../puzzles/fourcolours/generator'),
    rules: () => import('../puzzles/fourcolours/engine').then((e) => rulesFor('fourcolours', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 2, tiers: [2], area: 4 },
      { grade: 2, size: 7, maxTier: 2, tiers: [2], area: 4 },
      { grade: 3, size: 8, maxTier: 2, tiers: [2], area: 5 },
      { grade: 4, size: 10, maxTier: 2, tiers: [2], area: 5 },
      { grade: 5, size: 12, maxTier: 2, tiers: [2], area: 6 },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier, spec.area);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-futoshiki.ts
  "futoshiki": {
    load: () => import('../puzzles/futoshiki/generator'),
    rules: () => import('../puzzles/futoshiki/engine').then((e) => rulesFor('futoshiki', e)),
    rows: [
      { grade: 2, size: 4, tiers: [2], maxTier: 2 },
      { grade: 2, size: 5, tiers: [2], maxTier: 2 },
      { grade: 3, size: 6, tiers: [2, 3], maxTier: 3 },
      { grade: 3, size: 7, tiers: [2, 3, 4], maxTier: 4 },
      { grade: 4, size: 5, tiers: [3], maxTier: 3 },
      { grade: 4, size: 6, tiers: [3, 4], maxTier: 4 },
      { grade: 4, size: 7, tiers: [3, 4], maxTier: 4 },
      { grade: 5, size: 6, tiers: [4], maxTier: 4 },
      { grade: 5, size: 7, tiers: [4], maxTier: 4 },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.p, sol: g.sol };
    },
  },
  // scripts/gen-galaxies.ts
  "galaxies": {
    load: () => import('../puzzles/galaxies/generator'),
    rules: () => import('../puzzles/galaxies/engine').then((e) => rulesFor('galaxies', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 9, maxTier: 2, tiers: [2] },
      { grade: 5, size: 8, maxTier: 2, tiers: [2] },
      { grade: 5, size: 9, maxTier: 2, tiers: [2] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-golf.ts
  "golf": {
    load: () => import('../puzzles/golf/generator'),
    rules: () => import('../puzzles/golf/engine').then((e) => rulesFor('golf', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [2], balls: 4, top: 3 },
      { grade: 2, size: 6, maxTier: 2, tiers: [2], balls: 5, top: 4 },
      { grade: 3, size: 7, maxTier: 3, tiers: [2, 3], balls: 7, top: 4 },
      { grade: 4, size: 8, maxTier: 3, tiers: [3], balls: 9, top: 5 },
      { grade: 5, size: 9, maxTier: 3, tiers: [3], balls: 11, top: 5 },
      { grade: 5, size: 10, maxTier: 3, tiers: [3], balls: 13, top: 5 },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier, spec.balls, spec.top);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-islands.ts
  "islands": {
    load: () => import('../puzzles/islands/generator'),
    rules: () => import('../puzzles/islands/engine').then((e) => rulesFor('islands', e)),
    rows: [
      { grade: 2, size: 6, tiers: [1, 2], guesses: 0 },
      { grade: 2, size: 7, tiers: [2, 3], guesses: 0 },
      { grade: 3, size: 7, tiers: [3, 4], guesses: 0 },
      { grade: 3, size: 8, tiers: [2, 3], guesses: 0, slow: true },
      { grade: 4, size: 8, tiers: [4, 5], guesses: 1, slow: true },
      { grade: 4, size: 9, tiers: [3, 4], guesses: 0, slow: true },
      { grade: 5, size: 9, tiers: [5], guesses: 2, slow: true },
      { grade: 5, size: 10, tiers: [4, 5], guesses: 2, slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, 5, m.SHAPES[spec.size]);
      if (!g || !spec.tiers.includes(g.tier) || g.techs.filter((t: string) => t === 'what-if').length > spec.guesses) return null;
      return { d: g.d, sol: g.sol };
    },
  },

  // scripts/gen-killer.ts
  "killer": {
    load: () => import('../puzzles/killer/generator'),
    rules: () => import('../puzzles/killer/engine').then((e) => rulesFor('killer', e)),
    rows: [
      { grade: 2, size: 6, tiers: [2, 3], givens: 1 },
      { grade: 3, size: 6, tiers: [2, 3, 4], givens: 1 },
      { grade: 3, size: 9, tiers: [3, 4], givens: 2 },
      { grade: 4, size: 9, tiers: [3, 4], givens: 2 },
      { grade: 5, size: 9, tiers: [4], givens: 2 },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.givens);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-from-recipe.ts lasers
  "lasers": {
    load: () => import('../puzzles/lasers/generator'),
    rules: () => import('../puzzles/lasers/engine').then((e) => rulesFor('lasers', e)),
    rows: [
      { grade: 2, size: 4, rooms: 5, maxTier: 2, tiers: [2] },
      { grade: 2, size: 5, rooms: 6, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 5, rooms: 7, maxTier: 3, tiers: [2, 3] },
      { grade: 4, size: 6, rooms: 9, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 5, size: 6, rooms: 10, maxTier: 4, tiers: [4] },
      { grade: 5, size: 7, rooms: 12, maxTier: 4, tiers: [3, 4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.rooms, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-letters.ts
  "letters": {
    load: () => import('../puzzles/letters/generator'),
    rules: () => import('../puzzles/letters/engine').then((e) => rulesFor('letters', e)),
    rows: [
      { grade: 2, size: 4, letters: 3, maxTier: 2, tiers: [2] },
      { grade: 2, size: 5, letters: 4, maxTier: 2, tiers: [2] },
      { grade: 3, size: 5, letters: 3, maxTier: 3, tiers: [3] },
      { grade: 3, size: 6, letters: 5, maxTier: 2, tiers: [2] },
      { grade: 4, size: 6, letters: 4, maxTier: 3, tiers: [3] },
      { grade: 4, size: 7, letters: 5, maxTier: 3, tiers: [3] },
      { grade: 5, size: 6, letters: 4, maxTier: 5, tiers: [5] },
      { grade: 5, size: 7, letters: 5, maxTier: 5, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.letters, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-from-recipe.ts liars
  "liars": {
    load: () => import('../puzzles/liars/generator'),
    rules: () => import('../puzzles/liars/engine').then((e) => rulesFor('liars', e)),
    rows: [
      { grade: 2, size: 4, maxTier: 2, tiers: [1, 2], slip: 8, known: 3 },
      { grade: 2, size: 5, maxTier: 2, tiers: [1, 2], slip: 8, known: 4 },
      { grade: 3, size: 5, maxTier: 3, tiers: [3], slip: 4, known: 3 },
      { grade: 3, size: 6, maxTier: 3, tiers: [3], slip: 4, known: 4 },
      { grade: 4, size: 6, maxTier: 4, tiers: [3, 4], slip: 4, known: 2 },
      { grade: 5, size: 6, maxTier: 4, tiers: [4], slip: 4, known: 0 },
      { grade: 5, size: 7, maxTier: 4, tiers: [4], slip: 3, known: 1 },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier, spec.slip, spec.known);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-lighthouses.ts
  "lighthouses": {
    load: () => import('../puzzles/lighthouses/generator'),
    rules: () => import('../puzzles/lighthouses/engine').then((e) => rulesFor('lighthouses', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 2, size: 7, maxTier: 2, tiers: [2] },
      { grade: 3, size: 8, maxTier: 4, tiers: [4] },
      { grade: 4, size: 8, maxTier: 4, tiers: [4] },
      { grade: 4, size: 9, maxTier: 4, tiers: [4] },
      { grade: 5, size: 10, maxTier: 4, tiers: [4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-lights.ts
  "lights": {
    load: () => import('../puzzles/lights/generator'),
    rules: () => import('../puzzles/lights/engine').then((e) => rulesFor('lights', e)),
    rows: [
      { grade: 2, size: 7, tiers: [2], maxTier: 2 },
      { grade: 2, size: 8, tiers: [2], maxTier: 2 },
      { grade: 3, size: 10, tiers: [2], maxTier: 2 },
      { grade: 4, size: 7, tiers: [2], maxTier: 2 },
      { grade: 4, size: 10, tiers: [2], maxTier: 2 },
      { grade: 5, size: 12, tiers: [2], maxTier: 2 },
      { grade: 5, size: 14, tiers: [2], maxTier: 2 },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, { maxTier: spec.maxTier, density: 0.3 });
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-links.ts
  "links": {
    load: () => import('../puzzles/links/generator'),
    rules: () => import('../puzzles/links/engine').then((e) => rulesFor('links', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 3, tiers: [3] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [2, 3] },
      { grade: 5, size: 7, maxTier: 5, tiers: [5] },
      { grade: 5, size: 8, maxTier: 5, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-loop.ts
  "loop": {
    load: () => import('../puzzles/loop/generator'),
    rules: () => import('../puzzles/loop/engine').then((e) => rulesFor('loop', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 4, size: 7, maxTier: 3, tiers: [3] },
      { grade: 5, size: 8, maxTier: 3, tiers: [3] },
      { grade: 5, size: 10, maxTier: 3, tiers: [3], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, { maxTier: spec.maxTier });
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-magnets.ts
  "magnets": {
    load: () => import('../puzzles/magnets/generator'),
    rules: () => import('../puzzles/magnets/engine').then((e) => rulesFor('magnets', e)),
    rows: [
      { grade: 2, rows: 4, cols: 4, hide: 0, maxTier: 2, tiers: [1, 2] },
      { grade: 2, rows: 5, cols: 6, hide: 0, maxTier: 2, tiers: [1, 2] },
      { grade: 3, rows: 6, cols: 6, hide: 0, maxTier: 2, tiers: [2] },
      { grade: 3, rows: 7, cols: 8, hide: 0, maxTier: 2, tiers: [2] },
      { grade: 4, rows: 8, cols: 8, hide: 0, maxTier: 2, tiers: [2] },
      { grade: 4, rows: 8, cols: 8, hide: 8, maxTier: 2, tiers: [2] },
      { grade: 5, rows: 6, cols: 6, hide: 8, maxTier: 5, tiers: [5] },
      { grade: 5, rows: 8, cols: 8, hide: 12, maxTier: 5, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.rows, spec.cols, seed, spec.maxTier, spec.hide);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-mines.ts
  "mines": {
    load: () => import('../puzzles/mines/generator'),
    rules: () => import('../puzzles/mines/engine').then((e) => rulesFor('mines', e)),
    rows: [
      { grade: 2, rows: 8, cols: 8, mines: 10, tiers: [2] },
      { grade: 2, rows: 9, cols: 9, mines: 13, tiers: [2] },
      { grade: 3, rows: 9, cols: 9, mines: 14, tiers: [2, 3] },
      { grade: 3, rows: 10, cols: 10, mines: 18, tiers: [2, 3] },
      { grade: 4, rows: 10, cols: 10, mines: 18, tiers: [3] },
      { grade: 4, rows: 12, cols: 9, mines: 21, tiers: [3] },
      { grade: 5, rows: 12, cols: 9, mines: 22, tiers: [3] },
      { grade: 5, rows: 14, cols: 10, mines: 30, tiers: [3] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.rows, spec.cols, spec.mines, seed);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-mirrors.ts
  "mirrors": {
    load: () => import('../puzzles/mirrors/generator'),
    rules: () => import('../puzzles/mirrors/engine').then((e) => rulesFor('mirrors', e)),
    rows: [
      { grade: 2, size: 4, maxTier: 2, tiers: [2] },
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 3, size: 5, maxTier: 3, tiers: [3] },
      { grade: 3, size: 6, maxTier: 3, tiers: [3] },
      { grade: 4, size: 6, maxTier: 3, tiers: [3] },
      { grade: 4, size: 7, maxTier: 3, tiers: [3] },
      { grade: 5, size: 7, maxTier: 3, tiers: [3] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-from-recipe.ts mobile
  "mobile": {
    load: () => import('../puzzles/mobile/generator'),
    rules: () => import('../puzzles/mobile/engine').then((e) => rulesFor('mobile', e)),
    rows: [
      { grade: 2, n: 4, maxTier: 3, tiers: [2, 3] },
      { grade: 2, n: 5, maxTier: 2, tiers: [2] },
      { grade: 3, n: 5, maxTier: 3, tiers: [3] },
      { grade: 3, n: 6, maxTier: 3, tiers: [2, 3] },
      { grade: 4, n: 6, maxTier: 4, tiers: [4] },
      { grade: 4, n: 7, maxTier: 3, tiers: [2, 3] },
      { grade: 5, n: 7, maxTier: 4, tiers: [4] },
      { grade: 5, n: 8, maxTier: 4, tiers: [3, 4], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.n, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-mosaic.ts
  "mosaic": {
    load: () => import('../puzzles/mosaic/generator'),
    rules: () => import('../puzzles/mosaic/engine').then((e) => rulesFor('mosaic', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 3, tiers: [3] },
      { grade: 2, size: 8, maxTier: 3, tiers: [3] },
      { grade: 3, size: 8, maxTier: 3, tiers: [3] },
      { grade: 3, size: 10, maxTier: 3, tiers: [3] },
      { grade: 4, size: 10, maxTier: 3, tiers: [3] },
      { grade: 5, size: 12, maxTier: 3, tiers: [3] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-network.ts
  "network": {
    load: () => import('../puzzles/network/generator'),
    rules: () => import('../puzzles/network/engine').then((e) => rulesFor('network', e)),
    rows: [
      { grade: 2, size: 4, maxTier: 1, tiers: [1] },
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 3, size: 6, maxTier: 1, tiers: [1] },
      { grade: 3, size: 7, maxTier: 1, tiers: [1] },
      { grade: 4, size: 7, maxTier: 3, tiers: [2, 3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [2, 3] },
      { grade: 5, size: 8, maxTier: 5, tiers: [2, 3, 4], wrap: true }, // boards that wrap round the edges
      { grade: 5, size: 9, maxTier: 5, tiers: [2, 3, 4], wrap: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier, !!spec.wrap);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-nonograms.ts
  "nonograms": {
    load: () => import('../puzzles/nonograms/generator'),
    rules: () => import('../puzzles/nonograms/engine').then((e) => rulesFor('nonograms', e)),
    rows: [
      { grade: 2, size: 5, density: 0.55, pick: 'easy' },
      { grade: 2, size: 8, density: 0.55, pick: 'easy' },
      { grade: 3, size: 10, density: 0.5, pick: 'mid' },
      { grade: 4, size: 12, density: 0.48, pick: 'hard' },
      { grade: 5, size: 15, density: 0.46, pick: 'hard' },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.density);
      if (!g) return null;
      return { d: g.p, sol: g.sol, score: g.steps + (g.tier >= 5 ? 100 : 0) };
    }, pick: true,
  },
  // scripts/gen-numberplace.ts
  "numberplace": {
    load: () => import('../puzzles/numberplace/generator'),
    rules: () => import('../puzzles/numberplace/engine').then((e) => rulesFor('numberplace', e)),
    rows: [
      { grade: 2, size: 6, target: 0, tiers: [1, 2] },
      { grade: 2, size: 9, target: 36, tiers: [1, 2] },
      { grade: 3, size: 9, target: 0, tiers: [2, 3] },
      { grade: 3, size: 9, target: 0, tiers: [2, 3] },
      { grade: 4, size: 9, target: 0, tiers: [3, 4] },
      { grade: 5, size: 9, target: 0, tiers: [4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.target);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-from-recipe.ts numfit
  "numfit": {
    load: () => import('../puzzles/numfit/generator'),
    rules: () => import('../puzzles/numfit/engine').then((e) => rulesFor('numfit', e)),
    rows: [
      { grade: 2, size: 5, digits: 6, maxTier: 2, tiers: [1, 2] },
      { grade: 2, size: 6, digits: 7, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 7, digits: 5, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 4, size: 8, digits: 5, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 5, size: 8, digits: 4, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 5, size: 9, digits: 6, maxTier: 4, tiers: [2, 3, 4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.digits, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-numpath.ts
  "numpath": {
    load: () => import('../puzzles/numpath/generator'),
    rules: () => import('../puzzles/numpath/engine').then((e) => rulesFor('numpath', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 8, maxTier: 2, tiers: [2] },
      { grade: 5, size: 8, maxTier: 3, tiers: [2, 3] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-from-recipe.ts packing
  "packing": {
    load: () => import('../puzzles/packing/generator'),
    rules: () => import('../puzzles/packing/engine').then((e) => rulesFor('packing', e)),
    rows: [
      { grade: 2, rows: 5, cols: 5, pieces: 4, maxTier: 2, tiers: [1, 2] },
      { grade: 3, rows: 6, cols: 5, pieces: 5, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 4, rows: 6, cols: 6, pieces: 6, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 5, rows: 7, cols: 6, pieces: 7, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 5, rows: 7, cols: 7, pieces: 8, maxTier: 4, tiers: [2, 3, 4], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.rows, spec.cols, spec.pieces, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-pearls.ts
  "pearls": {
    load: () => import('../puzzles/pearls/generator'),
    rules: () => import('../puzzles/pearls/engine').then((e) => rulesFor('pearls', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 3, tiers: [2, 3] },
      { grade: 2, size: 6, maxTier: 3, tiers: [2, 3] },
      { grade: 3, size: 6, maxTier: 4, tiers: [3, 4] },
      { grade: 3, size: 8, maxTier: 4, tiers: [4] },
      { grade: 4, size: 8, maxTier: 4, tiers: [4] },
      { grade: 4, size: 10, maxTier: 4, tiers: [3, 4], slow: true },
      { grade: 5, size: 8, maxTier: 4, tiers: [3, 4] },
      { grade: 5, size: 10, maxTier: 5, tiers: [4, 5], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, { maxTier: spec.maxTier, fill: 0.75 + ((seed >> 3) % 4) * 0.08 });
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-rects.ts
  "rects": {
    load: () => import('../puzzles/rects/generator'),
    rules: () => import('../puzzles/rects/engine').then((e) => rulesFor('rects', e)),
    rows: [
      { grade: 2, size: 6, area: 8, tiers: [2, 3] },
      { grade: 2, size: 7, area: 9, tiers: [2, 3] },
      { grade: 3, size: 8, area: 12, tiers: [3, 4] },
      { grade: 3, size: 9, area: 12, tiers: [3, 4] },
      { grade: 4, size: 9, area: 14, tiers: [3, 4] },
      { grade: 4, size: 10, area: 14, tiers: [3, 4] },
      { grade: 5, size: 10, area: 16, tiers: [4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.area);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-regions.ts
  "regions": {
    load: () => import('../puzzles/regions/generator'),
    rules: () => import('../puzzles/regions/engine').then((e) => rulesFor('regions', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 3, tiers: [2, 3] },
      { grade: 3, size: 7, maxTier: 3, tiers: [2, 3] },
      { grade: 4, size: 7, maxTier: 3, tiers: [2, 3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [2, 3], slow: true },
      { grade: 5, size: 7, maxTier: 3, tiers: [2, 3], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-ripples.ts
  "ripples": {
    load: () => import('../puzzles/ripples/generator'),
    rules: () => import('../puzzles/ripples/engine').then((e) => rulesFor('ripples', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 3, tiers: [2, 3] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 2, tiers: [2] },
      { grade: 5, size: 6, maxTier: 3, tiers: [3] },
      { grade: 5, size: 7, maxTier: 3, tiers: [3] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-rooms.ts
  "rooms": {
    load: () => import('../puzzles/rooms/generator'),
    rules: () => import('../puzzles/rooms/engine').then((e) => rulesFor('rooms', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 2, size: 7, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 3, tiers: [3] },
      { grade: 3, size: 8, maxTier: 2, tiers: [2], slow: true },
      { grade: 4, size: 8, maxTier: 3, tiers: [3], slow: true },
      { grade: 5, size: 7, maxTier: 3, tiers: [3] },
      { grade: 5, size: 8, maxTier: 3, tiers: [3], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-runs.ts
  "runs": {
    load: () => import('../puzzles/runs/generator'),
    rules: () => import('../puzzles/runs/engine').then((e) => rulesFor('runs', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 2, tiers: [1, 2] },
      { grade: 2, size: 7, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 7, maxTier: 3, tiers: [3] },
      { grade: 3, size: 8, maxTier: 3, tiers: [3] },
      { grade: 4, size: 7, maxTier: 4, tiers: [4] },
      { grade: 4, size: 8, maxTier: 4, tiers: [4], slow: true },
      { grade: 5, size: 8, maxTier: 5, tiers: [5] },
      { grade: 5, size: 9, maxTier: 5, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-shade.ts
  "shade": {
    load: () => import('../puzzles/shade/generator'),
    rules: () => import('../puzzles/shade/engine').then((e) => rulesFor('shade', e)),
    rows: [
      { grade: 2, size: 5, tiers: [3] },
      { grade: 2, size: 6, tiers: [3] },
      { grade: 3, size: 7, tiers: [3, 4] },
      { grade: 3, size: 8, tiers: [3, 4] },
      { grade: 4, size: 6, tiers: [3, 4] },
      { grade: 4, size: 9, tiers: [3, 4] },
      { grade: 5, size: 8, tiers: [4] },
      { grade: 5, size: 10, tiers: [4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, 0.35);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-sight.ts
  "sight": {
    load: () => import('../puzzles/sight/generator'),
    rules: () => import('../puzzles/sight/engine').then((e) => rulesFor('sight', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 2, size: 7, maxTier: 1, tiers: [1] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 3, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 4, size: 9, maxTier: 3, tiers: [3] },
      { grade: 5, size: 9, maxTier: 3, tiers: [3] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-signpost.ts
  "signpost": {
    load: () => import('../puzzles/signpost/generator'),
    rules: () => import('../puzzles/signpost/engine').then((e) => rulesFor('signpost', e)),
    rows: [
      { grade: 2, size: 4, maxTier: 2, tiers: [2] },
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 3, size: 5, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 4, size: 6, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 2, tiers: [2] },
      { grade: 5, size: 6, maxTier: 2, tiers: [2] },
      { grade: 5, size: 7, maxTier: 2, tiers: [2], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-slant.ts
  "slant": {
    load: () => import('../puzzles/slant/generator'),
    rules: () => import('../puzzles/slant/engine').then((e) => rulesFor('slant', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 9, maxTier: 2, tiers: [2] },
      { grade: 5, size: 7, maxTier: 2, tiers: [2] },
      { grade: 5, size: 9, maxTier: 2, tiers: [2] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-stars.ts
  "stars": {
    load: () => import('../puzzles/stars/generator'),
    rules: () => import('../puzzles/stars/engine').then((e) => rulesFor('stars', e)),
    rows: [
      { grade: 2, size: 5, k: 1, tiers: [1, 2] },
      { grade: 2, size: 6, k: 1, tiers: [1, 2] },
      { grade: 3, size: 6, k: 1, tiers: [3] },
      { grade: 3, size: 7, k: 1, tiers: [2, 3] },
      { grade: 4, size: 8, k: 1, tiers: [3] },
      { grade: 4, size: 7, k: 1, tiers: [3] },
      { grade: 5, size: 9, k: 2, tiers: [3] },
      { grade: 5, size: 10, k: 2, tiers: [3], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.k, seed);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-statues.ts
  "statues": {
    load: () => import('../puzzles/statues/generator'),
    rules: () => import('../puzzles/statues/engine').then((e) => rulesFor('statues', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 3, tiers: [3], slow: true },
      { grade: 3, size: 7, maxTier: 3, tiers: [3], slow: true },
      { grade: 4, size: 6, maxTier: 3, tiers: [3], slow: true },
      { grade: 4, size: 7, maxTier: 3, tiers: [3], slow: true },
      { grade: 5, size: 7, maxTier: 3, tiers: [3], slow: true },
      { grade: 5, size: 7, maxTier: 3, tiers: [3] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-from-recipe.ts stones
  "stones": {
    load: () => import('../puzzles/stones/generator'),
    rules: () => import('../puzzles/stones/engine').then((e) => rulesFor('stones', e)),
    rows: [
      { grade: 2, size: 5, stones: 9, tiers: [2, 3], looks: 0 },
      { grade: 2, size: 6, stones: 11, tiers: [2, 3], looks: 0 },
      { grade: 3, size: 6, stones: 14, tiers: [2, 3, 4], looks: 0 },
      { grade: 4, size: 7, stones: 17, tiers: [4], looks: 0 },
      { grade: 5, size: 7, stones: 20, tiers: [4, 5], looks: 2 },
      { grade: 5, size: 8, stones: 21, tiers: [4, 5], looks: 2 },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.stones, seed);
      if (!g || !spec.tiers.includes(g.tier) || g.guesses > spec.looks) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-tanks.ts
  "tanks": {
    load: () => import('../puzzles/tanks/generator'),
    rules: () => import('../puzzles/tanks/engine').then((e) => rulesFor('tanks', e)),
    rows: [
      { grade: 2, size: 6, maxTier: 2, tiers: [2], hide: 0 },
      { grade: 2, size: 7, maxTier: 2, tiers: [2], hide: 0 },
      { grade: 3, size: 7, maxTier: 2, tiers: [2], hide: 0 },
      { grade: 3, size: 8, maxTier: 2, tiers: [2], hide: 0 },
      { grade: 4, size: 9, maxTier: 2, tiers: [2], hide: 2 },
      { grade: 4, size: 10, maxTier: 2, tiers: [2], hide: 2 },
      { grade: 5, size: 8, maxTier: 2, tiers: [2], hide: 4 },
      { grade: 5, size: 10, maxTier: 2, tiers: [2], hide: 3 },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier, spec.hide);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-tetro.ts
  "tetro": {
    load: () => import('../puzzles/tetro/generator'),
    rules: () => import('../puzzles/tetro/engine').then((e) => rulesFor('tetro', e)),
    rows: [
      { grade: 2, size: 6, tiers: [3] },
      { grade: 2, size: 7, tiers: [3] },
      { grade: 3, size: 6, tiers: [4] },
      { grade: 3, size: 7, tiers: [4] },
      { grade: 4, size: 8, tiers: [4] },
      { grade: 4, size: 9, tiers: [4], slow: true },
      { grade: 5, size: 7, tiers: [5] },
      { grade: 5, size: 8, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-thermo.ts
  "thermo": {
    load: () => import('../puzzles/thermo/generator'),
    rules: () => import('../puzzles/thermo/engine').then((e) => rulesFor('thermo', e)),
    rows: [
      { grade: 2, size: 5, maxLen: 4, bend: 0, tiers: [1, 2] },
      { grade: 2, size: 6, maxLen: 5, bend: 0.1, tiers: [1, 2] },
      { grade: 3, size: 6, maxLen: 5, bend: 0.3, tiers: [2] },
      { grade: 3, size: 7, maxLen: 5, bend: 0.2, tiers: [2] },
      { grade: 4, size: 7, maxLen: 6, bend: 0.4, tiers: [2] },
      { grade: 4, size: 8, maxLen: 6, bend: 0.3, tiers: [2] },
      { grade: 5, size: 7, maxLen: 6, bend: 0.4, tiers: [3, 5] },
      { grade: 5, size: 8, maxLen: 6, bend: 0.4, tiers: [3, 5], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, { maxLen: spec.maxLen, bend: spec.bend, maxTier: Math.max(...spec.tiers) });
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-towers.ts
  "towers": {
    load: () => import('../puzzles/towers/generator'),
    rules: () => import('../puzzles/towers/engine').then((e) => rulesFor('towers', e)),
    rows: [
      { grade: 2, size: 4, tiers: [1, 2], maxTier: 2, keepClues: true },
      { grade: 2, size: 5, tiers: [1, 2], maxTier: 2, keepClues: true },
      { grade: 3, size: 5, tiers: [3], maxTier: 3 },
      { grade: 3, size: 6, tiers: [2, 3], maxTier: 3, keepClues: true },
      { grade: 4, size: 5, tiers: [5], maxTier: 5 },
      { grade: 4, size: 6, tiers: [3], maxTier: 3 },
      { grade: 5, size: 6, tiers: [5], maxTier: 5 },
      { grade: 5, size: 7, tiers: [5], maxTier: 5, slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier, { givensFirst: true, keepClues: spec.keepClues });
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.p, sol: g.sol };
    },
  },
  // scripts/gen-towersums.ts
  "towersums": {
    load: () => import('../puzzles/towersums/generator'),
    rules: () => import('../puzzles/towersums/engine').then((e) => rulesFor('towersums', e)),
    rows: [
      { grade: 2, size: 4, maxTier: 2, tiers: [2] },
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 3, size: 5, maxTier: 3, tiers: [3] },
      { grade: 3, size: 6, maxTier: 3, tiers: [3] },
      { grade: 4, size: 7, maxTier: 4, tiers: [3, 4] },
      { grade: 5, size: 6, maxTier: 5, tiers: [5] },
      { grade: 5, size: 7, maxTier: 5, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-tracks.ts
  "tracks": {
    load: () => import('../puzzles/tracks/generator'),
    rules: () => import('../puzzles/tracks/engine').then((e) => rulesFor('tracks', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 2, tiers: [2] },
      { grade: 5, size: 8, maxTier: 2, tiers: [2] },
      { grade: 5, size: 9, maxTier: 2, tiers: [2] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-triangles.ts
  "triangles": {
    load: () => import('../puzzles/triangles/generator'),
    rules: () => import('../puzzles/triangles/engine').then((e) => rulesFor('triangles', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [1, 2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 7, maxTier: 3, tiers: [3] },
      { grade: 3, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 9, maxTier: 3, tiers: [3] },
      { grade: 4, size: 7, maxTier: 4, tiers: [4] },
      { grade: 5, size: 9, maxTier: 4, tiers: [4] },
      { grade: 5, size: 10, maxTier: 4, tiers: [4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-from-recipe.ts twins
  "twins": {
    load: () => import('../puzzles/twins/generator'),
    rules: () => import('../puzzles/twins/engine').then((e) => rulesFor('twins', e)),
    rows: [
      { grade: 2, rows: 4, cols: 4, max: 3, maxTier: 2, tiers: [2] },
      { grade: 2, rows: 5, cols: 4, max: 3, maxTier: 2, tiers: [1, 2] },
      { grade: 3, rows: 6, cols: 5, max: 4, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 4, rows: 6, cols: 6, max: 4, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 5, rows: 7, cols: 6, max: 4, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 5, rows: 8, cols: 6, max: 4, maxTier: 4, tiers: [2, 3, 4], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.rows, spec.cols, spec.max, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-wall.ts
  "wall": {
    load: () => import('../puzzles/wall/generator'),
    rules: () => import('../puzzles/wall/engine').then((e) => rulesFor('wall', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 3, tiers: [3] },
      { grade: 3, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 4, size: 9, maxTier: 3, tiers: [3] },
      { grade: 5, size: 8, maxTier: 3, tiers: [3] },
      { grade: 5, size: 9, maxTier: 3, tiers: [3] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-weights.ts
  "weights": {
    load: () => import('../puzzles/weights/generator'),
    rules: () => import('../puzzles/weights/engine').then((e) => rulesFor('weights', e)),
    rows: [
      { grade: 2, size: 4, maxTier: 1, tiers: [1] },
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 3, size: 5, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 2, tiers: [2] },
      { grade: 5, size: 7, maxTier: 5, tiers: [5] },
      { grade: 5, size: 8, maxTier: 5, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-from-recipe.ts winds
  "winds": {
    load: () => import('../puzzles/winds/generator'),
    rules: () => import('../puzzles/winds/engine').then((e) => rulesFor('winds', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 3, size: 7, maxTier: 2, tiers: [1, 2] },
      { grade: 4, size: 8, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 5, size: 9, maxTier: 4, tiers: [2, 3, 4] },
      { grade: 5, size: 10, maxTier: 4, tiers: [2, 3, 4], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-yinyang.ts
  "yinyang": {
    load: () => import('../puzzles/yinyang/generator'),
    rules: () => import('../puzzles/yinyang/engine').then((e) => rulesFor('yinyang', e)),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 3, tiers: [3] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 5, size: 7, maxTier: 3, tiers: [3] },
      { grade: 5, size: 8, maxTier: 3, tiers: [3], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
};
