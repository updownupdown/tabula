/**
 * Kōnane on an 8×8 board filled in a checker pattern. Black (side 0) opens by
 * lifting one of its stones from the centre or a corner; White then lifts one
 * of its own next to the gap. After that every move is a jump: over an
 * adjacent opposing stone into an empty point, straight across or down, and a
 * stone may keep jumping in the same direction. Whoever cannot move loses.
 */
import type { Outcome, Side } from '../kit';

export const N = 8;
export interface KonaneState {
  /** 0 empty, 1 black, 2 white. */
  b: number[];
  turn: Side;
  /** Plies played; the first two are the opening lifts. */
  n: number;
}
/** A lift has f === t. A jump runs from f to t in a straight line. */
export interface KonaneMove { f: number; t: number }

export const colourAt = (i: number) => (((i >> 3) + (i & 7)) % 2 === 0 ? 1 : 2);

export function initial(): KonaneState {
  return { b: Array.from({ length: N * N }, (_, i) => colourAt(i)), turn: 0, n: 0 };
}

const at = (r: number, c: number) => (r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c);
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const OPENING = [at(0, 0), at(7, 7), at(3, 3), at(4, 4)];

function jumpsFor(b: number[], side: Side, out: KonaneMove[] | null): number {
  const me = side + 1, them = 2 - side;
  let count = 0;
  for (let i = 0; i < N * N; i++) {
    if (b[i] !== me) continue;
    const r = i >> 3, c = i & 7;
    for (const [dr, dc] of DIRS) {
      let k = 1;
      for (;;) {
        const over = at(r + dr * (2 * k - 1), c + dc * (2 * k - 1)), land = at(r + dr * 2 * k, c + dc * 2 * k);
        if (over < 0 || land < 0 || b[over] !== them || b[land] !== 0) break;
        count++;
        out?.push({ f: i, t: land });
        k++;
      }
    }
  }
  return count;
}

export function moves(s: KonaneState): KonaneMove[] {
  if (s.n === 0) return OPENING.map((i) => ({ f: i, t: i }));
  if (s.n === 1) {
    const gap = s.b.indexOf(0);
    const r = gap >> 3, c = gap & 7;
    return DIRS.map(([dr, dc]) => at(r + dr, c + dc)).filter((i) => i >= 0).map((i) => ({ f: i, t: i }));
  }
  const out: KonaneMove[] = [];
  jumpsFor(s.b, s.turn, out);
  return out;
}

/** The stones a jump takes. */
export function taken(m: KonaneMove): number[] {
  if (m.f === m.t) return [];
  const dr = Math.sign((m.t >> 3) - (m.f >> 3)), dc = Math.sign((m.t & 7) - (m.f & 7));
  const out: number[] = [];
  const steps = Math.max(Math.abs((m.t >> 3) - (m.f >> 3)), Math.abs((m.t & 7) - (m.f & 7)));
  for (let k = 1; k < steps; k += 2) out.push(((m.f >> 3) + dr * k) * N + (m.f & 7) + dc * k);
  return out;
}

export function play(s: KonaneState, m: KonaneMove): KonaneState {
  const b = s.b.slice();
  if (m.f === m.t) b[m.f] = 0;
  else {
    b[m.t] = b[m.f];
    b[m.f] = 0;
    for (const i of taken(m)) b[i] = 0;
  }
  return { b, turn: (1 - s.turn) as Side, n: s.n + 1 };
}

export function outcome(s: KonaneState): Outcome | null {
  if (s.n < 2) return null;
  if (jumpsFor(s.b, s.turn, null)) return null;
  return { winner: (1 - s.turn) as Side, reason: `${s.turn === 0 ? 'Black' : 'White'} has no jump left.` };
}

/** Mobility decides Kōnane: jumps you have against jumps they have. */
export function evaluate(s: KonaneState): number {
  if (s.n < 2) return 0;
  const a = jumpsFor(s.b, 0, null), z = jumpsFor(s.b, 1, null);
  // Stones that can never be jumped (no empty point behind any neighbour) are safe; count edge stones a little.
  return (a - z) * 10 + (s.turn === 0 ? 4 : -4);
}

export function order(_s: KonaneState, ms: KonaneMove[]): KonaneMove[] {
  // Longer jumps first: they take more and usually change the position most.
  return ms.slice().sort((x, y) => taken(y).length - taken(x).length);
}
