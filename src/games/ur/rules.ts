/**
 * The Royal Game of Ur, with the rules Irving Finkel read from a cuneiform
 * tablet (as commonly played today).
 *
 * Each side has seven pieces and its own route of 14 squares: 1-4 are its
 * own, 5-12 are the shared middle row, 13-14 its own again, and 15 is off the
 * board. Four two-sided dice give 0-4. A piece moves exactly the roll; it
 * can't land on its own piece; landing on an enemy piece in the middle row
 * sends it home, except on the middle rosette, where a piece is safe. Landing
 * on a rosette (4, 8, 14) gives another turn. Bearing off takes an exact roll.
 */
import type { Outcome, Side } from '../kit';

export const PIECES = 7, OFF = 15;
export const ROSETTES = new Set([4, 8, 14]);
export const shared = (x: number) => x >= 5 && x <= 12;

export interface UrState {
  /** Route position of each piece: 0 at home, 1-14 on the board, 15 off. */
  p: [number[], number[]];
  side: Side;
  /** Null when the dice are still to be rolled. */
  roll: number | null;
  n: number;
}
export type UrMove = { roll: number } | { from: number; to: number } | { pass: true };

/** Four two-sided dice: 0..4 with chances 1, 4, 6, 4, 1 out of 16. */
export const ODDS = [1, 4, 6, 4, 1].map((x) => x / 16);

export const initial = (): UrState => ({ p: [new Array(PIECES).fill(0), new Array(PIECES).fill(0)], side: 0, roll: null, n: 0 });
export const turn = (s: UrState): Side => s.side;

export function outcome(s: UrState): Outcome | null {
  for (const side of [0, 1] as Side[]) if (s.p[side].every((x) => x === OFF)) return { winner: side, reason: 'All seven pieces home.' };
  return null;
}

export function chance(s: UrState) {
  if (s.roll !== null || outcome(s)) return null;
  return ODDS.map((p, roll) => ({ m: { roll } as UrMove, p }));
}

export function moves(s: UrState): UrMove[] {
  if (outcome(s)) return [];
  if (s.roll === null) return ODDS.map((_, roll) => ({ roll }));
  const me = s.p[s.side], them = s.p[1 - s.side];
  const out: UrMove[] = [];
  if (s.roll > 0) {
    const seen = new Set<number>();
    for (const from of me) {
      if (from === OFF || seen.has(from)) continue;
      seen.add(from);
      const to = from + s.roll;
      if (to > OFF) continue;
      if (to < OFF && me.includes(to)) continue;
      if (to === 8 && them.includes(8)) continue;
      out.push({ from, to });
    }
  }
  return out.length ? out : [{ pass: true }];
}

export function play(s: UrState, m: UrMove): UrState {
  if ('roll' in m) return { ...s, roll: m.roll, n: s.n + 1 };
  const other = (1 - s.side) as Side;
  if ('pass' in m) return { ...s, side: other, roll: null, n: s.n + 1 };
  const p: [number[], number[]] = [s.p[0].slice(), s.p[1].slice()];
  const me = p[s.side];
  me[me.indexOf(m.from)] = m.to;
  if (shared(m.to)) { const k = p[other].indexOf(m.to); if (k >= 0) p[other][k] = 0; }
  const again = ROSETTES.has(m.to);
  return { p, side: again ? s.side : other, roll: null, n: s.n + 1 };
}

export const captures = (s: UrState, m: UrMove) => 'to' in m && shared(m.to) && s.p[1 - s.side].includes(m.to);

/** Side 0's view: progress, safety, rosettes, and whose turn it is. */
export function evaluate(s: UrState): number {
  let v = 0;
  for (const side of [0, 1] as Side[]) {
    const sign = side === 0 ? 1 : -1, them = s.p[1 - side];
    for (const x of s.p[side]) {
      if (x === OFF) { v += sign * 40; continue; }
      v += sign * x * 2;
      if (x === 8) v += sign * 6;
      if (ROSETTES.has(x) && x !== 8) v += sign * 2;
      // A piece in the middle row with enemies behind it within reach is in danger.
      if (shared(x) && x !== 8) {
        const threats = them.filter((y) => y >= 1 && y < x && x - y <= 4).length;
        if (threats) v -= sign * Math.min(x, 10) * 0.9;
      }
    }
  }
  return v;
}

export function order(s: UrState, ms: UrMove[]): UrMove[] {
  const score = (m: UrMove) => ('to' in m ? (captures(s, m) ? 30 : 0) + (ROSETTES.has(m.to) ? 20 : 0) + (m.to === OFF ? 10 : 0) + m.to : 0);
  return ms.slice().sort((a, b) => score(b) - score(a));
}

export const same = (a: UrMove, b: UrMove) => JSON.stringify(a) === JSON.stringify(b);
