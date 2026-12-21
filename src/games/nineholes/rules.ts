/**
 * Nine Holes: three stones each on a 3 × 3 grid of holes. Players take turns
 * placing their stones; once all six are down, a turn moves one stone to an
 * empty hole next to it, across or up and down. Three in a row, across or
 * down (not diagonally), wins.
 */
import type { Outcome, Side } from '../kit';

const PLY_LIMIT = 80;
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8]];
export const ADJ = Array.from({ length: 9 }, (_, i) => {
  const r = Math.floor(i / 3), c = i % 3, o: number[] = [];
  if (r > 0) o.push(i - 3); if (r < 2) o.push(i + 3); if (c > 0) o.push(i - 1); if (c < 2) o.push(i + 1);
  return o;
});
export interface NHState { b: number[]; side: Side; n: number }
/** f = -1 places a new stone. */
export type NHMove = { f: number; t: number };

export const initial = (): NHState => ({ b: new Array(9).fill(0), side: 0, n: 0 });
export const turn = (s: NHState): Side => s.side;
const placed = (s: NHState, side: Side) => s.b.filter((x) => x === side + 1).length;
const line = (b: number[], v: number) => LINES.find((l) => l.every((i) => b[i] === v));

export function outcome(s: NHState): Outcome | null {
  for (const side of [0, 1] as Side[]) if (line(s.b, side + 1)) return { winner: side, reason: 'Three in a row.' };
  if (s.n >= PLY_LIMIT) return { winner: -1, reason: 'Forty moves each without a row.' };
  if (!moves(s).length) return { winner: (1 - s.side) as Side, reason: 'No move left.' };
  return null;
}

export function moves(s: NHState): NHMove[] {
  if (line(s.b, 1) || line(s.b, 2) || s.n >= PLY_LIMIT) return [];
  const me = s.side + 1, out: NHMove[] = [];
  if (placed(s, s.side) < 3) { for (let t = 0; t < 9; t++) if (!s.b[t]) out.push({ f: -1, t }); return out; }
  for (let f = 0; f < 9; f++) if (s.b[f] === me) for (const t of ADJ[f]) if (!s.b[t]) out.push({ f, t });
  return out;
}

export function play(s: NHState, m: NHMove): NHState {
  const b = s.b.slice();
  if (m.f >= 0) b[m.f] = 0;
  b[m.t] = s.side + 1;
  return { b, side: (1 - s.side) as Side, n: s.n + 1 };
}

/** Side 0's view: open lines, two-in-a-rows, the centre. */
export function evaluate(s: NHState): number {
  let v = 0;
  for (const l of LINES) {
    const a = l.filter((i) => s.b[i] === 1).length, c = l.filter((i) => s.b[i] === 2).length;
    if (!c) v += a * a * 3;
    if (!a) v -= c * c * 3;
  }
  if (s.b[4] === 1) v += 4; else if (s.b[4] === 2) v -= 4;
  return v;
}

export const same = (a: NHMove, b: NHMove) => a.f === b.f && a.t === b.t;
