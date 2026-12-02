/**
 * International draughts on a 10×10 board. Side 0 (White) starts at the
 * bottom and moves first. Men step diagonally forward but capture in all
 * four directions. Kings fly: they move and capture along a whole diagonal.
 * Taking is compulsory, and you must take the most pieces you can. Captured
 * pieces are only lifted once the move ends, so they can't be jumped twice
 * and they block the way meanwhile. A man is crowned only if it ends its
 * move on the far row.
 */
import type { Outcome, Side } from '../kit';

export const N = 10;
export interface IntState {
  /** 100 squares: 0 empty, 1 White man, 2 White king, 3 Black man, 4 Black king. */
  b: number[];
  turn: Side;
  /** Plies with no capture and no man moving. */
  quiet: number;
}
export interface IntMove { path: number[]; caps: number[] }

const QUIET_LIMIT = 50;
const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
export const dark = (i: number) => (Math.floor(i / N) + (i % N)) % 2 === 1;
export const sideOf = (x: number): Side | -1 => (x === 1 || x === 2 ? 0 : x === 3 || x === 4 ? 1 : -1);
export const isKing = (x: number) => x === 2 || x === 4;
const at = (r: number, c: number) => (r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c);

export function initial(): IntState {
  const b = new Array(N * N).fill(0);
  for (let i = 0; i < N * N; i++) {
    if (!dark(i)) continue;
    const r = Math.floor(i / N);
    if (r <= 3) b[i] = 3;
    else if (r >= 6) b[i] = 1;
  }
  return { b, turn: 0, quiet: 0 };
}

/** Every capture sequence from `from`; jumped pieces stay in place (blocking) until the end. */
function captures(b: number[], from: number, piece: number, path: number[], caps: number[], out: IntMove[]) {
  const me = sideOf(piece), king = isKing(piece);
  const r = Math.floor(from / N), c = from % N;
  let any = false;
  for (const [dr, dc] of DIRS) {
    if (king) {
      let k = 1, sq = at(r + dr, c + dc);
      while (sq >= 0 && b[sq] === 0) { k++; sq = at(r + k * dr, c + k * dc); }
      if (sq < 0 || sideOf(b[sq]) !== 1 - me || caps.includes(sq)) continue;
      const victim = sq;
      let j = k + 1, land = at(r + j * dr, c + j * dc);
      while (land >= 0 && b[land] === 0) {
        any = true;
        captures(b, land, piece, [...path, land], [...caps, victim], out);
        j++; land = at(r + j * dr, c + j * dc);
      }
    } else {
      const mid = at(r + dr, c + dc), to = at(r + 2 * dr, c + 2 * dc);
      if (mid < 0 || to < 0 || b[to] !== 0) continue;
      if (sideOf(b[mid]) !== 1 - me || caps.includes(mid)) continue;
      any = true;
      captures(b, to, piece, [...path, to], [...caps, mid], out);
    }
  }
  if (!any && caps.length) out.push({ path, caps });
}

export function moves(s: IntState): IntMove[] {
  if (s.quiet >= QUIET_LIMIT) return [];
  return rawMoves(s);
}

function rawMoves(s: IntState): IntMove[] {
  const caps: IntMove[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = s.b[i];
    if (sideOf(x) !== s.turn) continue;
    const b = s.b.slice();
    b[i] = 0; // the moving piece leaves its square, so it may pass back over it
    captures(b, i, x, [i], [], caps);
  }
  if (caps.length) {
    const most = Math.max(...caps.map((m) => m.caps.length));
    // Different routes that take the same pieces to the same square are one move.
    const seen = new Set<string>();
    return caps.filter((m) => {
      if (m.caps.length !== most) return false;
      const key = `${m.path[0]}>${m.path[m.path.length - 1]}:${m.caps.slice().sort((a, b) => a - b).join(',')}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  const steps: IntMove[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = s.b[i];
    if (sideOf(x) !== s.turn) continue;
    const r = Math.floor(i / N), c = i % N;
    for (const [dr, dc] of DIRS) {
      if (!isKing(x) && dr !== (s.turn === 0 ? -1 : 1)) continue;
      for (let k = 1; ; k++) {
        const to = at(r + k * dr, c + k * dc);
        if (to < 0 || s.b[to] !== 0) break;
        steps.push({ path: [i, to], caps: [] });
        if (!isKing(x)) break;
      }
    }
  }
  return steps;
}

export function play(s: IntState, m: IntMove): IntState {
  const b = s.b.slice();
  const from = m.path[0], to = m.path[m.path.length - 1];
  let piece = b[from];
  b[from] = 0;
  for (const c of m.caps) b[c] = 0;
  const row = Math.floor(to / N);
  if (piece === 1 && row === 0) piece = 2;
  if (piece === 3 && row === N - 1) piece = 4;
  b[to] = piece;
  const manMoved = !isKing(s.b[from]);
  return { b, turn: (1 - s.turn) as Side, quiet: m.caps.length || manMoved ? 0 : s.quiet + 1 };
}

export function outcome(s: IntState): Outcome | null {
  if (s.quiet >= QUIET_LIMIT) return { winner: -1, reason: 'Twenty-five moves each with only kings moving and nothing taken.' };
  if (!rawMoves(s).length) {
    const left = s.b.some((x) => sideOf(x) === s.turn);
    const who = s.turn === 0 ? 'White' : 'Black';
    return { winner: (1 - s.turn) as Side, reason: left ? `${who} is blocked and can’t move.` : `${who} has no pieces left.` };
  }
  return null;
}

export function evaluate(s: IntState): number {
  let v = 0;
  for (let i = 0; i < N * N; i++) {
    const x = s.b[i];
    if (!x) continue;
    const side = sideOf(x), sign = side === 0 ? 1 : -1;
    const r = Math.floor(i / N), c = i % N;
    let p = isKing(x) ? 320 : 100;
    if (!isKing(x)) {
      const adv = side === 0 ? N - 1 - r : r;
      p += adv * 3;
      if ((side === 0 && r === N - 1) || (side === 1 && r === 0)) p += 6;
      if (c === 0 || c === N - 1) p -= 4;
    }
    if (c >= 3 && c <= 6 && r >= 3 && r <= 6) p += 5;
    v += sign * p;
  }
  return v;
}

export function order(_s: IntState, ms: IntMove[]): IntMove[] {
  return ms.slice().sort((a, b) => b.caps.length - a.caps.length);
}
