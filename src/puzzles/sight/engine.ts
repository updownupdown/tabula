/**
 * Sightlines: shade some cells so that every number counts the white cells it
 * can see in a straight line up, down, left and right, itself included, until
 * a shaded cell or the edge blocks the view. Numbered cells stay white,
 * shaded cells never touch side by side, and the white cells stay in one
 * connected piece.
 *
 * Cell values while solving: 0 unknown, 1 shaded, 2 white.
 */
import type { Deduction, Technique } from '../kit';

export interface SightData { rows: number; cols: number; clues: number[] }
export interface Sight extends SightData { nb: number[][]; rays: number[][][] }

export const SHADED = 1, WHITE = 2;

export function load(d: SightData): Sight {
  const n = d.rows * d.cols;
  const nb: number[][] = [], rays: number[][][] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / d.cols), c = i % d.cols;
    nb.push([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < d.rows && b < d.cols).map(([a, b]) => a * d.cols + b));
    rays.push([[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dr, dc]) => {
      const out: number[] = [];
      for (let k = 1; ; k++) {
        const rr = r + dr * k, cc = c + dc * k;
        if (rr < 0 || cc < 0 || rr >= d.rows || cc >= d.cols) break;
        out.push(rr * d.cols + cc);
      }
      return out;
    }));
  }
  return { ...d, nb, rays };
}

export const TECHNIQUES: Technique[] = [
  { id: 'beside-shade', name: 'Beside a shade', tier: 1, summary: 'Shaded cells never touch side by side, so every cell next to a shaded one is white.' },
  { id: 'seen-enough', name: 'Seen enough', tier: 1, summary: 'A number already sees exactly its count, so the next cell along each line of sight must be shaded to stop the view.' },
  { id: 'all-needed', name: 'Needs every cell', tier: 1, summary: 'Even seeing every cell it possibly could, the number only just reaches its count, so all of them are white.' },
  { id: 'must-see', name: 'Must see this far', tier: 2, summary: 'The other three directions can’t supply enough, so this direction has to stay open for at least so many cells.' },
  { id: 'too-many', name: 'Would see too many', tier: 2, summary: 'If this cell were white, the number would see more than its count, so it is shaded.' },
  { id: 'stay-connected', name: 'Stay connected', tier: 3, summary: 'Shading this cell would cut the white cells into two pieces, so it stays white.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine the cell one way and follow the easier steps. If that breaks a rule, it must be the other way.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

type Step = { technique: string; set: { i: number; v: number }[]; focus: number[] };

/** Cells seen for sure along a ray, and the furthest it could reach. */
function runs(ray: number[], v: ArrayLike<number>) {
  let sure = 0;
  while (sure < ray.length && v[ray[sure]] === WHITE) sure++;
  let max = 0;
  while (max < ray.length && v[ray[max]] !== SHADED) max++;
  return { sure, max };
}

export function connected(p: Sight, v: ArrayLike<number>, extra = -1): boolean {
  const n = p.rows * p.cols;
  let start = -1, total = 0;
  for (let i = 0; i < n; i++) if (v[i] !== SHADED && i !== extra) { total++; if (start < 0) start = i; }
  if (start < 0) return true;
  const seen = new Uint8Array(n), st = [start];
  seen[start] = 1;
  let cnt = 0;
  while (st.length) { const i = st.pop()!; cnt++; for (const j of p.nb[i]) if (!seen[j] && v[j] !== SHADED && j !== extra) { seen[j] = 1; st.push(j); } }
  return cnt === total;
}

export function contradiction(p: Sight, v: ArrayLike<number>): boolean {
  for (let i = 0; i < v.length; i++) {
    if (v[i] === SHADED && (p.clues[i] || p.nb[i].some((j) => v[j] === SHADED))) return true;
    if (!p.clues[i]) continue;
    let lo = 1, hi = 1;
    for (const ray of p.rays[i]) { const r = runs(ray, v); lo += r.sure; hi += r.max; }
    if (lo > p.clues[i] || hi < p.clues[i]) return true;
  }
  return !connected(p, v);
}

function tier1(p: Sight, v: ArrayLike<number>): Step | null {
  const n = v.length;
  for (let i = 0; i < n; i++) if (p.clues[i] && v[i] !== WHITE) return { technique: 'beside-shade', set: [{ i, v: WHITE }], focus: [i] };
  for (let i = 0; i < n; i++) {
    if (v[i] !== SHADED) continue;
    const open = p.nb[i].filter((j) => v[j] === 0);
    if (open.length) return { technique: 'beside-shade', set: open.map((j) => ({ i: j, v: WHITE })), focus: [i, ...open] };
  }
  for (let i = 0; i < n; i++) {
    const k = p.clues[i];
    if (!k) continue;
    const rs = p.rays[i].map((ray) => runs(ray, v));
    const lo = 1 + rs.reduce((s, r) => s + r.sure, 0), hi = 1 + rs.reduce((s, r) => s + r.max, 0);
    if (lo === k) {
      const ends = p.rays[i].map((ray, d) => ray[rs[d].sure]).filter((x) => x !== undefined && v[x] === 0);
      if (ends.length) return { technique: 'seen-enough', set: ends.map((x) => ({ i: x, v: SHADED })), focus: [i, ...ends] };
    }
    if (hi === k) {
      const all = p.rays[i].flatMap((ray, d) => ray.slice(0, rs[d].max)).filter((x) => v[x] === 0);
      if (all.length) return { technique: 'all-needed', set: all.map((x) => ({ i: x, v: WHITE })), focus: [i, ...all] };
    }
  }
  return null;
}

function tier2(p: Sight, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    const k = p.clues[i];
    if (!k) continue;
    const rs = p.rays[i].map((ray) => runs(ray, v));
    const hi = 1 + rs.reduce((s, r) => s + r.max, 0), lo = 1 + rs.reduce((s, r) => s + r.sure, 0);
    for (let d = 0; d < 4; d++) {
      // At least this many must be seen this way.
      const need = k - (hi - rs[d].max);
      if (need > rs[d].sure) {
        const cells = p.rays[i][d].slice(0, need).filter((x) => v[x] === 0);
        if (cells.length) return { technique: 'must-see', set: cells.map((x) => ({ i: x, v: WHITE })), focus: [i, ...cells] };
      }
      // Opening the next cell would join the run beyond it too.
      const ray = p.rays[i][d], x = ray[rs[d].sure];
      if (x === undefined || v[x] !== 0) continue;
      let extra = 1;
      while (rs[d].sure + extra < ray.length && v[ray[rs[d].sure + extra]] === WHITE) extra++;
      if (lo + extra > k) return { technique: 'too-many', set: [{ i: x, v: SHADED }], focus: [i, x] };
    }
  }
  return null;
}

function tier3(p: Sight, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== 0) continue;
    if (!connected(p, v, i)) return { technique: 'stay-connected', set: [{ i, v: WHITE }], focus: [i, ...p.nb[i]] };
  }
  return null;
}

const STEPS: [number, (p: Sight, v: ArrayLike<number>) => Step | null][] = [[1, tier1], [2, tier2], [3, tier3]];

function propagate(p: Sight, v: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 3000; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Step | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return true;
}

function whatIf(p: Sight, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== 0) continue;
    for (const guess of [SHADED, WHITE]) {
      const t = Uint8Array.from(v);
      t[i] = guess;
      if (!propagate(p, t, 3)) return { technique: 'what-if', set: [{ i, v: guess === SHADED ? WHITE : SHADED }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: Sight, v0: ArrayLike<number>): Deduction[] {
  // Numbered cells are white from the start.
  const v = Uint8Array.from(v0, (x, i) => (p.clues[i] ? WHITE : x));
  if (contradiction(p, v)) return [];
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const w = whatIf(p, v);
  return w ? [w] : [];
}

export function isSolved(p: Sight, v: ArrayLike<number>): boolean {
  const u = Uint8Array.from(v, (x) => (x === SHADED ? SHADED : WHITE));
  return !contradiction(p, u) && p.clues.every((k, i) => !k || 1 + p.rays[i].reduce((s, ray) => s + runs(ray, u).sure, 0) === k);
}

export function grade(p: Sight): { tier: number; steps: number } {
  const v = Uint8Array.from(p.clues, (k) => (k ? WHITE : 0));
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (!v.includes(0)) return isSolved(p, v) ? { tier, steps } : { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function countSolutions(p: Sight, limit = 2): number {
  let found = 0;
  const rec = (v: Uint8Array) => {
    if (found >= limit) return;
    if (!propagate(p, v, 2)) return;
    const i = v.indexOf(0);
    if (i < 0) { if (isSolved(p, v)) found++; return; }
    for (const g of [SHADED, WHITE]) { const t = Uint8Array.from(v); t[i] = g; rec(t); if (found >= limit) return; }
  };
  rec(new Uint8Array(p.rows * p.cols));
  return found;
}

/** What each white cell would show as a clue in a finished grid. */
export function views(p: Sight, sol: ArrayLike<number>): number[] {
  return Array.from({ length: sol.length }, (_, i) => (sol[i] === SHADED ? 0 : 1 + p.rays[i].reduce((s, ray) => s + runs(ray, sol).sure, 0)));
}
