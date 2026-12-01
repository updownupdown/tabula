/**
 * Hare and Hounds on the eleven-point board. Three hounds (side 0) start at
 * the left and move first; they step along a line forwards or up and down,
 * never back towards the left. The hare (side 1) starts at the right and
 * steps any way along a line. The hounds win by trapping the hare so it
 * can't move. The hare wins by slipping past every hound to their left, or
 * when the hounds stall with ten up-and-down moves in a row.
 */
import type { Outcome, Side } from '../kit';

/** Points: 0 is the left tip, 1..9 are three columns of three (top to bottom), 10 the right tip. */
export const POS: { x: number; y: number }[] = [
  { x: 0, y: 1 },
  { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 },
  { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 2, y: 2 },
  { x: 3, y: 0 }, { x: 3, y: 1 }, { x: 3, y: 2 },
  { x: 4, y: 1 },
];
const EDGES: [number, number][] = [
  [0, 1], [0, 2], [0, 3],
  [1, 2], [2, 3], [4, 5], [5, 6], [7, 8], [8, 9],
  [1, 4], [2, 5], [3, 6], [4, 7], [5, 8], [6, 9],
  [2, 4], [2, 6], [4, 8], [6, 8],
  [7, 10], [8, 10], [9, 10],
];
export const LINES = EDGES;
export const ADJ: number[][] = POS.map((_, i) => EDGES.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])));
const STALL_LIMIT = 10;
const PLY_LIMIT = 120;

export interface HHState { hounds: number[]; hare: number; turn: Side; stall: number; ply: number }
export interface HHMove { f: number; t: number }

export function initial(): HHState {
  return { hounds: [0, 1, 3], hare: 10, turn: 0, stall: 0, ply: 0 };
}

export const turn = (s: HHState) => s.turn;
const taken = (s: HHState, i: number) => s.hare === i || s.hounds.includes(i);

function movesFor(s: HHState): HHMove[] {
  const out: HHMove[] = [];
  if (s.turn === 0) {
    for (const f of s.hounds) for (const t of ADJ[f]) if (POS[t].x >= POS[f].x && !taken(s, t)) out.push({ f, t });
  } else {
    for (const t of ADJ[s.hare]) if (!taken(s, t)) out.push({ f: s.hare, t });
  }
  return out;
}

export function moves(s: HHState): HHMove[] {
  if (outcome(s)) return [];
  return movesFor(s);
}

export function play(s: HHState, m: HHMove): HHState {
  if (s.turn === 0) {
    const vertical = POS[m.t].x === POS[m.f].x;
    return { ...s, hounds: s.hounds.map((h) => (h === m.f ? m.t : h)).sort((a, b) => a - b), turn: 1, stall: vertical ? s.stall + 1 : 0, ply: s.ply + 1 };
  }
  return { ...s, hare: m.t, turn: 0, ply: s.ply + 1 };
}

export const escaped = (s: HHState) => POS[s.hare].x < Math.min(...s.hounds.map((h) => POS[h].x));

export function outcome(s: HHState): Outcome | null {
  if (escaped(s)) return { winner: 1, reason: 'The hare slipped past the hounds.' };
  if (s.stall >= STALL_LIMIT) return { winner: 1, reason: 'The hounds stalled: ten up-and-down moves in a row.' };
  if (s.turn === 1 && !movesFor(s).length) return { winner: 0, reason: 'The hare is trapped.' };
  if (s.turn === 0 && !movesFor(s).length) return { winner: 1, reason: 'The hounds have no move.' };
  if (s.ply >= PLY_LIMIT) return { winner: -1, reason: 'Sixty moves each without a result.' };
  return null;
}

/** Hounds want the hare hemmed in and themselves ahead of it; the hare wants room and a way past. */
export function evaluate(s: HHState): number {
  const room = ADJ[s.hare].filter((t) => !taken(s, t)).length;
  const behind = s.hounds.filter((h) => POS[h].x > POS[s.hare].x).length;
  const front = Math.min(...s.hounds.map((h) => POS[h].x));
  const gap = POS[s.hare].x - front;
  return -room * 18 - behind * 40 + gap * 8 - s.stall * 6;
}

export const same = (a: HHMove, b: HHMove) => a.f === b.f && a.t === b.t;
