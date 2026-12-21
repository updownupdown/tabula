/**
 * Surakarta on the 6×6 board with its two circuits of looping lines. Twelve
 * pieces each fill the two back rows. A piece steps one point in any of the
 * eight directions to an empty point; that never captures. To capture, a
 * piece runs along a circuit, through at least one corner loop, over empty
 * points only, and lands on the first enemy piece it meets. Take every enemy
 * piece to win; if the game drags on, whoever has more pieces wins.
 */
import type { Outcome, Side } from '../kit';

export const N = 6;
const QUIET_LIMIT = 60;
const PLY_LIMIT = 240;

export const at = (r: number, c: number) => r * N + c;

/**
 * A circuit as the cyclic list of points travelled, with `loop[k]` true when a
 * corner loop lies between point k and point k+1.
 */
function circuit(a: number): { pts: number[]; loop: boolean[] } {
  const b = N - 1 - a;
  const segs = [
    Array.from({ length: N }, (_, c) => at(a, c)), // row a, rightwards
    Array.from({ length: N }, (_, r) => at(r, b)), // column b, downwards
    Array.from({ length: N }, (_, k) => at(b, N - 1 - k)), // row b, leftwards
    Array.from({ length: N }, (_, k) => at(N - 1 - k, a)), // column a, upwards
  ];
  const pts = segs.flat();
  const loop = pts.map((_, k) => k % N === N - 1);
  return { pts, loop };
}
export const CIRCUITS = [circuit(1), circuit(2)];

export interface SKState { b: number[]; turn: Side; quiet: number; ply: number }
export interface SKMove { f: number; t: number; cap: boolean; circ?: number; path?: number[] }

/** Side 0 starts on the bottom two rows and moves first. */
export function initial(): SKState {
  const b = new Array(N * N).fill(0);
  for (let i = 0; i < N * N; i++) { const r = Math.floor(i / N); if (r >= 4) b[i] = 1; else if (r < 2) b[i] = 2; }
  return { b, turn: 0, quiet: 0, ply: 0 };
}

/** Capturing runs from point f: every circuit, every place f sits on it, both ways round. */
function captures(b: number[], f: number, me: number): SKMove[] {
  const out: SKMove[] = [];
  const seen = new Set<string>();
  CIRCUITS.forEach(({ pts, loop }, ci) => {
    const L = pts.length;
    pts.forEach((p0, k0) => {
      if (p0 !== f) return;
      for (const dir of [1, -1]) {
        let k = k0, loops = 0;
        const path = [f];
        for (let n = 0; n < L; n++) {
          loops += dir === 1 ? (loop[k] ? 1 : 0) : (loop[(k - 1 + L) % L] ? 1 : 0);
          k = (k + dir + L) % L;
          const p = pts[k];
          path.push(p);
          if (p === f) continue; // passes over its own starting point
          if (b[p] === 0) continue;
          if (b[p] === me) break;
          if (loops > 0) {
            const key = `${p}`;
            if (!seen.has(key)) { seen.add(key); out.push({ f, t: p, cap: true, circ: ci, path }); }
          }
          break;
        }
      }
    });
  });
  return out;
}

function movesFor(s: SKState): SKMove[] {
  const me = s.turn + 1, out: SKMove[] = [];
  for (let f = 0; f < N * N; f++) {
    if (s.b[f] !== me) continue;
    out.push(...captures(s.b, f, me));
    const r = Math.floor(f / N), c = f % N;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= N || cc >= N || s.b[at(rr, cc)]) continue;
      out.push({ f, t: at(rr, cc), cap: false });
    }
  }
  return out;
}

export function moves(s: SKState): SKMove[] {
  if (outcome(s)) return [];
  return movesFor(s);
}

export function play(s: SKState, m: SKMove): SKState {
  const b = s.b.slice();
  b[m.t] = b[m.f]; b[m.f] = 0;
  return { b, turn: (1 - s.turn) as Side, quiet: m.cap ? 0 : s.quiet + 1, ply: s.ply + 1 };
}

export const turn = (s: SKState) => s.turn;
export const count = (b: number[], side: Side) => b.filter((x) => x === side + 1).length;
export const same = (a: SKMove, b: SKMove) => a.f === b.f && a.t === b.t && a.cap === b.cap;
export const NAMES = ['Cowrie', 'Stone'];

export function outcome(s: SKState): Outcome | null {
  for (const side of [0, 1] as Side[]) if (!count(s.b, side)) return { winner: (1 - side) as Side, reason: `Every ${NAMES[side].toLowerCase()} piece is taken.` };
  if (!movesFor(s).length) return { winner: (1 - s.turn) as Side, reason: `${NAMES[s.turn]} cannot move.` };
  if (s.quiet >= QUIET_LIMIT || s.ply >= PLY_LIMIT) {
    const a = count(s.b, 0), d = count(s.b, 1);
    const why = s.quiet >= QUIET_LIMIT ? 'Thirty moves each without a capture' : 'The game reached 120 moves each';
    if (a === d) return { winner: -1, reason: `${why}, with equal pieces.` };
    return { winner: a > d ? 0 : 1, reason: `${why}; ${NAMES[a > d ? 0 : 1]} has more pieces.` };
  }
  return null;
}

/** Material, plus a little for pieces sitting on the circuits and for threats. */
const ON = new Uint8Array(N * N);
for (const { pts } of CIRCUITS) for (const p of pts) ON[p]++;
export function evaluate(s: SKState): number {
  let v = 0;
  for (let i = 0; i < N * N; i++) {
    if (!s.b[i]) continue;
    const w = 100 + ON[i] * 2;
    v += s.b[i] === 1 ? w : -w;
  }
  const threats = (side: Side) => { let n = 0; for (let f = 0; f < N * N; f++) if (s.b[f] === side + 1) n += captures(s.b, f, side + 1).length; return n; };
  return v + (threats(0) - threats(1)) * 6 + (s.turn === 0 ? 8 : -8);
}

export function order(_s: SKState, ms: SKMove[]): SKMove[] {
  return ms.slice().sort((a, b) => Number(b.cap) - Number(a.cap));
}
