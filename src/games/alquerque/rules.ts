/**
 * Alquerque on the 5×5 board of lines. Each side has twelve pieces; only the
 * centre starts empty. A piece steps one point along a line, forwards or
 * sideways but never back, or jumps an enemy piece to the empty point beyond
 * it in any direction and takes it. Taking is compulsory, and a piece keeps
 * jumping while it can. Lose every piece, or have no move, and you lose.
 */
import type { Outcome, Side } from '../kit';

export const N = 5;
const QUIET_LIMIT = 60;

const step = (i: number, dr: number, dc: number) => {
  const r = Math.floor(i / N) + dr, c = (i % N) + dc;
  return r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c;
};
/** Neighbours along lines: diagonals only through points where row + column is even. */
export const LINKS: { j: number; dr: number; dc: number }[][] = Array.from({ length: N * N }, (_, i) => {
  const r = Math.floor(i / N), c = i % N;
  const d = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  if ((r + c) % 2 === 0) d.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  return d.map(([dr, dc]) => ({ j: step(i, dr, dc), dr, dc })).filter((x) => x.j >= 0);
});

export interface AlqState { b: number[]; turn: Side; quiet: number }
export interface AlqMove { path: number[]; caps: number[] }

/** Side 0 starts at the bottom and moves up. */
export function initial(): AlqState {
  const b = new Array(N * N).fill(0);
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), c = i % N;
    if (r > 2 || (r === 2 && c > 2)) b[i] = 1;
    else if (r < 2 || (r === 2 && c < 2)) b[i] = 2;
  }
  return { b, turn: 0, quiet: 0 };
}

const forward = (side: Side) => (side === 0 ? -1 : 1);

function jumps(b: number[], at: number, me: number, path: number[], caps: number[], out: AlqMove[]) {
  let more = false;
  for (const { j, dr, dc } of LINKS[at]) {
    if (b[j] !== 3 - me || caps.includes(j)) continue;
    const land = step(j, dr, dc);
    if (land < 0 || b[land] !== 0) continue;
    // The jump must run along a line: the far point has to be linked to the jumped one in the same direction.
    if (!LINKS[j].some((x) => x.j === land)) continue;
    more = true;
    const nb = b.slice(); nb[land] = me; nb[at] = 0;
    jumps(nb, land, me, [...path, land], [...caps, j], out);
  }
  if (!more && caps.length) out.push({ path, caps });
}

export function movesFor(b: number[], side: Side): AlqMove[] {
  const me = side + 1;
  const caps: AlqMove[] = [];
  for (let i = 0; i < N * N; i++) if (b[i] === me) jumps(b, i, me, [i], [], caps);
  if (caps.length) return caps;
  const out: AlqMove[] = [];
  for (let i = 0; i < N * N; i++) {
    if (b[i] !== me) continue;
    for (const { j, dr } of LINKS[i]) if (b[j] === 0 && dr !== -forward(side)) out.push({ path: [i, j], caps: [] });
  }
  return out;
}

export function moves(s: AlqState): AlqMove[] {
  if (outcome(s)) return [];
  return movesFor(s.b, s.turn);
}

export function play(s: AlqState, m: AlqMove): AlqState {
  const b = s.b.slice();
  const from = m.path[0], to = m.path[m.path.length - 1];
  b[to] = b[from]; b[from] = 0;
  for (const c of m.caps) b[c] = 0;
  return { b, turn: (1 - s.turn) as Side, quiet: m.caps.length ? 0 : s.quiet + 1 };
}

export const count = (b: number[], side: Side) => b.filter((x) => x === side + 1).length;

export function outcome(s: AlqState): Outcome | null {
  for (const side of [0, 1] as Side[]) if (!count(s.b, side)) return { winner: (1 - side) as Side, reason: `${side === 0 ? 'Red' : 'Blue'} has no pieces left.` };
  if (!movesFor(s.b, s.turn).length) return { winner: (1 - s.turn) as Side, reason: `${s.turn === 0 ? 'Red' : 'Blue'} cannot move.` };
  if (s.quiet >= QUIET_LIMIT) return { winner: -1, reason: 'Thirty moves each without a capture.' };
  return null;
}

/** From side 0's view: material, mobility, and pieces that can be jumped. */
export function evaluate(s: AlqState): number {
  const m0 = count(s.b, 0), m1 = count(s.b, 1);
  const mob = (side: Side) => {
    let n = 0;
    for (let i = 0; i < N * N; i++) if (s.b[i] === side + 1) for (const { j, dr } of LINKS[i]) if (s.b[j] === 0 && dr !== -forward(side)) n++;
    return n;
  };
  return (m0 - m1) * 100 + (mob(0) - mob(1)) * 4 + (s.turn === 0 ? 8 : -8);
}

export function order(_s: AlqState, ms: AlqMove[]): AlqMove[] {
  return ms.slice().sort((a, b) => b.caps.length - a.caps.length);
}
