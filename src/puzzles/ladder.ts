/**
 * A shared hint ladder for puzzles solved by ruling possibilities out. A
 * puzzle keeps a set of possibilities (C) and lists its techniques, each of
 * which rules something out; a hint is the easiest rung that settles
 * something the player can write down.
 */
import type { Deduction, Technique } from './kit';

export interface Settled {
  set: { i: number; v: number }[];
  focus: number[];
  /** The tier 1 technique that explains this one, when it isn't the rung that found it. */
  why?: string;
}
/** One possibility to try: take commits to it, drop rules it out. */
export interface Trial<C> { take: (c: C) => void; drop: (c: C) => void }

export interface LadderSpec<P, C> {
  techniques: Technique[];
  /** The possibilities that agree with what is on the board. */
  start: (p: P, v: ArrayLike<number>) => C;
  copy: (c: C) => C;
  /** Techniques that rule something out, by id. Each returns true if it did. */
  elims: Record<string, (p: P, c: C) => boolean>;
  broken: (p: P, c: C) => boolean;
  /** Everything now certain that is not yet on the board. */
  settled: (p: P, c: C, v: ArrayLike<number>) => Settled[];
  /** Possibilities worth trying for the last technique, "what if". */
  trials: (p: P, c: C) => Trial<C>[];
  /** Everything is on the board. */
  done: (p: P, v: ArrayLike<number>) => boolean;
  /** An empty board, givens included. */
  blank: (p: P) => Uint8Array;
}

export const WHAT_IF = 'what-if';
export const WHAT_IF_TIER = 4;

export function ladder<P, C>(l: LadderSpec<P, C>) {
  const tier = new Map(l.techniques.map((t) => [t.id, t.tier]));
  const rungs = Object.entries(l.elims).map(([id, run]) => ({ id, run, tier: tier.get(id)! })).sort((a, b) => a.tier - b.tier);

  /** Apply the given rungs, easiest first, until none has more to say (or, with v, until something is settled). */
  function reduce(p: P, c: C, use: typeof rungs, v?: ArrayLike<number>): Settled[] {
    for (let guard = 0; guard < 5000; guard++) {
      if (l.broken(p, c)) return [];
      if (v) { const s = l.settled(p, c, v); if (s.length) return s; }
      if (!use.some((r) => r.run(p, c))) return [];
    }
    return [];
  }

  function deductions(p: P, v: ArrayLike<number>, maxTier = WHAT_IF_TIER): Deduction[] {
    const c0 = l.start(p, v);
    if (l.broken(p, c0)) return [];
    for (let t = 1; t <= Math.min(maxTier, WHAT_IF_TIER - 1); t++) {
      const below = rungs.filter((r) => r.tier < t);
      const out: Deduction[] = [], seen = new Set<string>();
      for (const r of rungs.filter((x) => x.tier === t)) {
        const c = l.copy(c0);
        for (const { why, ...s } of reduce(p, c, [...below, r], v)) {
          const key = s.set.map((x) => `${x.i}:${x.v}`).join();
          if (!seen.has(key)) { seen.add(key); out.push({ technique: (t === 1 && why) || r.id, ...s }); }
        }
      }
      if (out.length) return out;
    }
    if (maxTier < WHAT_IF_TIER) return [];
    // What if: try one possibility at a time and follow the easier steps.
    const c = l.copy(c0);
    let s = reduce(p, c, rungs, v);
    for (let guard = 0; guard < 400; guard++) {
      if (s.length) return s.map(({ set, focus }) => ({ technique: guard ? WHAT_IF : rungs[rungs.length - 1].id, set, focus }));
      const wrong = l.trials(p, c).find((x) => { const t = l.copy(c); x.take(t); reduce(p, t, rungs); return l.broken(p, t); });
      if (!wrong) return [];
      wrong.drop(c);
      s = reduce(p, c, rungs, v);
    }
    return [];
  }

  /** The hardest technique a full solve needs (0 if the ladder can't finish), and how many rounds it takes. */
  function grade(p: P, maxTier = WHAT_IF_TIER): { tier: number; steps: number; v: Uint8Array; hard: number } {
    const v = l.blank(p);
    let top = 1, steps = 0, hard = 0;
    for (let guard = 0; guard < 400; guard++) {
      if (l.done(p, v)) return { tier: top, steps, v, hard };
      const ds = deductions(p, v, maxTier);
      if (!ds.length) break;
      const t = tier.get(ds[0].technique)!;
      if (t >= 3) hard++;
      top = Math.max(top, t);
      for (const d of ds) for (const s of d.set) v[s.i] = s.v;
      steps++;
    }
    return { tier: 0, steps, v, hard };
  }
  return { deductions, grade };
}
