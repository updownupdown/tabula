/**
 * Brandubh, the Irish tafl game on a 7×7 board. Eight attackers (side 0) move
 * first against a king and four defenders (side 1). Every piece moves like a
 * rook. Only the king may stop on the throne (centre) or the corners, and only
 * the king may pass over the empty throne. A piece is taken when it is
 * trapped between two enemies, or an enemy and a corner or the empty throne
 * (the throne is always hostile to attackers). The king joins in captures.
 * The king wins by reaching a corner. It is taken by four attackers on the
 * throne, three beside it, or two anywhere else.
 */
import type { Outcome, Side } from '../kit';

export const N = 7;
export const THRONE = 24;
export const CORNERS = [0, 6, 42, 48];
const PLY_LIMIT = 200;
export const A = 1, D = 2, K = 3;

export interface TaflState {
  b: number[];
  turn: Side;
  n: number;
  /** Set when the king has been taken. */
  kingTaken: boolean;
}
export interface TaflMove { f: number; t: number }

export const sideOf = (x: number): Side | -1 => (x === A ? 0 : x === D || x === K ? 1 : -1);
const isCorner = (i: number) => i === 0 || i === 6 || i === 42 || i === 48;
const rc = (i: number) => [Math.floor(i / N), i % N] as const;
const at = (r: number, c: number) => (r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c);
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

export function initial(): TaflState {
  const b = new Array(N * N).fill(0);
  for (const [r, c] of [[0, 3], [1, 3], [5, 3], [6, 3], [3, 0], [3, 1], [3, 5], [3, 6]]) b[at(r, c)] = A;
  for (const [r, c] of [[2, 3], [4, 3], [3, 2], [3, 4]]) b[at(r, c)] = D;
  b[THRONE] = K;
  return { b, turn: 0, n: 0, kingTaken: false };
}

function movesFor(b: number[], side: Side, out: TaflMove[] | null): number {
  let count = 0;
  for (let i = 0; i < N * N; i++) {
    if (sideOf(b[i]) !== side) continue;
    const king = b[i] === K;
    const [r, c] = rc(i);
    for (const [dr, dc] of DIRS) {
      for (let k = 1; ; k++) {
        const j = at(r + dr * k, c + dc * k);
        if (j < 0 || b[j]) break;
        if (j === THRONE && !king) continue; // pass over, never stop (only if empty, which it is here)
        if (isCorner(j) && !king) break;
        count++;
        out?.push({ f: i, t: j });
      }
    }
  }
  return count;
}

/** Ordinary pieces can't pass the throne at all; trim moves that would. */
function legal(b: number[], side: Side): TaflMove[] {
  const out: TaflMove[] = [];
  movesFor(b, side, out);
  return out.filter((m) => {
    if (b[m.f] === K) return true;
    const [fr, fc] = rc(m.f), [tr, tc] = rc(m.t);
    const [cr, cc] = rc(THRONE);
    if (fr === tr && fr === cr) return !((fc < cc && tc > cc) || (fc > cc && tc < cc));
    if (fc === tc && fc === cc) return !((fr < cr && tr > cr) || (fr > cr && tr < cr));
    return true;
  });
}

export function moves(s: TaflState): TaflMove[] {
  if (outcome(s)) return [];
  return legal(s.b, s.turn);
}

const hostileTo = (b: number[], i: number, victim: number) => {
  if (isCorner(i)) return true;
  if (i === THRONE) return victim === A || b[THRONE] === 0;
  return false;
};

/** The pieces a move would take. */
export function captures(b: number[], m: TaflMove): number[] {
  const mover = b[m.f], side = sideOf(mover);
  const nb = b.slice();
  nb[m.t] = mover; nb[m.f] = 0;
  const [r, c] = rc(m.t);
  const out: number[] = [];
  for (const [dr, dc] of DIRS) {
    const n = at(r + dr, c + dc), far = at(r + 2 * dr, c + 2 * dc);
    if (n < 0 || sideOf(nb[n]) !== 1 - side || nb[n] === K) continue;
    if (far < 0) continue;
    if (sideOf(nb[far]) === side || (nb[far] === 0 && hostileTo(nb, far, nb[n])) || (far === THRONE && nb[n] === A)) out.push(n);
  }
  return out;
}

function kingCaptured(b: number[]): boolean {
  const k = b.indexOf(K);
  if (k < 0) return true;
  const [r, c] = rc(k);
  const around = DIRS.map(([dr, dc]) => at(r + dr, c + dc));
  const att = (i: number) => i >= 0 && b[i] === A;
  if (k === THRONE) return around.every(att);
  if (around.includes(THRONE)) return around.every((i) => i === THRONE || att(i));
  const hostile = (i: number) => att(i) || (i >= 0 && isCorner(i));
  return (hostile(around[0]) && hostile(around[1])) || (hostile(around[2]) && hostile(around[3]));
}

export function play(s: TaflState, m: TaflMove): TaflState {
  const caps = captures(s.b, m);
  const b = s.b.slice();
  b[m.t] = b[m.f]; b[m.f] = 0;
  for (const i of caps) b[i] = 0;
  const kingTaken = s.turn === 0 && Math.abs(Math.floor(b.indexOf(K) / N) - Math.floor(m.t / N)) + Math.abs((b.indexOf(K) % N) - (m.t % N)) === 1 && kingCaptured(b);
  return { b, turn: (1 - s.turn) as Side, n: s.n + 1, kingTaken };
}

export function outcome(s: TaflState): Outcome | null {
  if (s.kingTaken) return { winner: 0, reason: 'The king was captured.' };
  if (CORNERS.some((i) => s.b[i] === K)) return { winner: 1, reason: 'The king escaped to a corner.' };
  if (!movesFor(s.b, s.turn, null)) return { winner: (1 - s.turn) as Side, reason: `The ${s.turn === 0 ? 'attackers' : 'defenders'} cannot move.` };
  if (s.n >= PLY_LIMIT) return { winner: -1, reason: 'Two hundred moves without a result.' };
  return null;
}

/** Corners the king can reach in one move. */
export function kingRoutes(b: number[]): number {
  const k = b.indexOf(K);
  if (k < 0) return 0;
  const [r, c] = rc(k);
  let n = 0;
  for (const [dr, dc] of DIRS) for (let s = 1; ; s++) {
    const j = at(r + dr * s, c + dc * s);
    if (j < 0 || b[j]) break;
    if (isCorner(j)) n++;
  }
  return n;
}

/** From the attackers' side. */
export function evaluate(s: TaflState): number {
  let a = 0, d = 0;
  for (const x of s.b) { if (x === A) a++; else if (x === D) d++; }
  const k = s.b.indexOf(K);
  const [r, c] = rc(k);
  const toCorner = Math.min(r, N - 1 - r) + Math.min(c, N - 1 - c);
  const routes = kingRoutes(s.b);
  let near = 0;
  for (const [dr, dc] of DIRS) { const j = at(r + dr, c + dc); if (j >= 0 && s.b[j] === A) near++; }
  // Attackers guarding the squares next to each corner.
  let guard = 0;
  for (const i of [1, 5, 7, 13, 35, 41, 43, 47]) if (s.b[i] === A) guard++;
  const routeCost = s.turn === 1 ? (routes ? 5000 : 0) : routes >= 2 ? 5000 : routes * 350;
  return a * 100 - d * 160 + toCorner * 30 + near * 45 + guard * 18 - routeCost;
}

export function order(s: TaflState, ms: TaflMove[]): TaflMove[] {
  const k = s.b.indexOf(K);
  const score = (m: TaflMove) => {
    let v = captures(s.b, m).length * 10;
    if (s.b[m.f] === K) v += isCorner(m.t) ? 100 : 3;
    const [tr, tc] = rc(m.t), [kr, kc] = rc(k);
    if (s.turn === 0 && Math.abs(tr - kr) + Math.abs(tc - kc) === 1) v += 4;
    return v;
  };
  return ms.map((m) => ({ m, v: score(m) })).sort((x, y) => y.v - x.v).map((x) => x.m);
}
