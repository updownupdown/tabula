/**
 * Backgammon, one game to the finish (no doubling cube, no gammons).
 *
 * Points 0-23. Side 0 moves from 23 down to 0 and bears off from 0-5; side 1
 * moves from 0 up to 23 and bears off from 18-23. b[i] > 0 counts side 0's
 * checkers on point i, b[i] < 0 side 1's. A whole turn is one move: the list
 * of single steps that uses the dice. BAR and HOME stand for the bar and for
 * bearing off.
 */
import type { Outcome, Side } from '../kit';

export const BAR = -1, HOME = 99;
export interface BGState { b: number[]; bar: [number, number]; off: [number, number]; side: Side; dice: number[] | null; n: number }
export type Step = { f: number; t: number; d: number };
export type BGMove = { roll: [number, number] } | { steps: Step[] };

export function initial(): BGState {
  const b = new Array(24).fill(0);
  b[23] = 2; b[12] = 5; b[7] = 3; b[5] = 5;
  b[0] = -2; b[11] = -5; b[16] = -3; b[18] = -5;
  return { b, bar: [0, 0], off: [0, 0], side: 0, dice: null, n: 0 };
}
export const turn = (s: BGState): Side => s.side;

export function outcome(s: BGState): Outcome | null {
  if (s.off[0] === 15) return { winner: 0, reason: 'All fifteen borne off.' };
  if (s.off[1] === 15) return { winner: 1, reason: 'All fifteen borne off.' };
  return null;
}

const ROLLS: { m: BGMove; p: number }[] = [];
for (let a = 1; a <= 6; a++) for (let c = a; c <= 6; c++) ROLLS.push({ m: { roll: [c, a] }, p: a === c ? 1 / 36 : 2 / 36 });
export function chance(s: BGState) { return s.dice === null && !outcome(s) ? ROLLS : null; }

const mine = (b: number[], i: number, side: Side) => (side === 0 ? b[i] > 0 : b[i] < 0);
const count = (b: number[], i: number, side: Side) => (side === 0 ? Math.max(0, b[i]) : Math.max(0, -b[i]));
const theirs = (b: number[], i: number, side: Side) => (side === 0 ? -Math.min(0, b[i]) : Math.max(0, b[i]));
/** Distance from bearing off: 1 on the last point. */
export const pipOf = (i: number, side: Side) => (side === 0 ? i + 1 : 24 - i);

interface Pos { b: number[]; bar: [number, number]; off: [number, number] }

function allHome(p: Pos, side: Side) {
  if (p.bar[side]) return false;
  for (let i = 0; i < 24; i++) if (mine(p.b, i, side) && pipOf(i, side) > 6) return false;
  return true;
}

/** Every single step one die allows. */
function steps(p: Pos, side: Side, d: number): Step[] {
  const out: Step[] = [];
  const dir = side === 0 ? -1 : 1;
  const open = (t: number) => theirs(p.b, t, side) < 2;
  if (p.bar[side]) {
    const t = side === 0 ? 24 - d : d - 1;
    if (open(t)) out.push({ f: BAR, t, d });
    return out;
  }
  const home = allHome(p, side);
  for (let f = 0; f < 24; f++) {
    if (!mine(p.b, f, side)) continue;
    const t = f + dir * d;
    if (t >= 0 && t < 24) { if (open(t)) out.push({ f, t, d }); continue; }
    if (!home) continue;
    const pip = pipOf(f, side);
    if (pip === d) { out.push({ f, t: HOME, d }); continue; }
    // A bigger die bears off from the highest point when nothing sits further back.
    let higher = false;
    for (let g = 0; g < 24; g++) if (mine(p.b, g, side) && pipOf(g, side) > pip) higher = true;
    if (!higher) out.push({ f, t: HOME, d });
  }
  return out;
}

function apply(p: Pos, side: Side, st: Step): Pos {
  const b = p.b.slice(), bar: [number, number] = [p.bar[0], p.bar[1]], off: [number, number] = [p.off[0], p.off[1]];
  const sg = side === 0 ? 1 : -1;
  if (st.f === BAR) bar[side]--; else b[st.f] -= sg;
  if (st.t === HOME) off[side]++;
  else {
    if (theirs(b, st.t, side) === 1) { b[st.t] = 0; bar[1 - side]++; }
    b[st.t] += sg;
  }
  return { b, bar, off };
}

const keyOf = (p: Pos) => `${p.b.join(',')}|${p.bar.join(',')}|${p.off.join(',')}`;

/** Every full sequence of steps that uses as much of the roll as the rules demand. */
export function sequences(s: BGState): Step[][] {
  if (!s.dice) return [];
  const side = s.side;
  const dice = s.dice;
  const orders = dice.length === 2 && dice[0] !== dice[1] ? [dice, [dice[1], dice[0]]] : [dice];
  let best = 0;
  const found: Step[][] = [];
  const rec = (p: Pos, left: number[], path: Step[]) => {
    if (path.length > best) { best = path.length; found.length = 0; }
    if (path.length === best && path.length) found.push(path);
    if (!left.length) return;
    for (const st of steps(p, side, left[0])) rec(apply(p, side, st), left.slice(1), [...path, st]);
  };
  for (const o of orders) rec({ b: s.b, bar: s.bar, off: s.off }, o, []);
  if (!found.length) return [[]];
  // Using only one die of two: it must be the larger one if that can be played.
  if (best === 1 && dice.length === 2 && dice[0] !== dice[1]) {
    const big = Math.max(...dice);
    if (found.some((q) => q[0].d === big)) return found.filter((q) => q[0].d === big);
  }
  return found;
}

export function after(s: BGState, st: Step[]): Pos {
  let p: Pos = { b: s.b, bar: s.bar, off: s.off };
  for (const x of st) p = apply(p, s.side, x);
  return p;
}

export function moves(s: BGState): BGMove[] {
  if (outcome(s)) return [];
  if (s.dice === null) return ROLLS.map((r) => r.m);
  const seen = new Set<string>(), out: BGMove[] = [];
  for (const q of sequences(s)) {
    const k = keyOf(after(s, q));
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ steps: q });
  }
  return out;
}

export function play(s: BGState, m: BGMove): BGState {
  if ('roll' in m) {
    const [a, c] = m.roll;
    return { ...s, dice: a === c ? [a, a, a, a] : [a, c], n: s.n + 1 };
  }
  const p = after(s, m.steps);
  return { ...p, side: (1 - s.side) as Side, dice: null, n: s.n + 1 };
}

export const resultKey = (s: BGState, st: Step[]) => keyOf(after(s, st));

export function pips(p: Pos, side: Side) {
  let n = p.bar[side] * 25;
  for (let i = 0; i < 24; i++) n += count(p.b, i, side) * pipOf(i, side);
  return n;
}

/** Side 0's view: the race, plus safety and blocking. */
export function evaluate(s: BGState): number {
  let v = (pips(s, 1) - pips(s, 0)) * 1.0 + (s.off[0] - s.off[1]) * 2;
  // Contact: is anyone still behind the other's checkers?
  let back0 = -1, back1 = 24;
  for (let i = 0; i < 24; i++) { if (s.b[i] > 0) back0 = Math.max(back0, i); if (s.b[i] < 0) back1 = Math.min(back1, i); }
  const contact = s.bar[0] || s.bar[1] || back0 > back1;
  if (contact) {
    for (const side of [0, 1] as Side[]) {
      const sg = side === 0 ? 1 : -1;
      let prime = 0, run = 0;
      for (let k = 0; k < 24; k++) {
        const i = side === 0 ? k : 23 - k;
        const c = count(s.b, i, side);
        if (c >= 2) {
          run++; prime = Math.max(prime, run);
          v += sg * (pipOf(i, side) <= 6 ? 3 : 1.5);
        } else run = 0;
        if (c === 1) {
          // A lone checker the other side could hit.
          let shots = 0;
          for (let j = 0; j < 24; j++) {
            if (!mine(s.b, j, (1 - side) as Side)) continue;
            const dist = side === 0 ? i - j : j - i;
            if (dist >= 1 && dist <= 11) shots++;
          }
          if (s.bar[1 - side]) shots++;
          if (shots) v -= sg * (2 + (25 - pipOf(i, side)) * 0.25) * Math.min(3, shots) * 0.6;
        }
      }
      v += sg * prime * prime * 0.8;
      v -= sg * s.bar[side] * 6;
    }
  }
  return v;
}

export function order(s: BGState, ms: BGMove[]): BGMove[] {
  if (s.dice === null) return ms;
  const sign = s.side === 0 ? 1 : -1;
  const sc = new Map(ms.map((m) => [m, evaluate(play(s, m)) * sign]));
  return ms.slice().sort((a, b) => sc.get(b)! - sc.get(a)!);
}

/** Only the most promising turns are worth searching deeply. */
export function candidates(s: BGState): BGMove[] {
  const ms = order(s, moves(s));
  return s.dice === null ? ms : ms.slice(0, 8);
}

export const same = (a: BGMove, b: BGMove) => JSON.stringify(a) === JSON.stringify(b);
