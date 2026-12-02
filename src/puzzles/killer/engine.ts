/**
 * Killer sums: a Number Place grid with no printed digits (or very few).
 * Dashed cages cover the grid, each with a total; the digits in a cage add
 * up to it and never repeat. Rows, columns and boxes hold each digit once.
 */
import type { Deduction, Technique } from '../kit';

export interface KSData { size: number; bw: number; bh: number; cage: number[]; sums: number[]; givens: number[] }
export interface KS extends KSData {
  units: number[][];
  peers: number[][];
  peerSet: Set<number>[];
  cages: number[][];
  /** The cell that carries each cage's total (its top-left). */
  head: number[];
}

export const TECHNIQUES: Technique[] = [
  { id: 'last-digit', name: 'Last digit', tier: 1, summary: 'A cell whose row, column, box and cage already use every other digit can only be the one that’s left.' },
  { id: 'only-place', name: 'Only place', tier: 1, summary: 'In a row, column or box, a digit that fits in just one cell goes there.' },
  { id: 'cage-left', name: 'Last in the cage', tier: 1, summary: 'When every cell of a cage but one is filled, the last is the total less the digits already there. A one-cell cage is simply its total.' },
  { id: 'combos', name: 'Cage combinations', tier: 2, summary: 'Some totals can only be made one way: 3 in two cells is 1 and 2, 24 in three cells is 7, 8 and 9. Even when there are several ways, digits that appear in none of them are ruled out.' },
  { id: 'pairs', name: 'Box and line, pairs', tier: 3, summary: 'When a digit in a box can only sit along one row or column, it can’t go elsewhere in that line. Two cells of a unit that can only hold the same two digits use them up.' },
  { id: 'totals', name: 'Region totals', tier: 4, summary: 'Every row, column and box adds up to the same total (45 on a 9×9, 21 on a 6×6). Take away the cages that sit wholly inside, and the cells left over must make up the difference.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Try a digit and follow the easier steps. If it leads to a clash, that digit is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const bit = (d: number) => 1 << d;
const pop = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const low = (m: number) => { for (let d = 1; d < 16; d++) if (m & bit(d)) return d; return 0; };
const hi = (m: number) => { for (let d = 15; d > 0; d--) if (m & bit(d)) return d; return 0; };

export function load(d: KSData): KS {
  const N = d.size;
  const units: number[][] = [];
  for (let r = 0; r < N; r++) units.push(Array.from({ length: N }, (_, c) => r * N + c));
  for (let c = 0; c < N; c++) units.push(Array.from({ length: N }, (_, r) => r * N + c));
  for (let br = 0; br < N; br += d.bh) for (let bc = 0; bc < N; bc += d.bw) {
    const u: number[] = [];
    for (let r = br; r < br + d.bh; r++) for (let c = bc; c < bc + d.bw; c++) u.push(r * N + c);
    units.push(u);
  }
  const cages: number[][] = Array.from({ length: d.sums.length }, () => []);
  d.cage.forEach((k, i) => cages[k].push(i));
  const peerSet = Array.from({ length: N * N }, () => new Set<number>());
  for (const u of [...units, ...cages]) for (const i of u) for (const j of u) if (i !== j) peerSet[i].add(j);
  const peers = peerSet.map((s) => [...s]);
  const head = cages.map((cs) => Math.min(...cs));
  return { ...d, units, peers, peerSet, cages, head };
}

export function candidates(p: KS, v: ArrayLike<number>): Uint16Array {
  const N = p.size, all = (1 << (N + 1)) - 2;
  const c = new Uint16Array(N * N);
  for (let i = 0; i < N * N; i++) {
    if (v[i]) { c[i] = bit(v[i]); continue; }
    let m = all;
    for (const j of p.peers[i]) if (v[j]) m &= ~bit(v[j]);
    c[i] = m;
  }
  return c;
}

function settle(p: KS, c: Uint16Array) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < c.length; i++) {
      if (pop(c[i]) !== 1) continue;
      for (const j of p.peers[i]) if (c[j] & c[i]) { c[j] &= ~c[i]; changed = true; }
    }
  }
}

/**
 * Restrict cells to the digits that appear in some way of making `sum`.
 * Cells that see each other can't repeat a digit. Returns true if anything changed.
 */
const memo = new WeakMap<KS, Map<string, number[]>>();
/** Cached: the same cells with the same candidates always narrow the same way. */
function filterGroup(p: KS, cells: number[], sum: number, c: Uint16Array): boolean {
  let m = memo.get(p);
  if (!m) { m = new Map(); memo.set(p, m); }
  let key = String(sum);
  for (const i of cells) key += ',' + i + ':' + c[i];
  let res = m.get(key);
  if (!res) {
    const t = c.slice();
    filterGroupRaw(p, cells, sum, t);
    res = cells.map((i) => t[i]);
    if (m.size > 200000) m.clear();
    m.set(key, res);
  }
  let changed = false;
  cells.forEach((i, k) => { if (c[i] !== res![k]) { c[i] = res![k]; changed = true; } });
  return changed;
}

function filterGroupRaw(p: KS, cells: number[], sum: number, c: Uint16Array): boolean {
  const k = cells.length;
  const order = cells.slice().sort((a, b) => pop(c[a]) - pop(c[b]));
  const seen = new Uint16Array(k);
  const pick = new Array<number>(k).fill(0);
  const mins = order.map((i) => low(c[i])), maxs = order.map((i) => hi(c[i]));
  const sufMin = new Array(k + 1).fill(0), sufMax = new Array(k + 1).fill(0);
  for (let j = k - 1; j >= 0; j--) { sufMin[j] = sufMin[j + 1] + mins[j]; sufMax[j] = sufMax[j + 1] + maxs[j]; }
  let nodes = 0;
  const rec = (j: number, rem: number) => {
    if (++nodes > 200000) return;
    if (j === k) { if (rem === 0) for (let t = 0; t < k; t++) seen[t] |= bit(pick[t]); return; }
    if (rem < sufMin[j] || rem > sufMax[j]) return;
    const i = order[j];
    let m = c[i];
    while (m) {
      const d = low(m);
      m &= ~bit(d);
      if (d > rem) break;
      let ok = true;
      for (let t = 0; t < j; t++) if (pick[t] === d && p.peerSet[i].has(order[t])) { ok = false; break; }
      if (!ok) continue;
      pick[j] = d;
      rec(j + 1, rem - d);
    }
  };
  rec(0, sum);
  if (nodes > 200000) return false;
  let changed = false;
  for (let t = 0; t < k; t++) {
    const i = order[t];
    if ((c[i] & seen[t]) !== c[i]) { c[i] &= seen[t]; changed = true; }
  }
  return changed;
}

type Elim = { technique: string; cells: number[] };

function cageLeft(p: KS, c: Uint16Array): Elim | null {
  for (let k = 0; k < p.cages.length; k++) {
    const cs = p.cages[k];
    const open = cs.filter((i) => pop(c[i]) > 1);
    if (open.length !== 1) continue;
    const used = cs.reduce((a, i) => a + (pop(c[i]) === 1 ? low(c[i]) : 0), 0);
    const d = p.sums[k] - used;
    const i = open[0];
    if (d >= 1 && d <= p.size && c[i] & bit(d)) { c[i] = bit(d); return { technique: 'cage-left', cells: cs }; }
    c[i] = 0;
    return { technique: 'cage-left', cells: cs };
  }
  return null;
}

function combos(p: KS, c: Uint16Array): Elim | null {
  let first = -1;
  for (let k = 0; k < p.cages.length; k++) if (filterGroup(p, p.cages[k], p.sums[k], c) && first < 0) first = k;
  return first < 0 ? null : { technique: 'combos', cells: p.cages[first] };
}

function pointing(p: KS, c: Uint16Array): Elim | null {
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
        if (rm.length) { for (const i of rm) c[i] &= ~b; return { technique: 'pairs', cells: [...box, ...rm] }; }
      }
      if (lineSpots.length && lineSpots.every((i) => inter.includes(i))) {
        const rm = box.filter((i) => !inter.includes(i) && c[i] & b && pop(c[i]) > 1);
        if (rm.length) { for (const i of rm) c[i] &= ~b; return { technique: 'pairs', cells: [...line, ...rm] }; }
      }
    }
  }
  return null;
}

function nakedPairs(p: KS, c: Uint16Array): Elim | null {
  for (const u of [...p.units, ...p.cages]) {
    const two = u.filter((i) => pop(c[i]) === 2);
    for (let a = 0; a < two.length; a++) for (let b = a + 1; b < two.length; b++) {
      if (c[two[a]] !== c[two[b]]) continue;
      const m = c[two[a]];
      const rm = u.filter((i) => i !== two[a] && i !== two[b] && c[i] & m);
      if (rm.length) { for (const i of rm) c[i] &= ~m; return { technique: 'pairs', cells: u }; }
    }
  }
  return null;
}

/** The 45 rule: what's left of a row, column or box after its whole cages (worked out once per puzzle). */
function regionGroups(p: KS): { cells: number[]; sum: number; focus: number[] }[] {
  const N = p.size, full = (N * (N + 1)) / 2, out: { cells: number[]; sum: number; focus: number[] }[] = [];
  for (const u of p.units) {
    const inU = new Set(u);
    const inside: number[] = [], touching: number[] = [];
    for (let k = 0; k < p.cages.length; k++) {
      const cs = p.cages[k];
      const n = cs.filter((i) => inU.has(i)).length;
      if (n === cs.length) inside.push(k); else if (n) touching.push(k);
    }
    const covered = new Set(inside.flatMap((k) => p.cages[k]));
    const innies = u.filter((i) => !covered.has(i));
    if (innies.length && innies.length <= 4) out.push({ cells: innies, sum: full - inside.reduce((a, k) => a + p.sums[k], 0), focus: u });
    // Outies: cells of cages that poke out of the unit.
    const outies = touching.flatMap((k) => p.cages[k]).filter((i) => !inU.has(i));
    const s = [...touching, ...inside].reduce((a, k) => a + p.sums[k], 0) - full;
    if (outies.length && outies.length <= 3 && s > 0) out.push({ cells: outies, sum: s, focus: [...u, ...outies] });
  }
  return out;
}
const regionMemo = new WeakMap<KS, ReturnType<typeof regionGroups>>();

function totals(p: KS, c: Uint16Array): Elim | null {
  let g = regionMemo.get(p);
  if (!g) { g = regionGroups(p); regionMemo.set(p, g); }
  for (const r of g) if (filterGroup(p, r.cells, r.sum, c)) return { technique: 'totals', cells: r.focus };
  return null;
}

const ELIMS: [number, (p: KS, c: Uint16Array) => Elim | null][] = [
  [1, cageLeft],
  [2, combos],
  [3, pointing],
  [3, nakedPairs],
  [4, totals],
];

function reduce(p: KS, c: Uint16Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 600; guard++) {
    settle(p, c);
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) { if (t > maxTier) continue; if ((hit = f(p, c))) { used.add(hit.technique); break; } }
    if (!hit) return;
    if (c.some((x) => x === 0)) return;
  }
}

function contradiction(p: KS, c: Uint16Array) {
  for (let i = 0; i < c.length; i++) if (!c[i]) return true;
  for (const u of p.units) {
    let union = 0;
    for (const i of u) union |= c[i];
    if (pop(union) < p.size) return true;
  }
  for (let i = 0; i < c.length; i++) if (pop(c[i]) === 1) for (const j of p.peers[i]) if (c[j] === c[i]) return true;
  for (let k = 0; k < p.cages.length; k++) {
    const cs = p.cages[k];
    if (cs.every((i) => pop(c[i]) === 1) && cs.reduce((a, i) => a + low(c[i]), 0) !== p.sums[k]) return true;
  }
  return false;
}

type Place = { i: number; d: number; kind: 'last-digit' | 'only-place'; unit?: number[] };
function placements(p: KS, v: ArrayLike<number>, c: Uint16Array): Place[] {
  const N = p.size;
  const out: Place[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < N * N; i++) if (!v[i] && pop(c[i]) === 1) { out.push({ i, d: low(c[i]), kind: 'last-digit' }); seen.add(i); }
  for (const u of [...p.units.slice(2 * N), ...p.units.slice(0, 2 * N)]) {
    for (let d = 1; d <= N; d++) {
      if (u.some((k) => v[k] === d)) continue;
      const spots = u.filter((k) => !v[k] && c[k] & bit(d));
      if (spots.length === 1 && !seen.has(spots[0])) { out.push({ i: spots[0], d, kind: 'only-place', unit: u }); seen.add(spots[0]); }
    }
  }
  return out;
}

function whatIf(p: KS, v: ArrayLike<number>, c: Uint16Array): boolean {
  // Cells with the fewest candidates first: the quickest clashes.
  const cells = Array.from({ length: c.length }, (_, i) => i).filter((i) => !v[i] && pop(c[i]) > 1).sort((a, b) => pop(c[a]) - pop(c[b]));
  for (const i of cells) {
    for (let d = 1; d <= p.size; d++) {
      if (!(c[i] & bit(d))) continue;
      const t = c.slice();
      t[i] = bit(d);
      reduce(p, t, 3, new Set());
      if (contradiction(p, t)) { c[i] &= ~bit(d); return true; }
    }
  }
  return false;
}

export function deductions(p: KS, v: ArrayLike<number>): Deduction[] {
  const c = candidates(p, v);
  const used = new Set<string>();
  for (let tier = 1; tier <= 5; tier++) {
    reduce(p, c, Math.min(tier, 4), used);
    if (tier === 5) {
      let guard = 0;
      while (!placements(p, v, c).length && guard++ < 200 && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 4, used); }
    }
    const pl = placements(p, v, c).filter((x) => c[x.i] & bit(x.d));
    if (pl.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0];
      return pl.map((x) => {
        const cage = p.cages[p.cage[x.i]];
        const technique = hardest ?? x.kind;
        return {
          technique,
          set: [{ i: x.i, v: x.d }],
          focus: technique === 'cage-left' || technique === 'combos' ? cage : x.unit ?? [x.i, ...p.peers[x.i]],
        };
      });
    }
  }
  return [];
}

export function grade(p: KS, ms = 30000): { tier: number; steps: number } {
  const v = p.givens.slice();
  let tier = 1, steps = 0;
  const t0 = Date.now();
  while (v.some((x) => !x)) {
    if (Date.now() - t0 > ms) return { tier: 0, steps };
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

function propagate(p: KS, c: Uint16Array) {
  for (let guard = 0; guard < 100; guard++) {
    settle(p, c);
    let changed = false;
    for (let k = 0; k < p.cages.length; k++) if (filterGroup(p, p.cages[k], p.sums[k], c)) changed = true;
    if (!changed || c.some((x) => x === 0)) return;
  }
}

/** Up to `limit` answers. */
export function solutions(p: KS, limit = 2, givens = p.givens, budget = Infinity): number[][] | null {
  const found: number[][] = [];
  let nodes = 0;
  const rec = (c: Uint16Array) => {
    if (found.length >= limit || nodes > budget) return;
    nodes++;
    propagate(p, c);
    if (contradiction(p, c)) return;
    let best = -1, bc = 99;
    for (let i = 0; i < c.length; i++) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) { found.push(Array.from(c, low)); return; }
    for (let d = 1; d <= p.size; d++) {
      if (!(c[best] & bit(d))) continue;
      const t = c.slice();
      t[best] = bit(d);
      rec(t);
      if (found.length >= limit) return;
    }
  };
  rec(candidates(p, givens));
  return nodes > budget ? null : found;
}

export const countSolutions = (p: KS, limit = 2, givens = p.givens) => solutions(p, limit, givens)!.length;
