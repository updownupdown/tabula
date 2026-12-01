/**
 * Number Place: fill a 9×9 grid so every row, column and 3×3 box holds 1-9
 * once. Smaller 6×6 boards (2×3 boxes) ease people in.
 */
import type { Deduction, Technique } from '../kit';

export interface NPData { size: number; bw: number; bh: number; givens: number[] }
export interface NP extends NPData { units: number[][]; peers: number[][]; unitsOf: number[][] }

export const TECHNIQUES: Technique[] = [
  { id: 'last-digit', name: 'Last digit', tier: 1, summary: 'A cell whose row, column and box already use every other digit can only be the one that’s left.' },
  { id: 'only-place', name: 'Only place', tier: 1, summary: 'In a row, column or box, a digit that fits in just one cell goes there.' },
  { id: 'pointing', name: 'Box and line', tier: 2, summary: 'When a digit in a box can only sit along one row (or column), it can’t go anywhere else in that row. And the other way round: a row whose only spots for a digit are in one box rules that digit out of the rest of the box.' },
  { id: 'pairs', name: 'Pairs', tier: 3, summary: 'Two cells in a unit that can only hold the same two digits use them up: no other cell there can have them. Two digits that can only go in the same two cells claim those cells.' },
  { id: 'triples', name: 'Triples and X-wings', tier: 4, summary: 'Three cells sharing three digits work like a pair. And if a digit fits in just two places in each of two rows, lined up in the same two columns, it is ruled out of the rest of those columns.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Try a digit and follow the easier steps. If it leads to a clash, that digit is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const bit = (d: number) => 1 << d;
const pop = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const low = (m: number) => { for (let d = 1; d < 16; d++) if (m & bit(d)) return d; return 0; };

export function load(d: NPData): NP {
  const N = d.size;
  const units: number[][] = [];
  for (let r = 0; r < N; r++) units.push(Array.from({ length: N }, (_, c) => r * N + c));
  for (let c = 0; c < N; c++) units.push(Array.from({ length: N }, (_, r) => r * N + c));
  for (let br = 0; br < N; br += d.bh) for (let bc = 0; bc < N; bc += d.bw) {
    const u: number[] = [];
    for (let r = br; r < br + d.bh; r++) for (let c = bc; c < bc + d.bw; c++) u.push(r * N + c);
    units.push(u);
  }
  const unitsOf: number[][] = Array.from({ length: N * N }, () => []);
  units.forEach((u, k) => u.forEach((i) => unitsOf[i].push(k)));
  const peers = Array.from({ length: N * N }, (_, i) => [...new Set(unitsOf[i].flatMap((k) => units[k]))].filter((j) => j !== i));
  return { ...d, units, peers, unitsOf };
}

function candidates(p: NP, v: ArrayLike<number>): Uint16Array {
  const N = p.size;
  const all = ((1 << (N + 1)) - 2);
  const c = new Uint16Array(N * N);
  for (let i = 0; i < N * N; i++) {
    if (v[i]) { c[i] = bit(v[i]); continue; }
    let m = all;
    for (const j of p.peers[i]) if (v[j]) m &= ~bit(v[j]);
    c[i] = m;
  }
  return c;
}

/** Remove a solved cell's digit from its peers, repeatedly. */
function settle(p: NP, c: Uint16Array) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < c.length; i++) {
      if (pop(c[i]) !== 1) continue;
      for (const j of p.peers[i]) if (c[j] & c[i]) { c[j] &= ~c[i]; changed = true; }
    }
  }
}

type Elim = { technique: string; cells: number[] };

function pointing(p: NP, c: Uint16Array): Elim | null {
  const N = p.size;
  const boxes = p.units.slice(2 * N), lines = p.units.slice(0, 2 * N);
  for (const box of boxes) for (const line of lines) {
    const inter = box.filter((i) => line.includes(i));
    if (!inter.length) continue;
    for (let d = 1; d <= N; d++) {
      const b = bit(d);
      const boxSpots = box.filter((i) => c[i] & b);
      const lineSpots = line.filter((i) => c[i] & b);
      if (boxSpots.length < 2 && lineSpots.length < 2) continue;
      if (boxSpots.length && boxSpots.every((i) => inter.includes(i))) {
        const rm = line.filter((i) => !inter.includes(i) && c[i] & b && pop(c[i]) > 1);
        if (rm.length) { for (const i of rm) c[i] &= ~b; return { technique: 'pointing', cells: [...box, ...rm] }; }
      }
      if (lineSpots.length && lineSpots.every((i) => inter.includes(i))) {
        const rm = box.filter((i) => !inter.includes(i) && c[i] & b && pop(c[i]) > 1);
        if (rm.length) { for (const i of rm) c[i] &= ~b; return { technique: 'pointing', cells: [...line, ...rm] }; }
      }
    }
  }
  return null;
}

/** Naked and hidden subsets of size k in any unit. */
function subsets(p: NP, c: Uint16Array, k: number, technique: string): Elim | null {
  const N = p.size;
  for (const u of p.units) {
    const open = u.filter((i) => pop(c[i]) > 1);
    if (open.length <= k) continue;
    // Naked: k cells whose candidates together are only k digits.
    const pick = (from: number, acc: number[]): Elim | null => {
      if (acc.length === k) {
        let m = 0;
        for (const i of acc) m |= c[i];
        if (pop(m) !== k) return null;
        const rm = open.filter((i) => !acc.includes(i) && c[i] & m);
        if (!rm.length) return null;
        for (const i of rm) c[i] &= ~m;
        return { technique, cells: u };
      }
      for (let j = from; j < open.length; j++) { if (pop(c[open[j]]) > k) continue; const r = pick(j + 1, [...acc, open[j]]); if (r) return r; }
      return null;
    };
    const naked = pick(0, []);
    if (naked) return naked;
    // Hidden: k digits that only fit in the same k cells.
    const digits = Array.from({ length: N }, (_, d) => d + 1).filter((d) => !u.some((i) => pop(c[i]) === 1 && c[i] === bit(d)));
    const pickD = (from: number, acc: number[]): Elim | null => {
      if (acc.length === k) {
        const cells = new Set<number>();
        for (const d of acc) for (const i of open) if (c[i] & bit(d)) cells.add(i);
        if (cells.size !== k) return null;
        const m = acc.reduce((x, d) => x | bit(d), 0);
        let changed = false;
        for (const i of cells) if (c[i] & ~m) { c[i] &= m; changed = true; }
        return changed ? { technique, cells: u } : null;
      }
      for (let j = from; j < digits.length; j++) { const r = pickD(j + 1, [...acc, digits[j]]); if (r) return r; }
      return null;
    };
    const hidden = pickD(0, []);
    if (hidden) return hidden;
  }
  return null;
}

function xwing(p: NP, c: Uint16Array): Elim | null {
  const N = p.size;
  for (const [base, cover] of [[0, N], [N, 0]]) {
    for (let d = 1; d <= N; d++) {
      const b = bit(d);
      const spots = (u: number) => p.units[base + u].filter((i) => c[i] & b && pop(c[i]) > 1);
      const pos = (i: number) => (base === 0 ? i % N : Math.floor(i / N));
      for (let a = 0; a < N; a++) {
        const sa = spots(a);
        if (sa.length !== 2) continue;
        for (let bb = a + 1; bb < N; bb++) {
          const sb = spots(bb);
          if (sb.length !== 2 || pos(sa[0]) !== pos(sb[0]) || pos(sa[1]) !== pos(sb[1])) continue;
          const keep = new Set([...sa, ...sb]);
          const rm = [pos(sa[0]), pos(sa[1])].flatMap((x) => p.units[cover + x]).filter((i) => !keep.has(i) && c[i] & b);
          if (rm.length) { for (const i of rm) c[i] &= ~b; return { technique: 'triples', cells: [...keep, ...rm] }; }
        }
      }
    }
  }
  return null;
}

const ELIMS: [number, (p: NP, c: Uint16Array) => Elim | null][] = [
  [2, pointing],
  [3, (p, c) => subsets(p, c, 2, 'pairs')],
  [4, (p, c) => subsets(p, c, 3, 'triples')],
  [4, xwing],
];

function reduce(p: NP, c: Uint16Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 500; guard++) {
    settle(p, c);
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) { if (t > maxTier) continue; if ((hit = f(p, c))) { used.add(hit.technique); break; } }
    if (!hit) return;
  }
}

function contradiction(p: NP, c: Uint16Array) {
  for (let i = 0; i < c.length; i++) if (!c[i]) return true;
  for (const u of p.units) {
    let union = 0;
    for (const i of u) union |= c[i];
    if (pop(union) < p.size) return true;
    const seen = new Set<number>();
    for (const i of u) if (pop(c[i]) === 1) { if (seen.has(c[i])) return true; seen.add(c[i]); }
  }
  return false;
}

type Place = { i: number; d: number; kind: 'last-digit' | 'only-place'; unit?: number[] };
function placements(p: NP, v: ArrayLike<number>, c: Uint16Array): Place[] {
  const N = p.size;
  const out: Place[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < N * N; i++) if (!v[i] && pop(c[i]) === 1) { out.push({ i, d: low(c[i]), kind: 'last-digit' }); seen.add(i); }
  // Boxes first: that's where people look for hidden singles.
  for (const u of [...p.units.slice(2 * N), ...p.units.slice(0, 2 * N)]) {
    for (let d = 1; d <= N; d++) {
      if (u.some((k) => v[k] === d)) continue;
      const spots = u.filter((k) => !v[k] && c[k] & bit(d));
      if (spots.length === 1 && !seen.has(spots[0])) { out.push({ i: spots[0], d, kind: 'only-place', unit: u }); seen.add(spots[0]); }
    }
  }
  return out;
}

function whatIf(p: NP, v: ArrayLike<number>, c: Uint16Array): boolean {
  // Cells with two candidates first: the quickest contradictions.
  const cells = Array.from({ length: c.length }, (_, i) => i).filter((i) => !v[i] && pop(c[i]) > 1).sort((a, b) => pop(c[a]) - pop(c[b]));
  for (const i of cells) {
    for (let d = 1; d <= p.size; d++) {
      if (!(c[i] & bit(d))) continue;
      const t = c.slice();
      t[i] = bit(d);
      reduce(p, t, 3, new Set());
      settle(p, t);
      if (contradiction(p, t)) { c[i] &= ~bit(d); return true; }
    }
  }
  return false;
}

export function deductions(p: NP, v: ArrayLike<number>): Deduction[] {
  const c = candidates(p, v);
  const used = new Set<string>();
  for (let tier = 1; tier <= 5; tier++) {
    if (tier >= 2) reduce(p, c, Math.min(tier, 4), used);
    if (tier === 5) {
      let guard = 0;
      while (!placements(p, v, c).length && guard++ < 200 && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 4, used); }
    }
    const pl = placements(p, v, c);
    if (pl.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0];
      return pl.map((x) => ({
        technique: hardest && TIER[hardest] > 1 ? hardest : x.kind,
        set: [{ i: x.i, v: x.d }],
        focus: x.unit ?? [x.i, ...p.peers[x.i]],
      }));
    }
  }
  return [];
}

export function grade(p: NP): { tier: number; steps: number } {
  const v = p.givens.slice();
  let tier = 1, steps = 0;
  while (v.some((x) => !x)) {
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    const s = ds[0].set[0];
    v[s.i] = s.v;
    steps++;
    if (steps > 200) return { tier: 0, steps };
  }
  return { tier, steps };
}

export function countSolutions(p: NP, limit = 2, givens = p.givens): number {
  let found = 0;
  const rec = (c: Uint16Array) => {
    if (found >= limit) return;
    settle(p, c);
    if (contradiction(p, c)) return;
    let best = -1, bc = 99;
    for (let i = 0; i < c.length; i++) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) { found++; return; }
    for (let d = 1; d <= p.size; d++) {
      if (!(c[best] & bit(d))) continue;
      const t = c.slice();
      t[best] = bit(d);
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(candidates(p, givens));
  return found;
}

/** A complete random grid. */
export function fullGrid(p: NP, rnd: () => number): number[] {
  const N = p.size;
  const v = new Array(N * N).fill(0);
  const fill = (i: number): boolean => {
    if (i === N * N) return true;
    const used = new Set(p.peers[i].map((j) => v[j]));
    const ds = Array.from({ length: N }, (_, k) => k + 1).filter((d) => !used.has(d));
    for (let k = ds.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [ds[k], ds[j]] = [ds[j], ds[k]]; }
    for (const d of ds) { v[i] = d; if (fill(i + 1)) return true; }
    v[i] = 0;
    return false;
  };
  fill(0);
  return v;
}
