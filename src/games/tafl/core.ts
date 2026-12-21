/**
 * Tafl rules for any square board. The attackers (side 0) move first against
 * a king and his defenders (side 1). Every piece moves like a rook. Only the
 * king may stop on the throne (centre) or, in corner games, the corners, and
 * only the king may pass over the empty throne. A piece is taken when trapped
 * between two enemies, or an enemy and a hostile square (a corner, or the
 * empty throne; the throne is always hostile to attackers). The king helps
 * capture. He is taken by four attackers on the throne, three beside it, or
 * two anywhere else. He wins by reaching a corner, or any edge square in
 * edge games.
 */
import type { Outcome, Side } from '../kit';

export const A = 1, D = 2, K = 3;
export interface TaflState { b: number[]; turn: Side; n: number; kingTaken: boolean }
export interface TaflMove { f: number; t: number }
export interface TaflSpec { N: number; attackers: [number, number][]; defenders: [number, number][]; escape: 'corner' | 'edge'; plyLimit: number }

export const sideOf = (x: number): Side | -1 => (x === A ? 0 : x === D || x === K ? 1 : -1);
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

export function makeTafl(spec: TaflSpec) {
  const { N, escape } = spec;
  const THRONE = Math.floor(N / 2) * N + Math.floor(N / 2);
  const CORNERS = escape === 'corner' ? [0, N - 1, N * (N - 1), N * N - 1] : [];
  const isCorner = (i: number) => CORNERS.includes(i);
  const rc = (i: number) => [Math.floor(i / N), i % N] as const;
  const at = (r: number, c: number) => (r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c);
  const isGoal = (i: number) => {
    if (escape === 'corner') return isCorner(i);
    const [r, c] = rc(i);
    return r === 0 || c === 0 || r === N - 1 || c === N - 1;
  };

  function initial(): TaflState {
    const b = new Array(N * N).fill(0);
    for (const [r, c] of spec.attackers) b[at(r, c)] = A;
    for (const [r, c] of spec.defenders) b[at(r, c)] = D;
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
          if (j === THRONE && !king) break; // only the king crosses the throne
          if (isCorner(j) && !king) break;
          count++;
          out?.push({ f: i, t: j });
        }
      }
    }
    return count;
  }

  function moves(s: TaflState): TaflMove[] {
    if (outcome(s)) return [];
    const out: TaflMove[] = [];
    movesFor(s.b, s.turn, out);
    return out;
  }

  const hostileTo = (b: number[], i: number, victim: number) => {
    if (isCorner(i)) return true;
    if (i === THRONE) return victim === A || b[THRONE] === 0;
    return false;
  };

  function captures(b: number[], m: TaflMove): number[] {
    const mover = b[m.f], side = sideOf(mover);
    const nb = b.slice();
    nb[m.t] = mover; nb[m.f] = 0;
    const [r, c] = rc(m.t);
    const out: number[] = [];
    for (const [dr, dc] of DIRS) {
      const n = at(r + dr, c + dc), far = at(r + 2 * dr, c + 2 * dc);
      if (n < 0 || far < 0 || sideOf(nb[n]) !== 1 - side || nb[n] === K) continue;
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

  function play(s: TaflState, m: TaflMove): TaflState {
    const caps = captures(s.b, m);
    const b = s.b.slice();
    b[m.t] = b[m.f]; b[m.f] = 0;
    for (const i of caps) b[i] = 0;
    const k = b.indexOf(K);
    const touching = Math.abs(Math.floor(k / N) - Math.floor(m.t / N)) + Math.abs((k % N) - (m.t % N)) === 1;
    return { b, turn: (1 - s.turn) as Side, n: s.n + 1, kingTaken: s.turn === 0 && touching && kingCaptured(b) };
  }

  function outcome(s: TaflState): Outcome | null {
    if (s.kingTaken) return { winner: 0, reason: 'The king was captured.' };
    const k = s.b.indexOf(K);
    if (isGoal(k)) return { winner: 1, reason: escape === 'corner' ? 'The king escaped to a corner.' : 'The king reached the edge.' };
    if (!movesFor(s.b, s.turn, null)) return { winner: (1 - s.turn) as Side, reason: `The ${s.turn === 0 ? 'attackers' : 'defenders'} cannot move.` };
    if (s.n >= spec.plyLimit) return { winner: -1, reason: `${spec.plyLimit / 2} moves each without a result.` };
    return null;
  }

  /** Goal squares the king can reach in one move. */
  function kingRoutes(b: number[]): number {
    const k = b.indexOf(K);
    if (k < 0) return 0;
    const [r, c] = rc(k);
    let n = 0;
    for (const [dr, dc] of DIRS) for (let s = 1; ; s++) {
      const j = at(r + dr * s, c + dc * s);
      if (j < 0 || b[j]) break;
      if (j === THRONE) continue;
      if (isGoal(j)) { n++; break; }
    }
    return n;
  }

  /** The king's clear runs to a goal square this move: each the squares he would cross, ending on the goal. */
  function kingRuns(b: number[]): number[][] {
    const k = b.indexOf(K);
    if (k < 0) return [];
    const [r, c] = rc(k);
    const out: number[][] = [];
    for (const [dr, dc] of DIRS) {
      const line: number[] = [];
      for (let s = 1; ; s++) {
        const j = at(r + dr * s, c + dc * s);
        if (j < 0 || b[j]) break;
        line.push(j);
        if (j === THRONE) continue;
        if (isGoal(j)) { out.push(line); break; }
      }
    }
    return out;
  }

  const guardSquares = escape === 'corner'
    ? [1, N, N - 2, 2 * N - 1, N * (N - 2), N * (N - 1) + 1, N * N - 2, N * (N - 1) - 1]
    : [];

  /** From the attackers' side. */
  function evaluate(s: TaflState): number {
    let a = 0, d = 0;
    for (const x of s.b) { if (x === A) a++; else if (x === D) d++; }
    const k = s.b.indexOf(K);
    const [r, c] = rc(k);
    const toGoal = escape === 'corner' ? Math.min(r, N - 1 - r) + Math.min(c, N - 1 - c) : Math.min(r, N - 1 - r, c, N - 1 - c);
    const routes = kingRoutes(s.b);
    let near = 0;
    for (const [dr, dc] of DIRS) { const j = at(r + dr, c + dc); if (j >= 0 && s.b[j] === A) near++; }
    let guard = 0;
    for (const i of guardSquares) if (s.b[i] === A) guard++;
    // Edge games: attackers on the second ring wall the king in.
    let ring = 0;
    if (escape === 'edge') for (let i = 0; i < N * N; i++) if (s.b[i] === A) { const [rr, cc] = rc(i); if (Math.min(rr, cc, N - 1 - rr, N - 1 - cc) === 1) ring++; }
    const routeCost = s.turn === 1 ? (routes ? 5000 : 0) : routes >= 2 ? 5000 : routes * 350;
    return a * 100 - d * 160 + toGoal * 30 + near * 45 + guard * 18 + ring * 10 - routeCost;
  }

  function order(s: TaflState, ms: TaflMove[]): TaflMove[] {
    const k = s.b.indexOf(K);
    const [kr, kc] = rc(k);
    const score = (m: TaflMove) => {
      let v = captures(s.b, m).length * 10;
      if (s.b[m.f] === K) v += isGoal(m.t) ? 100 : 3;
      const [tr, tc] = rc(m.t);
      if (s.turn === 0 && (tr === kr || tc === kc)) v += 2;
      if (s.turn === 0 && Math.abs(tr - kr) + Math.abs(tc - kc) === 1) v += 4;
      return v;
    };
    return ms.map((m) => ({ m, v: score(m) })).sort((x, y) => y.v - x.v).map((x) => x.m);
  }

  return { N, THRONE, CORNERS, isGoal, initial, moves, play, outcome, evaluate, order, captures, kingRoutes, kingRuns };
}
export type Tafl = ReturnType<typeof makeTafl>;
