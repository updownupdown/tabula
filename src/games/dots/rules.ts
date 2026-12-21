/**
 * Dots and boxes on a 5×5 grid of boxes. Edges 0-29 are horizontal (row r of
 * 6, column c of 5), edges 30-59 vertical (row r of 5, column c of 6).
 * Drawing the fourth side of a box claims it and earns another turn.
 */
import type { Outcome, Side } from '../kit';

export const R = 5, C = 5;
export const HE = (R + 1) * C, E = HE + R * (C + 1);
export const h = (r: number, c: number) => r * C + c;
export const v = (r: number, c: number) => HE + r * (C + 1) + c;

export interface DotsState {
  /** 0 not drawn, 1 or 2: drawn by side 0 or 1. */
  e: number[];
  /** 0 unclaimed, 1 or 2: claimed by side 0 or 1. */
  box: number[];
  turn: Side;
  score: [number, number];
  /** The lines of the latest turn, in order: a side that closes a box draws again, so a turn can be several lines. */
  run?: number[];
}

export const BOX_EDGES: number[][] = Array.from({ length: R * C }, (_, k) => {
  const r = Math.floor(k / C), c = k % C;
  return [h(r, c), h(r + 1, c), v(r, c), v(r, c + 1)];
});
export const EDGE_BOXES: number[][] = Array.from({ length: E }, () => []);
BOX_EDGES.forEach((es, k) => es.forEach((x) => EDGE_BOXES[x].push(k)));

export function initial(): DotsState {
  return { e: new Array(E).fill(0), box: new Array(R * C).fill(0), turn: 0, score: [0, 0] };
}

const sides = (s: { e: number[] }, k: number) => BOX_EDGES[k].reduce((a, x) => a + (s.e[x] ? 1 : 0), 0);

export function moves(s: DotsState): number[] {
  const out: number[] = [];
  for (let i = 0; i < E; i++) if (!s.e[i]) out.push(i);
  return out;
}

export function play(s: DotsState, i: number): DotsState {
  const e = s.e.slice();
  e[i] = s.turn + 1;
  const box = s.box.slice();
  const score: [number, number] = [s.score[0], s.score[1]];
  let got = 0;
  for (const k of EDGE_BOXES[i]) if (!box[k] && sides({ e }, k) === 4) { box[k] = s.turn + 1; got++; }
  score[s.turn] += got;
  // Still the same turn if this side also drew the previous line (it closed a box).
  const run = s.run?.length && s.e[s.run[0]] === s.turn + 1 ? [...s.run, i] : [i];
  return { e, box, score, turn: got ? s.turn : ((1 - s.turn) as Side), run };
}

export function outcome(s: DotsState): Outcome | null {
  if (s.score[0] + s.score[1] < R * C) return null;
  const [a, b] = s.score;
  return { winner: a > b ? 0 : 1, reason: `${Math.max(a, b)} boxes to ${Math.min(a, b)}.` };
}

/** Boxes the side to move could take in a row right now. */
function takeable(s: DotsState): number {
  let t = s, n = 0;
  for (let guard = 0; guard < R * C; guard++) {
    const k = t.box.findIndex((o, j) => !o && sides(t, j) === 3);
    if (k < 0) break;
    const x = BOX_EDGES[k].find((y) => !t.e[y])!;
    t = play(t, x);
    n++;
  }
  return n;
}

export function evaluate(s: DotsState): number {
  const sign = s.turn === 0 ? 1 : -1;
  return (s.score[0] - s.score[1]) * 100 + sign * takeable(s) * 90;
}

const completes = (s: DotsState, i: number) => EDGE_BOXES[i].some((k) => sides(s, k) === 3);
const unsafe = (s: DotsState, i: number) => EDGE_BOXES[i].some((k) => sides(s, k) === 2);

export function candidates(s: DotsState): number[] {
  const ms = moves(s);
  const take = ms.filter((i) => completes(s, i));
  const safe = ms.filter((i) => !completes(s, i) && !unsafe(s, i));
  if (safe.length) {
    // Late in the game every safe move matters; early on a handful is plenty.
    const few = safe.length > 12 ? safe.filter((_, k) => k % Math.ceil(safe.length / 12) === 0) : safe;
    return [...take, ...few];
  }
  // Only sacrifices left: give away as little as possible.
  const gifts = ms.filter((i) => !completes(s, i)).map((i) => {
    const t = play(s, i);
    return { i, g: takeable(t) };
  }).sort((a, b) => a.g - b.g).slice(0, 8).map((x) => x.i);
  return [...take, ...gifts];
}
