/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * How fun a puzzle is to solve, from 0 to 1, measured the way the numbered
 * packs were re-picked (pack v3): solve it step by step as a hint would, one
 * easiest-available deduction at a time, and look at the shape of that solve.
 *
 * - no guessing: few or no "what if" steps
 * - depth: a good share of steps need more than the game's simplest rule
 * - variety: several different techniques, not one trick over and over
 * - a real hardest step that comes late, not in the opening moves
 * - short easy stretches: no long run of simplest-rule steps
 * - few forced runs: the player usually has more than one way forward
 *
 * Endless keeps each level's own size and difficulty test, then uses this to
 * choose between a few candidates that pass it.
 *
 * It works from each puzzle's engine alone (the same deductions the hint
 * button uses), so the Endless worker never loads the puzzle screens or packs.
 * endless.test.ts checks these rules against every puzzle's own definition.
 */
import type { Deduction, Technique } from '../puzzles/kit';

/** What a step-by-step solve needs from a puzzle. Only the values matter here: pencil marks never change a deduction. */
export interface Rules {
  load: (d: any, sol: number[]) => any;
  start: (p: any, sol: number[]) => Uint8Array;
  deductions: (p: any, v: Uint8Array) => Deduction[];
  techniques: Technique[];
  /** Apply a step, when it does more than set its values. */
  apply?: (p: any, v: Uint8Array, d: Deduction) => void;
  /** Solved, as the puzzle's own check sees it (default: see solvedLike). */
  solved: (p: any, v: Uint8Array, sol: number[]) => boolean;
}

/**
 * Every value the solution places is in place, and none is placed where the
 * solution has none. Marks the solution never uses (dots, crosses) don't count,
 * so the solve ends where the player's would, not after tidying up.
 */
export function solvedLike(v: ArrayLike<number>, sol: number[]) {
  const used = new Set(sol);
  for (let i = 0; i < sol.length; i++) {
    if (sol[i] ? v[i] !== sol[i] : v[i] && used.has(v[i])) return false;
  }
  return true;
}

const fromGivens = (p: any) => Uint8Array.from(p.givens as ArrayLike<number>);

/** Puzzles that start from their givens rather than a blank board. */
const GIVENS = new Set(['between', 'binary', 'blocks', 'cipher', 'dotpairs', 'futoshiki', 'killer', 'letters', 'liars', 'mirrors', 'numberplace', 'numfit', 'numpath', 'regions', 'ripples', 'towers', 'towersums', 'yinyang']);
/**
 * Puzzles solved once their 1s (shaded cells, stars, lamps, lines...) match the
 * solution, whatever marks fill the rest; some leave their clue or given cells out.
 */
const KEY: Record<string, '' | 'clues' | 'givens'> = {
  countryroad: '', doubles: '', liars: '', dominoes: '', lighthouses: '', lights: '', loop: '', mosaic: '', nonograms: '', pearls: '',
  rooms: '', shade: '', sight: '', stars: '', statues: '', tanks: '', tetro: '', weights: '', wall: 'clues', thermo: 'givens', fleet: 'givens',
};
const keyMatch = (v: ArrayLike<number>, sol: number[], skip?: ArrayLike<unknown>) => {
  for (let i = 0; i < sol.length; i++) if (!skip?.[i] && (v[i] === 1) !== (sol[i] === 1)) return false;
  return true;
};
/** Puzzles whose givens are the loaded puzzle itself. */
const PLAIN = new Set(['colournono', 'futoshiki', 'towers']);

/** The rules of the puzzle in src/puzzles/<dir>, from its engine module. */
export function rulesFor(dir: string, eng: any): Rules {
  const r: Rules = {
    load: PLAIN.has(dir) ? (d) => d : (d) => eng.load(d),
    start: GIVENS.has(dir) ? fromGivens : (_p, sol) => new Uint8Array(sol.length),
    deductions: (p, v) => eng.deductions(p, v),
    techniques: eng.TECHNIQUES,
    solved: (_p, v, sol) => solvedLike(v, sol),
  };
  if (dir in KEY) r.solved = (p, v, sol) => keyMatch(v, sol, KEY[dir] ? p[KEY[dir]] : undefined);
  switch (dir) {
    case 'islands': // sea placed right, or land placed right
      r.solved = (p, v, sol) => keyMatch(v, sol, p.clues) || sol.every((x, i) => (!!p.clues[i] || v[i] === 2) === (x !== 1));
      break;
    case 'balloons': case 'triangles': // every open cell right, with blanks either empty or dotted
      r.solved = (p, v, sol) => p.whites.every((i: number) => (dir === 'balloons' && p.givens[i]) || (sol[i] ? v[i] === sol[i] : !v[i] || v[i] === eng.DOT));
      break;
    case 'magnets': r.solved = (_p, v, sol) => sol.every((x, i) => (v[i] || 3) === x); break;
    case 'detour': r.solved = (p, v, sol) => p.edge.every((_: unknown, k: number) => (v[k] === 1) === !!sol[k]); break;
    case 'tracks': r.solved = (p, v, sol) => p.edge.every((_: unknown, k: number) => (v[k] === 1 || eng.givenEdge(p, k)) === !!sol[k]); break;
    case 'nonograms': r.load = (d) => ({ ...d, ink: 0 }); break;
    case 'stones': r.start = (p) => eng.startState(p); break;
    case 'galaxies': r.start = (p) => eng.startState(p); break;
    case 'runs': r.start = (p) => Uint8Array.from(p.givens as ArrayLike<number>, (g, i) => (p.black[i] ? 0 : g)); break;
    case 'lighthouses':
      r.deductions = (p, v) => eng.deductions(p, Uint8Array.from(v, (x, i) => (p.shore[i] && !x ? eng.WATER : x)));
      break;
    case 'mines':
      r.load = (d, sol) => eng.load(d, sol);
      r.start = (p) => eng.startState(p);
      r.apply = (p, v, d) => eng.applyStep(p, v, d);
      r.solved = (p, v) => eng.allOpen(p, v);
      break;
  }
  return r;
}

export interface Trace {
  tiers: number[];
  techs: string[];
  /** Deductions available at each step. */
  options: number[];
  /** True when the solve finished (or ran out of steps to take), rather than ran out of time. */
  done: boolean;
}

export function trace(rules: Rules, d: unknown, sol: number[], deadline = Infinity): Trace {
  const p = rules.load(d, sol);
  const v = rules.start(p, sol).slice();
  const tierOf = new Map(rules.techniques.map((t) => [t.id, t.tier]));
  const out: Trace = { tiers: [], techs: [], options: [], done: false };
  for (let k = 0; k < 4000; k++) {
    if (rules.solved(p, v, sol)) break;
    if (performance.now() > deadline) return out;
    const ds = rules.deductions(p, v);
    if (!ds.length) break;
    const step = ds[0];
    out.tiers.push(tierOf.get(step.technique) ?? 1);
    out.techs.push(step.technique);
    out.options.push(ds.length);
    if (rules.apply) rules.apply(p, v, step);
    else for (const x of step.set) v[x.i] = x.v;
  }
  out.done = true;
  return out;
}

const longestRun = (xs: boolean[]) => {
  let best = 0, run = 0;
  for (const x of xs) { run = x ? run + 1 : 0; if (run > best) best = run; }
  return best;
};

/** The parts of the score, each 0 to 1. */
export function funParts(t: Trace) {
  const n = t.tiers.length;
  if (!n) return { guess: 0, depth: 0, variety: 0, late: 0, stretch: 0, forced: 0 };
  const lo = Math.min(...t.tiers), hi = Math.max(...t.tiers);
  const guesses = t.tiers.filter((x) => x >= 5).length;
  const deep = t.tiers.filter((x) => x > lo).length / n;
  const kinds = new Set(t.techs).size;
  const firstHard = t.tiers.indexOf(hi);
  return {
    guess: guesses ? Math.max(0, 1 - guesses / 4) * 0.5 : 1,
    depth: Math.min(1, deep / 0.5),
    variety: Math.min(1, (kinds - 1) / 3),
    late: hi > lo ? Math.min(1, firstHard / (0.5 * n)) : 0,
    stretch: 1 - longestRun(t.tiers.map((x) => x === lo)) / n,
    forced: 1 - longestRun(t.options.map((o) => o <= 1)) / n,
  };
}

const W = { guess: 0.25, depth: 0.2, variety: 0.15, late: 0.15, stretch: 0.15, forced: 0.1 };

export function funScore(t: Trace): number {
  if (!t.done) return 0;
  const f = funParts(t);
  return (Object.keys(W) as (keyof typeof W)[]).reduce((a, k) => a + W[k] * f[k], 0);
}
