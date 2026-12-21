/**
 * Achi (Ghana): four pieces each on the nine points of a square board drawn
 * with its middle lines and both diagonals. Players take turns placing their
 * pieces; once all eight are down, a turn slides one piece along a line to
 * the one empty point next to it. Three in a row along any line wins,
 * diagonals included.
 */
import type { Outcome, Side } from '../kit';

const PLY_LIMIT = 80;
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/** Points joined by a line segment. */
export const ADJ: number[][] = Array.from({ length: 9 }, () => []);
for (const l of LINES) for (let k = 0; k < 2; k++) { ADJ[l[k]].push(l[k + 1]); ADJ[l[k + 1]].push(l[k]); }
export const PIECES = 4;

export interface AchiState { b: number[]; side: Side; n: number }
/** f = -1 places a new piece. */
export type AchiMove = { f: number; t: number };

export const initial = (): AchiState => ({ b: new Array(9).fill(0), side: 0, n: 0 });
export const turn = (s: AchiState): Side => s.side;
const placed = (s: AchiState, side: Side) => s.b.filter((x) => x === side + 1).length;
const line = (b: number[], v: number) => LINES.find((l) => l.every((i) => b[i] === v));

export function outcome(s: AchiState): Outcome | null {
  for (const side of [0, 1] as Side[]) if (line(s.b, side + 1)) return { winner: side, reason: 'Three in a row.' };
  if (s.n >= PLY_LIMIT) return { winner: -1, reason: 'Forty moves each without a row.' };
  if (!moves(s).length) return { winner: (1 - s.side) as Side, reason: 'No move left.' };
  return null;
}

export function moves(s: AchiState): AchiMove[] {
  if (line(s.b, 1) || line(s.b, 2) || s.n >= PLY_LIMIT) return [];
  const me = s.side + 1, out: AchiMove[] = [];
  if (placed(s, s.side) < PIECES) { for (let t = 0; t < 9; t++) if (!s.b[t]) out.push({ f: -1, t }); return out; }
  for (let f = 0; f < 9; f++) if (s.b[f] === me) for (const t of ADJ[f]) if (!s.b[t]) out.push({ f, t });
  return out;
}

export function play(s: AchiState, m: AchiMove): AchiState {
  const b = s.b.slice();
  if (m.f >= 0) b[m.f] = 0;
  b[m.t] = s.side + 1;
  return { b, side: (1 - s.side) as Side, n: s.n + 1 };
}

/** Side 0's view: open lines, two-in-a-rows, the centre, and room to move. */
export function evaluate(s: AchiState): number {
  let v = 0;
  for (const l of LINES) {
    const a = l.filter((i) => s.b[i] === 1).length, c = l.filter((i) => s.b[i] === 2).length;
    if (!c) v += a * a * 3;
    if (!a) v -= c * c * 3;
  }
  if (s.b[4] === 1) v += 5; else if (s.b[4] === 2) v -= 5;
  const gap = s.b.indexOf(0);
  if (gap >= 0 && s.b.filter((x) => x).length === 8) for (const j of ADJ[gap]) v += s.b[j] === 1 ? 2 : -2;
  return v;
}

export const same = (a: AchiMove, b: AchiMove) => a.f === b.f && a.t === b.t;
