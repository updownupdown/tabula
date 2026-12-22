/**
 * Shade: black out cells so that no number repeats in any row or column
 * among the cells left white. Shaded cells never touch side by side, and the
 * white cells stay in one connected piece.
 *
 * Cell values while solving: 0 unknown, 1 shaded, 2 kept white.
 */
import type { Deduction, Technique } from '../kit';

export interface ShadeData { size: number; n: number[] }
export interface Shade extends ShadeData { nb: number[][]; peers: number[][] }

export const SHADED = 1, KEPT = 2;

export const TECHNIQUES: Technique[] = [
  { id: 'beside-shade', name: 'Beside a dark cell', tier: 1, summary: 'Switched-off cells never touch side by side, so every cell next to one stays lit.' },
  { id: 'repeat', name: 'Repeat of a lit number', tier: 1, summary: 'Once a number is kept lit, the same number elsewhere in its row or column has to be switched off.' },
  { id: 'unique', name: 'Nothing to clash with', tier: 1, summary: 'A number that appears only once in its row and in its column never needs switching off.' },
  { id: 'sandwich', name: 'Sandwich', tier: 2, summary: 'In a pattern like 3 5 3, one of the 3s must go, and they can’t both be switched off… so the middle cell is safe either way. Two equal neighbours side by side work the same way: one of them is switched off, so every other copy in that line stays lit.' },
  { id: 'stay-connected', name: 'Stay connected', tier: 3, summary: 'Switching off a cell here would cut the lit cells into two pieces, so it must stay lit.' },
  { id: 'short-chain', name: 'Short chain', tier: 4, summary: 'Switching off a cell (or keeping it lit) would break a rule within two easy steps, so it goes the other way. A short chain you can follow in your head.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine switching off a cell and follow the easier steps. If that breaks a rule, the cell stays lit (or the other way round).' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

export function load(d: ShadeData): Shade {
  const N = d.size;
  const nb: number[][] = [], peers: number[][] = [];
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), c = i % N;
    nb.push([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => a * N + b));
    const pe: number[] = [];
    for (let k = 0; k < N; k++) { if (k !== c) pe.push(r * N + k); if (k !== r) pe.push(k * N + c); }
    peers.push(pe);
  }
  return { ...d, nb, peers };
}

type Step = { technique: string; set: { i: number; v: number }[]; focus: number[] };

/** Is every non-shaded cell connected, treating `extra` as shaded too? */
function connected(p: Shade, v: ArrayLike<number>, extra = -1): boolean {
  const N2 = p.size * p.size;
  let start = -1, total = 0;
  for (let i = 0; i < N2; i++) if (v[i] !== SHADED && i !== extra) { total++; if (start < 0) start = i; }
  if (start < 0) return true;
  const seen = new Uint8Array(N2);
  const st = [start];
  seen[start] = 1;
  let n = 0;
  while (st.length) {
    const i = st.pop()!;
    n++;
    for (const j of p.nb[i]) if (!seen[j] && v[j] !== SHADED && j !== extra) { seen[j] = 1; st.push(j); }
  }
  return n === total;
}

export function contradiction(p: Shade, v: ArrayLike<number>): boolean {
  const N2 = p.size * p.size;
  for (let i = 0; i < N2; i++) {
    if (v[i] === SHADED && p.nb[i].some((j) => v[j] === SHADED)) return true;
    if (v[i] === KEPT && p.peers[i].some((j) => v[j] === KEPT && p.n[j] === p.n[i])) return true;
  }
  return !connected(p, v);
}

function tier1(p: Shade, v: ArrayLike<number>): Step | null {
  const N2 = p.size * p.size;
  for (let i = 0; i < N2; i++) {
    if (v[i] !== SHADED) continue;
    const open = p.nb[i].filter((j) => v[j] === 0);
    if (open.length) return { technique: 'beside-shade', set: open.map((j) => ({ i: j, v: KEPT })), focus: [i, ...open] };
  }
  for (let i = 0; i < N2; i++) {
    if (v[i] !== KEPT) continue;
    const dup = p.peers[i].filter((j) => v[j] === 0 && p.n[j] === p.n[i]);
    if (dup.length) return { technique: 'repeat', set: dup.map((j) => ({ i: j, v: SHADED })), focus: [i, ...dup] };
  }
  for (let i = 0; i < N2; i++) {
    if (v[i] !== 0) continue;
    if (!p.peers[i].some((j) => p.n[j] === p.n[i] && v[j] !== SHADED)) return { technique: 'unique', set: [{ i, v: KEPT }], focus: [i, ...p.peers[i]] };
  }
  return null;
}

function tier2(p: Shade, v: ArrayLike<number>): Step | null {
  const N = p.size;
  const at = (r: number, c: number) => r * N + c;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      // a b a: b is safe.
      const r2 = r + 2 * dr, c2 = c + 2 * dc;
      if (r2 < N && c2 < N) {
        const a = at(r, c), b = at(r + dr, c + dc), a2 = at(r2, c2);
        if (p.n[a] === p.n[a2] && v[b] === 0) return { technique: 'sandwich', set: [{ i: b, v: KEPT }], focus: [a, b, a2] };
      }
      // a a side by side: one of them goes, so other copies in that line stay white.
      const r1 = r + dr, c1 = c + dc;
      if (r1 < N && c1 < N) {
        const a = at(r, c), b = at(r1, c1);
        if (p.n[a] !== p.n[b]) continue;
        const line = dr ? Array.from({ length: N }, (_, k) => at(k, c)) : Array.from({ length: N }, (_, k) => at(r, k));
        const others = line.filter((x) => x !== a && x !== b && p.n[x] === p.n[a] && v[x] === 0);
        if (others.length) return { technique: 'sandwich', set: others.map((x) => ({ i: x, v: SHADED })), focus: [a, b, ...others] };
      }
    }
  }
  return null;
}

function tier3(p: Shade, v: ArrayLike<number>): Step | null {
  const N2 = p.size * p.size;
  for (let i = 0; i < N2; i++) {
    if (v[i] !== 0) continue;
    if (!connected(p, v, i)) return { technique: 'stay-connected', set: [{ i, v: KEPT }], focus: [i, ...p.nb[i]] };
  }
  return null;
}

const STEPS: [number, (p: Shade, v: ArrayLike<number>) => Step | null][] = [[1, tier1], [2, tier2], [3, tier3], [4, shortChain]];

function propagate(p: Shade, v: Uint8Array, maxTier: number, limit = 2000): boolean {
  for (let guard = 0; guard < limit; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Step | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return true;
}

function shortChain(p: Shade, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== 0) continue;
    for (const guess of [SHADED, KEPT]) {
      const t = Uint8Array.from(v);
      t[i] = guess;
      if (!propagate(p, t, 3, 2) || contradiction(p, t)) return { technique: 'short-chain', set: [{ i, v: guess === SHADED ? KEPT : SHADED }], focus: [i] };
    }
  }
  return null;
}

function whatIf(p: Shade, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== 0) continue;
    for (const guess of [SHADED, KEPT]) {
      const t = Uint8Array.from(v);
      t[i] = guess;
      if (!propagate(p, t, 3)) return { technique: 'what-if', set: [{ i, v: guess === SHADED ? KEPT : SHADED }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: Shade, v: ArrayLike<number>): Deduction[] {
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const w = whatIf(p, v);
  return w ? [w] : [];
}

export function isSolved(p: Shade, v: ArrayLike<number>): boolean {
  const u = Uint8Array.from(v, (x) => (x === SHADED ? SHADED : KEPT));
  return !contradiction(p, u);
}

export function grade(p: Shade): { tier: number; steps: number } {
  const v = new Uint8Array(p.size * p.size);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 1000; guard++) {
    if (!v.includes(0)) return isSolved(p, v) ? { tier, steps } : { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function countSolutions(p: Shade, limit = 2): number {
  let found = 0;
  const rec = (v: Uint8Array) => {
    if (found >= limit) return;
    if (!propagate(p, v, 1)) return;
    const i = v.indexOf(0);
    if (i < 0) { if (isSolved(p, v)) found++; return; }
    for (const g of [SHADED, KEPT]) { const t = Uint8Array.from(v); t[i] = g; rec(t); if (found >= limit) return; }
  };
  rec(new Uint8Array(p.size * p.size));
  return found;
}
