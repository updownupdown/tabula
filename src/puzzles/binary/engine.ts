/**
 * Binary: fill the grid with 0s and 1s. Each row and column has as many 0s as
 * 1s, never three of the same side by side, and no two rows (or two columns)
 * are the same.
 *
 * Cell values: 0 empty, 1 means "0", 2 means "1".
 */
import type { Deduction, Technique } from '../kit';

export interface BinaryData { size: number; givens: number[] }
export interface Binary extends BinaryData { lines: number[][] }

export const TECHNIQUES: Technique[] = [
  { id: 'no-three', name: 'No three', tier: 1, summary: 'Two of the same side by side, or with a gap between them, means the cells at either end (or in the gap) must be the other digit.' },
  { id: 'half', name: 'Half and half', tier: 1, summary: 'A row or column that already has half its cells as one digit takes the other digit everywhere else.' },
  { id: 'squeeze', name: 'Squeeze', tier: 2, summary: 'When a line needs just one more of a digit, putting it in some spots would force three of the other digit in a row. Those spots get the other digit.' },
  { id: 'no-twins', name: 'No twins', tier: 3, summary: 'A line that is two cells from finishing can’t end up the same as a line that’s already complete, so its last two cells go the other way round.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a digit in a cell and follow the easier steps. If that breaks a rule, the cell is the other digit.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

export function load(d: BinaryData): Binary {
  const N = d.size;
  const lines: number[][] = [];
  for (let r = 0; r < N; r++) lines.push(Array.from({ length: N }, (_, c) => r * N + c));
  for (let c = 0; c < N; c++) lines.push(Array.from({ length: N }, (_, r) => r * N + c));
  return { ...d, lines };
}

type Step = Deduction;
const other = (x: number) => 3 - x;

function noThree(p: Binary, v: ArrayLike<number>): Step | null {
  for (const L of p.lines) {
    for (let k = 0; k + 2 < L.length; k++) {
      const [a, b, c] = [v[L[k]], v[L[k + 1]], v[L[k + 2]]];
      if (a && a === b && !c) return { technique: 'no-three', set: [{ i: L[k + 2], v: other(a) }], focus: [L[k], L[k + 1], L[k + 2]] };
      if (b && b === c && !a) return { technique: 'no-three', set: [{ i: L[k], v: other(b) }], focus: [L[k], L[k + 1], L[k + 2]] };
      if (a && a === c && !b) return { technique: 'no-three', set: [{ i: L[k + 1], v: other(a) }], focus: [L[k], L[k + 1], L[k + 2]] };
    }
  }
  return null;
}

function half(p: Binary, v: ArrayLike<number>): Step | null {
  const H = p.size / 2;
  for (const L of p.lines) {
    for (const x of [1, 2]) {
      const n = L.filter((i) => v[i] === x).length;
      const open = L.filter((i) => !v[i]);
      if (n === H && open.length) return { technique: 'half', set: open.map((i) => ({ i, v: other(x) })), focus: L };
    }
  }
  return null;
}

/** Would this line (with values t) break no-three? */
const triple = (L: number[], t: ArrayLike<number>) => {
  for (let k = 0; k + 2 < L.length; k++) { const a = t[L[k]]; if (a && a === t[L[k + 1]] && a === t[L[k + 2]]) return true; }
  return false;
};

function squeeze(p: Binary, v: ArrayLike<number>): Step | null {
  const H = p.size / 2;
  for (const L of p.lines) {
    const open = L.filter((i) => !v[i]);
    if (open.length < 3) continue;
    for (const x of [1, 2]) {
      const need = H - L.filter((i) => v[i] === x).length;
      if (need !== 1) continue;
      // Put x at spot s; every other open cell gets the other digit. If that makes three in a row, s can't hold x.
      for (const s of open) {
        const t = Array.from(v);
        for (const o of open) t[o] = o === s ? x : other(x);
        if (triple(L, t)) return { technique: 'squeeze', set: [{ i: s, v: other(x) }], focus: L };
      }
    }
  }
  return null;
}

function noTwins(p: Binary, v: ArrayLike<number>): Step | null {
  const N = p.size;
  for (const group of [p.lines.slice(0, N), p.lines.slice(N)]) {
    for (const L of group) {
      const open = L.filter((i) => !v[i]);
      if (open.length !== 2) continue;
      for (const F of group) {
        if (F === L || F.some((i) => !v[i])) continue;
        // Same as F everywhere L is filled?
        if (!L.every((i, k) => !v[i] || v[i] === v[F[k]])) continue;
        const k0 = L.indexOf(open[0]), k1 = L.indexOf(open[1]);
        if (v[F[k0]] === v[F[k1]]) continue;
        return { technique: 'no-twins', set: [{ i: open[0], v: other(v[F[k0]]) }, { i: open[1], v: other(v[F[k1]]) }], focus: [...L, ...F] };
      }
    }
  }
  return null;
}

const STEPS: [number, (p: Binary, v: ArrayLike<number>) => Step | null][] = [[1, noThree], [1, half], [2, squeeze], [3, noTwins]];

export function contradiction(p: Binary, v: ArrayLike<number>): boolean {
  const H = p.size / 2, N = p.size;
  for (const L of p.lines) {
    if (triple(L, v)) return true;
    for (const x of [1, 2]) if (L.filter((i) => v[i] === x).length > H) return true;
  }
  for (const group of [p.lines.slice(0, N), p.lines.slice(N)]) {
    const full = group.filter((L) => L.every((i) => v[i])).map((L) => L.map((i) => v[i]).join(''));
    if (new Set(full).size !== full.length) return true;
  }
  return false;
}

function propagate(p: Binary, v: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 1000; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Step | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return true;
}

function whatIf(p: Binary, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i]) continue;
    for (const x of [1, 2]) {
      const t = Uint8Array.from(v);
      t[i] = x;
      if (!propagate(p, t, 3)) return { technique: 'what-if', set: [{ i, v: other(x) }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: Binary, v: ArrayLike<number>): Deduction[] {
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const w = whatIf(p, v);
  return w ? [w] : [];
}

export function grade(p: Binary): { tier: number; steps: number } {
  const v = Uint8Array.from(p.givens);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 1000; guard++) {
    if (!v.includes(0)) return contradiction(p, v) ? { tier: 0, steps } : { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const s of ds[0].set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function countSolutions(p: Binary, limit = 2, givens = p.givens): number {
  let found = 0;
  const rec = (v: Uint8Array) => {
    if (found >= limit) return;
    if (!propagate(p, v, 1)) return;
    const i = v.indexOf(0);
    if (i < 0) { found++; return; }
    for (const x of [1, 2]) { const t = Uint8Array.from(v); t[i] = x; rec(t); if (found >= limit) return; }
  };
  rec(Uint8Array.from(givens));
  return found;
}
