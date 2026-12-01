/**
 * Hex on a 9×9 rhombus. Side 0 (red) joins top to bottom, side 1 (blue)
 * joins left to right. The board can't fill up without someone connecting,
 * so there are no draws.
 */
import type { Outcome, Side } from '../kit';

export const N = 9;
export interface HexState { b: number[]; turn: Side; win: number[] | null; n: number }

export const NB: number[][] = Array.from({ length: N * N }, (_, i) => {
  const r = Math.floor(i / N), c = i % N;
  return [[r - 1, c], [r - 1, c + 1], [r, c - 1], [r, c + 1], [r + 1, c - 1], [r + 1, c]]
    .filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => a * N + b);
});

export function initial(): HexState {
  return { b: new Array(N * N).fill(0), turn: 0, win: null, n: 0 };
}

const starts = (side: Side) => Array.from({ length: N }, (_, k) => (side === 0 ? k : k * N));
const isEnd = (side: Side, i: number) => (side === 0 ? Math.floor(i / N) === N - 1 : i % N === N - 1);

/** The chain of side's stones joining its two edges, if there is one. */
function winningPath(b: number[], side: Side): number[] | null {
  const v = side + 1;
  const prev = new Map<number, number>();
  const q: number[] = [];
  for (const i of starts(side)) if (b[i] === v) { prev.set(i, -1); q.push(i); }
  while (q.length) {
    const i = q.shift()!;
    if (isEnd(side, i)) {
      const path: number[] = [];
      for (let x = i; x !== -1; x = prev.get(x)!) path.push(x);
      return path;
    }
    for (const j of NB[i]) if (b[j] === v && !prev.has(j)) { prev.set(j, i); q.push(j); }
  }
  return null;
}

export function moves(s: HexState): number[] {
  if (s.win) return [];
  const out: number[] = [];
  for (let i = 0; i < N * N; i++) if (!s.b[i]) out.push(i);
  return out;
}

export function play(s: HexState, i: number): HexState {
  const b = s.b.slice();
  b[i] = s.turn + 1;
  return { b, turn: (1 - s.turn) as Side, win: winningPath(b, s.turn), n: s.n + 1 };
}

export function outcome(s: HexState): Outcome | null {
  if (!s.win) return null;
  return { winner: (s.b[s.win[0]] - 1) as Side, reason: s.b[s.win[0]] === 1 ? 'Top joined to bottom.' : 'Left joined to right.' };
}

/**
 * Distance from one edge of `side` to every cell: own stones cost 0, empty
 * cells 1, the other side's stones can't be crossed.
 */
function dist(b: number[], side: Side, fromEnd: boolean): number[] {
  const v = side + 1;
  const d = new Array(N * N).fill(Infinity);
  const dq: number[] = [];
  const cost = (i: number) => (b[i] === v ? 0 : b[i] ? Infinity : 1);
  const edge = fromEnd ? Array.from({ length: N }, (_, k) => (side === 0 ? (N - 1) * N + k : k * N + N - 1)) : starts(side);
  for (const i of edge) { const c = cost(i); if (c < Infinity && c < d[i]) { d[i] = c; c ? dq.push(i) : dq.unshift(i); } }
  while (dq.length) {
    const i = dq.shift()!;
    for (const j of NB[i]) {
      const c = cost(j);
      if (c === Infinity) continue;
      if (d[i] + c < d[j]) { d[j] = d[i] + c; c ? dq.push(j) : dq.unshift(j); }
    }
  }
  return d;
}

function pathInfo(b: number[], side: Side) {
  const a = dist(b, side, false), z = dist(b, side, true);
  let best = Infinity;
  for (let i = 0; i < N * N; i++) {
    const c = b[i] === side + 1 ? 0 : 1;
    if (!b[i] || b[i] === side + 1) best = Math.min(best, a[i] + z[i] - c);
  }
  return { a, z, best };
}

export function evaluate(s: HexState): number {
  const r = pathInfo(s.b, 0), u = pathInfo(s.b, 1);
  // Fewer empty cells still needed is better; count how many routes are that short as a tiebreak.
  let rw = 0, uw = 0;
  for (let i = 0; i < N * N; i++) {
    if (s.b[i]) continue;
    if (r.a[i] + r.z[i] - 1 === r.best) rw++;
    if (u.a[i] + u.z[i] - 1 === u.best) uw++;
  }
  const rb = Math.min(r.best, 99), ub = Math.min(u.best, 99);
  return (ub - rb) * 100 + (rw - uw) * 3 + (s.turn === 0 ? 30 : -30);
}

export function candidates(s: HexState): number[] {
  const mid = Math.floor(N / 2) * N + Math.floor(N / 2);
  if (s.n === 0) return [mid, mid - N + 1, mid + N - 1];
  const r = pathInfo(s.b, 0), u = pathInfo(s.b, 1);
  const scored: { i: number; h: number }[] = [];
  for (let i = 0; i < N * N; i++) {
    if (s.b[i]) continue;
    let h = 0;
    if (r.a[i] + r.z[i] - 1 === r.best) h += 10;
    else if (r.a[i] + r.z[i] - 1 === r.best + 1) h += 3;
    if (u.a[i] + u.z[i] - 1 === u.best) h += 10;
    else if (u.a[i] + u.z[i] - 1 === u.best + 1) h += 3;
    h += NB[i].filter((j) => s.b[j]).length;
    const rr = Math.floor(i / N), cc = i % N;
    h -= (Math.abs(rr - 4) + Math.abs(cc - 4)) * 0.2;
    scored.push({ i, h });
  }
  scored.sort((a, b) => b.h - a.h);
  return scored.slice(0, 12).map((x) => x.i);
}
