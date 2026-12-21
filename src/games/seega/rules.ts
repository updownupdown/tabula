/**
 * Seega (Egypt) on a 5×5 board, twelve pieces a side. First the players take
 * turns placing two pieces at a time anywhere except the centre, until the
 * board is full but for the centre. The second player then moves first. A
 * turn moves one piece one square up, down, left or right. Landing so that an
 * enemy piece is trapped in a line between the moved piece and another of
 * yours captures it, in every direction at once. A piece on the centre square
 * can't be captured, and moving in between two enemies is safe. After a
 * capture the same piece may carry on, as long as each step captures again.
 * A side that can't move is skipped, and the other side moves again.
 */
import type { Outcome, Side } from '../kit';

export const S = 5, N = S * S, CENTRE = 12;
export const HAND = 12;
const QUIET_LIMIT = 50;
const PLY_LIMIT = 400;

export interface SState {
  b: number[];
  hand: [number, number];
  turn: Side;
  /** Pieces placed so far this turn (two per turn while placing). */
  placed: number;
  /** The piece that just captured and may go on capturing, or -1. */
  chain: number;
  quiet: number;
  ply: number;
}
/** f = -1 places from hand; f = -2 ends a capturing run. */
export interface SMove { f: number; t: number }

export const NAMES = ['Limestone', 'Basalt'];
export const initial = (): SState => ({ b: new Array(N).fill(0), hand: [HAND, HAND], turn: 0, placed: 0, chain: -1, quiet: 0, ply: 0 });
export const turn = (s: SState) => s.turn;
export const NB: number[][] = Array.from({ length: N }, (_, i) => {
  const r = Math.floor(i / S), c = i % S, o: number[] = [];
  if (r > 0) o.push(i - S); if (r < S - 1) o.push(i + S); if (c > 0) o.push(i - 1); if (c < S - 1) o.push(i + 1);
  return o;
});
export const onBoard = (s: SState, side: Side) => s.b.filter((x) => x === side + 1).length;
export const total = (s: SState, side: Side) => s.hand[side] + onBoard(s, side);
export const placing = (s: SState) => s.hand[0] > 0 || s.hand[1] > 0;

/** Enemy pieces captured by moving a piece of `me` (1 or 2) onto t. */
export function captures(b: number[], t: number, me: number): number[] {
  const enemy = 3 - me, r = Math.floor(t / S), c = t % S, out: number[] = [];
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const r1 = r + dr, c1 = c + dc, r2 = r + 2 * dr, c2 = c + 2 * dc;
    if (r2 < 0 || c2 < 0 || r2 >= S || c2 >= S) continue;
    const n = r1 * S + c1;
    if (n !== CENTRE && b[n] === enemy && b[r2 * S + c2] === me) out.push(n);
  }
  return out;
}

/** Plain steps for the side to move, ignoring any capturing run. */
function steps(b: number[], side: Side): SMove[] {
  const me = side + 1, out: SMove[] = [];
  for (let i = 0; i < N; i++) if (b[i] === me) for (const j of NB[i]) if (!b[j]) out.push({ f: i, t: j });
  return out;
}

export function moves(s: SState): SMove[] {
  if (outcome(s)) return [];
  if (placing(s)) {
    const out: SMove[] = [];
    for (let i = 0; i < N; i++) if (!s.b[i] && i !== CENTRE) out.push({ f: -1, t: i });
    return out;
  }
  const me = s.turn + 1;
  if (s.chain >= 0) {
    const out: SMove[] = NB[s.chain].filter((j) => !s.b[j]).filter((j) => {
      const b = s.b.slice(); b[s.chain] = 0; b[j] = me;
      return captures(b, j, me).length > 0;
    }).map((t) => ({ f: s.chain, t }));
    out.push({ f: -2, t: -2 });
    return out;
  }
  return steps(s.b, s.turn);
}

export function play(s: SState, m: SMove): SState {
  const b = s.b.slice(), hand: [number, number] = [s.hand[0], s.hand[1]];
  const me = s.turn + 1, other = (1 - s.turn) as Side;
  if (m.f === -1) {
    b[m.t] = me;
    hand[s.turn]--;
    const placed = s.placed + 1;
    if (hand[0] || hand[1]) {
      return placed < 2 && hand[s.turn] ? { ...s, b, hand, placed, ply: s.ply + 1 } : { ...s, b, hand, turn: other, placed: 0, ply: s.ply + 1 };
    }
    // Placing is over: the second player moves first.
    return settle({ ...s, b, hand, turn: 1, placed: 0, chain: -1, quiet: 0, ply: s.ply + 1 });
  }
  if (m.f === -2) return settle({ ...s, turn: other, chain: -1, ply: s.ply + 1 });
  b[m.f] = 0;
  b[m.t] = me;
  const caps = captures(b, m.t, me);
  for (const x of caps) b[x] = 0;
  const next: SState = { ...s, b, hand, chain: -1, quiet: caps.length ? 0 : s.quiet + 1, ply: s.ply + 1 };
  if (caps.length) {
    // The same piece may go on, if it can capture again.
    const more = NB[m.t].some((j) => {
      if (b[j]) return false;
      const t = b.slice(); t[m.t] = 0; t[j] = me;
      return captures(t, j, me).length > 0;
    });
    if (more && onBoard(next, other)) return { ...next, chain: m.t };
  }
  return settle({ ...next, turn: other });
}

/** A side with no move is skipped. */
function settle(s: SState): SState {
  if (!steps(s.b, s.turn).length && steps(s.b, (1 - s.turn) as Side).length) return { ...s, turn: (1 - s.turn) as Side };
  return s;
}

export function outcome(s: SState): Outcome | null {
  if (placing(s)) return null;
  for (const side of [0, 1] as Side[]) if (!onBoard(s, side)) return { winner: (1 - side) as Side, reason: `${NAMES[side]} has no pieces left.` };
  const stuck = !steps(s.b, s.turn).length && s.chain < 0;
  if (stuck || s.quiet >= QUIET_LIMIT || s.ply >= PLY_LIMIT) {
    const a = onBoard(s, 0), d = onBoard(s, 1);
    const why = stuck ? 'Neither side can move' : 'A long stand-off';
    if (a === d) return { winner: -1, reason: `${why} with equal pieces.` };
    return { winner: a > d ? 0 : 1, reason: `${why}; ${NAMES[a > d ? 0 : 1]} has more pieces.` };
  }
  return null;
}

/** Pieces, plus a little for room to move and for safe pieces on the centre. */
export function evaluate(s: SState): number {
  let v = (total(s, 0) - total(s, 1)) * 100;
  if (!placing(s)) {
    v += (steps(s.b, 0).length - steps(s.b, 1).length) * 3;
    if (s.b[CENTRE]) v += s.b[CENTRE] === 1 ? 8 : -8;
  }
  return v;
}

/** Captures first, then the rest. */
export function order(s: SState, ms: SMove[]): SMove[] {
  if (placing(s)) return ms;
  const me = s.turn + 1;
  const score = (m: SMove) => {
    if (m.f < 0) return 0;
    const b = s.b.slice(); b[m.f] = 0; b[m.t] = me;
    return captures(b, m.t, me).length;
  };
  return ms.map((m) => [m, score(m)] as const).sort((a, b) => b[1] - a[1]).map(([m]) => m);
}

export const same = (a: SMove, b: SMove) => a.f === b.f && a.t === b.t;
