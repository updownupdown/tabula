/**
 * Yin and Yang: colour every cell black or white. All the black cells form
 * one connected group, and so do all the white cells. No 2×2 square is all
 * one colour. Some cells start coloured.
 *
 * Cell values: 0 unknown, 1 black, 2 white.
 */
import type { Deduction, Technique } from '../kit';

export interface YinYangData { size: number; givens: number[] }
export interface YinYang extends YinYangData {
  nbrs: number[][];
  /** Top-left corners of every 2×2 square, as its four cells. */
  squares: number[][];
  /** The edge cells in order round the border. */
  ring: number[];
}

export const BLACK = 1, WHITE = 2;
const other = (x: number) => (x === BLACK ? WHITE : BLACK);

export function load(d: YinYangData): YinYang {
  const N = d.size;
  const nbrs = Array.from({ length: N * N }, (_, i) => {
    const r = Math.floor(i / N), c = i % N, out: number[] = [];
    if (r > 0) out.push(i - N);
    if (r + 1 < N) out.push(i + N);
    if (c > 0) out.push(i - 1);
    if (c + 1 < N) out.push(i + 1);
    return out;
  });
  const squares: number[][] = [];
  for (let r = 0; r + 1 < N; r++) for (let c = 0; c + 1 < N; c++) { const i = r * N + c; squares.push([i, i + 1, i + N, i + N + 1]); }
  const ring: number[] = [];
  for (let c = 0; c < N; c++) ring.push(c);
  for (let r = 1; r < N; r++) ring.push(r * N + N - 1);
  for (let c = N - 2; c >= 0; c--) ring.push((N - 1) * N + c);
  for (let r = N - 2; r >= 1; r--) ring.push(r * N);
  return { ...d, nbrs, squares, ring };
}

export const TECHNIQUES: Technique[] = [
  { id: 'no-square', name: 'No square', tier: 1, summary: 'Three cells of a 2×2 square share a colour, so the fourth must be the other one.' },
  { id: 'walled-in', name: 'Walled in', tier: 1, summary: 'A cell is surrounded by the other colour. If it took its own colour it would be cut off, so it matches its neighbours.' },
  { id: 'only-link', name: 'Only link', tier: 2, summary: 'This cell is the only way left to join two parts of one colour, so it must be that colour.' },
  { id: 'border', name: 'Round the border', tier: 3, summary: 'Going round the edge, the colour can change at most twice. Any more and one colour would be split in two.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a colour here and follow the easier steps. If that breaks a rule, it’s the other colour.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

/** Can every cell of colour x reach every other through cells that are x or unknown? */
function joinable(p: YinYang, v: ArrayLike<number>, x: number): boolean {
  const start = Array.prototype.findIndex.call(v, (y: number) => y === x);
  if (start < 0) return true;
  const seen = new Uint8Array(v.length), stack = [start];
  seen[start] = 1;
  while (stack.length) {
    const i = stack.pop()!;
    for (const j of p.nbrs[i]) if (!seen[j] && v[j] !== other(x)) { seen[j] = 1; stack.push(j); }
  }
  for (let i = 0; i < v.length; i++) if (v[i] === x && !seen[i]) return false;
  return true;
}

function ringChanges(p: YinYang, v: ArrayLike<number>) {
  const known = p.ring.map((k) => v[k]).filter((x) => x);
  let n = 0;
  for (let k = 0; k < known.length; k++) if (known[k] !== known[(k + 1) % known.length]) n++;
  return n;
}

export function contradiction(p: YinYang, v: ArrayLike<number>): boolean {
  for (const sq of p.squares) { const a = v[sq[0]]; if (a && sq.every((k) => v[k] === a)) return true; }
  if (!joinable(p, v, BLACK) || !joinable(p, v, WHITE)) return true;
  return ringChanges(p, v) > 2;
}

/** The colour must be x, or the rule given by bad breaks. */
function forced(v: ArrayLike<number>, i: number, bad: (t: Uint8Array) => boolean): number {
  for (const x of [BLACK, WHITE]) {
    const t = Uint8Array.from(v);
    t[i] = x;
    if (bad(t)) return other(x);
  }
  return 0;
}

function noSquare(p: YinYang, v: ArrayLike<number>): Deduction | null {
  for (const sq of p.squares) {
    const open = sq.filter((k) => !v[k]);
    if (open.length !== 1) continue;
    const known = sq.filter((k) => v[k]);
    if (known.every((k) => v[k] === v[known[0]])) return { technique: 'no-square', set: [{ i: open[0], v: other(v[known[0]]) }], focus: sq };
  }
  return null;
}

function walledIn(p: YinYang, v: ArrayLike<number>): Deduction | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i]) continue;
    const ns = p.nbrs[i];
    if (!ns.every((j) => v[j]) || !ns.every((j) => v[j] === v[ns[0]])) continue;
    const x = other(v[ns[0]]);
    // Only cut off if some other cell already has colour x.
    if (Array.prototype.some.call(v, (y: number, k: number) => k !== i && y === x)) return { technique: 'walled-in', set: [{ i, v: v[ns[0]] }], focus: [i, ...ns] };
  }
  return null;
}

function onlyLink(p: YinYang, v: ArrayLike<number>): Deduction | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i]) continue;
    const x = forced(v, i, (t) => !joinable(p, t, BLACK) || !joinable(p, t, WHITE));
    if (x) return { technique: 'only-link', set: [{ i, v: x }], focus: [i] };
  }
  return null;
}

function border(p: YinYang, v: ArrayLike<number>): Deduction | null {
  for (const i of p.ring) {
    if (v[i]) continue;
    const x = forced(v, i, (t) => ringChanges(p, t) > 2);
    if (x) return { technique: 'border', set: [{ i, v: x }], focus: p.ring };
  }
  return null;
}

const STEPS: [number, (p: YinYang, v: ArrayLike<number>) => Deduction | null][] = [[1, noSquare], [1, walledIn], [2, onlyLink], [3, border]];

function propagate(p: YinYang, v: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 1000; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Deduction | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return true;
}

function whatIf(p: YinYang, v: ArrayLike<number>): Deduction | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i]) continue;
    for (const x of [BLACK, WHITE]) {
      const t = Uint8Array.from(v);
      t[i] = x;
      if (!propagate(p, t, 3)) return { technique: 'what-if', set: [{ i, v: other(x) }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: YinYang, v: ArrayLike<number>): Deduction[] {
  if (contradiction(p, v)) return [];
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const w = whatIf(p, v);
  return w ? [w] : [];
}

export function isSolved(p: YinYang, v: ArrayLike<number>): boolean {
  return Array.prototype.every.call(v, (x: number) => x > 0) && !contradiction(p, v);
}

export function grade(p: YinYang): { tier: number; steps: number } {
  const v = Uint8Array.from(p.givens);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 400; guard++) {
    if (!v.includes(0)) return isSolved(p, v) ? { tier, steps } : { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function countSolutions(p: YinYang, limit = 2): number {
  let found = 0;
  const rec = (v: Uint8Array) => {
    if (found >= limit) return;
    if (!propagate(p, v, 1)) return;
    const i = v.indexOf(0);
    if (i < 0) { if (isSolved(p, v)) found++; return; }
    for (const x of [BLACK, WHITE]) {
      const t = v.slice();
      t[i] = x;
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(Uint8Array.from(p.givens));
  return found;
}
