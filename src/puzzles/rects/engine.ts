/**
 * Rectangles: split the grid into rectangles so that each holds exactly one
 * number, equal to its area in cells.
 *
 * The solver lists every rectangle each number could own and strikes out the
 * ones that can't work. A cell's value is the owning clue's index + 1.
 */
import type { Deduction, Technique } from '../kit';

export interface RectsData { rows: number; cols: number; clues: { i: number; n: number }[] }
export interface Rect { r: number; c: number; h: number; w: number; cells: number[] }
export interface Rects extends RectsData { cands: Rect[][]; clueAt: Int16Array }

export function rectCells(cols: number, r: number, c: number, h: number, w: number): number[] {
  const out: number[] = [];
  for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) out.push(y * cols + x);
  return out;
}

export function load(d: RectsData): Rects {
  const clueAt = new Int16Array(d.rows * d.cols).fill(-1);
  d.clues.forEach((q, k) => { clueAt[q.i] = k; });
  const cands = d.clues.map((q, k) => {
    const r0 = Math.floor(q.i / d.cols), c0 = q.i % d.cols, out: Rect[] = [];
    for (let h = 1; h <= q.n; h++) {
      if (q.n % h) continue;
      const w = q.n / h;
      if (h > d.rows || w > d.cols) continue;
      for (let r = Math.max(0, r0 - h + 1); r <= r0 && r + h <= d.rows; r++) for (let c = Math.max(0, c0 - w + 1); c <= c0 && c + w <= d.cols; c++) {
        const cells = rectCells(d.cols, r, c, h, w);
        if (cells.some((i) => clueAt[i] >= 0 && clueAt[i] !== k)) continue;
        out.push({ r, c, h, w, cells });
      }
    }
    return out;
  });
  return { ...d, cands, clueAt };
}

export const TECHNIQUES: Technique[] = [
  { id: 'one-fit', name: 'Only one fit', tier: 1, summary: 'A number has just one rectangle left that it could be. Its cells are settled, and no other rectangle may use them.' },
  { id: 'one-reach', name: 'Only one reaches', tier: 1, summary: 'A cell can only be reached by one number’s rectangles, so it belongs to that number.' },
  { id: 'overlap', name: 'Every way covers it', tier: 2, summary: 'Every rectangle a number could be covers certain cells, so those cells are its own and no other number may use them.' },
  { id: 'must-cover', name: 'Must cover', tier: 2, summary: 'A cell only one number can reach must be inside that number’s rectangle, which rules out its shapes that miss it.' },
  { id: 'squeeze', name: 'Squeezed out', tier: 3, summary: 'This shape would leave another number with no room, or strand a cell nobody can reach.' },
  { id: 'short-chain', name: 'Short chain', tier: 4, summary: 'Try a shape and follow two easy steps. If that already leaves a clash, the shape is ruled out. A short chain you can follow in your head.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Try a shape and follow the easier steps. If it leads to a clash, that shape is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

type Alive = Uint8Array[];
type Step = { technique: string; cells: number[] } | null;

/** For each cell, the clues that can still reach it. */
function coverOf(p: Rects, a: Alive): number[][] {
  const cov: number[][] = Array.from({ length: p.rows * p.cols }, () => []);
  p.cands.forEach((list, k) => list.forEach((rc, x) => {
    if (!a[k][x]) return;
    for (const i of rc.cells) { const cv = cov[i]; if (cv[cv.length - 1] !== k) cv.push(k); }
  }));
  return cov;
}

/** Cells every live shape of clue k covers. */
function core(p: Rects, a: Alive, k: number): number[] {
  let common: Set<number> | null = null;
  p.cands[k].forEach((rc, x) => {
    if (!a[k][x]) return;
    common = common ? new Set(rc.cells.filter((i) => common!.has(i))) : new Set(rc.cells);
  });
  return common ? [...common] : [];
}

function claim(p: Rects, a: Alive, k: number, cells: number[]): boolean {
  const set = new Set(cells);
  let hit = false;
  p.cands.forEach((list, j) => {
    if (j === k) return;
    list.forEach((rc, x) => { if (a[j][x] && rc.cells.some((i) => set.has(i))) { a[j][x] = 0; hit = true; } });
  });
  return hit;
}

function overlap(p: Rects, a: Alive, single: boolean): Step {
  for (let k = 0; k < p.clues.length; k++) {
    const live = a[k].reduce((s, x) => s + x, 0);
    if (single !== (live === 1)) continue;
    const cells = core(p, a, k);
    if (cells.length && claim(p, a, k, cells)) return { technique: single ? 'one-fit' : 'overlap', cells };
  }
  return null;
}

function mustCover(p: Rects, a: Alive): Step {
  const cov = coverOf(p, a);
  for (let i = 0; i < cov.length; i++) {
    if (cov[i].length !== 1) continue;
    const k = cov[i][0];
    let hit = false;
    p.cands[k].forEach((rc, x) => { if (a[k][x] && !rc.cells.includes(i)) { a[k][x] = 0; hit = true; } });
    if (hit) return { technique: 'must-cover', cells: [i, p.clues[k].i] };
  }
  return null;
}

export function contradiction(p: Rects, a: Alive): boolean {
  if (a.some((row) => !row.some((x) => x))) return true;
  return coverOf(p, a).some((c) => !c.length);
}

function squeeze(p: Rects, a: Alive): Step {
  for (let k = 0; k < p.clues.length; k++) {
    const live = a[k].reduce((s, x) => s + x, 0);
    if (live < 2) continue;
    for (let x = 0; x < a[k].length; x++) {
      if (!a[k][x]) continue;
      const t = a.map((row) => row.slice());
      t[k].fill(0); t[k][x] = 1;
      claim(p, t, k, p.cands[k][x].cells);
      if (contradiction(p, t)) { a[k][x] = 0; return { technique: 'squeeze', cells: p.cands[k][x].cells }; }
    }
  }
  return null;
}

const RULES: [number, (p: Rects, a: Alive) => Step][] = [
  [1, (p, a) => overlap(p, a, true)], [2, (p, a) => overlap(p, a, false)], [2, mustCover], [3, squeeze],
];

function reduce(p: Rects, a: Alive, maxTier: number, used?: Set<string>, limit = 3000) {
  for (let guard = 0; guard < limit; guard++) {
    let hit: Step = null;
    for (const [t, f] of RULES) {
      if (t > maxTier) continue;
      hit = f(p, a);
      if (hit) { used?.add(hit.technique); break; }
    }
    if (!hit || contradiction(p, a)) return;
  }
}

function shortChain(p: Rects, a: Alive): boolean {
  for (let k = 0; k < p.clues.length; k++) {
    if (a[k].reduce((s, x) => s + x, 0) < 2) continue;
    for (let x = 0; x < a[k].length; x++) {
      if (!a[k][x]) continue;
      const t = a.map((row) => row.slice());
      t[k].fill(0); t[k][x] = 1;
      if (contradiction(p, t)) { a[k][x] = 0; return true; }
      reduce(p, t, 3, undefined, 2);
      if (contradiction(p, t)) { a[k][x] = 0; return true; }
    }
  }
  return false;
}

function whatIf(p: Rects, a: Alive): boolean {
  for (let k = 0; k < p.clues.length; k++) {
    if (a[k].reduce((s, x) => s + x, 0) < 2) continue;
    for (let x = 0; x < a[k].length; x++) {
      if (!a[k][x]) continue;
      const t = a.map((row) => row.slice());
      t[k].fill(0); t[k][x] = 1;
      reduce(p, t, 3);
      if (contradiction(p, t)) { a[k][x] = 0; return true; }
    }
  }
  return false;
}

/** Live shapes, narrowed by cells the player has already given to a number. */
function start(p: Rects, v: ArrayLike<number>): Alive {
  const a = p.cands.map((list) => new Uint8Array(list.length).fill(1));
  for (let i = 0; i < v.length; i++) {
    const k = v[i] - 1;
    if (k < 0) continue;
    p.cands.forEach((list, j) => list.forEach((rc, x) => {
      const has = rc.cells.includes(i);
      if ((j === k && !has) || (j !== k && has)) a[j][x] = 0;
    }));
  }
  return a;
}

export function deductions(p: Rects, v: ArrayLike<number>): Deduction[] {
  const a = start(p, v);
  if (contradiction(p, a)) return [];
  const used = new Set<string>();
  const place = () => {
    const cov = coverOf(p, a), out: Deduction[] = [];
    const hardest = [...used].sort((x, y) => TIER[y] - TIER[x])[0];
    const byClue = new Map<number, number[]>();
    for (let i = 0; i < cov.length; i++) if (!v[i] && cov[i].length === 1) byClue.set(cov[i][0], [...(byClue.get(cov[i][0]) ?? []), i]);
    for (const [k, cells] of byClue) {
      const one = a[k].reduce((s, x) => s + x, 0) === 1;
      out.push({ technique: hardest ?? (one ? 'one-fit' : 'one-reach'), set: cells.map((i) => ({ i, v: k + 1 })), focus: [p.clues[k].i, ...cells] });
    }
    return out;
  };
  for (let tier = 1; tier <= 5; tier++) {
    if (tier <= 3) reduce(p, a, tier, used);
    if (tier === 4) { let guard = 0; while (!place().length && guard++ < 200 && shortChain(p, a)) { used.add('short-chain'); reduce(p, a, 3, used); } }
    if (tier === 5) {
      let guard = 0;
      while (!place().length && guard++ < 200 && whatIf(p, a)) { used.add('what-if'); reduce(p, a, 3, used); }
    }
    const pl = place();
    if (pl.length) return pl;
  }
  return [];
}

export function grade(p: Rects): { tier: number; steps: number } {
  const v = new Array(p.rows * p.cols).fill(0);
  let tier = 1, steps = 0;
  while (v.some((x) => !x)) {
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) { v[s.i] = s.v; steps++; }
    if (steps > 2000) return { tier: 0, steps };
  }
  return { tier, steps };
}

export function countSolutions(p: Rects, limit = 2): number {
  let found = 0;
  const rec = (a: Alive) => {
    if (found >= limit) return;
    reduce(p, a, 2);
    if (contradiction(p, a)) return;
    let best = -1, bc = 1e9;
    a.forEach((row, k) => { const n = row.reduce((s, x) => s + x, 0); if (n > 1 && n < bc) { bc = n; best = k; } });
    if (best < 0) { found++; return; }
    for (let x = 0; x < a[best].length; x++) {
      if (!a[best][x]) continue;
      const t = a.map((row) => row.slice());
      t[best].fill(0); t[best][x] = 1;
      claim(p, t, best, p.cands[best][x].cells);
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(start(p, []));
  return found;
}

/** A full assignment is right when every number owns a rectangle of its size and nothing else. */
export function satisfies(p: Rects, v: ArrayLike<number>): boolean {
  return p.clues.every((q, k) => {
    const cells: number[] = [];
    for (let i = 0; i < v.length; i++) if (v[i] === k + 1) cells.push(i);
    if (cells.length !== q.n || !cells.includes(q.i)) return false;
    const rs = cells.map((i) => Math.floor(i / p.cols)), cs = cells.map((i) => i % p.cols);
    const h = Math.max(...rs) - Math.min(...rs) + 1, w = Math.max(...cs) - Math.min(...cs) + 1;
    return h * w === q.n;
  }) && Array.from(v).every((x) => x > 0);
}
