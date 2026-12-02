/**
 * Detour: shade some cells and draw one closed loop through all the others.
 * Shaded cells never touch side by side. Clue cells are neither shaded nor on
 * the loop; each has an arrow and says how many shaded cells lie in that
 * direction, all the way to the edge.
 *
 * Player state: the first E values are edges between neighbouring cells
 * (1 = loop), then one value per cell: 1 shaded, 2 marked with a dot (on the
 * loop, not shaded).
 */
import type { Deduction, Technique } from '../kit';

export interface DetourData {
  size: number;
  /** How many cells are shaded in the answer. */
  shaded: number;
  /** [direction, count] for clue cells (0 up, 1 right, 2 down, 3 left), null elsewhere. */
  clues: ([number, number] | null)[];
}
export interface Detour extends DetourData {
  edge: [number, number][];
  around: number[][];
  /** For each clue, the cells it looks along, nearest first. */
  sight: Map<number, number[]>;
  /** For each cell, the up-to-four neighbours. */
  nb: number[][];
}

export const SHADE = 1, DOT = 2;
const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];

export function load(d: DetourData): Detour {
  const N = d.size, edge: [number, number][] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c + 1 < N; c++) edge.push([r * N + c, r * N + c + 1]);
  for (let r = 0; r + 1 < N; r++) for (let c = 0; c < N; c++) edge.push([r * N + c, (r + 1) * N + c]);
  const around: number[][] = Array.from({ length: N * N }, () => []);
  edge.forEach(([a, b], k) => { around[a].push(k); around[b].push(k); });
  const nb = Array.from({ length: N * N }, (_, i) => {
    const r = Math.floor(i / N), c = i % N, out: number[] = [];
    for (let k = 0; k < 4; k++) { const rr = r + DR[k], cc = c + DC[k]; if (rr >= 0 && cc >= 0 && rr < N && cc < N) out.push(rr * N + cc); }
    return out;
  });
  const sight = new Map<number, number[]>();
  d.clues.forEach((cl, i) => {
    if (!cl) return;
    const out: number[] = [];
    let r = Math.floor(i / N) + DR[cl[0]], c = (i % N) + DC[cl[0]];
    while (r >= 0 && c >= 0 && r < N && c < N) { out.push(r * N + c); r += DR[cl[0]]; c += DC[cl[0]]; }
    sight.set(i, out);
  });
  return { ...d, edge, around, sight, nb };
}

export const TECHNIQUES: Technique[] = [
  { id: 'arrows', name: 'Counting along an arrow', tier: 1, summary: 'Try every way the shaded cells could sit along a clue\'s arrow, never side by side. A cell shaded in all of them is shaded; one shaded in none of them is on the loop.' },
  { id: 'shape', name: 'Loop pieces', tier: 1, summary: 'Every open cell has the loop pass through it, using exactly two sides. A cell with only one way out must be shaded, and the cells next to a shaded one are on the loop.' },
  { id: 'no-loop', name: 'No small loops', tier: 2, summary: 'There is only one loop, so two ends of the same piece can\'t be joined while other loop cells are still outside it.' },
  { id: 'way-out', name: 'Keep it joined', tier: 3, summary: 'The loop visits every open cell in one piece. Shading a cell that would cut the open cells in two is impossible.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a cell shaded, or a piece of loop, and follow the easier steps. If something breaks, the opposite is true.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const ON = 1, OFF = 2;
const LOOP = 1, SH = 2, CLUE = 3;
/** Solver state: edges 0/ON/OFF; cells 0 unknown, LOOP, SH (shaded), CLUE. */
interface S { e: Uint8Array; c: Uint8Array }

function init(p: Detour, v: ArrayLike<number>): S {
  const n = p.size * p.size, E = p.edge.length;
  const e = Uint8Array.from({ length: E }, (_, k) => (v[k] === ON ? ON : 0));
  const c = Uint8Array.from({ length: n }, (_, i) => (p.clues[i] ? CLUE : v[E + i] === SHADE ? SH : v[E + i] === DOT ? LOOP : 0));
  for (let i = 0; i < n; i++) if (c[i] === CLUE) for (const k of p.around[i]) e[k] = OFF;
  return { e, c };
}

/** Patterns of shading along a clue's line that fit its count and what is known. */
function* fits(s: S, line: number[], want: number): Generator<number> {
  const L = line.length;
  for (let m = 0; m < 1 << L; m++) {
    if (m & (m >> 1)) continue;
    let k = 0, ok = true;
    for (let j = 0; j < L && ok; j++) {
      const on = (m >> j) & 1, x = s.c[line[j]];
      if (on) k++;
      if ((on && (x === LOOP || x === CLUE)) || (!on && x === SH)) ok = false;
    }
    if (ok && k === want) yield m;
  }
}

function bad(p: Detour, s: S): boolean {
  const n = s.c.length;
  for (let i = 0; i < n; i++) {
    let on = 0, open = 0;
    for (const k of p.around[i]) { if (s.e[k] === ON) on++; else if (!s.e[k]) open++; }
    if (on > 2) return true;
    if ((s.c[i] === SH || s.c[i] === CLUE) && on) return true;
    if (s.c[i] === LOOP && on + open < 2) return true;
    if (s.c[i] === SH && p.nb[i].some((j) => s.c[j] === SH)) return true;
  }
  return false;
}

function arrows(p: Detour, s: S): boolean | null {
  let changed = false;
  for (const [i, line] of p.sight) {
    const want = p.clues[i]![1];
    let all = -1, any = 0, seen = false;
    for (const m of fits(s, line, want)) { seen = true; all &= m; any |= m; }
    if (!seen) return null;
    line.forEach((j, k) => {
      if (s.c[j]) return;
      if ((all >> k) & 1) { s.c[j] = SH; changed = true; }
      else if (!((any >> k) & 1)) { s.c[j] = LOOP; changed = true; }
    });
  }
  return changed;
}

function shape(p: Detour, s: S): boolean {
  let changed = false;
  for (let i = 0; i < s.c.length; i++) {
    let on = 0;
    const open: number[] = [];
    for (const k of p.around[i]) { if (s.e[k] === ON) on++; else if (!s.e[k]) open.push(k); }
    if (on && !s.c[i]) { s.c[i] = LOOP; changed = true; }
    if (s.c[i] === SH) {
      if (open.length) { for (const k of open) s.e[k] = OFF; changed = true; }
      for (const j of p.nb[i]) if (!s.c[j]) { s.c[j] = LOOP; changed = true; }
      continue;
    }
    if (!s.c[i] && on + open.length < 2) { s.c[i] = SH; changed = true; continue; }
    if (s.c[i] === LOOP && open.length) {
      if (on === 2) { for (const k of open) s.e[k] = OFF; changed = true; }
      else if (on + open.length === 2) { for (const k of open) s.e[k] = ON; changed = true; }
    }
  }
  return changed;
}

function noLoop(p: Detour, s: S): boolean {
  const n = s.c.length;
  const up = Int32Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => { while (up[x] !== x) { up[x] = up[up[x]]; x = up[x]; } return x; };
  s.e.forEach((x, k) => { if (x === ON) up[find(p.edge[k][0])] = find(p.edge[k][1]); });
  let changed = false;
  s.e.forEach((x, k) => {
    if (x) return;
    const [a, b] = p.edge[k], ra = find(a);
    if (ra !== find(b)) return;
    // Closing this piece is only fine if nothing else could be on the loop.
    for (let i = 0; i < n; i++) if (find(i) !== ra && s.c[i] !== SH && s.c[i] !== CLUE) { s.e[k] = OFF; changed = true; return; }
  });
  return changed;
}

/** Open cells (not shaded or clue) must stay one piece. */
function wayOut(p: Detour, s: S): boolean | null {
  const n = s.c.length;
  const pieces = (skip: number) => {
    const seen = new Uint8Array(n);
    let count = 0, loopsIn = 0;
    for (let i = 0; i < n; i++) {
      if (i === skip || seen[i] || s.c[i] === SH || s.c[i] === CLUE) continue;
      count++;
      let hasLoop = false;
      const stack = [i];
      seen[i] = 1;
      while (stack.length) {
        const x = stack.pop()!;
        if (s.c[x] === LOOP) hasLoop = true;
        for (const k of p.around[x]) {
          if (s.e[k] === OFF) continue;
          const y = p.edge[k][0] === x ? p.edge[k][1] : p.edge[k][0];
          if (y !== skip && !seen[y] && s.c[y] !== SH && s.c[y] !== CLUE) { seen[y] = 1; stack.push(y); }
        }
      }
      if (hasLoop) loopsIn++;
    }
    return { count, loopsIn };
  };
  if (pieces(-1).loopsIn > 1) return null;
  let changed = false;
  for (let i = 0; i < n; i++) {
    if (s.c[i]) continue;
    if (pieces(i).loopsIn > 1) { s.c[i] = LOOP; changed = true; }
  }
  // Open cells cut off from every loop cell, with loop cells elsewhere, are shaded.
  return changed;
}

function reduce(p: Detour, s: S, maxTier: number, used: Set<string>): boolean {
  for (let guard = 0; guard < 4000; guard++) {
    if (bad(p, s)) return false;
    const a = arrows(p, s);
    if (a === null) return false;
    if (a) { used.add('arrows'); continue; }
    if (shape(p, s)) { used.add('shape'); continue; }
    if (maxTier >= 2 && noLoop(p, s)) { used.add('no-loop'); continue; }
    if (maxTier >= 3) { const w = wayOut(p, s); if (w === null) return false; if (w) { used.add('way-out'); continue; } }
    return !bad(p, s);
  }
  return !bad(p, s);
}

const clone = (s: S): S => ({ e: s.e.slice(), c: s.c.slice() });

function whatIf(p: Detour, s: S): boolean {
  for (let i = 0; i < s.c.length; i++) {
    if (s.c[i]) continue;
    for (const x of [SH, LOOP]) {
      const t = clone(s);
      t.c[i] = x;
      if (!reduce(p, t, 3, new Set())) { s.c[i] = x === SH ? LOOP : SH; return true; }
    }
  }
  for (let k = 0; k < s.e.length; k++) {
    if (s.e[k]) continue;
    for (const x of [ON, OFF]) {
      const t = clone(s);
      t.e[k] = x;
      if (!reduce(p, t, 3, new Set())) { s.e[k] = x === ON ? OFF : ON; return true; }
    }
  }
  return false;
}

/** Player-visible facts: loop edges, shaded cells and dots. */
function facts(p: Detour, s: S): number[] {
  const E = p.edge.length, out: number[] = [];
  s.e.forEach((x) => out.push(x === ON ? ON : 0));
  s.c.forEach((x) => out.push(x === SH ? SHADE : x === LOOP ? DOT : 0));
  return out.slice(0, E + s.c.length);
}

export function deductions(p: Detour, v: ArrayLike<number>): Deduction[] {
  const E = p.edge.length;
  const s = init(p, v);
  if (!reduce(p, clone(s), 3, new Set())) return [];
  const known = (k: number) => (k < E ? v[k] === ON : !!v[k]);
  for (const maxTier of [1, 2, 3, 5]) {
    const used = new Set<string>();
    if (!reduce(p, s, Math.min(maxTier, 3), used)) return [];
    const fresh = () => {
      const f = facts(p, s);
      // Lines and shading first; dots only when nothing else is new.
      const strong = f.map((_, k) => k).filter((k) => f[k] && !known(k) && (k < E || f[k] === SHADE));
      if (strong.length) return strong.map((k) => ({ k, x: f[k] }));
      return f.map((_, k) => k).filter((k) => f[k] && !known(k) && !(k >= E && v[k] === SHADE)).map((k) => ({ k, x: f[k] }));
    };
    if (maxTier === 5) {
      let guard = 0;
      while (!fresh().length && guard++ < 300 && whatIf(p, s)) { used.add('what-if'); reduce(p, s, 3, used); }
    }
    const got = fresh();
    if (got.length) {
      const tech = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'shape';
      return got.map(({ k, x }) => ({ technique: tech, set: [{ i: k, v: x }], focus: k < E ? p.edge[k].map((i) => E + i) : [k] }));
    }
  }
  return [];
}

export function grade(p: Detour): { tier: number; steps: number } {
  const v = new Uint8Array(p.edge.length + p.size * p.size);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 800; guard++) {
    if (isSolved(p, v)) return { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const x of d.set) v[x.i] = x.v;
    steps++;
  }
  return { tier: 0, steps };
}

/** Solutions as player states (loop edges and shaded cells only). */
export function solutions(p: Detour, limit = 2): Uint8Array[] {
  const out: Uint8Array[] = [];
  const E = p.edge.length;
  const rec = (s: S) => {
    if (out.length >= limit) return;
    if (!reduce(p, s, 3, new Set())) return;
    const ci = s.c.indexOf(0);
    if (ci >= 0) {
      for (const x of [SH, LOOP]) { const t = clone(s); t.c[ci] = x; rec(t); if (out.length >= limit) return; }
      return;
    }
    let best = -1, bc = 9;
    for (let i = 0; i < s.c.length; i++) {
      if (s.c[i] !== LOOP) continue;
      let open = 0;
      for (const k of p.around[i]) if (!s.e[k]) open++;
      if (open && open < bc) { bc = open; best = i; }
    }
    if (best < 0) {
      const v = new Uint8Array(E + s.c.length);
      s.e.forEach((x, k) => { if (x === ON) v[k] = ON; });
      s.c.forEach((x, i) => { if (x === SH) v[E + i] = SHADE; });
      if (isSolved(p, v)) out.push(v);
      return;
    }
    const k = p.around[best].find((ed) => !s.e[ed])!;
    for (const x of [ON, OFF]) { const t = clone(s); t.e[k] = x; rec(t); if (out.length >= limit) return; }
  };
  rec(init(p, []));
  return out;
}
export const countSolutions = (p: Detour, limit = 2) => solutions(p, limit).length;

/** Shaded cells along each clue's arrow so far. */
export const seen = (p: Detour, v: ArrayLike<number>, i: number) => p.sight.get(i)!.filter((j) => v[p.edge.length + j] === SHADE).length;

export function isSolved(p: Detour, v: ArrayLike<number>): boolean {
  const E = p.edge.length, n = p.size * p.size;
  const sh = (i: number) => v[E + i] === SHADE && !p.clues[i];
  for (const [i] of p.sight) if (seen(p, v, i) !== p.clues[i]![1]) return false;
  let loopCells = 0, start = -1;
  for (let i = 0; i < n; i++) {
    const deg = p.around[i].filter((k) => v[k] === ON).length;
    if (p.clues[i] || sh(i)) {
      if (deg) return false;
      if (sh(i) && p.nb[i].some((j) => sh(j))) return false;
      continue;
    }
    if (deg !== 2) return false;
    loopCells++;
    if (start < 0) start = i;
  }
  if (start < 0) return false;
  let prev = -1, cur = start, count = 0;
  do {
    const k = p.around[cur].find((e) => v[e] === ON && p.edge[e][0] !== prev && p.edge[e][1] !== prev)
      ?? p.around[cur].find((e) => v[e] === ON)!;
    const nx = p.edge[k][0] === cur ? p.edge[k][1] : p.edge[k][0];
    prev = cur; cur = nx; count++;
  } while (cur !== start && count <= n);
  return count === loopCells;
}
