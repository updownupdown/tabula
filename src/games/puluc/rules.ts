/**
 * Puluc, the war game of the Maya highlands of Guatemala.
 *
 * Each side has five warriors. They enter from their own end of a row of
 * nine spaces and march towards the other end. Four corn kernels, marked on
 * one side, are thrown: 1-4 marked faces move that many spaces, none marked
 * moves five. A throw of 4 or 5 earns another throw.
 *
 * A warrior that lands on enemies takes them prisoner: it climbs on top of
 * them and carries them along, and the stack belongs to whoever is on top.
 * Landing on your own stack joins it. A stack that reaches the far end
 * frees the owner's warriors (they go home to enter again) and kills the
 * prisoners. A side with no warrior at home and no stack of its own has lost.
 */
import type { Outcome, Side } from '../kit';

export const SPACES = 9, PIECES = 5;

export interface PulucState {
  /** Stacks on spaces 1..9 (index 0 unused), bottom to top; empty array when none. */
  st: Side[][];
  /** Warriors waiting at each side's home. */
  home: [number, number];
  /** Warriors killed. */
  dead: [number, number];
  side: Side;
  roll: number | null;
  n: number;
}
export type PulucMove = { roll: number } | { from: number } | { pass: true };

/** Four kernels: marked faces 0..4 with chances 1, 4, 6, 4, 1 out of 16; 0 marked counts 5. */
export const ODDS: { roll: number; p: number }[] = [
  { roll: 5, p: 1 / 16 }, { roll: 1, p: 4 / 16 }, { roll: 2, p: 6 / 16 }, { roll: 3, p: 4 / 16 }, { roll: 4, p: 1 / 16 },
];

export const initial = (): PulucState => ({ st: Array.from({ length: SPACES + 1 }, () => []), home: [PIECES, PIECES], dead: [0, 0], side: 0, roll: null, n: 0 });
export const turn = (s: PulucState): Side => s.side;
const owner = (stack: Side[]): Side | -1 => (stack.length ? stack[stack.length - 1] : -1);
/** One step forward for a side: side 0 marches up the spaces, side 1 down. */
const dir = (side: Side) => (side === 0 ? 1 : -1);
const entry = (side: Side, roll: number) => (side === 0 ? roll : SPACES + 1 - roll);

function alive(s: PulucState, side: Side): { home: number; controls: number } {
  let controls = 0;
  for (let i = 1; i <= SPACES; i++) if (owner(s.st[i]) === side) controls++;
  return { home: s.home[side], controls };
}

export function outcome(s: PulucState): Outcome | null {
  for (const side of [0, 1] as Side[]) {
    const a = alive(s, side);
    if (!a.home && !a.controls) return { winner: (1 - side) as Side, reason: side === 0 ? 'Your warriors are all taken.' : 'All their warriors are taken.' };
  }
  if (s.n > 600) return { winner: -1, reason: 'The war drags on: a draw.' };
  return null;
}

export function chance(s: PulucState) {
  if (s.roll !== null || outcome(s)) return null;
  return ODDS.map(({ roll, p }) => ({ m: { roll } as PulucMove, p }));
}

export function moves(s: PulucState): PulucMove[] {
  if (outcome(s)) return [];
  if (s.roll === null) return ODDS.map(({ roll }) => ({ roll }));
  const out: PulucMove[] = [];
  if (s.home[s.side] > 0) out.push({ from: 0 });
  for (let i = 1; i <= SPACES; i++) if (owner(s.st[i]) === s.side) out.push({ from: i });
  return out.length ? out : [{ pass: true }];
}

/** Where a move ends: a space 1..9, or -1 for the far end. */
export function target(s: PulucState, from: number): number {
  const side = s.side, r = s.roll ?? 0;
  const to = from === 0 ? entry(side, r) : from + dir(side) * r;
  return to < 1 || to > SPACES ? -1 : to;
}

export function play(s: PulucState, m: PulucMove): PulucState {
  if ('roll' in m) return { ...s, roll: m.roll, n: s.n + 1 };
  const other = (1 - s.side) as Side;
  const again = s.roll === 4 || s.roll === 5;
  const next = (st: PulucState): PulucState => ({ ...st, side: again ? s.side : other, roll: null, n: s.n + 1 });
  if ('pass' in m) return next(s);
  const st = s.st.map((x) => x.slice());
  const home: [number, number] = [s.home[0], s.home[1]];
  const dead: [number, number] = [s.dead[0], s.dead[1]];
  let moving: Side[];
  if (m.from === 0) { home[s.side]--; moving = [s.side]; }
  else { moving = st[m.from]; st[m.from] = []; }
  const to = target(s, m.from);
  if (to < 0) {
    // Reached the far end: our own warriors go home, prisoners die.
    for (const x of moving) { if (x === s.side) home[x]++; else dead[x]++; }
  } else {
    st[to] = [...st[to], ...moving];
  }
  return next({ ...s, st, home, dead });
}

export const captures = (s: PulucState, m: PulucMove) => {
  if (!('from' in m)) return false;
  const to = target(s, m.from);
  return to > 0 && owner(s.st[to]) === 1 - s.side;
};

/** Chance of throwing exactly 1..5. */
const P_ROLL = [0, 4 / 16, 6 / 16, 4 / 16, 1 / 16, 1 / 16];

/**
 * Side 0's view: warriors alive and free count most, prisoners held next, then
 * progress. A stack loses part of its value by the chance that an enemy lands
 * on it next turn: enemy stacks coming towards it, and enemy warriors entering
 * from their home end.
 */
export function evaluate(s: PulucState): number {
  let v = 0;
  for (const side of [0, 1] as Side[]) {
    const sign = side === 0 ? 1 : -1;
    v += sign * s.home[side] * 30;
    v -= sign * s.dead[side] * 60;
  }
  for (let i = 1; i <= SPACES; i++) {
    const stack = s.st[i];
    const o = owner(stack);
    if (o < 0) continue;
    const sign = o === 0 ? 1 : -1;
    const prog = o === 0 ? i : SPACES + 1 - i;
    const mine = stack.filter((x) => x === o).length, prisoners = stack.length - mine;
    const worth = mine * (30 + prog * 2) + prisoners * (25 + prog * 3);
    v += sign * worth;
    // Enemies march the other way, so the danger is ahead of this stack.
    const foe = (1 - o) as Side;
    let p = 0;
    for (let k = 1; k <= 5; k++) {
      const j = i + dir(o as Side) * k;
      if (j >= 1 && j <= SPACES && owner(s.st[j]) === foe) p += P_ROLL[k];
    }
    if (s.home[foe] > 0) { const k = foe === 0 ? i : SPACES + 1 - i; if (k <= 5) p += P_ROLL[k]; }
    // Whose turn it is matters: the side to move strikes first.
    v -= sign * worth * Math.min(0.9, p) * (s.side === foe ? 0.8 : 0.35);
  }
  return v;
}

export function order(s: PulucState, ms: PulucMove[]): PulucMove[] {
  const score = (m: PulucMove) => (captures(s, m) ? 20 : 0) + ('from' in m && target(s, m.from) < 0 ? 10 : 0);
  return ms.slice().sort((a, b) => score(b) - score(a));
}

export const same = (a: PulucMove, b: PulucMove) => JSON.stringify(a) === JSON.stringify(b);
