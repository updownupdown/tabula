/**
 * The shared shape of every two-player game. A game supplies its rules as
 * pure functions, a board, and an evaluation; the player shell handles turns,
 * the computer opponent, undo, saving and results.
 */
import type { ComponentType } from 'react';

export type Side = 0 | 1;

export interface Outcome {
  /** 0 or 1, or -1 for a draw. */
  winner: Side | -1;
  /** One short sentence: "No moves left", "Reduced to two stones". */
  reason: string;
}

export interface GameBoardProps<S, M> {
  s: S;
  /** Moves the person may make now (empty while the computer thinks). */
  moves: M[];
  onMove: (m: M) => void;
  /** The last move played, to show where it happened (in dice games this can be a throw). */
  last: M | null;
  /**
   * The position the last real move was played from, and that move: boards
   * compare it with `s` to show where pieces came from, what was taken and
   * what the dice said. Throws are skipped, so in dice games `prev` still
   * holds the throw that move used. Null at the start of the game.
   */
  prev: S | null;
  prevMove: M | null;
  you: Side;
  width: number;
  /** Set when it's your turn to roll the dice: call it to roll. */
  roll?: () => void;
}

export interface GameDef<S, M> {
  id: string;
  name: string;
  initial: () => S;
  turn: (s: S) => Side;
  moves: (s: S) => M[];
  play: (s: S, m: M) => S;
  /** Null while the game goes on. */
  outcome: (s: S) => Outcome | null;
  /** Static value from side 0's point of view. Wins are handled by the search. */
  evaluate: (s: S) => number;
  /** Optional move ordering for the search (best first). */
  order?: (s: S, ms: M[]) => M[];
  /** On big boards, the moves worth searching (a shortlist of the legal ones, best first). */
  candidates?: (s: S) => M[];
  /**
   * Dice games: when the next thing to happen is a roll, the possible rolls
   * as moves with their chances (they are also what moves() returns). The
   * player shell rolls; the search averages over them.
   */
  chance?: (s: S) => { m: M; p: number }[] | null;
  /** Games that don't suit minimax (Go) pick their own move at a level. */
  choose?: (s: S, level: number, rnd?: () => number) => M;
  /** Two equal moves compare equal; used to restore saved games. */
  same: (a: M, b: M) => boolean;
  Board: ComponentType<GameBoardProps<S, M>>;
  Rules: ComponentType;
  About: ComponentType;
  Art: ComponentType;
  /** Names for the two sides, e.g. ['Light', 'Dark']. */
  sides: [string, string];
  /** Small swatch for each side. */
  Swatch: ComponentType<{ side: Side; size?: number }>;
  /** Status under the board: stones in hand, seeds captured... */
  status?: (s: S, you: Side) => { you: string; them: string };
  theme: { accent: string; tint: string; ink: string; sky: string; fade: string };
  kicker: string;
  intro: string;
  /** Who moves first in this game's tradition. */
  firstSide: Side;
}

export const LEVELS = [
  { name: 'Novice', blurb: 'Plays sensibly but misses things. A fair first opponent.' },
  { name: 'Club', blurb: 'Looks a few moves ahead and punishes loose play.' },
  { name: 'Master', blurb: 'Reads deep and rarely blunders.' },
  { name: 'Elder', blurb: 'Thinks as long as it needs. Beat this and you know the game.' },
];

/** The rules-only part of a game: what the computer needs to think. */
export type Engine<S, M> = Pick<GameDef<S, M>, 'initial' | 'turn' | 'moves' | 'play' | 'outcome' | 'evaluate' | 'order' | 'candidates' | 'chance' | 'choose'>;

const WIN = 1e6;

class Timeout extends Error {}

/**
 * Minimax with alpha-beta. Works for games where a side can move twice in a
 * row (sowing games), because it asks whose turn it is at every node.
 */
function search<S, M>(def: Engine<S, M>, s: S, depth: number, alpha: number, beta: number, ply: number, deadline: number, nodes: { n: number }): number {
  if ((++nodes.n & 1023) === 0 && Date.now() > deadline) throw new Timeout();
  const o = def.outcome(s);
  if (o) return o.winner === 0 ? WIN - ply : o.winner === 1 ? -WIN + ply : 0;
  if (depth <= 0) return def.evaluate(s);
  // A roll of the dice: the value is the average over what might come up.
  const ch = def.chance?.(s);
  if (ch) {
    let v = 0;
    for (const x of ch) v += x.p * search(def, def.play(s, x.m), depth, -Infinity, Infinity, ply, deadline, nodes);
    return v;
  }
  let ms = def.candidates ? def.candidates(s) : def.moves(s);
  if (def.order) ms = def.order(s, ms);
  const max = def.turn(s) === 0;
  let best = max ? -Infinity : Infinity;
  for (const m of ms) {
    const v = search(def, def.play(s, m), depth - 1, alpha, beta, ply + 1, deadline, nodes);
    if (max) { if (v > best) best = v; if (best > alpha) alpha = best; }
    else { if (v < best) best = v; if (best < beta) beta = best; }
    if (alpha >= beta) break;
  }
  return best;
}

function rootValues<S, M>(def: Engine<S, M>, s: S, depth: number, deadline: number, prev?: { m: M; v: number }[]): { m: M; v: number }[] {
  let ms = def.candidates ? def.candidates(s) : def.moves(s);
  if (def.order) ms = def.order(s, ms);
  // Search the moves that looked best last time first: alpha-beta then cuts far more.
  if (prev) {
    const sign = def.turn(s) === 0 ? 1 : -1;
    const score = new Map(prev.map((x) => [JSON.stringify(x.m), x.v * sign]));
    const at = (m: M) => score.get(JSON.stringify(m)) ?? -Infinity;
    ms = ms.slice().sort((a, b) => at(b) - at(a));
  }
  const nodes = { n: 0 };
  return ms.map((m) => ({ m, v: search(def, def.play(s, m), depth - 1, -Infinity, Infinity, 1, deadline, nodes) }));
}

/**
 * The computer's move at a level (0 Novice ... 3 Elder). Lower levels look
 * less far and sometimes pick a decent move that isn't the best.
 */
export function chooseMove<S, M>(def: Engine<S, M>, s: S, level: number, rnd = Math.random): M {
  const ch = def.chance?.(s);
  if (ch) return rollDice(ch, rnd);
  if (def.choose) return def.choose(s, level, rnd);
  const ms = def.moves(s);
  if (ms.length === 1) return ms[0];
  const me = def.turn(s);
  const sign = me === 0 ? 1 : -1;
  const plan = [
    { depth: 2, ms: 400, slack: 0.35 },
    { depth: 3, ms: 700, slack: 0.08 },
    { depth: 6, ms: 1800, slack: 0 },
    { depth: 14, ms: 4000, slack: 0 },
  ][level] ?? { depth: 3, ms: 700, slack: 0 };
  const deadline = Date.now() + plan.ms;
  let vals = rootValues(def, s, 1, Infinity);
  for (let d = 2; d <= plan.depth; d++) {
    try { vals = rootValues(def, s, d, deadline, vals); } catch (e) { if (e instanceof Timeout) break; throw e; }
  }
  const scored = vals.map((x) => ({ m: x.m, v: x.v * sign })).sort((a, b) => b.v - a.v);
  const top = scored[0].v;
  if (!plan.slack || top > WIN / 2) return pickAmong(scored.filter((x) => x.v === top), rnd);
  // Near-best moves, never one that throws away a won position or walks into a forced loss.
  const spread = Math.max(1, Math.abs(top) * plan.slack + 30 * plan.slack);
  const ok = scored.filter((x) => x.v >= top - spread && x.v > -WIN / 2);
  return pickAmong(ok.length ? ok : scored.slice(0, 1), rnd);
}
/** Pick one roll, weighted by its chance. */
export function rollDice<M>(ch: { m: M; p: number }[], rnd = Math.random): M {
  let x = rnd();
  for (const c of ch) { x -= c.p; if (x <= 0) return c.m; }
  return ch[ch.length - 1].m;
}
const pickAmong = <M>(xs: { m: M }[], rnd: () => number) => xs[Math.floor(rnd() * xs.length)].m;

/**
 * Game review: how good a position is for side 0, by a short search (about
 * `ms` milliseconds). A finished game scores ±1e6. Used after a game to find
 * where it turned; the scale differs per game, so compare within one game.
 */
export function assess<S, M>(def: Engine<S, M>, s: S, ms = 120): number {
  const o = def.outcome(s);
  if (o) return o.winner === 0 ? WIN : o.winner === 1 ? -WIN : 0;
  const deadline = Date.now() + ms;
  const nodes = { n: 0 };
  let v = def.evaluate(s);
  for (let d = 1; d <= 6; d++) {
    try { v = search(def, s, d, -Infinity, Infinity, 0, deadline, nodes); } catch (e) { if (e instanceof Timeout) break; throw e; }
    if (Date.now() > deadline) break;
  }
  return v;
}

/** One move of a finished game, as the review shows it. */
export interface Swing { i: number; mover: Side; loss: number }

/**
 * From per-position values (side 0's view), each move's swing: how much the
 * mover's position got worse by playing it, on a scale squashed to -1..1 so
 * one huge number can't drown the rest. Rolls of the dice are left out.
 */
export function swings<S, M>(def: Pick<Engine<S, M>, 'turn' | 'chance'>, hist: S[], vals: number[]) {
  const finite = vals.filter((v) => Math.abs(v) < WIN / 2).map(Math.abs).sort((a, b) => a - b);
  const k = Math.max(1e-6, finite.length ? finite[finite.length >> 1] : 1);
  const raw = vals.map((v) => (Math.abs(v) >= WIN / 2 ? Math.sign(v) : v / (Math.abs(v) + k)));
  const N = hist.length - 1;
  const dice = hist.some((h) => def.chance?.(h));
  // A short search flatters whoever moves next, so values zigzag move by move.
  // Without dice, a 1-2-1 average removes that; with dice, the chart only uses
  // the positions before each roll, which already average over the luck.
  const sq = dice ? raw : raw.map((v, i) => (i === 0 || i === N ? v : (raw[i - 1] + 2 * v + raw[i + 1]) / 4));
  let pts = sq.map((v, i) => [i, v] as [number, number]).filter(([i]) => !dice || i === 0 || i === N || def.chance?.(hist[i]));
  // Before a roll it is alternately each side's turn to roll, so smooth those too.
  if (dice) pts = pts.map(([i, v], j) => [i, j === 0 || j === pts.length - 1 ? v : (pts[j - 1][1] + 2 * v + pts[j + 1][1]) / 4]);
  const out: Swing[] = [];
  for (let i = 0; i < N; i++) {
    if (def.chance?.(hist[i])) continue;
    const mover = def.turn(hist[i]);
    const sign = mover === 0 ? 1 : -1;
    out.push({ i, mover, loss: sign * (sq[i] - sq[i + 1]) });
  }
  return { pts, out };
}
