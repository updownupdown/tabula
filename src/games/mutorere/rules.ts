/**
 * Mū Tōrere, the Māori game played on an eight-pointed star. Points 0-7 are
 * the star's tips (kewai), in a ring; 8 is the centre (pūtahi). Each side
 * starts with four pieces on four neighbouring tips. A piece moves to an empty
 * neighbouring tip, from a tip to the centre, or from the centre to a tip.
 * A piece may go to the centre only if a tip next to it holds an enemy piece.
 * The side that cannot move loses.
 */
import type { Outcome, Side } from '../kit';

export const CENTRE = 8;
const PLY_LIMIT = 120;
export interface MTState { b: number[]; side: Side; n: number }
export type MTMove = { f: number; t: number };

export const initial = (): MTState => ({ b: [1, 1, 1, 1, 2, 2, 2, 2, 0], side: 0, n: 0 });
export const turn = (s: MTState): Side => s.side;
const own = (s: MTState) => s.side + 1;

export function moves(s: MTState): MTMove[] {
  if (s.n >= PLY_LIMIT) return [];
  const out: MTMove[] = [];
  const me = own(s), foe = 3 - me;
  const empty = s.b.indexOf(0);
  for (let f = 0; f < 9; f++) {
    if (s.b[f] !== me) continue;
    if (f === CENTRE) { out.push({ f, t: empty }); continue; }
    if (empty === CENTRE) {
      if (s.b[(f + 1) % 8] === foe || s.b[(f + 7) % 8] === foe) out.push({ f, t: CENTRE });
    } else if (empty === (f + 1) % 8 || empty === (f + 7) % 8) out.push({ f, t: empty });
  }
  return out;
}

export function play(s: MTState, m: MTMove): MTState {
  const b = s.b.slice();
  b[m.t] = b[m.f]; b[m.f] = 0;
  return { b, side: (1 - s.side) as Side, n: s.n + 1 };
}

export function outcome(s: MTState): Outcome | null {
  if (s.n >= PLY_LIMIT) return { winner: -1, reason: 'Sixty moves each and nobody is blocked.' };
  if (!moves(s).length) return { winner: (1 - s.side) as Side, reason: 'Blocked: no move left.' };
  return null;
}

/** Side 0's view: room to move, now and one step on. */
export function evaluate(s: MTState): number {
  const mob = (side: Side) => moves({ ...s, side }).length;
  return (mob(0) - mob(1)) * 10 + (s.b[CENTRE] === 1 ? 3 : s.b[CENTRE] === 2 ? -3 : 0);
}

export const same = (a: MTMove, b: MTMove) => a.f === b.f && a.t === b.t;
