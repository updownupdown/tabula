/**
 * Shisima (Kenya): an octagon of eight points around a centre, each point
 * joined to its two neighbours and to the centre. Each side starts with three
 * pieces on its own side of the octagon. A turn moves one piece along a line
 * to the next empty point. Three in a row through the centre wins.
 */
import type { Outcome, Side } from '../kit';

const PLY_LIMIT = 80;
export const CENTRE = 8;
export const LINES = [0, 1, 2, 3].map((k) => [k, CENTRE, k + 4]);
export const ADJ: number[][] = Array.from({ length: 9 }, (_, i) => (i === CENTRE ? [0, 1, 2, 3, 4, 5, 6, 7] : [(i + 7) % 8, (i + 1) % 8, CENTRE]));

export interface ShState { b: number[]; side: Side; n: number }
export type ShMove = { f: number; t: number };

/** Side 0 sits along the bottom (points 3, 4, 5), side 1 along the top (7, 0, 1). */
export function initial(): ShState {
  const b = new Array(9).fill(0);
  for (const i of [3, 4, 5]) b[i] = 1;
  for (const i of [7, 0, 1]) b[i] = 2;
  return { b, side: 0, n: 0 };
}
export const turn = (s: ShState): Side => s.side;
const line = (b: number[], v: number) => LINES.find((l) => l.every((i) => b[i] === v));

export function outcome(s: ShState): Outcome | null {
  for (const side of [0, 1] as Side[]) if (line(s.b, side + 1)) return { winner: side, reason: 'Three in a row.' };
  if (s.n >= PLY_LIMIT) return { winner: -1, reason: 'Forty moves each without a row.' };
  if (!moves(s).length) return { winner: (1 - s.side) as Side, reason: 'No move left.' };
  return null;
}

export function moves(s: ShState): ShMove[] {
  if (line(s.b, 1) || line(s.b, 2) || s.n >= PLY_LIMIT) return [];
  const me = s.side + 1, out: ShMove[] = [];
  for (let f = 0; f < 9; f++) if (s.b[f] === me) for (const t of ADJ[f]) if (!s.b[t]) out.push({ f, t });
  return out;
}

export function play(s: ShState, m: ShMove): ShState {
  const b = s.b.slice();
  b[m.f] = 0;
  b[m.t] = s.side + 1;
  return { b, side: (1 - s.side) as Side, n: s.n + 1 };
}

/** Side 0's view: the centre, and open lines half made. */
export function evaluate(s: ShState): number {
  let v = 0;
  if (s.b[CENTRE] === 1) v += 6; else if (s.b[CENTRE] === 2) v -= 6;
  for (const l of LINES) {
    const a = l.filter((i) => s.b[i] === 1).length, c = l.filter((i) => s.b[i] === 2).length;
    if (!c) v += a * a * 2;
    if (!a) v -= c * c * 2;
  }
  return v;
}

export const same = (a: ShMove, b: ShMove) => a.f === b.f && a.t === b.t;
