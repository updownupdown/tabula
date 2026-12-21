/**
 * Yoté on a 5×6 board. Each side starts with twelve pieces in hand. On a
 * turn you either place a piece from your hand on any empty square, step a
 * piece one square up, down, left or right, or jump an adjacent enemy piece
 * (orthogonally) to the empty square beyond and take it. Every capture also
 * lets you remove one more enemy piece: any one on the board, or one from
 * their hand. Taking is never forced. Lose every piece and you lose.
 */
import type { Outcome, Side } from '../kit';

export const R = 5, C = 6, N = R * C;
export const HAND = 12;
const QUIET_LIMIT = 50;
const PLY_LIMIT = 260;

export interface YState { b: number[]; hand: [number, number]; turn: Side; quiet: number; ply: number }
/** f = -1 places from hand. cap is the jumped square; bonus is a second square, or -1 for one from hand, or null. */
export interface YMove { f: number; t: number; cap?: number; bonus?: number | null }

export const initial = (): YState => ({ b: new Array(N).fill(0), hand: [HAND, HAND], turn: 0, quiet: 0, ply: 0 });
export const turn = (s: YState) => s.turn;
const nb = (i: number) => {
  const r = Math.floor(i / C), c = i % C, o: [number, number][] = [];
  if (r > 0) o.push([i - C, -C]); if (r < R - 1) o.push([i + C, C]); if (c > 0) o.push([i - 1, -1]); if (c < C - 1) o.push([i + 1, 1]);
  return o;
};
const NB = Array.from({ length: N }, (_, i) => nb(i));
export const total = (s: YState, side: Side) => s.hand[side] + s.b.filter((x) => x === side + 1).length;

/** Moves before the bonus removal is chosen. */
export function baseMoves(s: YState): YMove[] {
  const me = s.turn + 1, enemy = 3 - me, out: YMove[] = [];
  for (let i = 0; i < N; i++) {
    if (s.b[i] === 0 && s.hand[s.turn] > 0) out.push({ f: -1, t: i });
    if (s.b[i] !== me) continue;
    for (const [j, d] of NB[i]) {
      if (s.b[j] === 0) out.push({ f: i, t: j });
      else if (s.b[j] === enemy) {
        const k = j + d;
        // The jump must stay in the same row or column.
        if (k < 0 || k >= N || (Math.abs(d) === 1 && Math.floor(k / C) !== Math.floor(i / C))) continue;
        if (s.b[k] === 0) out.push({ f: i, t: k, cap: j });
      }
    }
  }
  return out;
}

/** The bonus choices after a capture: any other enemy piece on the board, or one from hand. */
export function bonuses(s: YState, m: YMove): (number | null)[] {
  const enemy = 2 - s.turn, out: (number | null)[] = [];
  for (let i = 0; i < N; i++) if (s.b[i] === enemy && i !== m.cap) out.push(i);
  if (s.hand[(1 - s.turn) as Side] > 0) out.push(-1);
  return out.length ? out : [null];
}

export function moves(s: YState): YMove[] {
  if (outcome(s)) return [];
  const out: YMove[] = [];
  for (const m of baseMoves(s)) {
    if (m.cap === undefined) out.push(m);
    else for (const bonus of bonuses(s, m)) out.push({ ...m, bonus });
  }
  return out;
}

export function play(s: YState, m: YMove): YState {
  const b = s.b.slice(), hand: [number, number] = [s.hand[0], s.hand[1]];
  const me = s.turn + 1, them = (1 - s.turn) as Side;
  if (m.f < 0) { b[m.t] = me; hand[s.turn]--; }
  else { b[m.t] = me; b[m.f] = 0; }
  if (m.cap !== undefined) {
    b[m.cap] = 0;
    if (m.bonus === -1) hand[them]--;
    else if (m.bonus !== null && m.bonus !== undefined) b[m.bonus] = 0;
  }
  return { b, hand, turn: them, quiet: m.cap !== undefined || m.f < 0 ? 0 : s.quiet + 1, ply: s.ply + 1 };
}

export const NAMES = ['Pebbles', 'Sticks'];
export function outcome(s: YState): Outcome | null {
  for (const side of [0, 1] as Side[]) if (!total(s, side)) return { winner: (1 - side) as Side, reason: `${NAMES[side]} have no pieces left.` };
  if (!baseMoves(s).length) return { winner: (1 - s.turn) as Side, reason: `${NAMES[s.turn]} cannot move.` };
  if (s.quiet >= QUIET_LIMIT || s.ply >= PLY_LIMIT) {
    const a = total(s, 0), d = total(s, 1);
    if (a === d) return { winner: -1, reason: 'A long stand-off with equal pieces.' };
    return { winner: a > d ? 0 : 1, reason: `A long stand-off; ${NAMES[a > d ? 0 : 1]} have more pieces.` };
  }
  return null;
}

/** Pieces count, with those in hand worth a little more (they can appear anywhere). */
export function evaluate(s: YState): number {
  let v = (s.hand[0] - s.hand[1]) * 108;
  for (let i = 0; i < N; i++) {
    if (!s.b[i]) continue;
    // A piece that can be jumped next turn is a liability.
    const side = s.b[i] - 1, enemy = 2 - side;
    let hang = false;
    for (const [j, d] of NB[i]) {
      if (s.b[j] !== enemy) continue;
      const k = i - d;
      if (k >= 0 && k < N && !(Math.abs(d) === 1 && Math.floor(k / C) !== Math.floor(i / C)) && s.b[k] === 0) hang = true;
    }
    const w = 100 - (hang ? (side === s.turn ? 10 : 45) : 0);
    v += side === 0 ? w : -w;
  }
  return v + (s.turn === 0 ? 6 : -6);
}

export function order(_s: YState, ms: YMove[]): YMove[] {
  return ms.slice().sort((a, b) => Number(b.cap !== undefined) - Number(a.cap !== undefined));
}

/** Keep the search sane: for each capture, try the bonus removals that matter most. */
export function candidates(s: YState): YMove[] {
  const out: YMove[] = [];
  for (const m of baseMoves(s)) {
    if (m.cap === undefined) { out.push(m); continue; }
    const bs = bonuses(s, m);
    // Prefer removing a piece that threatens us, else one from hand.
    const ranked = bs.slice().sort((x, y) => score(s, y) - score(s, x)).slice(0, 3);
    for (const bonus of ranked) out.push({ ...m, bonus });
  }
  return order(s, out);
}
function score(s: YState, x: number | null): number {
  if (x === null) return 0;
  if (x === -1) return 5;
  const me = s.turn + 1;
  return NB[x].some(([j]) => s.b[j] === me) ? 10 : 1;
}

export const same = (a: YMove, b: YMove) => a.f === b.f && a.t === b.t && a.cap === b.cap && (a.bonus ?? null) === (b.bonus ?? null);
