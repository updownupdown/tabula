/**
 * Turkish draughts (dama). 8×8, every square used, sixteen men each on the
 * second and third rows. Side 0 (White) starts at the bottom and moves first.
 * Men step one square forward or sideways, never diagonally or back. Kings
 * fly any distance along a row or column. Captures jump orthogonally (men
 * forward or sideways), each piece is lifted as soon as it's jumped, and a
 * capturing piece may not turn straight back on itself. Taking is
 * compulsory, and you must take the most pieces you can. A man reaching the
 * far row is crowned when its move ends.
 */
import type { Outcome, Side } from '../kit';

export const N = 8;
export interface TurkState {
  /** 64 squares: 0 empty, 1 White man, 2 White king, 3 Black man, 4 Black king. */
  b: number[];
  turn: Side;
  quiet: number;
}
export interface TurkMove { path: number[]; caps: number[] }

const QUIET_LIMIT = 60;
export const sideOf = (x: number): Side | -1 => (x === 1 || x === 2 ? 0 : x === 3 || x === 4 ? 1 : -1);
export const isKing = (x: number) => x === 2 || x === 4;
const at = (r: number, c: number) => (r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c);
const ALL = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const dirsFor = (x: number) => (isKing(x) ? ALL : sideOf(x) === 0 ? [[-1, 0], [0, -1], [0, 1]] : [[1, 0], [0, -1], [0, 1]]);

export function initial(): TurkState {
  const b = new Array(N * N).fill(0);
  for (let c = 0; c < N; c++) {
    b[at(1, c)] = 3; b[at(2, c)] = 3;
    b[at(5, c)] = 1; b[at(6, c)] = 1;
  }
  return { b, turn: 0, quiet: 0 };
}

function captures(b: number[], from: number, piece: number, path: number[], caps: number[], back: number[] | null, out: TurkMove[]) {
  const me = sideOf(piece), king = isKing(piece);
  const r = Math.floor(from / N), c = from % N;
  let any = false;
  for (const [dr, dc] of dirsFor(piece)) {
    if (back && dr === back[0] && dc === back[1]) continue; // no turning straight back
    let k = 1, sq = at(r + dr, c + dc);
    if (king) while (sq >= 0 && b[sq] === 0) { k++; sq = at(r + k * dr, c + k * dc); }
    if (sq < 0 || sideOf(b[sq]) !== 1 - me) continue;
    const victim = sq;
    let j = k + 1, land = at(r + j * dr, c + j * dc);
    while (land >= 0 && b[land] === 0) {
      any = true;
      const nb = b.slice();
      nb[victim] = 0;
      captures(nb, land, piece, [...path, land], [...caps, victim], [-dr, -dc], out);
      if (!king) break;
      j++; land = at(r + j * dr, c + j * dc);
    }
  }
  if (!any && caps.length) out.push({ path, caps });
}

export function moves(s: TurkState): TurkMove[] {
  if (s.quiet >= QUIET_LIMIT) return [];
  return rawMoves(s);
}

function rawMoves(s: TurkState): TurkMove[] {
  const caps: TurkMove[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = s.b[i];
    if (sideOf(x) !== s.turn) continue;
    const b = s.b.slice();
    b[i] = 0;
    captures(b, i, x, [i], [], null, caps);
  }
  if (caps.length) {
    const most = Math.max(...caps.map((m) => m.caps.length));
    const seen = new Set<string>();
    return caps.filter((m) => {
      if (m.caps.length !== most) return false;
      const key = `${m.path[0]}>${m.path[m.path.length - 1]}:${m.caps.slice().sort((a, b) => a - b).join(',')}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  const steps: TurkMove[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = s.b[i];
    if (sideOf(x) !== s.turn) continue;
    const r = Math.floor(i / N), c = i % N;
    for (const [dr, dc] of dirsFor(x)) {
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

export function play(s: TurkState, m: TurkMove): TurkState {
  const b = s.b.slice();
  const from = m.path[0], to = m.path[m.path.length - 1];
  let piece = b[from];
  b[from] = 0;
  for (const c of m.caps) b[c] = 0;
  const row = Math.floor(to / N);
  if (piece === 1 && row === 0) piece = 2;
  if (piece === 3 && row === N - 1) piece = 4;
  b[to] = piece;
  // Only a capture or a man stepping forward counts as progress. Men can also
  // step sideways, and shuffling them back and forth must not stall the game.
  const manAdvanced = !isKing(s.b[from]) && row !== Math.floor(from / N);
  return { b, turn: (1 - s.turn) as Side, quiet: m.caps.length || manAdvanced ? 0 : s.quiet + 1 };
}

export function outcome(s: TurkState): Outcome | null {
  if (s.quiet >= QUIET_LIMIT) return { winner: -1, reason: 'Thirty moves each with nothing taken and no man stepping forward.' };
  const mine = s.b.filter((x) => sideOf(x) === s.turn).length;
  const theirs = s.b.filter((x) => sideOf(x) === 1 - s.turn).length;
  const who = s.turn === 0 ? 'White' : 'Black';
  if (!mine) return { winner: (1 - s.turn) as Side, reason: `${who} has no pieces left.` };
  // A lone king against a lone man: the king wins (the traditional rule).
  if (mine === 1 && theirs === 1) {
    const k0 = s.b.findIndex((x) => sideOf(x) === 0), k1 = s.b.findIndex((x) => sideOf(x) === 1);
    if (isKing(s.b[k0]) && !isKing(s.b[k1])) return { winner: 0, reason: 'A lone king beats a lone man.' };
    if (isKing(s.b[k1]) && !isKing(s.b[k0])) return { winner: 1, reason: 'A lone king beats a lone man.' };
  }
  if (!rawMoves(s).length) return { winner: (1 - s.turn) as Side, reason: `${who} is blocked and can’t move.` };
  return null;
}

export function evaluate(s: TurkState): number {
  let v = 0;
  for (let i = 0; i < N * N; i++) {
    const x = s.b[i];
    if (!x) continue;
    const side = sideOf(x), sign = side === 0 ? 1 : -1;
    const r = Math.floor(i / N), c = i % N;
    let p = isKing(x) ? 280 : 100;
    if (!isKing(x)) p += (side === 0 ? N - 1 - r : r) * 4 + (c >= 2 && c <= 5 ? 3 : 0);
    v += sign * p;
  }
  return v;
}

export function order(_s: TurkState, ms: TurkMove[]): TurkMove[] {
  return ms.slice().sort((a, b) => b.caps.length - a.caps.length);
}
