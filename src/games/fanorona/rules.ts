/**
 * Fanorona on the 5×9 board. Every point is filled but the centre. A piece
 * steps one point along a line. Moving straight towards an enemy piece just
 * beyond (approach), or straight away from one just behind (withdrawal),
 * takes it and every enemy piece directly behind it in that line.
 *
 * Capturing is compulsory. After a capture the same piece may capture again,
 * but never in the same direction twice running and never onto a point it
 * already visited this turn. It may stop whenever it likes. On the very first
 * turn of the game only one capture is allowed. Take every enemy piece to win.
 */
import type { Outcome, Side } from '../kit';

export const R = 5, C = 9, N = R * C;
const QUIET_LIMIT = 50;
const PLY_LIMIT = 300;

export const at = (r: number, c: number) => (r < 0 || c < 0 || r >= R || c >= C ? -1 : r * C + c);
export const strong = (i: number) => (Math.floor(i / C) + (i % C)) % 2 === 0;
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
/** Directions along lines from each point: diagonals only from strong points. */
export const LINKS: { j: number; d: number }[][] = Array.from({ length: N }, (_, i) => {
  const r = Math.floor(i / C), c = i % C;
  return DIRS.map(([dr, dc], d) => ({ j: at(r + dr, c + dc), d })).filter((x) => x.j >= 0 && (x.d < 4 || strong(i)));
});
const go = (i: number, d: number) => at(Math.floor(i / C) + DIRS[d][0], (i % C) + DIRS[d][1]);
const OPP = [1, 0, 3, 2, 7, 6, 5, 4];
const back = (d: number) => OPP[d];

export interface FStep { to: number; caps: number[] }
export interface FMove { from: number; steps: FStep[] }
export interface FState { b: number[]; turn: Side; quiet: number; ply: number }

/** Side 0 (light) starts at the bottom and moves first. */
export function initial(): FState {
  const b = new Array(N).fill(0);
  for (let i = 0; i < N; i++) {
    const r = Math.floor(i / C), c = i % C;
    if (r < 2) b[i] = 2;
    else if (r > 2) b[i] = 1;
    else if (c !== 4) b[i] = (c < 4 ? c % 2 === 0 : c % 2 === 1) ? 1 : 2;
  }
  return { b, turn: 0, quiet: 0, ply: 0 };
}

/** The pieces taken in a line, starting at `i` and running in direction d. */
function line(b: number[], i: number, d: number, enemy: number): number[] {
  const out: number[] = [];
  while (i >= 0 && b[i] === enemy) { out.push(i); i = go(i, d); }
  return out;
}

/** Capturing steps for the piece at `p`. */
function captures(b: number[], p: number, me: number, lastDir: number, seen: number[]): { to: number; d: number; caps: number[] }[] {
  const enemy = 3 - me, out: { to: number; d: number; caps: number[] }[] = [];
  for (const { j: q, d } of LINKS[p]) {
    if (b[q] !== 0 || d === lastDir || seen.includes(q)) continue;
    const ahead = line(b, go(q, d), d, enemy);
    if (ahead.length) out.push({ to: q, d, caps: ahead });
    const behind = line(b, go(p, back(d)), back(d), enemy);
    if (behind.length) out.push({ to: q, d, caps: behind });
  }
  return out;
}

function chains(b: number[], from: number, p: number, me: number, lastDir: number, seen: number[], steps: FStep[], single: boolean, out: FMove[]) {
  if (steps.length) out.push({ from, steps });
  if (single && steps.length) return;
  for (const c of captures(b, p, me, lastDir, seen)) {
    const nb = b.slice();
    nb[p] = 0; nb[c.to] = me;
    for (const k of c.caps) nb[k] = 0;
    chains(nb, from, c.to, me, c.d, [...seen, c.to], [...steps, { to: c.to, caps: c.caps }], single, out);
  }
}

export function movesFor(s: FState): FMove[] {
  const me = s.turn + 1, b = s.b;
  const caps: FMove[] = [];
  for (let i = 0; i < N; i++) if (b[i] === me) chains(b, i, i, me, -1, [i], [], s.ply === 0, caps);
  if (caps.length) return caps;
  const out: FMove[] = [];
  for (let i = 0; i < N; i++) if (b[i] === me) for (const { j } of LINKS[i]) if (b[j] === 0) out.push({ from: i, steps: [{ to: j, caps: [] }] });
  return out;
}

export function moves(s: FState): FMove[] {
  if (outcome(s)) return [];
  return movesFor(s);
}

export function play(s: FState, m: FMove): FState {
  const b = s.b.slice();
  const me = b[m.from];
  b[m.from] = 0;
  let took = 0;
  for (const st of m.steps) for (const k of st.caps) { b[k] = 0; took++; }
  b[m.steps[m.steps.length - 1].to] = me;
  return { b, turn: (1 - s.turn) as Side, quiet: took ? 0 : s.quiet + 1, ply: s.ply + 1 };
}

export const turn = (s: FState) => s.turn;
export const count = (b: number[], side: Side) => b.filter((x) => x === side + 1).length;
export const same = (a: FMove, b: FMove) => a.from === b.from && a.steps.length === b.steps.length && a.steps.every((x, k) => x.to === b.steps[k].to && x.caps.join() === b.steps[k].caps.join());

export const NAMES = ['Light', 'Dark'];
export function outcome(s: FState): Outcome | null {
  for (const side of [0, 1] as Side[]) if (!count(s.b, side)) return { winner: (1 - side) as Side, reason: `${NAMES[side]} has no pieces left.` };
  if (!movesFor(s).length) return { winner: (1 - s.turn) as Side, reason: `${NAMES[s.turn]} cannot move.` };
  if (s.quiet >= QUIET_LIMIT) return { winner: -1, reason: 'Twenty-five moves each without a capture.' };
  if (s.ply >= PLY_LIMIT) return { winner: -1, reason: 'The game ran long without a winner.' };
  return null;
}

/** Material counts most; strong points (with diagonals) are worth a little. */
export function evaluate(s: FState): number {
  let v = 0;
  for (let i = 0; i < N; i++) {
    if (!s.b[i]) continue;
    const w = 100 + (strong(i) ? 3 : 0);
    v += s.b[i] === 1 ? w : -w;
  }
  return v + (s.turn === 0 ? 10 : -10);
}

const taken = (m: FMove) => m.steps.reduce((a, x) => a + x.caps.length, 0);
export function order(_s: FState, ms: FMove[]): FMove[] {
  return ms.slice().sort((a, b) => taken(b) - taken(a));
}

/** Search only the longest version of each chain plus all quiet moves: stopping early rarely helps. */
export function candidates(s: FState): FMove[] {
  const ms = movesFor(s);
  if (!ms.length || !ms[0].steps[0].caps.length) return ms;
  const sorted = order(s, ms);
  return sorted.slice(0, 14);
}
