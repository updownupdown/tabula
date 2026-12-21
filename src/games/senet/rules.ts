/**
 * Senet, with the reconstruction most players use today (after Kendall and
 * Bell). Thirty squares in three rows, run in an S. Five pieces each start on
 * the first ten squares, alternating. Four throwing sticks give 1-4 light
 * sides; none light counts 5. Throws of 1, 4 and 5 throw again.
 *
 * A piece moves forward by the throw. It can't land on its own piece. It may
 * land on a lone enemy piece and swap places with it; two enemy pieces side by
 * side guard each other, and three in a row can't be passed. Every piece must
 * stop on square 26, the House of Beauty. From there a 5 bears off; 1 falls
 * into the Water (27) and back to square 15; 2, 3, 4 reach 28, 29, 30, which
 * bear off with exactly 3, 2 and 1. Squares 26 and 28-30 are safe.
 */
import type { Outcome, Side } from '../kit';

export const PIECES = 5, OFF = 31, BEAUTY = 26, WATER = 27, REBIRTH = 15;
const SAFE = new Set([26, 28, 29, 30]);
const PLY_LIMIT = 800;
export const ODDS: Record<number, number> = { 1: 4 / 16, 2: 6 / 16, 3: 4 / 16, 4: 1 / 16, 5: 1 / 16 };
export const AGAIN = new Set([1, 4, 5]);

export interface SenetState { b: number[]; off: [number, number]; side: Side; roll: number | null; n: number }
export type SenetMove = { roll: number } | { f: number; t: number } | { pass: true };

export function initial(): SenetState {
  const b = new Array(31).fill(0);
  for (let i = 1; i <= 10; i++) b[i] = i % 2 ? 1 : 2;
  return { b, off: [0, 0], side: 0, roll: null, n: 0 };
}
export const turn = (s: SenetState): Side => s.side;

export function outcome(s: SenetState): Outcome | null {
  if (s.off[0] === PIECES) return { winner: 0, reason: 'All five pieces through.' };
  if (s.off[1] === PIECES) return { winner: 1, reason: 'All five pieces through.' };
  if (s.n >= PLY_LIMIT) return { winner: -1, reason: 'A very long game: a draw.' };
  return null;
}

export function chance(s: SenetState) {
  if (s.roll !== null || outcome(s)) return null;
  return [1, 2, 3, 4, 5].map((k) => ({ m: { roll: k } as SenetMove, p: ODDS[k] }));
}

function target(s: SenetState, f: number, k: number): number {
  const me = s.side + 1, foe = 3 - me;
  if (f >= 28) return k === OFF - f ? OFF : -1;
  if (f === BEAUTY) { if (k === 5) return OFF; }
  const t = f + k;
  if (f < BEAUTY && t > BEAUTY) return -1;
  if (t > 30) return -1;
  // Three enemy pieces in a row block the way.
  for (let i = f + 1; i + 2 < t; i++) if (s.b[i] === foe && s.b[i + 1] === foe && s.b[i + 2] === foe) return -1;
  if (t === WATER) return t;
  if (s.b[t] === me) return -1;
  if (s.b[t] === foe && (SAFE.has(t) || s.b[t - 1] === foe || (t < 30 && s.b[t + 1] === foe))) return -1;
  return t;
}

export function moves(s: SenetState): SenetMove[] {
  if (outcome(s)) return [];
  if (s.roll === null) return [1, 2, 3, 4, 5].map((roll) => ({ roll }));
  const me = s.side + 1, out: SenetMove[] = [];
  for (let f = 1; f <= 30; f++) {
    if (s.b[f] !== me) continue;
    const t = target(s, f, s.roll);
    if (t > 0) out.push({ f, t });
  }
  return out.length ? out : [{ pass: true }];
}

export function play(s: SenetState, m: SenetMove): SenetState {
  if ('roll' in m) return { ...s, roll: m.roll, n: s.n + 1 };
  const other = (1 - s.side) as Side;
  if ('pass' in m) return { ...s, side: other, roll: null, n: s.n + 1 };
  const b = s.b.slice(), off: [number, number] = [s.off[0], s.off[1]];
  const me = b[m.f];
  b[m.f] = 0;
  if (m.t === OFF) off[s.side]++;
  else if (m.t === WATER) {
    let k = REBIRTH;
    while (k > 1 && b[k]) k--;
    if (b[k]) { k = REBIRTH; while (b[k]) k++; }
    b[k] = me;
  } else {
    if (b[m.t]) b[m.f] = b[m.t]; // swap with the enemy piece
    b[m.t] = me;
  }
  const again = AGAIN.has(s.roll!);
  return { b, off, side: again ? s.side : other, roll: null, n: s.n + 1 };
}

export const swaps = (s: SenetState, m: SenetMove) => 'to' in m ? false : 't' in m && m.t <= 30 && m.t !== WATER && s.b[m.t] !== 0;

/** Side 0's view. */
export function evaluate(s: SenetState): number {
  let v = (s.off[0] - s.off[1]) * 45;
  for (let i = 1; i <= 30; i++) {
    if (!s.b[i]) continue;
    const sg = s.b[i] === 1 ? 1 : -1;
    v += sg * i * 1.5;
    if (s.b[i - 1] === s.b[i] || (i < 30 && s.b[i + 1] === s.b[i])) v += sg * 3;
    if (i === BEAUTY) v += sg * 4;
  }
  return v;
}

export function order(s: SenetState, ms: SenetMove[]): SenetMove[] {
  const sc = (m: SenetMove) => ('t' in m ? (m.t === OFF ? 50 : 0) + (swaps(s, m) ? 30 : 0) + m.t - (m.t === WATER ? 40 : 0) : 0);
  return ms.slice().sort((a, b) => sc(b) - sc(a));
}

export const same = (a: SenetMove, b: SenetMove) => JSON.stringify(a) === JSON.stringify(b);
