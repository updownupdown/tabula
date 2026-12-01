/**
 * Oware (abapa rules). Pits 0-5 belong to side 0 and run left to right along
 * the bottom; pits 6-11 belong to side 1 and run right to left along the top.
 * Seeds are sown anticlockwise, one per pit, skipping the pit they came from.
 */
import type { Outcome, Side } from '../kit';

export interface OwareState {
  pits: number[];
  store: [number, number];
  turn: Side;
  /** Plies since the last capture: long quiet spells end the game. */
  quiet: number;
}

export const own = (side: Side, i: number) => (side === 0 ? i < 6 : i >= 6);
const QUIET_LIMIT = 100;

export function initial(): OwareState {
  return { pits: new Array(12).fill(4), store: [0, 0], turn: 0, quiet: 0 };
}

/** Sow from pit i. Returns the new pits, where the last seed fell, and what was captured. */
export function sow(s: OwareState, i: number) {
  const pits = s.pits.slice();
  let n = pits[i];
  pits[i] = 0;
  let p = i;
  const path: number[] = [];
  while (n > 0) {
    p = (p + 1) % 12;
    if (p === i) continue;
    pits[p]++;
    path.push(p);
    n--;
  }
  // Capture backwards from the last pit while it's the opponent's and holds 2 or 3.
  const me = s.turn;
  const taken: number[] = [];
  let q = p;
  while (!own(me, q) && (pits[q] === 2 || pits[q] === 3)) {
    taken.push(q);
    q = (q + 11) % 12;
  }
  // Grand slam: taking every seed the opponent has captures nothing.
  const theirs = pits.reduce((a, x, k) => a + (own(me, k) ? 0 : x), 0);
  const gain = taken.reduce((a, k) => a + pits[k], 0);
  const slam = taken.length > 0 && gain === theirs;
  return { pits, last: p, path, taken: slam ? [] : taken, gain: slam ? 0 : gain };
}

export function moves(s: OwareState): number[] {
  if (outcome(s)) return [];
  const mine = [0, 1, 2, 3, 4, 5].map((k) => (s.turn === 0 ? k : k + 6)).filter((i) => s.pits[i] > 0);
  const theirsEmpty = s.pits.every((x, k) => own(s.turn, k) || x === 0);
  if (!theirsEmpty) return mine;
  // They have nothing: you must give them seeds if you can.
  return mine.filter((i) => sow(s, i).path.some((k) => !own(s.turn, k)));
}

export function play(s: OwareState, i: number): OwareState {
  const r = sow(s, i);
  const pits = r.pits;
  for (const k of r.taken) pits[k] = 0;
  const store: [number, number] = [s.store[0], s.store[1]];
  store[s.turn] += r.gain;
  return { pits, store, turn: (1 - s.turn) as Side, quiet: r.gain ? 0 : s.quiet + 1 };
}

/** When the game stops early, each side keeps the seeds on its own side. */
function settle(s: OwareState): [number, number] {
  const a = s.pits.slice(0, 6).reduce((x, y) => x + y, 0);
  const b = s.pits.slice(6).reduce((x, y) => x + y, 0);
  return [s.store[0] + a, s.store[1] + b];
}

export function outcome(s: OwareState): Outcome | null {
  const [a, b] = s.store;
  if (a > 24) return { winner: 0, reason: `${a} seeds captured` };
  if (b > 24) return { winner: 1, reason: `${b} seeds captured` };
  if (a === 24 && b === 24) return { winner: -1, reason: '24 seeds each' };
  const mine = [0, 1, 2, 3, 4, 5].map((k) => (s.turn === 0 ? k : k + 6)).filter((i) => s.pits[i] > 0);
  const theirsEmpty = s.pits.every((x, k) => own(s.turn, k) || x === 0);
  const canFeed = !theirsEmpty || mine.some((i) => sow(s, i).path.some((k) => !own(s.turn, k)));
  if (!mine.length || !canFeed || s.quiet >= QUIET_LIMIT) {
    const [x, y] = settle(s);
    const why = s.quiet >= QUIET_LIMIT ? 'The seeds went round without a capture, so each side keeps its own.' : !mine.length ? 'No seeds left to sow; each side keeps its own.' : 'No way to feed the other side; each side keeps its own.';
    return { winner: x > y ? 0 : y > x ? 1 : -1, reason: `${why} ${x}–${y}.` };
  }
  return null;
}

export function evaluate(s: OwareState): number {
  const [a, b] = s.store;
  // Captures dominate; seeds on your side are a small asset (they become yours at the end).
  let v = (a - b) * 100;
  const mine = s.pits.slice(0, 6), theirs = s.pits.slice(6);
  v += (mine.reduce((x, y) => x + y, 0) - theirs.reduce((x, y) => x + y, 0)) * 4;
  // Pits with 1-2 seeds are targets for the opponent.
  v -= mine.filter((x) => x === 1 || x === 2).length * 6;
  v += theirs.filter((x) => x === 1 || x === 2).length * 6;
  return v;
}
