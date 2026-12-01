/**
 * Number Blocks: fill every cell with a number so that each block of equal,
 * side-by-side numbers has exactly that many cells. Two blocks of the same
 * size can't touch along a side, or they'd be one block.
 *
 * The solver keeps a candidate bitmask per cell (bit k = number k possible),
 * numbers 1..9.
 */
import type { Deduction, Technique } from '../kit';

export interface BlocksData { rows: number; cols: number; givens: number[] }
export interface Blocks extends BlocksData { nb: number[][] }

export const MAXV = 9;
const ALL = ((1 << (MAXV + 1)) - 2);

export function load(d: BlocksData): Blocks {
  const nb = Array.from({ length: d.rows * d.cols }, (_, i) => {
    const r = Math.floor(i / d.cols), c = i % d.cols, o: number[] = [];
    if (r > 0) o.push(i - d.cols);
    if (c < d.cols - 1) o.push(i + 1);
    if (r < d.rows - 1) o.push(i + d.cols);
    if (c > 0) o.push(i - 1);
    return o;
  });
  return { ...d, nb };
}

export const TECHNIQUES: Technique[] = [
  { id: 'closed', name: 'Closed block', tier: 1, summary: 'A block that has all its cells is finished: no cell beside it can hold the same number.' },
  { id: 'one-way', name: 'One way out', tier: 1, summary: 'A block still needs cells and only one cell beside it can take its number, so it grows there.' },
  { id: 'last-option', name: 'Last option', tier: 1, summary: 'Every number but one is ruled out for this cell.' },
  { id: 'too-big', name: 'Too big', tier: 2, summary: 'Putting a number here would join blocks into one bigger than that number.' },
  { id: 'no-room', name: 'No room', tier: 2, summary: 'There isn’t enough space around this cell for a block of that size.' },
  { id: 'bottleneck', name: 'Bottleneck', tier: 3, summary: 'A block can only reach the cells it needs through one cell, so that cell joins it.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Try a number and follow the easier steps. If it leads to a clash, that number is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const bit = (d: number) => 1 << d;
const pop = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const low = (m: number) => 31 - Math.clz32(m & -m);

/** Groups of fixed cells (one candidate left) that share a number. */
function fixedBlocks(p: Blocks, c: Uint16Array) {
  const id = new Int32Array(c.length).fill(-1);
  const blocks: { k: number; cells: number[] }[] = [];
  for (let i = 0; i < c.length; i++) {
    if (id[i] >= 0 || pop(c[i]) !== 1) continue;
    const k = low(c[i]), cells = [i];
    id[i] = blocks.length;
    for (let q = 0; q < cells.length; q++) for (const j of p.nb[cells[q]]) if (id[j] < 0 && c[j] === c[i]) { id[j] = blocks.length; cells.push(j); }
    blocks.push({ k, cells });
  }
  return { id, blocks };
}

/** Cells reachable from `from` through cells that can still hold k, skipping `skip`. */
function reach(p: Blocks, c: Uint16Array, from: number[], k: number, skip = -1, cap = 99): number {
  const seen = new Uint8Array(c.length);
  const q = from.slice();
  for (const i of q) seen[i] = 1;
  for (let h = 0; h < q.length && q.length < cap; h++) for (const j of p.nb[q[h]]) {
    if (seen[j] || j === skip || !(c[j] & bit(k))) continue;
    seen[j] = 1; q.push(j);
  }
  return q.length;
}

type Step = { technique: string; cells: number[] } | null;

function closed(p: Blocks, c: Uint16Array): Step {
  const { blocks } = fixedBlocks(p, c);
  for (const b of blocks) {
    if (b.cells.length !== b.k) continue;
    const hit: number[] = [];
    for (const i of b.cells) for (const j of p.nb[i]) if (pop(c[j]) > 1 && c[j] & bit(b.k)) { c[j] &= ~bit(b.k); hit.push(j); }
    if (hit.length) return { technique: 'closed', cells: b.cells };
  }
  return null;
}

function oneWay(p: Blocks, c: Uint16Array): Step {
  const { blocks } = fixedBlocks(p, c);
  for (const b of blocks) {
    if (b.cells.length >= b.k) continue;
    const exits = new Set<number>();
    for (const i of b.cells) for (const j of p.nb[i]) if (pop(c[j]) > 1 && c[j] & bit(b.k)) exits.add(j);
    if (exits.size === 1) { const [j] = exits; c[j] = bit(b.k); return { technique: 'one-way', cells: [...b.cells, j] }; }
  }
  return null;
}

function tooBig(p: Blocks, c: Uint16Array): Step {
  const { id, blocks } = fixedBlocks(p, c);
  for (let i = 0; i < c.length; i++) {
    if (pop(c[i]) < 2) continue;
    for (let k = 1; k <= MAXV; k++) {
      if (!(c[i] & bit(k))) continue;
      const seen = new Set<number>();
      let size = 1;
      for (const j of p.nb[i]) if (id[j] >= 0 && blocks[id[j]].k === k && !seen.has(id[j])) { seen.add(id[j]); size += blocks[id[j]].cells.length; }
      if (size > k) { c[i] &= ~bit(k); return { technique: 'too-big', cells: [i, ...[...seen].flatMap((b) => blocks[b].cells)] }; }
    }
  }
  return null;
}

function noRoom(p: Blocks, c: Uint16Array): Step {
  // For each number, split the grid into areas that could hold it; an area too small rules it out.
  for (let k = 2; k <= MAXV; k++) {
    const seen = new Uint8Array(c.length);
    for (let i = 0; i < c.length; i++) {
      if (seen[i] || !(c[i] & bit(k))) continue;
      const q = [i]; seen[i] = 1;
      for (let h = 0; h < q.length; h++) for (const j of p.nb[q[h]]) if (!seen[j] && c[j] & bit(k)) { seen[j] = 1; q.push(j); }
      if (q.length >= k) continue;
      const hit = q.filter((j) => pop(c[j]) > 1);
      if (!hit.length) continue;
      for (const j of hit) c[j] &= ~bit(k);
      return { technique: 'no-room', cells: q };
    }
  }
  return null;
}

function bottleneck(p: Blocks, c: Uint16Array): Step {
  const { blocks } = fixedBlocks(p, c);
  for (const b of blocks) {
    if (b.cells.length >= b.k) continue;
    const seen = new Uint8Array(c.length);
    const q = b.cells.slice();
    for (const i of q) seen[i] = 1;
    for (let h = 0; h < q.length; h++) for (const j of p.nb[q[h]]) if (!seen[j] && c[j] & bit(b.k)) { seen[j] = 1; q.push(j); }
    for (const y of q) {
      if (pop(c[y]) === 1) continue;
      if (reach(p, c, b.cells, b.k, y, b.k) < b.k) { c[y] = bit(b.k); return { technique: 'bottleneck', cells: [...b.cells, y] }; }
    }
  }
  return null;
}

const RULES: [number, (p: Blocks, c: Uint16Array) => Step][] = [[1, closed], [1, oneWay], [2, tooBig], [2, noRoom], [3, bottleneck]];

export function contradiction(p: Blocks, c: Uint16Array): boolean {
  for (let i = 0; i < c.length; i++) if (!c[i]) return true;
  const { blocks } = fixedBlocks(p, c);
  for (const b of blocks) {
    if (b.cells.length > b.k) return true;
    if (b.cells.length < b.k && reach(p, c, b.cells, b.k, -1, b.k) < b.k) return true;
  }
  return false;
}

function reduce(p: Blocks, c: Uint16Array, maxTier: number, used?: Set<string>) {
  for (let guard = 0; guard < 5000; guard++) {
    let hit: Step = null;
    for (const [t, f] of RULES) {
      if (t > maxTier) continue;
      hit = f(p, c);
      if (hit) { used?.add(hit.technique); break; }
    }
    if (!hit || contradiction(p, c)) return;
  }
}

function whatIf(p: Blocks, c: Uint16Array): boolean {
  for (let i = 0; i < c.length; i++) {
    if (pop(c[i]) < 2) continue;
    for (let k = 1; k <= MAXV; k++) {
      if (!(c[i] & bit(k))) continue;
      const t = c.slice();
      t[i] = bit(k);
      reduce(p, t, 3);
      if (contradiction(p, t)) { c[i] &= ~bit(k); return true; }
    }
  }
  return false;
}

function start(p: Blocks, v: ArrayLike<number>): Uint16Array {
  const c = new Uint16Array(p.rows * p.cols);
  for (let i = 0; i < c.length; i++) c[i] = v[i] ? bit(v[i]) : ALL;
  return c;
}

export function deductions(p: Blocks, v: ArrayLike<number>): Deduction[] {
  const vv = Array.from({ length: p.rows * p.cols }, (_, i) => p.givens[i] || v[i]);
  const c = start(p, vv);
  if (contradiction(p, c)) return [];
  const used = new Set<string>();
  const place = () => {
    const out: Deduction[] = [];
    const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0];
    for (let i = 0; i < c.length; i++) {
      if (vv[i] || pop(c[i]) !== 1) continue;
      const k = low(c[i]);
      // Point at the block this cell joins, if any.
      const focus = [i];
      for (let q = 0; q < focus.length && focus.length < 12; q++) for (const j of p.nb[focus[q]]) if (!focus.includes(j) && vv[j] === k) focus.push(j);
      out.push({ technique: hardest ?? 'last-option', set: [{ i, v: k }], focus });
    }
    return out;
  };
  for (let tier = 1; tier <= 5; tier++) {
    if (tier <= 3) reduce(p, c, tier, used);
    if (tier === 5) {
      let guard = 0;
      while (!place().length && guard++ < 200 && whatIf(p, c)) { used.add('what-if'); reduce(p, c, 3, used); }
    }
    const pl = place();
    if (pl.length) return pl;
  }
  return [];
}

export function grade(p: Blocks): { tier: number; steps: number } {
  const v = p.givens.slice();
  let tier = 1, steps = 0;
  while (v.some((x) => !x)) {
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) { v[s.i] = s.v; steps++; }
    if (steps > 1000) return { tier: 0, steps };
  }
  return { tier, steps };
}

export function countSolutions(p: Blocks, limit = 2, budget = 20000): number {
  let found = 0, nodes = 0;
  const rec = (c: Uint16Array) => {
    if (found >= limit || ++nodes > budget) return;
    reduce(p, c, 3);
    if (contradiction(p, c)) return;
    let best = -1, bc = 99;
    for (let i = 0; i < c.length; i++) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) { if (satisfies(p, Array.from(c, low))) found++; return; }
    for (let k = 1; k <= MAXV; k++) {
      if (!(c[best] & bit(k))) continue;
      const t = c.slice(); t[best] = bit(k);
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(start(p, p.givens));
  // Out of budget counts as "not provably unique".
  return nodes > budget ? limit : found;
}

/** Each cell's block (side-by-side cells of the same number). */
export function blocksOf(p: Blocks, v: ArrayLike<number>): number[][] {
  const seen = new Uint8Array(v.length), out: number[][] = [];
  for (let i = 0; i < v.length; i++) {
    if (seen[i] || !v[i]) continue;
    const q = [i]; seen[i] = 1;
    for (let h = 0; h < q.length; h++) for (const j of p.nb[q[h]]) if (!seen[j] && v[j] === v[i]) { seen[j] = 1; q.push(j); }
    out.push(q);
  }
  return out;
}

export function satisfies(p: Blocks, v: ArrayLike<number>): boolean {
  for (let i = 0; i < v.length; i++) if (v[i] < 1 || v[i] > MAXV) return false;
  return blocksOf(p, v).every((b) => b.length === v[b[0]]);
}
