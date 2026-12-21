/**
 * Bao, the four-row sowing game of the Swahili coast, in the learners' form
 * (bao la kujifunza) with every seed on the board from the start.
 *
 * Each side owns two rows of eight pits: an inner row facing the rival and
 * an outer row behind it. A side's sixteen pits make a ring, and seeds are
 * only ever sown round your own ring, in either direction.
 *
 * Pick up a pit of two or more seeds and sow them one per pit. Where the
 * last seed lands decides what happens next:
 *  - an empty pit: the turn ends;
 *  - an occupied pit of your inner row facing an occupied rival pit: take
 *    the rival's seeds and sow them into your inner row from the nearer end
 *    (the kichwa), towards the middle, and carry on from where they end;
 *  - any other occupied pit: pick up everything there and keep sowing.
 * If any move captures, you must play a capturing move. A side whose inner
 * row is empty, or who has no pit of two or more, has lost.
 *
 * Ring positions 0..15: 0..7 run along the inner row left to right as the
 * owner sees it, 8..15 back along the outer row right to left. Inner pit k
 * faces the rival's inner pit 7-k.
 */
import type { Outcome, Side } from '../kit';

export const RING = 16, INNER = 8, START = 2;
/** Sowings in one turn before it stops (a turn can otherwise go round for ever). */
const MAX_LAPS = 120;
const MAX_PLIES = 400;

export interface BaoState { b: [number[], number[]]; turn: Side; n: number }
export interface BaoMove { pit: number; dir: 1 | -1 }

export const initial = (): BaoState => ({ b: [new Array(RING).fill(START), new Array(RING).fill(START)], turn: 0, n: 0 });
export const facing = (k: number) => INNER - 1 - k;
const wrap = (k: number) => ((k % RING) + RING) % RING;

/** Whether a move's first sowing ends in a capture. */
export const capturing = (s: BaoState, m: BaoMove) => sowTurn(s, m).firstCapture;

export function moves(s: BaoState): BaoMove[] {
  if (outcome(s)) return [];
  return legal(s);
}

function legal(s: BaoState): BaoMove[] {
  const mine = s.b[s.turn], all: BaoMove[] = [];
  for (let k = 0; k < RING; k++) if (mine[k] >= 2) { all.push({ pit: k, dir: 1 }); all.push({ pit: k, dir: -1 }); }
  const caps = all.filter((m) => sowTurn(s, m).firstCapture);
  return caps.length ? caps : all;
}

/** One whole turn: every sowing, relay and capture. */
export function sowTurn(s: BaoState, m: BaoMove) {
  const me = s.turn;
  const mine = s.b[me].slice(), theirs = s.b[1 - me].slice();
  let pos = m.pit, dir: number = m.dir;
  let hand = mine[pos];
  mine[pos] = 0;
  let laps = 0, firstCapture = false, captured = 0;
  const path: number[] = [];
  // Sowing from a pit starts at the next pit; sowing captured seeds starts at the kichwa itself.
  let startAt = false;
  while (laps < MAX_LAPS) {
    laps++;
    while (hand > 0) {
      if (startAt) startAt = false; else pos = wrap(pos + dir);
      mine[pos]++;
      hand--;
    }
    path.push(pos);
    if (mine[pos] === 1) break;
    if (pos < INNER && theirs[facing(pos)] > 0) {
      if (laps === 1) firstCapture = true;
      hand = theirs[facing(pos)];
      captured += hand;
      theirs[facing(pos)] = 0;
      // Sow from the nearer end of the inner row, towards the middle.
      if (pos < INNER / 2) { pos = 0; dir = 1; } else { pos = INNER - 1; dir = -1; }
      startAt = true;
      continue;
    }
    hand = mine[pos];
    mine[pos] = 0;
  }
  // A turn cut short by the lap limit puts the seeds in hand back where they were picked up.
  if (hand > 0) mine[pos] += hand;
  const b: [number[], number[]] = me === 0 ? [mine, theirs] : [theirs, mine];
  return { b, firstCapture, captured, path, laps };
}

export function play(s: BaoState, m: BaoMove): BaoState {
  return { b: sowTurn(s, m).b, turn: (1 - s.turn) as Side, n: s.n + 1 };
}

const innerEmpty = (row: number[]) => row.slice(0, INNER).every((x) => x === 0);

export function outcome(s: BaoState): Outcome | null {
  const name = (side: Side) => (side === 0 ? 'South' : 'North');
  for (const side of [s.turn, (1 - s.turn) as Side]) {
    if (innerEmpty(s.b[side])) return { winner: (1 - side) as Side, reason: `${name(side)}’s inner row is empty.` };
  }
  if (!s.b[s.turn].some((x) => x >= 2)) return { winner: (1 - s.turn) as Side, reason: `${name(s.turn)} has no pit of two or more seeds.` };
  if (s.n >= MAX_PLIES) {
    const a = total(s.b[0]), c = total(s.b[1]);
    return { winner: a > c ? 0 : c > a ? 1 : -1, reason: a === c ? 'A long game, and level: a draw.' : `A long game: ${Math.max(a, c)}–${Math.min(a, c)} in seeds.` };
  }
  return null;
}

export const total = (row: number[]) => row.reduce((a, b) => a + b, 0);

/** Side 0's view: seeds held, weighted to the inner row, and seeds open to capture. */
export function evaluate(s: BaoState): number {
  let v = 0;
  for (const side of [0, 1] as Side[]) {
    const sign = side === 0 ? 1 : -1, row = s.b[side], other = s.b[1 - side];
    v += sign * total(row) * 10;
    for (let k = 0; k < INNER; k++) {
      v += sign * Math.min(row[k], 4) * 3;
      if (row[k] === 0) v -= sign * 2;
      // Seeds sitting opposite a loaded rival inner pit are a target.
      if (row[k] > 0 && other[facing(k)] > 0) v -= sign * row[k] * 1.5;
    }
  }
  return v;
}

export function order(s: BaoState, ms: BaoMove[]): BaoMove[] {
  const score = (m: BaoMove) => sowTurn(s, m).captured;
  const scored = ms.map((m) => [m, score(m)] as const);
  return scored.sort((a, b) => b[1] - a[1]).map(([m]) => m);
}

export const same = (a: BaoMove, b: BaoMove) => a.pit === b.pit && a.dir === b.dir;
