/**
 * English draughts. 8×8, play on the dark squares. Side 0 (Red) starts at the
 * bottom and moves first. Men step diagonally forward; kings either way.
 * Captures are compulsory, and a capturing piece must keep jumping. A man
 * that reaches the far row is crowned, which ends the move.
 */
import type { Outcome, Side } from '../kit';

export interface DraughtsState {
  /** 64 squares: 0 empty, 1 Red man, 2 Red king, 3 White man, 4 White king. */
  b: number[];
  turn: Side;
  /** Plies with no capture and no man moving: kings shuffling. */
  quiet: number;
}
export interface DraughtsMove { path: number[]; caps: number[] }

const QUIET_LIMIT = 80;
export const dark = (i: number) => ((i >> 3) + (i & 7)) % 2 === 1;
export const sideOf = (x: number): Side | -1 => (x === 1 || x === 2 ? 0 : x === 3 || x === 4 ? 1 : -1);
export const isKing = (x: number) => x === 2 || x === 4;

export function initial(): DraughtsState {
  const b = new Array(64).fill(0);
  for (let i = 0; i < 64; i++) {
    if (!dark(i)) continue;
    const r = i >> 3;
    if (r <= 2) b[i] = 3;
    else if (r >= 5) b[i] = 1;
  }
  return { b, turn: 0, quiet: 0 };
}

const dirsFor = (x: number) => (isKing(x) ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : sideOf(x) === 0 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]]);
const at = (r: number, c: number) => (r < 0 || c < 0 || r > 7 || c > 7 ? -1 : r * 8 + c);
const crowns = (x: number, i: number) => !isKing(x) && ((sideOf(x) === 0 && i >> 3 === 0) || (sideOf(x) === 1 && i >> 3 === 7));

function jumps(b: number[], from: number, piece: number, path: number[], caps: number[], out: DraughtsMove[]) {
  let any = false;
  const r = from >> 3, c = from & 7;
  for (const [dr, dc] of dirsFor(piece)) {
    const mid = at(r + dr, c + dc), to = at(r + 2 * dr, c + 2 * dc);
    if (mid < 0 || to < 0 || b[to] !== 0) continue;
    if (sideOf(b[mid]) !== 1 - sideOf(piece) || caps.includes(mid)) continue;
    any = true;
    const nb = b.slice();
    nb[from] = 0; nb[mid] = 0; nb[to] = piece;
    const np = [...path, to], nc = [...caps, mid];
    if (crowns(piece, to)) out.push({ path: np, caps: nc });
    else jumps(nb, to, piece, np, nc, out);
  }
  if (!any && caps.length) out.push({ path, caps });
}

export function moves(s: DraughtsState): DraughtsMove[] {
  if (s.quiet >= QUIET_LIMIT) return [];
  return rawMoves(s);
}

function rawMoves(s: DraughtsState): DraughtsMove[] {
  const caps: DraughtsMove[] = [];
  const steps: DraughtsMove[] = [];
  for (let i = 0; i < 64; i++) {
    const x = s.b[i];
    if (sideOf(x) !== s.turn) continue;
    jumps(s.b, i, x, [i], [], caps);
    if (caps.length) continue;
    const r = i >> 3, c = i & 7;
    for (const [dr, dc] of dirsFor(x)) {
      const to = at(r + dr, c + dc);
      if (to >= 0 && s.b[to] === 0) steps.push({ path: [i, to], caps: [] });
    }
  }
  return caps.length ? caps : steps;
}

export function play(s: DraughtsState, m: DraughtsMove): DraughtsState {
  const b = s.b.slice();
  const from = m.path[0], to = m.path[m.path.length - 1];
  let piece = b[from];
  b[from] = 0;
  for (const c of m.caps) b[c] = 0;
  if (crowns(piece, to)) piece = piece === 1 ? 2 : 4;
  b[to] = piece;
  const manMoved = !isKing(s.b[from]);
  return { b, turn: (1 - s.turn) as Side, quiet: m.caps.length || manMoved ? 0 : s.quiet + 1 };
}

export function outcome(s: DraughtsState): Outcome | null {
  if (s.quiet >= QUIET_LIMIT) return { winner: -1, reason: 'Forty moves each with only kings moving and nothing taken.' };
  if (!rawMoves(s).length) {
    const left = s.b.some((x) => sideOf(x) === s.turn);
    const who = s.turn === 0 ? 'Red' : 'White';
    return { winner: (1 - s.turn) as Side, reason: left ? `${who} is blocked and can’t move.` : `${who} has no pieces left.` };
  }
  return null;
}

export function evaluate(s: DraughtsState): number {
  let v = 0;
  for (let i = 0; i < 64; i++) {
    const x = s.b[i];
    if (!x) continue;
    const side = sideOf(x), sign = side === 0 ? 1 : -1;
    const r = i >> 3, c = i & 7;
    let p = isKing(x) ? 165 : 100;
    if (!isKing(x)) {
      const adv = side === 0 ? 7 - r : r;
      p += adv * 3;
      if ((side === 0 && r === 7) || (side === 1 && r === 0)) p += 8; // back row guard
    }
    if (c >= 2 && c <= 5 && r >= 2 && r <= 5) p += 6;
    v += sign * p;
  }
  return v;
}

export function order(_s: DraughtsState, ms: DraughtsMove[]): DraughtsMove[] {
  return ms.slice().sort((a, b) => b.caps.length - a.caps.length);
}
