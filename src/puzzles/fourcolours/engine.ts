/**
 * Four Colours: a map of regions, a few already coloured. Colour every region
 * with one of four colours so that no two regions sharing a border match.
 *
 * Values are per region: 0 blank, 1–4 a colour.
 */
import type { Deduction, Technique } from '../kit';

export interface FourColoursData {
  rows: number;
  cols: number;
  /** Region of each cell. */
  region: number[];
  /** Per region: a colour shown from the start (1–4), or 0. */
  givens: number[];
}
export interface FourColours extends FourColoursData {
  n: number;
  /** Neighbouring regions of each region. */
  adj: number[][];
  /** Cells of each region. */
  cells: number[][];
}

export function load(d: FourColoursData): FourColours {
  const n = d.givens.length, C = d.cols;
  const adj = Array.from({ length: n }, () => new Set<number>());
  const cells: number[][] = Array.from({ length: n }, () => []);
  d.region.forEach((g, i) => {
    cells[g].push(i);
    const r = Math.floor(i / C), c = i % C;
    if (c + 1 < C && d.region[i + 1] !== g) { adj[g].add(d.region[i + 1]); adj[d.region[i + 1]].add(g); }
    if (r + 1 < d.rows && d.region[i + C] !== g) { adj[g].add(d.region[i + C]); adj[d.region[i + C]].add(g); }
  });
  return { ...d, n, adj: adj.map((s) => [...s].sort((a, b) => a - b)), cells };
}

export const TECHNIQUES: Technique[] = [
  { id: 'neighbours', name: 'Neighbours differ', tier: 1, summary: 'A coloured region rules its colour out of every region it touches. A region with one colour left takes it.' },
  { id: 'pair', name: 'Touching pair', tier: 2, summary: 'Two touching regions that can only be the same two colours use both of them, so a region touching both can be neither.' },
  { id: 'triangle', name: 'Three in a ring', tier: 3, summary: 'Three regions that all touch each other and share just three colours use all three, so a region touching all of them takes the fourth.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Try a colour in a region and follow the easier steps. If some region is left with no colour at all, that colour is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const pop = (m: number) => { let k = 0; while (m) { m &= m - 1; k++; } return k; };
const low = (m: number) => 31 - Math.clz32(m & -m);
type Elim = { technique: string; cells: number[] } | null;

function neighbours(p: FourColours, c: Uint8Array): Elim {
  for (let g = 0; g < p.n; g++) {
    if (pop(c[g]) !== 1) continue;
    for (const h of p.adj[g]) if (c[h] & c[g]) { c[h] &= ~c[g]; return { technique: 'neighbours', cells: [g, h] }; }
  }
  return null;
}

function pair(p: FourColours, c: Uint8Array): Elim {
  for (let a = 0; a < p.n; a++) {
    if (pop(c[a]) !== 2) continue;
    for (const b of p.adj[a]) {
      if (b < a || c[b] !== c[a]) continue;
      for (const h of p.adj[a]) {
        if (h === b || !p.adj[b].includes(h) || !(c[h] & c[a])) continue;
        c[h] &= ~c[a];
        return { technique: 'pair', cells: [a, b, h] };
      }
    }
  }
  return null;
}

function triangle(p: FourColours, c: Uint8Array): Elim {
  for (let a = 0; a < p.n; a++) for (const b of p.adj[a]) {
    if (b <= a) continue;
    for (const d of p.adj[a]) {
      if (d <= b || !p.adj[b].includes(d)) continue;
      const u = c[a] | c[b] | c[d];
      if (pop(u) !== 3) continue;
      for (const h of p.adj[a]) {
        if (h === b || h === d || !p.adj[b].includes(h) || !p.adj[d].includes(h) || !(c[h] & u)) continue;
        c[h] &= ~u;
        return { technique: 'triangle', cells: [a, b, d, h] };
      }
    }
  }
  return null;
}

const ELIMS: [number, (p: FourColours, c: Uint8Array) => Elim][] = [[1, neighbours], [2, pair], [3, triangle]];

const broken = (p: FourColours, c: Uint8Array) => {
  for (let g = 0; g < p.n; g++) {
    if (!c[g]) return true;
    if (pop(c[g]) === 1) for (const h of p.adj[g]) if (c[h] === c[g]) return true;
  }
  return false;
};

function reduce(p: FourColours, c: Uint8Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 5000; guard++) {
    if (broken(p, c)) return;
    let hit: Elim = null;
    for (const [t, f] of ELIMS) { if (t > maxTier) continue; hit = f(p, c); if (hit) { used.add(hit.technique); break; } }
    if (!hit) return;
  }
}

export function baseCandidates(p: FourColours, v: ArrayLike<number>): Uint8Array {
  return Uint8Array.from({ length: p.n }, (_, g) => (p.givens[g] ? 1 << (p.givens[g] - 1) : v[g] ? 1 << (v[g] - 1) : 15));
}

function whatIf(p: FourColours, v: ArrayLike<number>, c: Uint8Array): boolean {
  for (let g = 0; g < p.n; g++) {
    if (v[g] || pop(c[g]) < 2) continue;
    for (let m = c[g]; m; m &= m - 1) {
      const bit = m & -m, t = c.slice();
      t[g] = bit;
      reduce(p, t, 3, new Set());
      if (broken(p, t)) { c[g] &= ~bit; return true; }
    }
  }
  return false;
}

export function deductions(p: FourColours, v: ArrayLike<number>, maxTier = 4): Deduction[] {
  const c = baseCandidates(p, v), used = new Set<string>();
  const singles = () => [...Array(p.n).keys()].filter((g) => !v[g] && !p.givens[g] && pop(c[g]) === 1);
  for (let tier = 1; tier <= maxTier; tier++) {
    reduce(p, c, Math.min(tier, 3), used);
    if (tier === 4) {
      let guard = 0;
      while (!singles().length && guard++ < 200 && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 3, used); }
    }
    const s = singles();
    if (s.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'neighbours';
      return s.map((g) => ({ technique: hardest, set: [{ i: g, v: low(c[g]) + 1 }], focus: [g, ...p.adj[g]] }));
    }
  }
  return [];
}

export function grade(p: FourColours, maxTier = 4): { tier: number; steps: number } {
  const v = p.givens.slice();
  let tier = 1, steps = 0;
  while (v.some((x) => !x)) {
    const ds = deductions(p, v, maxTier);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) { v[s.i] = s.v; steps++; }
  }
  return { tier, steps };
}

export function satisfies(p: FourColours, sol: ArrayLike<number>): boolean {
  for (let g = 0; g < p.n; g++) {
    if (sol[g] < 1 || sol[g] > 4 || (p.givens[g] && p.givens[g] !== sol[g])) return false;
    for (const h of p.adj[g]) if (sol[h] === sol[g]) return false;
  }
  return true;
}

/** Colourings (1–4 per region) up to limit; pick orders the colours tried. */
export function solve(p: FourColours, limit = 2, pick?: (cols: number[]) => number[], budget = 200000): { count: number; first?: number[] } {
  let found = 0, nodes = 0, first: number[] | undefined;
  const rec = (c: Uint8Array) => {
    if (found >= limit || nodes++ > budget) return;
    reduce(p, c, 1, new Set());
    if (broken(p, c)) return;
    let best = -1, bc = 9;
    for (let g = 0; g < p.n; g++) { const k = pop(c[g]); if (k > 1 && k < bc) { bc = k; best = g; } }
    if (best < 0) { const sol = Array.from(c, (m) => low(m) + 1); if (satisfies(p, sol)) { found++; first ??= sol; } return; }
    const cols = [1, 2, 3, 4].filter((x) => c[best] & (1 << (x - 1)));
    for (const x of pick ? pick(cols) : cols) { const t = c.slice(); t[best] = 1 << (x - 1); rec(t); if (found >= limit) return; }
  };
  rec(baseCandidates(p, []));
  return { count: nodes > budget && found < limit ? -1 : found, first };
}
