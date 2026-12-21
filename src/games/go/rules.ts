/**
 * Go on a 9×9 board, area scoring (stones plus surrounded empty points),
 * komi 7.5 for White, simple ko. The game ends after two passes in a row,
 * and the board is counted as it stands, so dead stones must be captured
 * before passing (the computer does this itself).
 *
 * The computer plays by Monte Carlo tree search with RAVE: it plays out
 * thousands of quick random games and favours the moves that won most.
 * Minimax with a static evaluation is hopeless at Go.
 */
import type { Outcome, Side } from '../kit';

export const N = 9;
export const NN = N * N;
export const PASS = NN;
export const KOMI = 7.5;
const MAX_PLIES = 220;

export interface GoState {
  /** 0 empty, 1 black, 2 white. */
  b: number[];
  turn: Side;
  /** Point that may not be played this turn (simple ko), or -1. */
  ko: number;
  /** Passes in a row. */
  passes: number;
  /** Stones captured by black and by white. */
  caps: [number, number];
  n: number;
}

export const NB: number[][] = Array.from({ length: NN }, (_, i) => {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  if (r > 0) out.push(i - N);
  if (r < N - 1) out.push(i + N);
  if (c > 0) out.push(i - 1);
  if (c < N - 1) out.push(i + 1);
  return out;
});
const DIAG: number[][] = Array.from({ length: NN }, (_, i) => {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const a = r + dr, b = c + dc;
    if (a >= 0 && b >= 0 && a < N && b < N) out.push(a * N + b);
  }
  return out;
});

export function initial(): GoState {
  return { b: new Array(NN).fill(0), turn: 0, ko: -1, passes: 0, caps: [0, 0], n: 0 };
}

/* ---------- Fast board core, shared by the rules and the playouts ---------- */

const mark = new Int32Array(NN);
let stamp = 1;
const stack = new Int32Array(NN);

/** Collect the group at i into `out` (returns its size) and report whether it has any liberty. */
function group(b: ArrayLike<number>, i: number, out: Int32Array): { size: number; libs: number; lib: number } {
  const v = b[i];
  stamp++;
  let size = 0, sp = 0, libs = 0, lib = -1;
  stack[sp++] = i; mark[i] = stamp;
  while (sp) {
    const x = stack[--sp];
    out[size++] = x;
    for (const y of NB[x]) {
      if (mark[y] === stamp) continue;
      if (b[y] === v) { mark[y] = stamp; stack[sp++] = y; }
      else if (b[y] === 0) { mark[y] = stamp; libs++; lib = y; }
    }
  }
  return { size, libs, lib };
}

const gbuf = new Int32Array(NN);
const gbuf2 = new Int32Array(NN);

/**
 * Try to place `v` at i on b (mutating). Returns the number captured, or -1
 * if the move is suicide (b is then restored). `koOut[0]` gets the new ko point.
 */
function place(b: number[] | Int8Array, i: number, v: number, koOut: Int32Array): number {
  const o = 3 - v;
  b[i] = v;
  let captured = 0, lastCap = -1;
  for (const y of NB[i]) {
    if (b[y] !== o) continue;
    const g = group(b, y, gbuf);
    if (g.libs === 0) {
      for (let k = 0; k < g.size; k++) b[gbuf[k]] = 0;
      captured += g.size; lastCap = y;
    }
  }
  const me = group(b, i, gbuf2);
  if (me.libs === 0) { b[i] = 0; return -1; }
  koOut[0] = captured === 1 && me.size === 1 && me.libs === 1 ? lastCap : -1;
  return captured;
}

/** A point all of whose neighbours are v and that v can't lose: don't fill it. */
function isEye(b: ArrayLike<number>, i: number, v: number): boolean {
  for (const y of NB[i]) if (b[y] !== v) return false;
  let bad = 0;
  for (const y of DIAG[i]) if (b[y] === 3 - v) bad++;
  return DIAG[i].length < 4 ? bad === 0 : bad <= 1;
}

/** Area score from Black's point of view, komi included. */
export function areaScore(b: ArrayLike<number>): { black: number; white: number } {
  let black = 0, white = KOMI;
  stamp++;
  const region = new Int32Array(NN);
  for (let i = 0; i < NN; i++) {
    if (b[i] === 1) { black++; continue; }
    if (b[i] === 2) { white++; continue; }
    if (mark[i] === stamp) continue;
    let sp = 0, size = 0, touch = 0;
    stack[sp++] = i; mark[i] = stamp;
    while (sp) {
      const x = stack[--sp];
      region[size++] = x;
      for (const y of NB[x]) {
        if (b[y] === 0) { if (mark[y] !== stamp) { mark[y] = stamp; stack[sp++] = y; } }
        else touch |= b[y];
      }
    }
    if (touch === 1) black += size; else if (touch === 2) white += size;
  }
  return { black, white };
}

/* ---------- Rules ---------- */

const ko1 = new Int32Array(1);

export function legal(s: GoState, i: number): boolean {
  if (i === PASS) return true;
  if (s.b[i] || i === s.ko) return false;
  const b = s.b.slice();
  return place(b, i, s.turn + 1, ko1) >= 0;
}

export function moves(s: GoState): number[] {
  if (outcome(s)) return [];
  const out: number[] = [];
  for (let i = 0; i < NN; i++) if (legal(s, i)) out.push(i);
  out.push(PASS);
  return out;
}

export function play(s: GoState, m: number): GoState {
  if (m === PASS) return { ...s, turn: (1 - s.turn) as Side, ko: -1, passes: s.passes + 1, n: s.n + 1 };
  const b = s.b.slice();
  const got = place(b, m, s.turn + 1, ko1);
  const caps: [number, number] = [s.caps[0], s.caps[1]];
  caps[s.turn] += Math.max(0, got);
  return { b, turn: (1 - s.turn) as Side, ko: ko1[0], passes: 0, caps, n: s.n + 1 };
}

export function outcome(s: GoState): Outcome | null {
  if (s.passes < 2 && s.n < MAX_PLIES) return null;
  const { black, white } = areaScore(s.b);
  const fmt = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));
  const limit = s.passes < 2 ? 'Move limit reached. ' : '';
  return { winner: black > white ? 0 : 1, reason: `${limit}Black ${fmt(black)}, White ${fmt(white)} with komi.` };
}

export function evaluate(s: GoState): number {
  const { black, white } = areaScore(s.b);
  return (black - white) * 10;
}

/* ---------- Monte Carlo tree search with RAVE ---------- */

interface Node {
  move: number;
  kids: Node[] | null;
  n: number;
  w: number;
  /** All-moves-as-first statistics for this move from the parent's position. */
  rn: number;
  rw: number;
}

const firstBy = new Int8Array(NN + 1);
const cand = new Int32Array(NN);
const ko2 = new Int32Array(1);

/** A quick random game from (b, turn, ko). Returns 1 if Black wins. Records who first played each point. */
function playout(b: Int8Array, turn: number, ko: number, rnd: () => number): number {
  let passes = 0;
  for (let ply = 0; ply < 160 && passes < 2; ply++) {
    const v = turn + 1;
    let c = 0;
    for (let i = 0; i < NN; i++) if (!b[i] && i !== ko && !isEye(b, i, v)) cand[c++] = i;
    let played = -1;
    while (c > 0) {
      const k = Math.floor(rnd() * c);
      const i = cand[k];
      if (place(b, i, v, ko2) >= 0) { played = i; break; }
      cand[k] = cand[--c];
    }
    if (played < 0) { passes++; ko = -1; }
    else {
      passes = 0; ko = ko2[0];
      if (!firstBy[played]) firstBy[played] = v;
    }
    turn = 1 - turn;
  }
  const sc = areaScore(b);
  return sc.black > sc.white ? 1 : 0;
}

/** Moves worth considering in the tree: legal, not filling our own eye; pass only late. */
function treeMoves(b: ArrayLike<number>, turn: number, ko: number, nStones: number): number[] {
  const out: number[] = [];
  const v = turn + 1;
  for (let i = 0; i < NN; i++) if (!b[i] && i !== ko && !isEye(b, i, v) && fastLegal(b, i, v)) out.push(i);
  if (!out.length || nStones > NN * 0.45) out.push(PASS);
  return out;
}

/** Not suicide: an empty neighbour, a friend with another liberty, or an enemy we capture. */
function fastLegal(b: ArrayLike<number>, i: number, v: number): boolean {
  for (const y of NB[i]) {
    const x = b[y];
    if (x === 0) return true;
    const g = group(b, y, gbuf);
    if (x === v ? g.libs > 1 : g.libs === 1) return true;
  }
  return false;
}

export function mcts(s: GoState, ms: number, rnd: () => number, explore = 0.9): { move: number; winRate: number } {
  const root: Node = { move: -1, kids: null, n: 0, w: 0, rn: 0, rw: 0 };
  const me = s.turn + 1;
  const deadline = Date.now() + ms;
  const path: Node[] = [];
  const b = new Int8Array(NN);
  let iters = 0;
  while ((iters & 63) !== 0 || Date.now() < deadline) {
    iters++;
    for (let i = 0; i < NN; i++) b[i] = s.b[i];
    let turn = s.turn as number, ko = s.ko, passes = s.passes;
    firstBy.fill(0);
    path.length = 0;
    let node = root;
    path.push(node);
    // Walk down by UCT with RAVE.
    while (node.kids && node.kids.length && passes < 2) {
      let best: Node | null = null, bv = -Infinity;
      const ln = Math.log(node.n + 1);
      for (const k of node.kids) {
        const beta = k.rn / (k.n + k.rn + 4 * k.n * k.rn / 900 + 1e-9);
        const q = k.n ? k.w / k.n : 0.5;
        const r = k.rn ? k.rw / k.rn : 0.5;
        const v = (1 - beta) * q + beta * r + explore * Math.sqrt(ln / (k.n + 1)) * 0.3;
        if (v > bv) { bv = v; best = k; }
      }
      node = best!;
      if (node.move === PASS) { passes++; ko = -1; }
      else {
        place(b, node.move, turn + 1, ko2); ko = ko2[0]; passes = 0;
        if (!firstBy[node.move]) firstBy[node.move] = turn + 1;
      }
      turn = 1 - turn;
      path.push(node);
    }
    // Expand once the node has been visited.
    if (!node.kids && passes < 2 && (node.n > 0 || node === root)) {
      let stones = 0;
      for (let i = 0; i < NN; i++) if (b[i]) stones++;
      node.kids = treeMoves(b, turn, ko, stones).map((m) => ({ move: m, kids: null, n: 0, w: 0, rn: 0, rw: 0 }));
    }
    const blackWins = passes >= 2 ? (() => { const sc = areaScore(b); return sc.black > sc.white ? 1 : 0; })() : playout(b, turn, ko, rnd);
    // Back up: each node's win counts for the player who chose its move.
    let mover = s.turn as number;
    for (let k = 1; k < path.length; k++) {
      const nd = path[k];
      const win = (mover === 0 ? blackWins : 1 - blackWins);
      nd.n++; nd.w += win;
      // RAVE for the siblings: moves the same player made first later in the game.
      const parent = path[k - 1];
      if (parent.kids) for (const sib of parent.kids) {
        if (sib.move !== PASS && firstBy[sib.move] === mover + 1) { sib.rn++; sib.rw += win; }
      }
      mover = 1 - mover;
    }
    root.n++;
  }
  const kids = root.kids ?? [];
  let best = kids[0];
  for (const k of kids) if (!best || k.n > best.n) best = k;
  const winRate = best && best.n ? best.w / best.n : 0.5;
  void me;
  return { move: best ? best.move : PASS, winRate };
}

/**
 * The computer's move. Lower levels think for less time and sometimes take
 * a reasonable second choice. Passing is only chosen when the search sees
 * nothing better, and always once the person has passed and we're ahead.
 */
export function choose(s: GoState, level: number, rnd = Math.random): number {
  if (s.passes === 1) {
    const { black, white } = areaScore(s.b);
    if ((s.turn === 0 ? black > white : white > black) && settled(s)) return PASS;
  }
  const ms = [450, 1200, 3000, 6000][level] ?? 1200;
  const { move, winRate } = mcts(s, ms, rnd);
  // Hopeless or won with nothing left to do: pass rather than fill the board.
  if (move !== PASS && winRate > 0.97 && settled(s)) return PASS;
  if (level === 0 && move !== PASS && rnd() < 0.25) {
    const alt = moves(s).filter((m) => m !== PASS && !isEye(s.b, m, s.turn + 1));
    const near = alt.filter((m) => NB[m].some((y) => s.b[y]));
    if (near.length) return near[Math.floor(rnd() * near.length)];
  }
  return move;
}

/** Every empty point is surrounded by one colour: nothing left to fight over. */
function settled(s: GoState): boolean {
  stamp++;
  for (let i = 0; i < NN; i++) {
    if (s.b[i] || mark[i] === stamp) continue;
    let sp = 0, touch = 0;
    stack[sp++] = i; mark[i] = stamp;
    while (sp) {
      const x = stack[--sp];
      for (const y of NB[x]) {
        if (s.b[y] === 0) { if (mark[y] !== stamp) { mark[y] = stamp; stack[sp++] = y; } }
        else touch |= s.b[y];
      }
    }
    if (touch === 3) return false;
  }
  // Groups in atari mean a fight is still on.
  const seen = new Set<number>();
  for (let i = 0; i < NN; i++) {
    if (!s.b[i] || seen.has(i)) continue;
    const g = group(s.b, i, gbuf);
    for (let k = 0; k < g.size; k++) seen.add(gbuf[k]);
    if (g.libs <= 1) return false;
  }
  return true;
}
