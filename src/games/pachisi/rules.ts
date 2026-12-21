/**
 * Pachisi for two, the cross-and-circle race game of India.
 *
 * The board is a cross of four arms, each three columns of eight squares,
 * around a central home. Each side has four pieces on opposite arms: side 0
 * the south arm, side 1 the north. A piece enters at the top of its arm's
 * middle column, runs down it, goes once round the outside of the whole
 * cross anticlockwise, and comes back up the middle column into home,
 * which takes an exact throw: 82 squares in all. No throw counts 1, so a
 * piece on the square just before home goes home with any throw (without
 * this it could never finish, and the game could never be won).
 *
 * Six cowrie shells are thrown. The number landing mouth up gives the move:
 * 2-5 move that many, 6 moves 6, 1 moves 10 and none moves 25. A 6, 10 or 25
 * is a grace: it may bring a new piece onto the board instead, and it earns
 * another throw. Landing on enemy pieces outside a castle sends them back to
 * the start, and also earns another throw. Pieces on a castle are safe.
 */
import type { Outcome, Side } from '../kit';

export const G = 19, PIECES = 4, HOME = 82;

/** A square of the 19×19 grid that holds the cross. */
export const cell = (r: number, c: number) => r * G + c;

/** The anticlockwise outer loop of 68 squares, starting at the foot of the south arm's middle column. */
export const LOOP: number[] = (() => {
  const out: number[] = [];
  out.push(cell(18, 9));
  out.push(cell(18, 10));
  for (let r = 17; r >= 11; r--) out.push(cell(r, 10));
  for (let c = 11; c <= 18; c++) out.push(cell(10, c));
  out.push(cell(9, 18));
  for (let c = 18; c >= 11; c--) out.push(cell(8, c));
  for (let r = 7; r >= 0; r--) out.push(cell(r, 10));
  out.push(cell(0, 9));
  for (let r = 0; r <= 7; r++) out.push(cell(r, 8));
  for (let c = 7; c >= 0; c--) out.push(cell(8, c));
  out.push(cell(9, 0));
  for (let c = 0; c <= 7; c++) out.push(cell(10, c));
  for (let r = 11; r <= 18; r++) out.push(cell(r, 8));
  out.pop(); // (18,8) is pushed last; the loop closes back to (18,9)
  out.push(cell(18, 8));
  return out.slice(0, 68);
})();

/** Castles, where nobody can be captured: on each arm, the fourth square from the end of both outer columns, and the end of the middle column. */
export const CASTLES = new Set<number>([
  cell(15, 8), cell(15, 10), cell(18, 9),
  cell(3, 8), cell(3, 10), cell(0, 9),
  cell(8, 3), cell(10, 3), cell(9, 0),
  cell(8, 15), cell(10, 15), cell(9, 18),
]);

/** Each side's route: grid square for route positions 0..81 (82 is home). */
export const ROUTE: [number[], number[]] = (() => {
  const south: number[] = [], north: number[] = [];
  for (let r = 11; r <= 17; r++) south.push(cell(r, 9));
  const s0 = LOOP.indexOf(cell(18, 9));
  for (let k = 0; k < 68; k++) south.push(LOOP[(s0 + k) % 68]);
  for (let r = 17; r >= 11; r--) south.push(cell(r, 9));
  for (let r = 7; r >= 1; r--) north.push(cell(r, 9));
  const n0 = LOOP.indexOf(cell(0, 9));
  for (let k = 0; k < 68; k++) north.push(LOOP[(n0 + k) % 68]);
  for (let r = 1; r <= 7; r++) north.push(cell(r, 9));
  return [south, north];
})();

export interface PachisiState {
  /** Route position of each piece: -1 not yet entered, 0..81 on the board, 82 home. */
  p: [number[], number[]];
  side: Side;
  roll: number | null;
  n: number;
}
export type PachisiMove = { roll: number } | { piece: number; enter?: true } | { pass: true };

/** Six cowries, each mouth up half the time. */
const MOVE_FOR = [25, 10, 2, 3, 4, 5, 6];
const BINOM = [1, 6, 15, 20, 15, 6, 1];
export const ODDS = MOVE_FOR.map((roll, k) => ({ roll, p: BINOM[k] / 64 }));
export const grace = (roll: number) => roll === 6 || roll === 10 || roll === 25;

export const initial = (): PachisiState => ({ p: [new Array(PIECES).fill(-1), new Array(PIECES).fill(-1)], side: 0, roll: null, n: 0 });
export const turn = (s: PachisiState): Side => s.side;

export function outcome(s: PachisiState): Outcome | null {
  for (const side of [0, 1] as Side[]) if (s.p[side].every((x) => x === HOME)) return { winner: side, reason: 'All four pieces home.' };
  if (s.n > 2000) return { winner: -1, reason: 'A very long game: a draw.' };
  return null;
}

export function chance(s: PachisiState) {
  if (s.roll !== null || outcome(s)) return null;
  return ODDS.map(({ roll, p }) => ({ m: { roll } as PachisiMove, p }));
}

/** On the shared outer loop (where captures happen). */
const onLoop = (pos: number) => pos >= 7 && pos <= 74;

export function moves(s: PachisiState): PachisiMove[] {
  if (outcome(s)) return [];
  if (s.roll === null) return ODDS.map(({ roll }) => ({ roll }));
  const me = s.p[s.side], out: PachisiMove[] = [];
  const seen = new Set<number>();
  for (let k = 0; k < PIECES; k++) {
    const x = me[k];
    if (seen.has(x)) continue;
    seen.add(x);
    if (x === -1) { if (grace(s.roll)) out.push({ piece: k, enter: true }); continue; }
    if (x === HOME) continue;
    if (x === HOME - 1 || x + s.roll <= HOME) out.push({ piece: k });
  }
  return out.length ? out : [{ pass: true }];
}

export const destination = (s: PachisiState, m: { piece: number; enter?: true }) => {
  if (m.enter) return 0;
  const x = s.p[s.side][m.piece];
  return x === HOME - 1 ? HOME : x + (s.roll ?? 0);
};

/** Enemy pieces a move would capture (route indices into their list). */
export function victims(s: PachisiState, m: { piece: number; enter?: true }): number[] {
  const to = destination(s, m);
  if (!onLoop(to)) return [];
  const sq = ROUTE[s.side][to];
  if (CASTLES.has(sq)) return [];
  const other = 1 - s.side;
  const out: number[] = [];
  s.p[other].forEach((y, j) => { if (onLoop(y) && ROUTE[other][y] === sq) out.push(j); });
  return out;
}

export function play(s: PachisiState, m: PachisiMove): PachisiState {
  if ('roll' in m) return { ...s, roll: m.roll, n: s.n + 1 };
  const other = (1 - s.side) as Side;
  const again = s.roll !== null && grace(s.roll);
  if ('pass' in m) return { ...s, side: again ? s.side : other, roll: null, n: s.n + 1 };
  const p: [number[], number[]] = [s.p[0].slice(), s.p[1].slice()];
  const caught = victims(s, m);
  p[s.side][m.piece] = destination(s, m);
  for (const j of caught) p[other][j] = -1;
  return { p, side: again || caught.length ? s.side : other, roll: null, n: s.n + 1 };
}

/** Side 0's view: progress, home pieces, and danger from enemies just behind on the loop. */
export function evaluate(s: PachisiState): number {
  let v = 0;
  for (const side of [0, 1] as Side[]) {
    const sign = side === 0 ? 1 : -1, other = (1 - side) as Side;
    const enemySquares = s.p[other].filter(onLoop).map((y) => LOOP.indexOf(ROUTE[other][y]));
    for (const x of s.p[side]) {
      if (x === HOME) { v += sign * 120; continue; }
      if (x < 0) continue;
      v += sign * (14 + x);
      if (onLoop(x) && !CASTLES.has(ROUTE[side][x])) {
        const at = LOOP.indexOf(ROUTE[side][x]);
        const threatened = enemySquares.some((e) => { const d = (at - e + 68) % 68; return d >= 2 && d <= 6; });
        if (threatened) v -= sign * (8 + x * 0.35);
      }
      if (x > 74) v += sign * 6; // safe in the home column
    }
  }
  return v;
}

export function order(s: PachisiState, ms: PachisiMove[]): PachisiMove[] {
  const score = (m: PachisiMove) => ('piece' in m ? victims(s, m).length * 30 + (destination(s, m) === HOME ? 20 : 0) + (m.enter ? 8 : 0) : 0);
  return ms.slice().sort((a, b) => score(b) - score(a));
}

export const same = (a: PachisiMove, b: PachisiMove) => JSON.stringify(a) === JSON.stringify(b);
