/**
 * Mancala with stores, the version most North Americans grew up with. Pits
 * 0-5 are side 0's (left to right along the bottom), 6 is side 0's store,
 * 7-12 are side 1's (right to left along the top), 13 is side 1's store.
 * Seeds go anticlockwise, skipping the opponent's store.
 */
import type { Outcome, Side } from '../kit';

export interface MancalaState { b: number[]; turn: Side }

export const STORE: [number, number] = [6, 13];
export const pitsOf = (side: Side) => (side === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]);
export const opposite = (i: number) => 12 - i;

export function initial(): MancalaState {
  const b = new Array(14).fill(4);
  b[6] = 0; b[13] = 0;
  return { b, turn: 0 };
}

export function sow(s: MancalaState, i: number) {
  const b = s.b.slice();
  const me = s.turn;
  let n = b[i];
  b[i] = 0;
  let p = i;
  const path: number[] = [];
  while (n > 0) {
    p = (p + 1) % 14;
    if (p === STORE[1 - me]) continue;
    b[p]++;
    path.push(p);
    n--;
  }
  let captured: number[] = [];
  if (pitsOf(me).includes(p) && b[p] === 1 && b[opposite(p)] > 0) {
    captured = [p, opposite(p)];
    b[STORE[me]] += b[p] + b[opposite(p)];
    b[p] = 0;
    b[opposite(p)] = 0;
  }
  return { b, last: p, path, captured, again: p === STORE[me] };
}

const sideEmpty = (b: number[], side: Side) => pitsOf(side).every((i) => b[i] === 0);

export function moves(s: MancalaState): number[] {
  if (outcome(s)) return [];
  return pitsOf(s.turn).filter((i) => s.b[i] > 0);
}

export function play(s: MancalaState, i: number): MancalaState {
  const r = sow(s, i);
  const b = r.b;
  // When either row runs dry, everything left goes to the side it sits on.
  if (sideEmpty(b, 0) || sideEmpty(b, 1)) {
    for (const side of [0, 1] as Side[]) for (const k of pitsOf(side)) { b[STORE[side]] += b[k]; b[k] = 0; }
  }
  return { b, turn: r.again ? s.turn : ((1 - s.turn) as Side) };
}

export function outcome(s: MancalaState): Outcome | null {
  if (!sideEmpty(s.b, 0) && !sideEmpty(s.b, 1)) return null;
  const a = s.b[6], c = s.b[13];
  return { winner: a > c ? 0 : c > a ? 1 : -1, reason: a === c ? `${a} seeds each.` : `${Math.max(a, c)}–${Math.min(a, c)} in the stores.` };
}

export function evaluate(s: MancalaState): number {
  const [a, c] = [s.b[6], s.b[13]];
  let v = (a - c) * 100;
  const mine = pitsOf(0).reduce((x, i) => x + s.b[i], 0), theirs = pitsOf(1).reduce((x, i) => x + s.b[i], 0);
  v += (mine - theirs) * 12;
  // Pits that would land exactly in the store give a free move.
  for (const i of pitsOf(0)) if (s.b[i] === 6 - i) v += 25;
  for (const i of pitsOf(1)) if (s.b[i] === 13 - i) v -= 25;
  return v;
}

export function order(s: MancalaState, ms: number[]): number[] {
  const me = s.turn;
  const score = (i: number) => (s.b[i] === STORE[me] - i ? 2 : 0) + (sow(s, i).captured.length ? 1 : 0);
  return ms.slice().sort((x, y) => score(y) - score(x));
}
