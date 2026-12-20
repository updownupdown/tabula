/**
 * Islands: shade the sea. Each number sits on an island of exactly that many
 * cells, one number per island; islands never touch side by side. All the
 * sea is connected, and the sea never forms a 2×2 pool.
 *
 * Cell values while solving: 0 unknown, 1 sea, 2 land.
 */
import type { Deduction, Technique } from '../kit';

export interface IslandsData { rows: number; cols: number; clues: number[] }
export interface Islands extends IslandsData { nb: number[][]; seaTotal: number }

export const SEA = 1, LAND = 2;

export const TECHNIQUES: Technique[] = [
  { id: 'complete', name: 'Finished island', tier: 1, summary: 'An island with all its cells is closed: every cell around it is sea.' },
  { id: 'two-islands', name: 'Between two islands', tier: 1, summary: 'A cell touching two different numbered islands would join them, so it must be sea.' },
  { id: 'only-way', name: 'Only way out', tier: 2, summary: 'An island (or a stretch of sea) that still needs to grow but has just one free neighbour must grow into it.' },
  { id: 'no-pool', name: 'No pools', tier: 2, summary: 'Three sea cells in a 2×2 square: the fourth must be land.' },
  { id: 'out-of-reach', name: 'Out of reach', tier: 2, summary: 'No island can stretch far enough to reach this cell, so it is sea.' },
  { id: 'must-grow', name: 'Must pass through', tier: 3, summary: 'Without this cell, an island could no longer reach enough cells to make its size. So the island grows through it.' },
  { id: 'sea-escape', name: 'Keep the sea open', tier: 3, summary: 'Land here would wall off part of the sea from the rest, so this cell is sea.' },
  { id: 'island-shapes', name: 'Every way to finish', tier: 3, summary: 'An island has only a few ways left to reach its size. A cell all of them use is land; a cell all of them touch is sea.' },
  { id: 'pool-breaker', name: 'Who breaks the pool', tier: 3, summary: 'A 2×2 of sea-to-be needs a land cell, and only one island can reach it. That island has to grow there.' },
  { id: 'short-chain', name: 'Short chain', tier: 4, summary: 'Suppose a cell is land (or sea) and take two easy steps. If a rule already breaks, the cell is the other one. A short chain you can follow in your head.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a cell as land (or sea) and follow the easier steps. If that breaks a rule, it’s the other one.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

export function load(d: IslandsData): Islands {
  const { rows, cols } = d;
  const nb: number[][] = [];
  for (let i = 0; i < rows * cols; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    nb.push([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < rows && b < cols).map(([a, b]) => a * cols + b));
  }
  const seaTotal = rows * cols - d.clues.reduce((a, x) => a + x, 0);
  return { ...d, nb, seaTotal };
}

const isLand = (p: Islands, v: ArrayLike<number>, i: number) => v[i] === LAND || p.clues[i] > 0;

interface Comp { cells: number[]; clue: number; clues: number; open: number[] }

/** Connected groups of cells with value `kind` (land includes clue cells). */
function comps(p: Islands, v: ArrayLike<number>, kind: number): { list: Comp[]; of: Int32Array } {
  const N = p.rows * p.cols;
  const of = new Int32Array(N).fill(-1);
  const list: Comp[] = [];
  const is = (i: number) => (kind === LAND ? isLand(p, v, i) : v[i] === SEA);
  for (let s = 0; s < N; s++) {
    if (of[s] >= 0 || !is(s)) continue;
    const k = list.length;
    const cells: number[] = [];
    const open = new Set<number>();
    const st = [s];
    of[s] = k;
    while (st.length) {
      const i = st.pop()!;
      cells.push(i);
      for (const j of p.nb[i]) {
        if (is(j)) { if (of[j] < 0) { of[j] = k; st.push(j); } } else if (!v[j] && !p.clues[j]) open.add(j);
      }
    }
    const cl = cells.filter((i) => p.clues[i]);
    list.push({ cells, clue: cl.length === 1 ? p.clues[cl[0]] : 0, clues: cl.length, open: [...open] });
  }
  return { list, of };
}

type Step = Deduction;

function tier1(p: Islands, v: ArrayLike<number>): Step | null {
  const { list, of } = comps(p, v, LAND);
  for (const c of list) {
    if (c.clue && c.cells.length === c.clue && c.open.length) return { technique: 'complete', set: c.open.map((i) => ({ i, v: SEA })), focus: c.cells };
  }
  const N = p.rows * p.cols;
  for (let i = 0; i < N; i++) {
    if (v[i] || p.clues[i]) continue;
    const touching = new Set<number>();
    for (const j of p.nb[i]) if (of[j] >= 0 && list[of[j]].clues) touching.add(of[j]);
    if (touching.size >= 2) return { technique: 'two-islands', set: [{ i, v: SEA }], focus: [i, ...[...touching].flatMap((k) => list[k].cells)] };
  }
  return null;
}

function tier2(p: Islands, v: ArrayLike<number>): Step | null {
  const land = comps(p, v, LAND);
  for (const c of land.list) {
    const grow = c.clue ? c.cells.length < c.clue : c.clues === 0;
    if (grow && c.open.length === 1) return { technique: 'only-way', set: [{ i: c.open[0], v: LAND }], focus: c.cells };
  }
  const sea = comps(p, v, SEA);
  if (sea.list.length > 1 || (sea.list[0] && sea.list[0].cells.length < p.seaTotal)) {
    for (const c of sea.list) if (c.open.length === 1 && c.cells.length < p.seaTotal) return { technique: 'only-way', set: [{ i: c.open[0], v: SEA }], focus: c.cells };
  }
  const { rows, cols } = p;
  for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) {
    const q = [r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1];
    const seaN = q.filter((i) => v[i] === SEA).length;
    const un = q.filter((i) => !v[i] && !p.clues[i]);
    if (seaN === 3 && un.length === 1) return { technique: 'no-pool', set: [{ i: un[0], v: LAND }], focus: q };
  }
  const ok = reachable(p, v);
  const out: number[] = [];
  for (let i = 0; i < ok.length; i++) if (!ok[i] && !v[i] && !p.clues[i]) out.push(i);
  return out.length ? { technique: 'out-of-reach', set: out.slice(0, 6).map((i) => ({ i, v: SEA })), focus: out.slice(0, 6) } : null;
}

/**
 * The cells a numbered island could still take, within reach of its size, never stepping beside another
 * numbered island. `skip` is a cell to treat as sea. An unnumbered stretch of land counts cell by cell,
 * which can only over-count, so a shortfall is always real.
 */
function reachOf(p: Islands, v: ArrayLike<number>, land: { list: Comp[]; of: Int32Array }, k: number, skip = -1): number[] {
  const c = land.list[k], { of, list } = land;
  const left = c.clue - c.cells.length;
  const seen = new Set<number>(c.cells);
  const got: number[] = [];
  let frontier = c.cells.slice();
  for (let d = 1; d <= left && frontier.length; d++) {
    const next: number[] = [];
    for (const i of frontier) for (const j of p.nb[i]) {
      if (seen.has(j) || j === skip || v[j] === SEA) continue;
      if (of[j] >= 0 && of[j] !== k && list[of[j]].clues) continue;
      if (p.nb[j].some((x) => of[x] >= 0 && of[x] !== k && list[of[x]].clues)) continue;
      seen.add(j);
      got.push(j);
      next.push(j);
    }
    frontier = next;
  }
  return got;
}

/** Cells some numbered island could still grow into. */
function reachable(p: Islands, v: ArrayLike<number>): Uint8Array {
  const land = comps(p, v, LAND);
  const ok = new Uint8Array(p.rows * p.cols);
  land.list.forEach((c, k) => {
    for (const i of c.cells) ok[i] = 1;
    if (c.clue && c.clues === 1 && c.cells.length < c.clue) for (const j of reachOf(p, v, land, k)) ok[j] = 1;
  });
  return ok;
}

/** Could all the sea still join up (and be big enough) if `extra` were land? */
function seaCanJoin(p: Islands, v: ArrayLike<number>, extra = -1): boolean {
  const N = p.rows * p.cols;
  let start = -1, seaN = 0;
  for (let i = 0; i < N; i++) if (v[i] === SEA) { seaN++; if (start < 0) start = i; }
  if (start < 0) return true;
  const open = (i: number) => i !== extra && !isLand(p, v, i);
  const seen = new Uint8Array(N);
  const st = [start];
  seen[start] = 1;
  let size = 0, found = 0;
  while (st.length) {
    const i = st.pop()!;
    size++;
    if (v[i] === SEA) found++;
    for (const j of p.nb[i]) if (!seen[j] && open(j)) { seen[j] = 1; st.push(j); }
  }
  return found === seaN && size >= p.seaTotal;
}


/**
 * Every way island k could still be finished: connected sets of cells of its size that hold its cells,
 * cover no sea, never step beside another island's land, and leave the sea able to join up.
 * Returns null when there are more than `cap` ways (too many to say anything).
 */
function shapesOf(p: Islands, v: ArrayLike<number>, land: { list: Comp[]; of: Int32Array }, k: number, cap: number): number[][] | null {
  const c = land.list[k], { of } = land;
  const S = c.clue;
  const ok = (j: number) => {
    if (v[j] === SEA) return false;
    if (of[j] >= 0 && of[j] !== k) return !land.list[of[j]].clues; // an unnumbered stretch can be taken in
    return !p.nb[j].some((x) => of[x] >= 0 && of[x] !== k && land.list[of[x]].clues);
  };
  const out: number[][] = [];
  const poly = c.cells.slice();
  const inPoly = new Set(poly);
  const near = new Set(poly);
  const start: number[] = [];
  for (const i of poly) for (const j of p.nb[i]) if (!near.has(j)) { near.add(j); if (ok(j)) start.push(j); }
  let over = false;
  const done = () => {
    // Land beside the shape would join it; the shape must take it in.
    for (const i of poly) for (const j of p.nb[i]) if (!inPoly.has(j) && isLand(p, v, j)) return;
    const t = Uint8Array.from(v);
    for (const i of poly) t[i] = LAND;
    for (const i of poly) for (const j of p.nb[i]) if (!inPoly.has(j)) t[j] = SEA;
    if (!seaCanJoin(p, t)) return;
    out.push(poly.slice());
    if (out.length > cap) over = true;
  };
  let budget = cap * 200;
  const rec = (untried: number[]) => {
    while (untried.length && !over) {
      if (--budget < 0) { over = true; return; }
      const x = untried.pop()!;
      poly.push(x); inPoly.add(x);
      if (poly.length === S) done();
      else {
        const added: number[] = [];
        for (const j of p.nb[x]) if (!near.has(j)) { near.add(j); added.push(j); }
        rec(untried.concat(added.filter(ok)));
        for (const j of added) near.delete(j);
      }
      poly.pop(); inPoly.delete(x);
    }
  };
  if (poly.length === S) done(); else rec(start);
  return over ? null : out;
}

interface ShapeView { step: Step | null; dead: boolean }

/** What the ways each island could still be finished say, with at most `cap` ways per island. */
function shapeView(p: Islands, v: ArrayLike<number>, cap: number): ShapeView {
  const land = comps(p, v, LAND);
  const N = p.rows * p.cols;
  const all: (number[][] | null)[] = [];
  for (let k = 0; k < land.list.length; k++) {
    const c = land.list[k];
    if (!c.clue || c.clues !== 1 || c.cells.length >= c.clue) { all.push(null); continue; }
    const sh = shapesOf(p, v, land, k, cap);
    if (sh && !sh.length) return { step: null, dead: true };
    all.push(sh);
  }
  const verdict = (k: number, list: number[][], tech: string, focusExtra: number[] = []): Step | null => {
    const cnt = new Int32Array(N), edge = new Int32Array(N);
    for (const t of list) {
      const inT = new Set(t);
      const b = new Set<number>();
      for (const i of t) { cnt[i]++; for (const j of p.nb[i]) if (!inT.has(j)) b.add(j); }
      for (const j of b) edge[j]++;
    }
    for (let i = 0; i < N; i++) {
      if (v[i] || p.clues[i]) continue;
      if (cnt[i] === list.length) return { technique: tech, set: [{ i, v: LAND }], focus: [...land.list[k].cells, i, ...focusExtra] };
      if (edge[i] === list.length) return { technique: tech, set: [{ i, v: SEA }], focus: [...land.list[k].cells, i, ...focusExtra] };
    }
    return null;
  };
  for (let k = 0; k < all.length; k++) { const sh = all[k]; if (sh) { const s = verdict(k, sh, 'island-shapes'); if (s) return { step: s, dead: false }; } }
  // A 2×2 with no land yet needs some island to reach it.
  const { rows, cols } = p;
  for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) {
    const q = [r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1];
    if (q.some((i) => isLand(p, v, i))) continue;
    let who = -1, many = false;
    for (let k = 0; k < all.length && !many; k++) {
      const c2 = land.list[k];
      if (!c2.clue || c2.clues !== 1 || c2.cells.length >= c2.clue) continue;
      const sh = all[k];
      const reach = sh ? sh.some((t) => t.some((i) => q.includes(i))) : true;
      if (reach) { if (who >= 0) many = true; else who = k; }
    }
    // Unnumbered land could also break it, if it is still to join an island; leave those boards be.
    if (many || land.list.some((x) => !x.clues)) continue;
    if (who < 0) return { step: null, dead: true };
    const sh = all[who];
    if (!sh) continue;
    const s = verdict(who, sh.filter((t) => t.some((i) => q.includes(i))), 'pool-breaker', q);
    if (s) return { step: s, dead: false };
  }
  return { step: null, dead: false };
}

/** Few enough ways to finish an island that a player could picture them all. */
const HUMAN_SHAPES = 24;

function tier3(p: Islands, v: ArrayLike<number>): Step | null {
  const land = comps(p, v, LAND);
  for (let k = 0; k < land.list.length; k++) {
    const c = land.list[k];
    if (!c.clue || c.clues !== 1 || c.cells.length >= c.clue) continue;
    const left = c.clue - c.cells.length;
    const all = reachOf(p, v, land, k);
    if (all.length < left) continue; // contradiction(), not a step
    // Only cells beside the island can be checked cheaply as "first steps"; any cell works, so try them all.
    for (const x of all) {
      if (v[x]) continue;
      if (reachOf(p, v, land, k, x).length < left) return { technique: 'must-grow', set: [{ i: x, v: LAND }], focus: [...c.cells, x] };
    }
  }
  const N = p.rows * p.cols;
  for (let i = 0; i < N; i++) {
    if (v[i] || p.clues[i]) continue;
    if (!seaCanJoin(p, v, i)) return { technique: 'sea-escape', set: [{ i, v: SEA }], focus: [i] };
  }
  return shapeView(p, v, HUMAN_SHAPES).step;
}

const STEPS: [number, (p: Islands, v: ArrayLike<number>) => Step | null][] = [[1, tier1], [2, tier2], [3, tier3]];

export function contradiction(p: Islands, v: ArrayLike<number>): boolean {
  const { rows, cols } = p;
  for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) {
    const q = [r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1];
    if (q.every((i) => v[i] === SEA)) return true;
  }
  const land = comps(p, v, LAND);
  let landN = 0;
  for (let k = 0; k < land.list.length; k++) {
    const c = land.list[k];
    landN += c.cells.length;
    if (c.clues > 1) return true;
    if (c.clue && c.cells.length > c.clue) return true;
    if (c.clue && c.cells.length < c.clue && (!c.open.length || reachOf(p, v, land, k).length < c.clue - c.cells.length)) return true;
    if (!c.clues && !c.open.length) return true;
  }
  if (landN > rows * cols - p.seaTotal) return true;
  // Sea must be able to join up through unknown cells, and have room for all of it.
  if (!seaCanJoin(p, v)) return true;
  let seaN = 0;
  for (let i = 0; i < rows * cols; i++) if (v[i] === SEA) seaN++;
  if (seaN > p.seaTotal) return true;
  return false;
}

function propagate(p: Islands, v: Uint8Array, maxTier: number, limit = 2000, deep = 0): boolean {
  for (let guard = 0; guard < limit; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Step | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit && deep) {
      // The solver's own search can look at many more ways to finish an island than a player would.
      const sv = shapeView(p, v, deep);
      if (sv.dead) return false;
      hit = sv.step;
    }
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return !contradiction(p, v);
}

/** Unknown cells in a useful order to try: those beside land first. */
function tryOrder(p: Islands, v: ArrayLike<number>): number[] {
  const near: number[] = [], rest: number[] = [];
  for (let i = 0; i < v.length; i++) {
    if (v[i] || p.clues[i]) continue;
    (p.nb[i].some((j) => isLand(p, v, j)) ? near : rest).push(i);
  }
  return near.concat(rest);
}

function shortChain(p: Islands, v: ArrayLike<number>): Step | null {
  for (const i of tryOrder(p, v)) {
    for (const g of [LAND, SEA]) {
      const t = Uint8Array.from(v);
      t[i] = g;
      if (!propagate(p, t, 3, 2)) return { technique: 'short-chain', set: [{ i, v: g === SEA ? LAND : SEA }], focus: [i] };
    }
  }
  return null;
}

function whatIf(p: Islands, v: ArrayLike<number>): Step | null {
  for (const i of tryOrder(p, v)) {
    for (const g of [LAND, SEA]) {
      const t = Uint8Array.from(v);
      t[i] = g;
      if (!propagate(p, t, 3)) return { technique: 'what-if', set: [{ i, v: g === SEA ? LAND : SEA }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: Islands, v: ArrayLike<number>): Deduction[] {
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const c = shortChain(p, v);
  if (c) return [c];
  const w = whatIf(p, v);
  return w ? [w] : [];
}

/** A full answer is right when no rule is broken and the sea is all one piece. */
export function isSolved(p: Islands, v: ArrayLike<number>): boolean {
  const u = Uint8Array.from(v, (x, i) => (p.clues[i] ? LAND : x === LAND ? LAND : SEA));
  if (contradiction(p, u)) return false;
  const land = comps(p, u, LAND);
  if (land.list.some((c) => c.clues !== 1 || c.cells.length !== c.clue)) return false;
  return comps(p, u, SEA).list.length <= 1;
}

const startState = (p: Islands) => Uint8Array.from(p.clues, (x) => (x ? LAND : 0));

/** The hardest step a step-by-step solve needs (0 if it gets stuck), and how many steps it takes. */
export function grade(p: Islands, maxTier = 5): { tier: number; steps: number; techs: string[] } {
  const v = startState(p);
  let tier = 1, steps = 0;
  const techs: string[] = [];
  for (let guard = 0; guard < 2000; guard++) {
    if (!v.some((x, i) => !x && !p.clues[i])) return isSolved(p, v) ? { tier, steps, techs } : { tier: 0, steps, techs };
    let ds: Deduction[] = [];
    for (const [t, f] of STEPS) { const s = f(p, v); if (s) { ds = [s]; break; } if (t >= maxTier) break; }
    if (!ds.length && maxTier >= 4) { const c = shortChain(p, v); if (c) ds = [c]; }
    if (!ds.length && maxTier >= 5) { const w = whatIf(p, v); if (w) ds = [w]; }
    if (!ds.length) return { tier: 0, steps, techs };
    tier = Math.max(tier, TIER[ds[0].technique]);
    techs.push(ds[0].technique);
    for (const s of ds[0].set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps, techs };
}

/** Up to `limit` solutions as land/sea arrays; `complete` is false if the search ran too long to be sure there are no more. */
export function solutions(p: Islands, limit = 2, budget = 20000): { sols: Uint8Array[]; complete: boolean } {
  const sols: Uint8Array[] = [];
  let nodes = 0;
  const rec = (v: Uint8Array) => {
    if (sols.length >= limit || ++nodes > budget) return;
    if (!propagate(p, v, 2, 2000, 0)) return;
    const order = tryOrder(p, v);
    if (!order.length) { if (isSolved(p, v)) sols.push(Uint8Array.from(v, (x, i) => (p.clues[i] || x === LAND ? LAND : SEA))); return; }
    const i = order[0];
    for (const g of [LAND, SEA]) { const t = Uint8Array.from(v); t[i] = g; rec(t); if (sols.length >= limit) return; }
  };
  rec(startState(p));
  return { sols, complete: nodes <= budget };
}

/** Solutions, up to `limit`; -1 if the search ran too long to tell. */
export function countSolutions(p: Islands, limit = 2, budget = 20000): number {
  const r = solutions(p, limit, budget);
  return r.complete || r.sols.length >= limit ? r.sols.length : -1;
}
