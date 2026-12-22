/**
 * Network: every tile holds a piece of pipe. Turn the tiles so that all the
 * pipes join into one network: no pipe end left open, nothing pointing off
 * the board, and no loops.
 *
 * Masks use bit 1 N, 2 E, 4 S, 8 W. Each tile has a base mask; the state is
 * how many quarter turns clockwise it has been turned (0 to 3).
 */
import type { Deduction, Technique } from '../kit';

export interface NetworkData {
  size: number;
  /** Base masks, as the tiles start. */
  tiles: number[];
  /** Tiles shown already turned the right way (locked), else 0. */
  locked: number[];
  /** Pipes may run off one edge and come back on the opposite edge. */
  wrap?: boolean;
}
export interface Network extends NetworkData {
  /** For each tile, the distinct masks its turns can make, and a turn count for each. */
  options: { mask: number; turns: number }[][];
}

export const turn = (m: number, t: number) => { for (let k = 0; k < (t & 3); k++) m = ((m << 1) | (m >> 3)) & 15; return m; };
export const opposite = (d: number) => (d + 2) & 3;
const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];

export function load(d: NetworkData): Network {
  const options = d.tiles.map((m) => {
    const out: { mask: number; turns: number }[] = [];
    for (let t = 0; t < 4; t++) { const x = turn(m, t); if (!out.some((o) => o.mask === x)) out.push({ mask: x, turns: t }); }
    return out;
  });
  return { ...d, options };
}

export const TECHNIQUES: Technique[] = [
  { id: 'edges', name: 'Edges and neighbours', tier: 1, summary: 'No channel can point off the board, and a channel must meet a channel next door. Turns that break this are out.' },
  { id: 'no-loop', name: 'No loops', tier: 2, summary: 'Two tiles already joined some other way can\'t be joined again, or the channels would form a loop.' },
  { id: 'closed-off', name: 'Nothing closed off', tier: 2, summary: 'A turn that would join channels into a group with no open ends left, short of the whole network, is out. Two dead ends can never face each other.' },
  { id: 'way-out', name: 'Only way out', tier: 3, summary: 'A group of joined tiles must reach the rest. When it has only one possible way out, that way must be used.' },
  { id: 'short-chain', name: 'Short chain', tier: 4, summary: 'Turn a tile one way and take two easy steps. If a channel is already left open, a loop closes or a group is sealed off, that way is out.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a tile turned one way and follow the easier steps. If something breaks, it turns another way.' },
];

/** Solver state: for each tile, a 16-bit set of masks still possible. */
type C = Uint16Array;

function init(p: Network): C {
  const N = p.size;
  return Uint16Array.from(p.tiles, (_, i) => {
    const r = Math.floor(i / N), c = i % N;
    let set = 0;
    for (const o of p.options[i]) {
      if (p.locked[i] && o.mask !== p.locked[i]) continue;
      // Nothing may point off the board.
      if (!p.wrap && ((o.mask & 1 && r === 0) || (o.mask & 2 && c === N - 1) || (o.mask & 4 && r === N - 1) || (o.mask & 8 && c === 0))) continue;
      set |= 1 << o.mask;
    }
    return set;
  });
}

const masks = (set: number) => { const out: number[] = []; for (let m = 0; m < 16; m++) if (set & (1 << m)) out.push(m); return out; };
/** Whether a tile surely has (1), surely lacks (0) or may have (-1) an arm in direction d. */
function arm(set: number, d: number) {
  let yes = false, no = false;
  for (const m of masks(set)) { if (m & (1 << d)) yes = true; else no = true; }
  return yes && no ? -1 : yes ? 1 : 0;
}
const keep = (set: number, f: (m: number) => boolean) => { let out = 0; for (const m of masks(set)) if (f(m)) out |= 1 << m; return out; };
/** The tile next to i in direction d: off the board is -1, unless the board wraps round. */
export const nb = (N: number, i: number, d: number, wrap = false) => {
  let r = Math.floor(i / N) + DR[d], c = (i % N) + DC[d];
  if (wrap) { r = (r + N) % N; c = (c + N) % N; }
  return r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c;
};

function match(p: Network, c: C): boolean {
  const N = p.size;
  let changed = false;
  for (let i = 0; i < c.length; i++) for (let d = 0; d < 4; d++) {
    const j = nb(N, i, d, p.wrap);
    if (j < 0) continue;
    const a = arm(c[j], opposite(d));
    if (a < 0) continue;
    const next = keep(c[i], (m) => !!(m & (1 << d)) === !!a);
    if (next !== c[i]) { c[i] = next; changed = true; }
  }
  return changed;
}

/** Union-find over tiles joined by arms both sides surely have. */
function joined(p: Network, c: C) {
  const N = p.size, up = Int32Array.from({ length: c.length }, (_, i) => i);
  const find = (x: number): number => { while (up[x] !== x) { up[x] = up[up[x]]; x = up[x]; } return x; };
  for (let i = 0; i < c.length; i++) for (const d of [1, 2]) {
    const j = nb(N, i, d, p.wrap);
    if (j >= 0 && arm(c[i], d) === 1) up[find(i)] = find(j);
  }
  return find;
}

function noLoop(p: Network, c: C): boolean {
  const N = p.size, find = joined(p, c);
  let changed = false;
  for (let i = 0; i < c.length; i++) for (const d of [1, 2]) {
    const j = nb(N, i, d, p.wrap);
    if (j < 0 || arm(c[i], d) !== -1 || find(i) !== find(j)) continue;
    c[i] = keep(c[i], (m) => !(m & (1 << d)));
    changed = true;
  }
  return changed;
}

/** Groups that are not everything need a way out; with one left, take it. False on a sealed group. */
function wayOut(p: Network, c: C): boolean | null {
  const N = p.size, find = joined(p, c);
  const outs = new Map<number, [number, number][]>(), size = new Map<number, number>();
  for (let i = 0; i < c.length; i++) {
    const g = find(i);
    size.set(g, (size.get(g) ?? 0) + 1);
    for (let d = 0; d < 4; d++) {
      const j = nb(N, i, d, p.wrap);
      if (j < 0 || find(j) === g || arm(c[i], d) === 0) continue;
      if (!outs.has(g)) outs.set(g, []);
      outs.get(g)!.push([i, d]);
    }
  }
  if (size.size === 1) return false;
  for (const [g, n] of size) {
    const o = outs.get(g) ?? [];
    if (!o.length) return n === c.length ? false : null;
    if (o.length === 1) {
      const [i, d] = o[0];
      const next = keep(c[i], (m) => !!(m & (1 << d)));
      if (next !== c[i]) { c[i] = next; return true; }
    }
  }
  return false;
}

function reduce(p: Network, c: C, maxTier: number, used: Set<string>, limit = 4000): boolean {
  for (let guard = 0; guard < limit; guard++) {
    if (c.some((x) => !x)) return false;
    if (match(p, c)) { used.add('edges'); continue; }
    if (maxTier >= 2 && noLoop(p, c)) { used.add('no-loop'); continue; }
    if (maxTier >= 2 && closedOff(p, c)) { used.add('closed-off'); continue; }
    if (maxTier >= 3) {
      const w = wayOut(p, c);
      if (w === null) return false;
      if (w) { used.add('way-out'); continue; }
    }
    return !c.some((x) => !x);
  }
  return !c.some((x) => !x);
}

/** A turn that, with its neighbours' sure ends, seals a group off from the rest is out. */
function closedOff(p: Network, c: C): boolean {
  for (let i = 0; i < c.length; i++) {
    const ms = masks(c[i]);
    if (ms.length < 2) continue;
    for (const m of ms) {
      const t = c.slice();
      t[i] = 1 << m;
      match(p, t);
      if (t.some((x) => !x) || wayOut(p, t) === null) { c[i] &= ~(1 << m); return true; }
    }
  }
  return false;
}

/** A turn that breaks a rule within two easy steps is out. */
function shortChain(p: Network, c: C): boolean {
  for (let i = 0; i < c.length; i++) {
    const ms = masks(c[i]);
    if (ms.length < 2) continue;
    for (const m of ms) {
      const t = c.slice();
      t[i] = 1 << m;
      if (!reduce(p, t, 3, new Set(), 2) || t.some((x) => !x) || wayOut(p, t) === null) { c[i] &= ~(1 << m); return true; }
    }
  }
  return false;
}

function whatIf(p: Network, c: C): boolean {
  for (let i = 0; i < c.length; i++) {
    const ms = masks(c[i]);
    if (ms.length < 2) continue;
    for (const m of ms) {
      const t = c.slice();
      t[i] = 1 << m;
      if (!reduce(p, t, 3, new Set())) { c[i] &= ~(1 << m); return true; }
    }
  }
  return false;
}

const single = (set: number) => (set && !(set & (set - 1)) ? 31 - Math.clz32(set) : -1);

/** Turn counts that show mask m for tile i. */
const turnsFor = (p: Network, i: number, m: number) => p.options[i].find((o) => o.mask === m)!.turns;

/**
 * One technique at a time, easiest first, from the start: the first tiles the
 * steps settle that are not yet turned that way are the hint, named by the
 * step that settled them.
 */
export function deductions(p: Network, v: ArrayLike<number>): Deduction[] {
  const c = init(p);
  const wrong = (set: Iterable<number>) => [...set].filter((i) => { const m = single(c[i]); return m >= 0 && turn(p.tiles[i], v[i]) !== m; });
  const out = (tech: string, tiles: number[]) => tiles.map((i) => ({ technique: tech, set: [{ i, v: turnsFor(p, i, single(c[i])) }], focus: [i] }));
  // Tiles settled from the start (a locked tile, or one with a single look).
  const first = wrong(c.keys());
  if (first.length) return out('edges', first);
  const steps: [string, () => boolean | null][] = [
    ['edges', () => match(p, c)],
    ['no-loop', () => noLoop(p, c)],
    ['closed-off', () => closedOff(p, c)],
    ['way-out', () => wayOut(p, c)],
    ['short-chain', () => shortChain(p, c)],
    ['what-if', () => whatIf(p, c)],
  ];
  for (let guard = 0; guard < 4000; guard++) {
    let moved = false;
    for (const [tech, f] of steps) {
      const before = c.slice();
      const r = f();
      if (r === null || c.some((x) => !x)) return [];
      if (!r) continue;
      const fresh = wrong([...c.keys()].filter((i) => single(before[i]) < 0 && single(c[i]) >= 0));
      if (fresh.length) return out(tech, fresh);
      moved = true;
      break;
    }
    if (!moved) return [];
  }
  return [];
}

export function grade(p: Network): { tier: number; steps: number } {
  const c = init(p);
  let steps = 0;
  for (const maxTier of [1, 2, 3]) {
    reduce(p, c, maxTier, new Set());
    steps++;
    if (c.every((x) => single(x) >= 0)) return { tier: maxTier, steps };
  }
  {
    const t = c.slice();
    let ok = true;
    for (let guard = 0; guard < 400 && !t.every((x) => single(x) >= 0); guard++) { if (!shortChain(p, t)) { ok = false; break; } reduce(p, t, 3, new Set()); steps++; }
    if (ok && t.every((x) => single(x) >= 0)) return { tier: 4, steps };
  }
  let guard = 0;
  while (!c.every((x) => single(x) >= 0) && guard++ < 400) { if (!whatIf(p, c)) return { tier: 0, steps }; reduce(p, c, 3, new Set()); steps++; }
  return c.every((x) => single(x) >= 0) ? { tier: 5, steps } : { tier: 0, steps };
}

export function solutions(p: Network, limit = 2): number[][] {
  const out: number[][] = [];
  const rec = (c: C) => {
    if (out.length >= limit) return;
    if (!reduce(p, c, 3, new Set())) return;
    let best = -1, bc = 99;
    for (let i = 0; i < c.length; i++) { const n = masks(c[i]).length; if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) { const ms = Array.from(c, single); if (isSolvedMasks(p.size, ms, p.wrap)) out.push(ms); return; }
    for (const m of masks(c[best])) {
      const t = c.slice();
      t[best] = 1 << m;
      rec(t);
      if (out.length >= limit) return;
    }
  };
  rec(init(p));
  return out;
}
export const countSolutions = (p: Network, limit = 2) => solutions(p, limit).length;

/** Tiles joined to the centre tile through pipes that meet. */
export function lit(p: Network, v: ArrayLike<number>): Uint8Array {
  const N = p.size, ms = p.tiles.map((m, i) => turn(m, v[i] ?? 0));
  const out = new Uint8Array(N * N), src = Math.floor(N / 2) * N + Math.floor(N / 2), stack = [src];
  out[src] = 1;
  while (stack.length) {
    const i = stack.pop()!;
    for (let d = 0; d < 4; d++) {
      if (!(ms[i] & (1 << d))) continue;
      const j = nb(N, i, d, p.wrap);
      if (j < 0 || out[j] || !(ms[j] & (1 << opposite(d)))) continue;
      out[j] = 1;
      stack.push(j);
    }
  }
  return out;
}

export function isSolvedMasks(N: number, ms: number[], wrap = false): boolean {
  let links = 0;
  for (let i = 0; i < N * N; i++) for (let d = 0; d < 4; d++) {
    if (!(ms[i] & (1 << d))) continue;
    const j = nb(N, i, d, wrap);
    if (j < 0 || !(ms[j] & (1 << opposite(d)))) return false;
    links++;
  }
  // Every end meets another, so a tree has exactly N²-1 links and reaches every tile.
  if (links / 2 !== N * N - 1) return false;
  const seen = new Uint8Array(N * N), stack = [0];
  seen[0] = 1;
  let k = 0;
  while (stack.length) {
    const i = stack.pop()!;
    k++;
    for (let d = 0; d < 4; d++) { const j = nb(N, i, d, wrap); if (ms[i] & (1 << d) && j >= 0 && !seen[j]) { seen[j] = 1; stack.push(j); } }
  }
  return k === N * N;
}

export const isSolved = (p: Network, v: ArrayLike<number>) => isSolvedMasks(p.size, p.tiles.map((m, i) => turn(m, v[i] ?? 0)), p.wrap);
