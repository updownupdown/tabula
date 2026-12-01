/**
 * Toguz korgool (Kazakh: toguz kumalak), the Central Asian mancala of nine
 * holes a side and nine stones a hole. Pick up all the stones in one of your
 * holes and sow them anticlockwise, the first back into the hole you emptied
 * (a single stone simply moves on). If your last stone lands on the other
 * side and makes an even number there, you take them all. If it makes three,
 * that hole can become your tuzdyk: once a game, never the ninth hole, and
 * never the twin of your opponent's tuzdyk. Every stone that later falls into
 * a tuzdyk is its owner's. 82 stones wins; 81 each is a draw.
 */
import type { Outcome, Side } from '../kit';

export const H = 9, ALL = 162, WIN = 82;
const PLY_LIMIT = 400;

export interface TKState { h: number[]; store: [number, number]; tuz: [number, number]; turn: Side; ply: number }

export const initial = (): TKState => ({ h: new Array(2 * H).fill(9), store: [0, 0], tuz: [-1, -1], turn: 0, ply: 0 });
export const turn = (s: TKState) => s.turn;
export const own = (side: Side) => Array.from({ length: H }, (_, k) => side * H + k);
const ownerOf = (i: number): Side => (i < H ? 0 : 1);

export function moves(s: TKState): number[] {
  if (outcome(s)) return [];
  return own(s.turn).filter((i) => s.h[i] > 0 && s.tuz[0] !== i && s.tuz[1] !== i);
}

export function play(s: TKState, m: number): TKState {
  const h = s.h.slice(), store: [number, number] = [s.store[0], s.store[1]], tuz: [number, number] = [s.tuz[0], s.tuz[1]];
  const me = s.turn, them = (1 - me) as Side;
  let n = h[m], at = m;
  h[m] = 0;
  if (n === 1) { at = (m + 1) % (2 * H); h[at]++; }
  else {
    // The first stone goes back into the hole it came from.
    h[m] = 1; n--;
    while (n > 0) { at = (at + 1) % (2 * H); h[at]++; n--; }
  }
  // Stones in a tuzdyk belong to its owner.
  for (const side of [0, 1] as Side[]) if (tuz[side] >= 0 && h[tuz[side]]) { store[side] += h[tuz[side]]; h[tuz[side]] = 0; }
  if (ownerOf(at) === them && h[at] > 0) {
    if (h[at] % 2 === 0) { store[me] += h[at]; h[at] = 0; }
    else if (h[at] === 3 && tuz[me] < 0 && at % H !== H - 1 && tuz[them] % H !== at % H) { tuz[me] = at; store[me] += 3; h[at] = 0; }
  }
  let next: TKState = { h, store, tuz, turn: them, ply: s.ply + 1 };
  // A side with nothing to sow: the game ends and the other side keeps its stones.
  if (!own(them).some((i) => h[i] > 0 && tuz[0] !== i && tuz[1] !== i)) {
    const left = own(me).reduce((a, i) => a + h[i], 0);
    const h2 = h.slice(); for (const i of own(me)) h2[i] = 0;
    const st2: [number, number] = [store[0], store[1]]; st2[me] += left;
    next = { ...next, h: h2, store: st2 };
  }
  return next;
}

export const NAMES = ['South', 'North'];
export function outcome(s: TKState): Outcome | null {
  const [a, b] = s.store;
  if (a >= WIN) return { winner: 0, reason: `${NAMES[0]} has ${a} stones.` };
  if (b >= WIN) return { winner: 1, reason: `${NAMES[1]} has ${b} stones.` };
  const done = a + b === ALL || s.ply >= PLY_LIMIT;
  if (!done) return null;
  // At the length limit each side keeps what is on its own side.
  const fa = a + own(0).reduce((x, i) => x + s.h[i], 0), fb = b + own(1).reduce((x, i) => x + s.h[i], 0);
  if (fa === fb) return { winner: -1, reason: '81 stones each.' };
  return { winner: fa > fb ? 0 : 1, reason: `${NAMES[fa > fb ? 0 : 1]} has more stones.` };
}

export function evaluate(s: TKState): number {
  const tz = (s.tuz[0] >= 0 ? 12 : 0) - (s.tuz[1] >= 0 ? 12 : 0);
  return (s.store[0] - s.store[1]) * 10 + tz * 10 + (s.turn === 0 ? 5 : -5);
}

export const same = (a: number, b: number) => a === b;
