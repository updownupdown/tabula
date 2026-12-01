/**
 * Dara (Nigeria and Niger) on a 5×6 board, twelve pieces a side. First both
 * sides take turns dropping their pieces on empty squares; no drop may make
 * three in a row. Then a turn moves one piece one square up, down, left or
 * right. A move that makes a line of exactly three of your pieces, across or
 * down, lets you remove one enemy piece. Lines of four or more don't count.
 * A side left with two pieces can never make three, and loses.
 */
import type { Outcome, Side } from '../kit';

export const R = 5, C = 6, N = R * C;
export const HAND = 12;
const QUIET_LIMIT = 60;
const PLY_LIMIT = 300;

export interface DState { b: number[]; hand: [number, number]; turn: Side; quiet: number; ply: number }
/** f = -1 drops from hand. cap is the enemy piece removed after making a three. */
export interface DMove { f: number; t: number; cap?: number }

export const initial = (): DState => ({ b: new Array(N).fill(0), hand: [HAND, HAND], turn: 0, quiet: 0, ply: 0 });
export const turn = (s: DState) => s.turn;
export const NB: number[][] = Array.from({ length: N }, (_, i) => {
  const r = Math.floor(i / C), c = i % C, o: number[] = [];
  if (r > 0) o.push(i - C); if (r < R - 1) o.push(i + C); if (c > 0) o.push(i - 1); if (c < C - 1) o.push(i + 1);
  return o;
});
export const NAMES = ['Light', 'Dark'];
export const onBoard = (s: DState, side: Side) => s.b.filter((x) => x === side + 1).length;
export const total = (s: DState, side: Side) => s.hand[side] + onBoard(s, side);

/** The runs through square i (of the colour on it) across and down. */
export function runs(b: number[], i: number): { cells: number[]; across: boolean }[] {
  const v = b[i], r = Math.floor(i / C), c = i % C, out: { cells: number[]; across: boolean }[] = [];
  let a = c, z = c;
  while (a > 0 && b[r * C + a - 1] === v) a--;
  while (z < C - 1 && b[r * C + z + 1] === v) z++;
  out.push({ cells: Array.from({ length: z - a + 1 }, (_, k) => r * C + a + k), across: true });
  a = r; z = r;
  while (a > 0 && b[(a - 1) * C + c] === v) a--;
  while (z < R - 1 && b[(z + 1) * C + c] === v) z++;
  out.push({ cells: Array.from({ length: z - a + 1 }, (_, k) => (a + k) * C + c), across: false });
  return out;
}
/** A line of exactly three through square i. */
export const three = (b: number[], i: number) => runs(b, i).find((x) => x.cells.length === 3) ?? null;
const longest = (b: number[], i: number) => Math.max(...runs(b, i).map((x) => x.cells.length));

const dropping = (s: DState) => s.hand[0] > 0 || s.hand[1] > 0;

/** Moves before any removal is chosen. */
export function baseMoves(s: DState): DMove[] {
  const me = s.turn + 1, out: DMove[] = [];
  if (dropping(s)) {
    if (!s.hand[s.turn]) return [];
    for (let i = 0; i < N; i++) {
      if (s.b[i]) continue;
      const b = s.b.slice(); b[i] = me;
      if (longest(b, i) < 3) out.push({ f: -1, t: i });
    }
    // If every square would make a three, any square will do.
    if (!out.length) for (let i = 0; i < N; i++) if (!s.b[i]) out.push({ f: -1, t: i });
    return out;
  }
  for (let i = 0; i < N; i++) if (s.b[i] === me) for (const j of NB[i]) if (!s.b[j]) out.push({ f: i, t: j });
  return out;
}

/** Does this move make a line of exactly three? */
export function makesThree(s: DState, m: DMove): boolean {
  if (m.f < 0) return false;
  const b = s.b.slice(); b[m.f] = 0; b[m.t] = s.turn + 1;
  return three(b, m.t) !== null;
}

export function moves(s: DState): DMove[] {
  if (outcome(s)) return [];
  const enemy = 2 - s.turn, out: DMove[] = [];
  for (const m of baseMoves(s)) {
    if (!makesThree(s, m)) { out.push(m); continue; }
    for (let i = 0; i < N; i++) if (s.b[i] === enemy) out.push({ ...m, cap: i });
  }
  return out;
}

export function play(s: DState, m: DMove): DState {
  const b = s.b.slice(), hand: [number, number] = [s.hand[0], s.hand[1]];
  const me = s.turn + 1;
  if (m.f < 0) hand[s.turn]--; else b[m.f] = 0;
  b[m.t] = me;
  if (m.cap !== undefined) b[m.cap] = 0;
  // With one side out of pieces in hand while the other still has some, the other keeps dropping.
  let next = (1 - s.turn) as Side;
  if (dropping({ ...s, hand }) && hand[next] === 0) next = s.turn;
  return { b, hand, turn: next, quiet: m.cap !== undefined || m.f < 0 ? 0 : s.quiet + 1, ply: s.ply + 1 };
}

export function outcome(s: DState): Outcome | null {
  for (const side of [0, 1] as Side[]) if (total(s, side) < 3) return { winner: (1 - side) as Side, reason: `${NAMES[side]} is down to two pieces.` };
  if (!baseMoves(s).length) return { winner: (1 - s.turn) as Side, reason: `${NAMES[s.turn]} cannot move.` };
  if (s.quiet >= QUIET_LIMIT || s.ply >= PLY_LIMIT) {
    const a = total(s, 0), d = total(s, 1);
    if (a === d) return { winner: -1, reason: 'A long stand-off with equal pieces.' };
    return { winner: a > d ? 0 : 1, reason: `A long stand-off; ${NAMES[a > d ? 0 : 1]} has more pieces.` };
  }
  return null;
}

/** Pieces, plus lines one step from becoming a three. */
export function evaluate(s: DState): number {
  let v = (total(s, 0) - total(s, 1)) * 100;
  if (!dropping(s)) {
    for (const side of [0, 1] as Side[]) {
      const me = side + 1;
      let threats = 0;
      for (let i = 0; i < N; i++) {
        if (s.b[i] !== me) continue;
        for (const j of NB[i]) {
          if (s.b[j]) continue;
          const b = s.b.slice(); b[i] = 0; b[j] = me;
          if (three(b, j)) threats++;
        }
      }
      v += (side === 0 ? 1 : -1) * Math.min(threats, 4) * (side === s.turn ? 30 : 12);
    }
  } else {
    // While dropping, pairs with room to grow are worth a little.
    for (let i = 0; i < N; i++) if (s.b[i]) for (const j of NB[i]) if (s.b[j] === s.b[i]) v += s.b[i] === 1 ? 2 : -2;
  }
  return v;
}

/** For each three, try only the removals that matter most. */
export function candidates(s: DState): DMove[] {
  const out: DMove[] = [];
  const enemy = 2 - s.turn;
  for (const m of baseMoves(s)) {
    if (!makesThree(s, m)) { out.push(m); continue; }
    const caps: [number, number][] = [];
    for (let i = 0; i < N; i++) {
      if (s.b[i] !== enemy) continue;
      // Prefer pieces that could make a three themselves, or that block us.
      let sc = 0;
      for (const j of NB[i]) {
        if (s.b[j]) continue;
        const b = s.b.slice(); b[i] = 0; b[j] = enemy;
        if (three(b, j)) sc += 5;
      }
      sc += NB[i].filter((j) => s.b[j] === s.turn + 1).length;
      caps.push([i, sc]);
    }
    caps.sort((a, b) => b[1] - a[1]);
    for (const [cap] of caps.slice(0, 3)) out.push({ ...m, cap });
  }
  return out.sort((a, b) => Number(b.cap !== undefined) - Number(a.cap !== undefined));
}

export const same = (a: DMove, b: DMove) => a.f === b.f && a.t === b.t && a.cap === b.cap;
