/**
 * Mines: a no-guess minefield. Every board opens with a clear patch, and from
 * there every square can be worked out from the numbers. Nothing is luck.
 *
 * Solution per cell: 1 mine, 2 safe. State per cell: 0 covered, 1 flagged,
 * 2 open, 3 a mine that was dug up by mistake.
 */
import type { Deduction, Technique } from '../kit';

export interface MinesData { rows: number; cols: number; start: number }
export interface Mines extends MinesData {
  mine: Uint8Array;
  num: number[];
  nb: number[][];
}

export const FLAG = 1, OPEN = 2, BOOM = 3;
export const MINE = 1, SAFE = 2;

export const TECHNIQUES: Technique[] = [
  { id: 'count', name: 'Counting', tier: 1, summary: 'A number with all its mines flagged has no more: its other covered neighbours are safe. A number with exactly as many covered neighbours as mines left: they are all mines.' },
  { id: 'subset', name: 'Shared neighbours', tier: 2, summary: 'When one number’s covered cells all touch a second number too, the second number’s extra cells hold exactly the difference in their counts.' },
  { id: 'overlap', name: 'Overlap', tier: 3, summary: 'Two numbers that share some covered cells: work out the most and fewest mines the shared part can hold, and the cells outside it are settled.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a covered cell is a mine and follow the easier steps. If some number ends up impossible, the cell is safe (or the other way round).' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

export function neighbours(rows: number, cols: number): number[][] {
  const nb: number[][] = [];
  for (let i = 0; i < rows * cols; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const out: number[] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < rows && cc < cols) out.push(rr * cols + cc);
    }
    nb.push(out);
  }
  return nb;
}

export function load(d: MinesData, sol: ArrayLike<number>): Mines {
  const nb = neighbours(d.rows, d.cols);
  const mine = Uint8Array.from(sol, (x) => (x === MINE ? 1 : 0));
  const num = nb.map((ns) => ns.reduce((a, j) => a + mine[j], 0));
  return { ...d, mine, num, nb };
}

/** Open cell i; open cells with no mines around spread to their neighbours. */
export function dig(p: Mines, v: Uint8Array, i: number): void {
  if (v[i] === OPEN || v[i] === BOOM) return;
  if (p.mine[i]) { v[i] = BOOM; return; }
  const st = [i];
  v[i] = OPEN;
  while (st.length) {
    const a = st.pop()!;
    if (p.num[a]) continue;
    for (const b of p.nb[a]) if (v[b] === 0) { if (p.mine[b]) continue; v[b] = OPEN; st.push(b); }
  }
}

export function startState(p: Mines): Uint8Array<ArrayBuffer> {
  const v = new Uint8Array(p.rows * p.cols);
  dig(p, v, p.start);
  return v;
}

const isMine = (x: number) => x === FLAG || x === BOOM;

interface Con { at: number; cells: number[]; need: number }

/** Every open number as a constraint on its covered neighbours. */
function constraints(p: Mines, v: ArrayLike<number>): Con[] {
  const out: Con[] = [];
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== OPEN || !p.num[i]) continue;
    const cells: number[] = [];
    let known = 0;
    for (const j of p.nb[i]) { if (isMine(v[j])) known++; else if (v[j] === 0) cells.push(j); }
    if (cells.length) out.push({ at: i, cells, need: p.num[i] - known });
  }
  return out;
}

type Step = Deduction;

function tier1(p: Mines, v: ArrayLike<number>): Step | null {
  for (const c of constraints(p, v)) {
    if (c.need === 0) return { technique: 'count', set: c.cells.map((i) => ({ i, v: OPEN })), focus: [c.at, ...c.cells] };
    if (c.need === c.cells.length) return { technique: 'count', set: c.cells.map((i) => ({ i, v: FLAG })), focus: [c.at, ...c.cells] };
  }
  return null;
}

function pairs(p: Mines, v: ArrayLike<number>, general: boolean): Step | null {
  const cs = constraints(p, v);
  for (const a of cs) for (const b of cs) {
    if (a === b) continue;
    const shared = a.cells.filter((x) => b.cells.includes(x));
    if (!shared.length) continue;
    const onlyA = a.cells.filter((x) => !shared.includes(x));
    const onlyB = b.cells.filter((x) => !shared.includes(x));
    if (!general) {
      if (onlyA.length || !onlyB.length) continue;
      const left = b.need - a.need;
      if (left === 0) return { technique: 'subset', set: onlyB.map((i) => ({ i, v: OPEN })), focus: [a.at, b.at, ...b.cells] };
      if (left === onlyB.length) return { technique: 'subset', set: onlyB.map((i) => ({ i, v: FLAG })), focus: [a.at, b.at, ...b.cells] };
      continue;
    }
    if (!onlyA.length || !onlyB.length) continue;
    // Mines in the shared part: at most min(|S|, a.need, b.need), at least a.need - |onlyA|.
    const most = Math.min(shared.length, a.need, b.need);
    const least = Math.max(0, a.need - onlyA.length);
    // b's own cells need at least b.need - most mines.
    if (b.need - most === onlyB.length) return { technique: 'overlap', set: onlyB.map((i) => ({ i, v: FLAG })), focus: [a.at, b.at, ...a.cells, ...b.cells] };
    if (b.need - least === 0) return { technique: 'overlap', set: onlyB.map((i) => ({ i, v: OPEN })), focus: [a.at, b.at, ...a.cells, ...b.cells] };
  }
  return null;
}

const STEPS: [number, (p: Mines, v: ArrayLike<number>) => Step | null][] = [
  [1, tier1],
  [2, (p, v) => pairs(p, v, false)],
  [3, (p, v) => pairs(p, v, true)],
];

export function contradiction(p: Mines, v: ArrayLike<number>): boolean {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== OPEN) continue;
    let m = 0, open = 0;
    for (const j of p.nb[i]) { if (isMine(v[j])) m++; else if (v[j] === 0) open++; }
    if (m > p.num[i] || m + open < p.num[i]) return true;
  }
  return false;
}

/**
 * Apply a step. Imagined steps (inside what-if) can't read hidden numbers, so
 * there an opened cell only counts as "not a mine"; real steps dig.
 */
function apply(p: Mines, v: Uint8Array, s: Step, real: boolean) {
  for (const x of s.set) {
    if (x.v === FLAG) v[x.i] = FLAG;
    else if (real) dig(p, v, x.i);
    else v[x.i] = 4; // known safe, number unknown
  }
}

function propagate(p: Mines, v: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 500; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Step | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit) return true;
    apply(p, v, hit, false);
  }
  return true;
}

function whatIf(p: Mines, v: ArrayLike<number>): Step | null {
  // Only cells next to an open number are worth imagining.
  const front = new Set<number>();
  for (const c of constraints(p, v)) for (const j of c.cells) front.add(j);
  for (const i of front) {
    for (const guess of [FLAG, 4]) {
      const t = Uint8Array.from(v);
      t[i] = guess;
      if (!propagate(p, t, 3)) return { technique: 'what-if', set: [{ i, v: guess === FLAG ? OPEN : FLAG }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: Mines, v: ArrayLike<number>): Deduction[] {
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const w = whatIf(p, v);
  return w ? [w] : [];
}

export function applyStep(p: Mines, v: Uint8Array, d: Deduction) {
  apply(p, v, d, true);
}

export const allOpen = (p: Mines, v: ArrayLike<number>) => {
  for (let i = 0; i < v.length; i++) if (!p.mine[i] && v[i] !== OPEN) return false;
  return true;
};

/** Hardest tier needed to clear the board from its opening, or 0 if it needs a guess. */
export function grade(p: Mines): { tier: number; steps: number } {
  const v = startState(p);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (allOpen(p, v)) return { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    applyStep(p, v, ds[0]);
    steps++;
  }
  return { tier: 0, steps };
}
