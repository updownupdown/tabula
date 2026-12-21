/**
 * Nine Men's Morris. 24 points on three nested squares. Place nine stones
 * each, then move them along the lines; with three left a side may fly.
 * Three in a row (a mill) removes an opposing stone.
 */
import type { Outcome, Side } from '../kit';

export interface MorrisSpec { stones: number; diagonals: boolean; fly: boolean }

export interface MorrisState {
  /** -1 empty, else the side whose stone it is. */
  b: number[];
  hand: [number, number];
  turn: Side;
  /** Plies since the last mill once all stones are placed. */
  quiet: number;
}
export interface MorrisMove { from: number; to: number; take: number }

export function makeMorris(spec: MorrisSpec) {
  const POINTS: [number, number][] = [
    [0, 0], [3, 0], [6, 0], [1, 1], [3, 1], [5, 1], [2, 2], [3, 2], [4, 2],
    [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3], [2, 4], [3, 4], [4, 4],
    [1, 5], [3, 5], [5, 5], [0, 6], [3, 6], [6, 6],
  ];
  const BASE_MILLS: number[][] = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23],
    [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23],
  ];
  const MILLS: number[][] = spec.diagonals ? [...BASE_MILLS, [0, 3, 6], [2, 5, 8], [15, 18, 21], [17, 20, 23]] : BASE_MILLS;
  const ADJ: number[][] = POINTS.map(() => []);
  for (const m of MILLS) for (let k = 0; k < 2; k++) { ADJ[m[k]].push(m[k + 1]); ADJ[m[k + 1]].push(m[k]); }
  const MILLS_AT: number[][][] = POINTS.map((_, p) => MILLS.filter((m) => m.includes(p)));
  
  
  const QUIET_LIMIT = 100;
  
  const initial = (): MorrisState => ({ b: new Array(24).fill(-1), hand: [spec.stones, spec.stones], turn: 0, quiet: 0 });
  const count = (s: MorrisState, side: Side) => s.b.reduce((a, x) => a + (x === side ? 1 : 0), 0);
  const inMill = (b: number[], p: number) => MILLS_AT[p].some((m) => m.every((q) => b[q] === b[p]));
  
  function moves(s: MorrisState): MorrisMove[] {
    if (outcome(s)) return [];
    return rawMoves(s);
  }
  
  function rawMoves(s: MorrisState): MorrisMove[] {
    const me = s.turn, them = 1 - me;
    const steps: { from: number; to: number }[] = [];
    if (s.hand[me] > 0) {
      for (let p = 0; p < 24; p++) if (s.b[p] < 0) steps.push({ from: -1, to: p });
    } else {
      const fly = spec.fly && count(s, me) === 3;
      for (let p = 0; p < 24; p++) {
        if (s.b[p] !== me) continue;
        const dests = fly ? POINTS.map((_, q) => q).filter((q) => s.b[q] < 0) : ADJ[p].filter((q) => s.b[q] < 0);
        for (const q of dests) steps.push({ from: p, to: q });
      }
    }
    const out: MorrisMove[] = [];
    const theirs = s.b.map((x, p) => (x === them ? p : -1)).filter((p) => p >= 0);
    for (const st of steps) {
      const b = s.b.slice();
      if (st.from >= 0) b[st.from] = -1;
      b[st.to] = me;
      if (!inMill(b, st.to)) { out.push({ ...st, take: -1 }); continue; }
      // A stone in a mill is safe unless every one of theirs is.
      const loose = theirs.filter((p) => !inMill(b, p));
      const takeable = loose.length ? loose : theirs;
      if (!takeable.length) out.push({ ...st, take: -1 });
      for (const t of takeable) out.push({ ...st, take: t });
    }
    return out;
  }
  
  function play(s: MorrisState, m: MorrisMove): MorrisState {
    const b = s.b.slice();
    const hand: [number, number] = [s.hand[0], s.hand[1]];
    if (m.from >= 0) b[m.from] = -1; else hand[s.turn]--;
    b[m.to] = s.turn;
    if (m.take >= 0) b[m.take] = -1;
    const placing = hand[0] + hand[1] > 0;
    return { b, hand, turn: (1 - s.turn) as Side, quiet: placing || m.take >= 0 ? 0 : s.quiet + 1 };
  }
  
  function outcome(s: MorrisState): Outcome | null {
    for (const side of [0, 1] as Side[]) {
      if (count(s, side) + s.hand[side] < 3) return { winner: (1 - side) as Side, reason: `${side === 0 ? 'White' : 'Black'} is down to two stones.` };
    }
    // A full board is a draw, checked first: on a full board nobody can move.
    if (s.b.every((x) => x >= 0)) return { winner: -1, reason: 'The board filled up.' };
    if (!rawMoves(s).length) return { winner: (1 - s.turn) as Side, reason: `${s.turn === 0 ? 'White' : 'Black'} is blocked in and can’t move.` };
    if (s.quiet >= QUIET_LIMIT) return { winner: -1, reason: 'Fifty moves each without a mill.' };
    return null;
  }
  
  /** Two of mine and an empty third on a line: a mill waiting to happen. */
  function threats(b: number[], side: number) {
    let n = 0;
    for (const m of MILLS) {
      let mine = 0, empty = 0;
      for (const p of m) { if (b[p] === side) mine++; else if (b[p] < 0) empty++; }
      if (mine === 2 && empty === 1) n++;
    }
    return n;
  }
  function mobility(b: number[], side: number) {
    let n = 0;
    for (let p = 0; p < 24; p++) if (b[p] === side) for (const q of ADJ[p]) if (b[q] < 0) n++;
    return n;
  }
  
  function evaluate(s: MorrisState): number {
    const m0 = count(s, 0) + s.hand[0], m1 = count(s, 1) + s.hand[1];
    let v = (m0 - m1) * 120;
    v += (threats(s.b, 0) - threats(s.b, 1)) * 18;
    if (s.hand[0] + s.hand[1] === 0) v += (mobility(s.b, 0) - mobility(s.b, 1)) * 5;
    else v += (mobility(s.b, 0) - mobility(s.b, 1)) * 2;
    return v;
  }
  
  /** Mills first, then blocks, so the search cuts early. */
  function order(s: MorrisState, ms: MorrisMove[]): MorrisMove[] {
    const them = 1 - s.turn;
    const score = (m: MorrisMove) => {
      let v = m.take >= 0 ? 100 : 0;
      // Blocking: the destination completes a line of two of theirs.
      for (const mill of MILLS_AT[m.to]) if (mill.filter((p) => s.b[p] === them).length === 2) v += 20;
      return v;
    };
    return ms.map((m) => ({ m, v: score(m) })).sort((a, b) => b.v - a.v).map((x) => x.m);
  }
  return { POINTS, MILLS, ADJ, fly: spec.fly, initial, count, moves, play, outcome, evaluate, order };
}
export type Morris = ReturnType<typeof makeMorris>;
