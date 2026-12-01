/**
 * Number Path: fill the grid with 1 up to the number of cells so that each
 * number touches the next one, side by side or at a corner. Some numbers are
 * given, always including the first and the last.
 *
 * The solver keeps, for every number, the cells it could still sit in.
 */
import type { Deduction, Technique } from '../kit';

export interface NumPathData { rows: number; cols: number; givens: number[] }
export interface NumPath extends NumPathData { n: number; nb: number[][] }

export function load(d: NumPathData): NumPath {
  const n = d.rows * d.cols;
  const nb = Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / d.cols), c = i % d.cols, o: number[] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if ((dr || dc) && rr >= 0 && cc >= 0 && rr < d.rows && cc < d.cols) o.push(rr * d.cols + cc);
    }
    return o;
  });
  return { ...d, n, nb };
}

export const dist = (p: NumPath, a: number, b: number) => Math.max(Math.abs(Math.floor(a / p.cols) - Math.floor(b / p.cols)), Math.abs((a % p.cols) - (b % p.cols)));

export const TECHNIQUES: Technique[] = [
  { id: 'reach', name: 'Within reach', tier: 1, summary: 'A number must be close enough to the numbers before and after it: n steps apart means at most n cells away.' },
  { id: 'chain', name: 'Follow the chain', tier: 2, summary: 'A number has to touch a cell its neighbours can use. Working along the chain rules cells out.' },
  { id: 'only-cell', name: 'Only fits one', tier: 2, summary: 'Just one number can still go in this empty cell, so it goes here.' },
  { id: 'pair', name: 'Pairs', tier: 3, summary: 'Two numbers share the same two cells between them, so no other number can use those cells.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Try a number in a cell and follow the easier steps. If it leads to a clash, it can’t go there.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

/** P[k * n + c] = 1 while number k may sit in cell c (k from 1). */
type Poss = Uint8Array;
type Step = { technique: string; cells: number[] } | null;

const cellsOf = (p: NumPath, P: Poss, k: number) => { const o: number[] = []; for (let c = 0; c < p.n; c++) if (P[k * p.n + c]) o.push(c); return o; };
const fixedAt = (p: NumPath, P: Poss, k: number) => { let at = -1; for (let c = 0; c < p.n; c++) if (P[k * p.n + c]) { if (at >= 0) return -1; at = c; } return at; };

function start(p: NumPath, v: ArrayLike<number>): Poss {
  const P = new Uint8Array((p.n + 1) * p.n);
  const where = new Int32Array(p.n + 1).fill(-1);
  for (let c = 0; c < p.n; c++) if (v[c]) where[v[c]] = c;
  for (let k = 1; k <= p.n; k++) {
    if (where[k] >= 0) { P[k * p.n + where[k]] = 1; continue; }
    for (let c = 0; c < p.n; c++) if (!v[c]) P[k * p.n + c] = 1;
  }
  return P;
}

/** Remove fixed numbers' cells from everyone else. */
function settle(p: NumPath, P: Poss): boolean {
  let hit = false;
  for (let k = 1; k <= p.n; k++) {
    const at = fixedAt(p, P, k);
    if (at < 0) continue;
    for (let j = 1; j <= p.n; j++) if (j !== k && P[j * p.n + at]) { P[j * p.n + at] = 0; hit = true; }
  }
  return hit;
}

function reach(p: NumPath, P: Poss): Step {
  const fixed: [number, number][] = [];
  for (let k = 1; k <= p.n; k++) { const at = fixedAt(p, P, k); if (at >= 0) fixed.push([k, at]); }
  let hit = false;
  const touched: number[] = [];
  for (let k = 1; k <= p.n; k++) {
    let lo: [number, number] | null = null, hi: [number, number] | null = null;
    for (const f of fixed) { if (f[0] < k) lo = f; else if (f[0] > k && !hi) hi = f; }
    if (fixed.some((f) => f[0] === k)) continue;
    for (let c = 0; c < p.n; c++) {
      if (!P[k * p.n + c]) continue;
      if ((lo && dist(p, c, lo[1]) > k - lo[0]) || (hi && dist(p, c, hi[1]) > hi[0] - k)) { P[k * p.n + c] = 0; hit = true; touched.push(c); }
    }
  }
  if (settle(p, P)) hit = true;
  return hit ? { technique: 'reach', cells: touched.slice(0, 6) } : null;
}

function chain(p: NumPath, P: Poss): Step {
  for (let k = 1; k <= p.n; k++) {
    for (const j of [k - 1, k + 1]) {
      if (j < 1 || j > p.n) continue;
      const near = new Uint8Array(p.n);
      for (let c = 0; c < p.n; c++) if (P[j * p.n + c]) for (const x of p.nb[c]) near[x] = 1;
      const cut: number[] = [];
      for (let c = 0; c < p.n; c++) if (P[k * p.n + c] && !near[c]) { P[k * p.n + c] = 0; cut.push(c); }
      if (cut.length) { settle(p, P); return { technique: 'chain', cells: cut }; }
    }
  }
  return null;
}

function onlyCell(p: NumPath, P: Poss): Step {
  for (let c = 0; c < p.n; c++) {
    let only = -1, cnt = 0;
    for (let k = 1; k <= p.n; k++) if (P[k * p.n + c]) { cnt++; only = k; }
    if (cnt !== 1 || fixedAt(p, P, only) === c) continue;
    for (let x = 0; x < p.n; x++) P[only * p.n + x] = x === c ? 1 : 0;
    settle(p, P);
    return { technique: 'only-cell', cells: [c] };
  }
  return null;
}

function pair(p: NumPath, P: Poss): Step {
  const two: { k: number; cs: number[] }[] = [];
  for (let k = 1; k <= p.n; k++) { const cs = cellsOf(p, P, k); if (cs.length === 2) two.push({ k, cs }); }
  for (let a = 0; a < two.length; a++) for (let b = a + 1; b < two.length; b++) {
    if (two[a].cs.join() !== two[b].cs.join()) continue;
    let hit = false;
    for (let k = 1; k <= p.n; k++) if (k !== two[a].k && k !== two[b].k) for (const c of two[a].cs) if (P[k * p.n + c]) { P[k * p.n + c] = 0; hit = true; }
    if (hit) return { technique: 'pair', cells: two[a].cs };
  }
  return null;
}

const RULES: [number, (p: NumPath, P: Poss) => Step][] = [[1, reach], [2, chain], [2, onlyCell], [3, pair]];

export function contradiction(p: NumPath, P: Poss): boolean {
  for (let k = 1; k <= p.n; k++) if (fixedAt(p, P, k) === -1 && !cellsOf(p, P, k).length) return true;
  for (let c = 0; c < p.n; c++) { let any = false, fixedHere = 0; for (let k = 1; k <= p.n; k++) if (P[k * p.n + c]) { any = true; if (fixedAt(p, P, k) === c) fixedHere++; } if (!any || fixedHere > 1) return true; }
  for (let k = 1; k < p.n; k++) { const a = fixedAt(p, P, k), b = fixedAt(p, P, k + 1); if (a >= 0 && b >= 0 && dist(p, a, b) !== 1) return true; }
  return false;
}

function reduce(p: NumPath, P: Poss, maxTier: number, used?: Set<string>) {
  for (let guard = 0; guard < 4000; guard++) {
    let hit: Step = null;
    for (const [t, f] of RULES) {
      if (t > maxTier) continue;
      hit = f(p, P);
      if (hit) { used?.add(hit.technique); break; }
    }
    if (!hit || contradiction(p, P)) return;
  }
}

function whatIf(p: NumPath, P: Poss): boolean {
  for (let k = 1; k <= p.n; k++) {
    const cs = cellsOf(p, P, k);
    if (cs.length < 2) continue;
    for (const c of cs) {
      const t = P.slice();
      for (const x of cs) t[k * p.n + x] = x === c ? 1 : 0;
      settle(p, t);
      reduce(p, t, 3);
      if (contradiction(p, t)) { P[k * p.n + c] = 0; return true; }
    }
  }
  return false;
}

export function deductions(p: NumPath, v: ArrayLike<number>): Deduction[] {
  const vv = Array.from({ length: p.n }, (_, i) => p.givens[i] || v[i]);
  const P = start(p, vv);
  settle(p, P);
  if (contradiction(p, P)) return [];
  const used = new Set<string>();
  const shown = new Set(vv.filter(Boolean));
  const place = () => {
    const out: Deduction[] = [];
    const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0];
    for (let k = 1; k <= p.n; k++) {
      if (shown.has(k)) continue;
      const at = fixedAt(p, P, k);
      if (at < 0) continue;
      const focus = [at];
      for (let c = 0; c < p.n; c++) if (vv[c] === k - 1 || vv[c] === k + 1) focus.push(c);
      out.push({ technique: hardest ?? 'reach', set: [{ i: at, v: k }], focus });
    }
    return out;
  };
  for (let tier = 1; tier <= 5; tier++) {
    if (tier <= 3) reduce(p, P, tier, used);
    if (tier === 5) {
      let guard = 0;
      while (!place().length && guard++ < 200 && whatIf(p, P)) { used.add('what-if'); reduce(p, P, 3, used); }
    }
    const pl = place();
    if (pl.length) return pl;
  }
  return [];
}

export function grade(p: NumPath): { tier: number; steps: number } {
  const v = p.givens.slice();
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

export function countSolutions(p: NumPath, limit = 2, budget = 4000): number {
  let found = 0, nodes = 0;
  const rec = (P: Poss) => {
    if (found >= limit || ++nodes > budget) return;
    reduce(p, P, 3);
    if (contradiction(p, P)) return;
    let best = -1, bc = 1e9, bcs: number[] = [];
    for (let k = 1; k <= p.n; k++) { const cs = cellsOf(p, P, k); if (cs.length > 1 && cs.length < bc) { bc = cs.length; best = k; bcs = cs; } }
    if (best < 0) { found++; return; }
    for (const c of bcs) {
      const t = P.slice();
      for (const x of bcs) t[best * p.n + x] = x === c ? 1 : 0;
      settle(p, t);
      rec(t);
      if (found >= limit) return;
    }
  };
  const P = start(p, p.givens);
  settle(p, P);
  rec(P);
  return nodes > budget ? limit : found;
}

export function satisfies(p: NumPath, v: ArrayLike<number>): boolean {
  const where = new Int32Array(p.n + 1).fill(-1);
  for (let c = 0; c < p.n; c++) { if (v[c] < 1 || v[c] > p.n || where[v[c]] >= 0) return false; where[v[c]] = c; }
  for (let k = 1; k < p.n; k++) if (dist(p, where[k], where[k + 1]) !== 1) return false;
  return true;
}
