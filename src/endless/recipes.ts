/**
 * How to make one puzzle of each difficulty, for Endless. Each recipe is the
 * pack script's plan (scripts/gen-*.ts): the board sizes and settings of each
 * difficulty, and the test a generated puzzle must pass to count as that
 * difficulty. Rows marked slow take seconds on a phone; they are made ahead
 * of time in the background, never while the player waits.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Recipe } from './types';

const ADD = ['+'], ALL = ['+', '−', '×', '÷'];
const FLEET: Record<number, number[]> = { 6: [3, 2, 2, 1, 1, 1], 7: [4, 3, 2, 2, 1, 1, 1], 8: [4, 3, 3, 2, 2, 1, 1, 1], 9: [4, 3, 3, 2, 2, 2, 1, 1, 1] };

export const RECIPES: Record<string, Recipe> = {
  // scripts/gen-arrows.ts
  "arrows": {
    load: () => import('../puzzles/arrows/generator'),
    rows: [
      { grade: 2, size: 3, maxTier: 1, tiers: [1] },
      { grade: 2, size: 4, maxTier: 1, tiers: [1] },
      { grade: 3, size: 5, maxTier: 1, tiers: [1] },
      { grade: 3, size: 6, maxTier: 1, tiers: [1] },
      { grade: 4, size: 4, maxTier: 5, tiers: [5] },
      { grade: 4, size: 5, maxTier: 5, tiers: [5] },
      { grade: 5, size: 6, maxTier: 5, tiers: [5] },
      { grade: 5, size: 7, maxTier: 5, tiers: [5] },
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
    rows: [
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 2, size: 8, maxTier: 1, tiers: [1] },
      { grade: 3, size: 8, maxTier: 3, tiers: [2, 3] },
      { grade: 3, size: 10, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 5, tiers: [5] },
      { grade: 4, size: 10, maxTier: 3, tiers: [3] },
      { grade: 5, size: 10, maxTier: 5, tiers: [5] },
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
    rows: [
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 2, size: 7, maxTier: 1, tiers: [1] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 3, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 4, size: 9, maxTier: 3, tiers: [3] },
      { grade: 5, size: 8, maxTier: 5, tiers: [5] },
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
  // scripts/gen-colournono.ts
  "colournono": {
    load: () => import('../puzzles/colournono/generator'),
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
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [1, 2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 3, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 5, tiers: [5] },
      { grade: 4, size: 8, maxTier: 5, tiers: [5] },
      { grade: 5, size: 9, maxTier: 5, tiers: [5] },
      { grade: 5, size: 10, maxTier: 5, tiers: [5], slow: true },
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
    rows: [
      { grade: 2, size: 3, maxTier: 1, tiers: [1] },
      { grade: 2, size: 4, maxTier: 1, tiers: [1] },
      { grade: 3, size: 5, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 6, maxTier: 2, tiers: [1, 2] },
      { grade: 4, size: 5, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 2, tiers: [2] },
      { grade: 5, size: 6, maxTier: 5, tiers: [5] },
      { grade: 5, size: 7, maxTier: 5, tiers: [5] },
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
    rows: [
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 2, size: 7, maxTier: 1, tiers: [1], slow: true },
      { grade: 3, size: 6, maxTier: 5, tiers: [2, 3] },
      { grade: 3, size: 7, maxTier: 5, tiers: [2, 3] },
      { grade: 4, size: 8, maxTier: 5, tiers: [2, 3], slow: true },
      { grade: 5, size: 9, maxTier: 5, tiers: [3, 5], slow: true },
      { grade: 5, size: 9, maxTier: 5, tiers: [3, 5], slow: true },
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
    rows: [
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 2, size: 7, maxTier: 1, tiers: [1] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 5, size: 8, maxTier: 5, tiers: [5] },
      { grade: 5, size: 9, maxTier: 5, tiers: [5] },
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
    rows: [
      { grade: 2, size: 6, maxTier: 1, tiers: [1], area: 4 },
      { grade: 2, size: 7, maxTier: 1, tiers: [1], area: 4 },
      { grade: 3, size: 8, maxTier: 2, tiers: [1, 2], area: 5 },
      { grade: 4, size: 10, maxTier: 4, tiers: [2, 3, 4], area: 5 },
      { grade: 5, size: 12, maxTier: 4, tiers: [2, 3, 4], area: 6 },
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
    rows: [
      { grade: 2, size: 4, tiers: [1, 2], maxTier: 2 },
      { grade: 2, size: 5, tiers: [1, 2], maxTier: 2 },
      { grade: 3, size: 6, tiers: [2], maxTier: 2 },
      { grade: 3, size: 7, tiers: [2], maxTier: 2 },
      { grade: 4, size: 5, tiers: [5], maxTier: 5 },
      { grade: 4, size: 6, tiers: [3, 4], maxTier: 4 },
      { grade: 4, size: 7, tiers: [3, 4], maxTier: 4 },
      { grade: 5, size: 6, tiers: [5], maxTier: 5 },
      { grade: 5, size: 7, tiers: [5], maxTier: 5 },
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
    rows: [
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 9, maxTier: 2, tiers: [2] },
      { grade: 5, size: 8, maxTier: 5, tiers: [5] },
      { grade: 5, size: 9, maxTier: 5, tiers: [5] },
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
    rows: [
      { grade: 2, size: 5, maxTier: 4, tiers: [1, 2, 3, 4], balls: 4, top: 3 },
      { grade: 2, size: 6, maxTier: 4, tiers: [1, 2, 3, 4], balls: 5, top: 4 },
      { grade: 3, size: 7, maxTier: 4, tiers: [1, 2, 3, 4], balls: 7, top: 4 },
      { grade: 4, size: 8, maxTier: 4, tiers: [1, 2, 3, 4], balls: 9, top: 5 },
      { grade: 5, size: 9, maxTier: 4, tiers: [1, 2, 3, 4], balls: 11, top: 5 },
      { grade: 5, size: 10, maxTier: 4, tiers: [1, 2, 3, 4], balls: 13, top: 5 },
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
    rows: [
      { grade: 2, size: 6, tiers: [1, 2] },
      { grade: 2, size: 7, tiers: [1, 2] },
      { grade: 3, size: 8, tiers: [2, 3] },
      { grade: 3, size: 7, tiers: [3] },
      { grade: 4, size: 9, tiers: [3] },
      { grade: 4, size: 7, tiers: [5] },
      { grade: 5, size: 8, tiers: [5] },
      { grade: 5, size: 10, tiers: [3, 5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-killer.ts
  "killer": {
    load: () => import('../puzzles/killer/generator'),
    rows: [
      { grade: 2, size: 6, tiers: [1, 2], givens: 1 },
      { grade: 3, size: 6, tiers: [3, 4, 5], givens: 1 },
      { grade: 3, size: 9, tiers: [1, 2, 3], givens: 2 },
      { grade: 4, size: 9, tiers: [4], givens: 2 },
      { grade: 5, size: 9, tiers: [5], givens: 2 },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.givens);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-letters.ts
  "letters": {
    load: () => import('../puzzles/letters/generator'),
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
  // scripts/gen-lighthouses.ts
  "lighthouses": {
    load: () => import('../puzzles/lighthouses/generator'),
    rows: [
      { grade: 2, size: 6, maxTier: 2, tiers: [1, 2] },
      { grade: 2, size: 7, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 8, maxTier: 2, tiers: [1, 2] },
      { grade: 4, size: 8, maxTier: 5, tiers: [5] },
      { grade: 4, size: 9, maxTier: 2, tiers: [2] },
      { grade: 5, size: 10, maxTier: 5, tiers: [5] },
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
    rows: [
      { grade: 2, size: 7, tiers: [1], maxTier: 1 },
      { grade: 2, size: 8, tiers: [1], maxTier: 1 },
      { grade: 3, size: 10, tiers: [2], maxTier: 2 },
      { grade: 4, size: 7, tiers: [5], maxTier: 5 },
      { grade: 4, size: 10, tiers: [5], maxTier: 5 },
      { grade: 5, size: 12, tiers: [5], maxTier: 5 },
      { grade: 5, size: 14, tiers: [5], maxTier: 5 },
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
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [1, 2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 7, maxTier: 3, tiers: [2, 3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 4, size: 7, maxTier: 5, tiers: [5] },
      { grade: 5, size: 8, maxTier: 5, tiers: [5] },
      { grade: 5, size: 10, maxTier: 5, tiers: [5], slow: true },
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
    rows: [
      { grade: 2, rows: 8, cols: 8, mines: 10, tiers: [1] },
      { grade: 2, rows: 9, cols: 9, mines: 13, tiers: [1] },
      { grade: 3, rows: 9, cols: 9, mines: 14, tiers: [2] },
      { grade: 3, rows: 10, cols: 10, mines: 18, tiers: [2] },
      { grade: 4, rows: 10, cols: 10, mines: 18, tiers: [3] },
      { grade: 4, rows: 12, cols: 9, mines: 21, tiers: [3] },
      { grade: 5, rows: 12, cols: 9, mines: 22, tiers: [5] },
      { grade: 5, rows: 14, cols: 10, mines: 30, tiers: [5] },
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
    rows: [
      { grade: 2, size: 4, maxTier: 2, tiers: [1, 2] },
      { grade: 2, size: 5, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 5, maxTier: 3, tiers: [3] },
      { grade: 3, size: 6, maxTier: 3, tiers: [3] },
      { grade: 4, size: 6, maxTier: 4, tiers: [4] },
      { grade: 4, size: 7, maxTier: 3, tiers: [3] },
      { grade: 5, size: 7, maxTier: 4, tiers: [4] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-mosaic.ts
  "mosaic": {
    load: () => import('../puzzles/mosaic/generator'),
    rows: [
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 2, size: 8, maxTier: 1, tiers: [1] },
      { grade: 3, size: 8, maxTier: 3, tiers: [3] },
      { grade: 3, size: 10, maxTier: 1, tiers: [1] },
      { grade: 4, size: 10, maxTier: 3, tiers: [3] },
      { grade: 5, size: 12, maxTier: 5, tiers: [3, 5] },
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
    rows: [
      { grade: 2, size: 4, maxTier: 1, tiers: [1] },
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 3, size: 6, maxTier: 1, tiers: [1] },
      { grade: 3, size: 7, maxTier: 1, tiers: [1] },
      { grade: 4, size: 7, maxTier: 3, tiers: [2, 3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [2, 3] },
      { grade: 5, size: 8, maxTier: 5, tiers: [5] },
      { grade: 5, size: 9, maxTier: 5, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-nonograms.ts
  "nonograms": {
    load: () => import('../puzzles/nonograms/generator'),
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
    rows: [
      { grade: 2, size: 6, target: 0, tiers: [1] },
      { grade: 2, size: 9, target: 36, tiers: [1] },
      { grade: 3, size: 9, target: 0, tiers: [1] },
      { grade: 3, size: 9, target: 0, tiers: [2] },
      { grade: 4, size: 9, target: 0, tiers: [3, 4] },
      { grade: 5, size: 9, target: 0, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.target);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-numpath.ts
  "numpath": {
    load: () => import('../puzzles/numpath/generator'),
    rows: [
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 5, tiers: [3, 5] },
      { grade: 4, size: 8, maxTier: 2, tiers: [2] },
      { grade: 5, size: 8, maxTier: 5, tiers: [3, 5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-pearls.ts
  "pearls": {
    load: () => import('../puzzles/pearls/generator'),
    rows: [
      { grade: 2, size: 6, maxTier: 1, tiers: [1, 2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 3, tiers: [3] },
      { grade: 3, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 4, size: 10, maxTier: 3, tiers: [3], slow: true },
      { grade: 5, size: 8, maxTier: 5, tiers: [5] },
      { grade: 5, size: 10, maxTier: 5, tiers: [5], slow: true },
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
    rows: [
      { grade: 2, size: 6, area: 8, tiers: [1] },
      { grade: 2, size: 7, area: 9, tiers: [1] },
      { grade: 3, size: 8, area: 12, tiers: [2] },
      { grade: 3, size: 9, area: 12, tiers: [2] },
      { grade: 4, size: 9, area: 14, tiers: [3] },
      { grade: 4, size: 10, area: 14, tiers: [3] },
      { grade: 5, size: 10, area: 16, tiers: [5] },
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
    rows: [
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 3, tiers: [2, 3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [2, 3], slow: true },
      { grade: 5, size: 7, maxTier: 5, tiers: [3, 5], slow: true },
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
    rows: [
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 3, tiers: [2, 3] },
      { grade: 5, size: 6, maxTier: 5, tiers: [5] },
      { grade: 5, size: 7, maxTier: 5, tiers: [5] },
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
    rows: [
      { grade: 2, size: 6, maxTier: 2, tiers: [2] },
      { grade: 2, size: 7, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 3, tiers: [3] },
      { grade: 3, size: 8, maxTier: 2, tiers: [2], slow: true },
      { grade: 4, size: 8, maxTier: 3, tiers: [3], slow: true },
      { grade: 5, size: 7, maxTier: 5, tiers: [5] },
      { grade: 5, size: 8, maxTier: 5, tiers: [5], slow: true },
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
    rows: [
      { grade: 2, size: 5, tiers: [1, 2] },
      { grade: 2, size: 6, tiers: [1, 2] },
      { grade: 3, size: 7, tiers: [2, 3] },
      { grade: 3, size: 8, tiers: [2, 3] },
      { grade: 4, size: 6, tiers: [5] },
      { grade: 4, size: 9, tiers: [3] },
      { grade: 5, size: 8, tiers: [5] },
      { grade: 5, size: 10, tiers: [5] },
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
    rows: [
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 2, size: 7, maxTier: 1, tiers: [1] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 3, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 4, size: 9, maxTier: 3, tiers: [3] },
      { grade: 5, size: 9, maxTier: 5, tiers: [5] },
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
    rows: [
      { grade: 2, size: 4, maxTier: 1, tiers: [1] },
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 3, size: 5, maxTier: 2, tiers: [2] },
      { grade: 3, size: 6, maxTier: 1, tiers: [1] },
      { grade: 4, size: 6, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 2, tiers: [2] },
      { grade: 5, size: 6, maxTier: 5, tiers: [5] },
      { grade: 5, size: 7, maxTier: 5, tiers: [5], slow: true },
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
    rows: [
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 9, maxTier: 2, tiers: [2] },
      { grade: 5, size: 7, maxTier: 5, tiers: [5] },
      { grade: 5, size: 9, maxTier: 5, tiers: [5] },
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
    rows: [
      { grade: 2, size: 5, k: 1, tiers: [1, 2] },
      { grade: 2, size: 6, k: 1, tiers: [1, 2] },
      { grade: 3, size: 6, k: 1, tiers: [3] },
      { grade: 3, size: 7, k: 1, tiers: [2, 3] },
      { grade: 4, size: 8, k: 1, tiers: [3] },
      { grade: 4, size: 7, k: 1, tiers: [5] },
      { grade: 5, size: 9, k: 2, tiers: [3, 5] },
      { grade: 5, size: 10, k: 2, tiers: [5], slow: true },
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
    rows: [
      { grade: 2, size: 6, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 7, maxTier: 3, tiers: [2, 3], slow: true },
      { grade: 3, size: 7, maxTier: 3, tiers: [2, 3], slow: true },
      { grade: 4, size: 6, maxTier: 5, tiers: [5], slow: true },
      { grade: 4, size: 7, maxTier: 5, tiers: [5], slow: true },
      { grade: 5, size: 7, maxTier: 5, tiers: [5], slow: true },
      { grade: 5, size: 7, maxTier: 5, tiers: [5] },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
  // scripts/gen-tanks.ts
  "tanks": {
    load: () => import('../puzzles/tanks/generator'),
    rows: [
      { grade: 2, size: 6, maxTier: 1, tiers: [1], hide: 0 },
      { grade: 2, size: 7, maxTier: 1, tiers: [1], hide: 0 },
      { grade: 3, size: 7, maxTier: 2, tiers: [2], hide: 0 },
      { grade: 3, size: 8, maxTier: 2, tiers: [2], hide: 0 },
      { grade: 4, size: 9, maxTier: 2, tiers: [2], hide: 2 },
      { grade: 4, size: 10, maxTier: 2, tiers: [2], hide: 2 },
      { grade: 5, size: 8, maxTier: 5, tiers: [5], hide: 4 },
      { grade: 5, size: 10, maxTier: 5, tiers: [5], hide: 3 },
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
    rows: [
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 2, size: 6, maxTier: 1, tiers: [1] },
      { grade: 3, size: 6, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 8, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 5, tiers: [5] },
      { grade: 5, size: 8, maxTier: 5, tiers: [5] },
      { grade: 5, size: 9, maxTier: 5, tiers: [5] },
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
  // scripts/gen-wall.ts
  "wall": {
    load: () => import('../puzzles/wall/generator'),
    rows: [
      { grade: 2, size: 5, maxTier: 1, tiers: [1] },
      { grade: 2, size: 6, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 3, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [2, 3] },
      { grade: 4, size: 9, maxTier: 3, tiers: [2, 3] },
      { grade: 5, size: 8, maxTier: 5, tiers: [5] },
      { grade: 5, size: 9, maxTier: 5, tiers: [5] },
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
  // scripts/gen-yinyang.ts
  "yinyang": {
    load: () => import('../puzzles/yinyang/generator'),
    rows: [
      { grade: 2, size: 5, maxTier: 2, tiers: [1, 2] },
      { grade: 2, size: 6, maxTier: 2, tiers: [1, 2] },
      { grade: 3, size: 6, maxTier: 3, tiers: [3] },
      { grade: 3, size: 7, maxTier: 2, tiers: [2] },
      { grade: 4, size: 7, maxTier: 3, tiers: [3] },
      { grade: 4, size: 8, maxTier: 3, tiers: [3] },
      { grade: 5, size: 7, maxTier: 5, tiers: [5] },
      { grade: 5, size: 8, maxTier: 5, tiers: [5], slow: true },
    ] as any[],
    make: (m, spec, seed) => {
      const g = m.generate(spec.size, seed, spec.maxTier);
      if (!g || !spec.tiers.includes(g.tier)) return null;
      return { d: g.d, sol: g.sol };
    },
  },
};
