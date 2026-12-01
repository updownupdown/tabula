/**
 * Fox and Geese on the 33-point cross. Thirteen geese (side 0) move first and
 * may step along a line forwards or sideways, never back. The fox (side 1)
 * steps any way along a line, or jumps a goose to an empty point straight
 * beyond and takes it, and may chain jumps. The geese win by leaving the fox
 * no move; the fox wins by taking five geese, or when the geese are stuck.
 */
import type { Outcome, Side } from '../kit';

export const N = 7;
export const GEESE = 13;
export const FOX_TAKES = 5;
const PLY_LIMIT = 240;

export const onBoard = (r: number, c: number) => r >= 0 && c >= 0 && r < N && c < N && ((r >= 2 && r <= 4) || (c >= 2 && c <= 4));
export const POINTS: number[] = [];
for (let i = 0; i < N * N; i++) if (onBoard(Math.floor(i / N), i % N)) POINTS.push(i);

/** Directions along a line from point i (diagonals only through even points). */
const DIRS = (i: number) => {
  const r = Math.floor(i / N), c = i % N;
  const d = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  if ((r + c) % 2 === 0) d.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  return d;
};
const step = (i: number, dr: number, dc: number) => {
  const r = Math.floor(i / N) + dr, c = (i % N) + dc;
  return onBoard(r, c) ? r * N + c : -1;
};
/** Neighbours along lines, with the direction used. */
export const LINKS: { j: number; dr: number; dc: number }[][] = Array.from({ length: N * N }, (_, i) =>
  onBoard(Math.floor(i / N), i % N) ? DIRS(i).map(([dr, dc]) => ({ j: step(i, dr, dc), dr, dc })).filter((x) => x.j >= 0) : []);

export interface FGState {
  /** 0 empty, 1 goose, 2 fox. */
  b: number[];
  turn: Side;
  taken: number;
  n: number;
}
export interface FGMove { path: number[]; caps: number[] }

export function initial(): FGState {
  const b = new Array(N * N).fill(0);
  for (const i of POINTS) if (Math.floor(i / N) <= 2) b[i] = 1;
  b[3 * N + 3] = 2;
  return { b, turn: 0, taken: 0, n: 0 };
}

function foxJumps(b: number[], at: number, path: number[], caps: number[], out: FGMove[]) {
  for (const { j, dr, dc } of LINKS[at]) {
    if (b[j] !== 1 || caps.includes(j)) continue;
    const land = step(j, dr, dc);
    if (land < 0 || (b[land] !== 0 && land !== path[0])) continue;
    if (path.includes(land)) continue;
    const p = [...path, land], cs = [...caps, j];
    out.push({ path: p, caps: cs });
    foxJumps(b, land, p, cs, out);
  }
}

export function foxMoves(b: number[]): FGMove[] {
  const at = b.indexOf(2);
  const out: FGMove[] = [];
  foxJumps(b, at, [at], [], out);
  for (const { j } of LINKS[at]) if (b[j] === 0) out.push({ path: [at, j], caps: [] });
  return out;
}

export function geeseMoves(b: number[]): FGMove[] {
  const out: FGMove[] = [];
  for (const i of POINTS) {
    if (b[i] !== 1) continue;
    for (const { j, dr } of LINKS[i]) if (dr >= 0 && b[j] === 0) out.push({ path: [i, j], caps: [] });
  }
  return out;
}

export function moves(s: FGState): FGMove[] {
  if (outcome(s)) return [];
  return s.turn === 0 ? geeseMoves(s.b) : foxMoves(s.b);
}

export function play(s: FGState, m: FGMove): FGState {
  const b = s.b.slice();
  const from = m.path[0], to = m.path[m.path.length - 1];
  b[to] = b[from];
  if (to !== from) b[from] = 0;
  for (const c of m.caps) b[c] = 0;
  return { b, turn: (1 - s.turn) as Side, taken: s.taken + m.caps.length, n: s.n + 1 };
}

export function outcome(s: FGState): Outcome | null {
  if (s.taken >= FOX_TAKES) return { winner: 1, reason: `The fox took ${FOX_TAKES} geese.` };
  if (s.turn === 1 && foxMoves(s.b).length === 0) return { winner: 0, reason: 'The fox is trapped.' };
  if (s.turn === 0 && geeseMoves(s.b).length === 0) return { winner: 1, reason: 'The geese cannot move.' };
  if (s.n >= PLY_LIMIT) return { winner: 1, reason: 'The fox stayed free.' };
  return null;
}

/** From the geese's side: keep the flock, close the fox in, and move as a wall. */
export function evaluate(s: FGState): number {
  const fm = foxMoves(s.b);
  const threats = fm.filter((m) => m.caps.length).reduce((a, m) => Math.max(a, m.caps.length), 0);
  let adv = 0, gaps = 0;
  for (const i of POINTS) if (s.b[i] === 1) {
    adv += Math.floor(i / N);
    // A goose with an empty point behind it on a line can be jumped from the front.
    for (const { j, dr, dc } of LINKS[i]) { const back = step(i, -dr, -dc); if (s.b[j] === 0 && back >= 0 && s.b[back] === 0) gaps++; }
  }
  // The room the fox has: empty points it could walk to without jumping.
  const fox = s.b.indexOf(2);
  const seen = new Set([fox]), q = [fox];
  while (q.length) { const i = q.pop()!; for (const { j } of LINKS[i]) if (!seen.has(j) && s.b[j] === 0) { seen.add(j); q.push(j); } }
  const geese = GEESE - s.taken;
  return geese * 100 - fm.length * 10 - seen.size * 9 - threats * (s.turn === 1 ? 70 : 25) + adv * 5 - gaps * 2;
}

export function order(_s: FGState, ms: FGMove[]): FGMove[] {
  return ms.slice().sort((a, b) => b.caps.length - a.caps.length || Math.floor(b.path[b.path.length - 1] / N) - Math.floor(a.path[a.path.length - 1] / N));
}
