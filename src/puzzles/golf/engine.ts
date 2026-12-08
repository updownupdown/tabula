/**
 * Golf: each ball (with a number n) is played into a hole in straight shots
 * across or down: the first shot goes n cells, the next n − 1, and so on;
 * the ball may drop into a hole at the end of any shot. Every hole takes one
 * ball. Paths never cross or touch the same cell, a shot may fly over water
 * but not stop in it, and it can't pass over a hole or another ball.
 *
 * Player and solution values are per cell: the direction (1 up, 2 right,
 * 3 down, 4 left) of the shot leaving that cell, or 0.
 */
import type { Deduction, Technique } from '../kit';

export const HOLE = -1, WATER = -2;
export interface GolfData {
  rows: number;
  cols: number;
  /** Per cell: a ball's number (1–5), HOLE, WATER or 0. */
  cells: number[];
}
export interface Shot { from: number; dir: number; len: number }
export interface Path { ball: number; shots: Shot[]; cells: number[]; hole: number }
export interface Golf extends GolfData {
  balls: number[];
  holes: number[];
  /** Every legal path for each ball (index matches balls). */
  paths: Path[][];
}

const DR = [0, -1, 0, 1, 0], DC = [0, 0, 1, 0, -1];

export function load(d: GolfData, cap = 4000): Golf {
  const R = d.rows, C = d.cols;
  const balls = d.cells.map((x, i) => (x > 0 ? i : -1)).filter((i) => i >= 0);
  const holes = d.cells.map((x, i) => (x === HOLE ? i : -1)).filter((i) => i >= 0);
  const paths = balls.map((b) => {
    const out: Path[] = [];
    const used = new Set<number>([b]);
    const shots: Shot[] = [];
    const rec = (at: number, n: number) => {
      if (n === 0 || out.length >= cap) return;
      const r = Math.floor(at / C), c = at % C;
      for (let dir = 1; dir <= 4; dir++) {
        const rr = r + DR[dir] * n, cc = c + DC[dir] * n;
        if (rr < 0 || cc < 0 || rr >= R || cc >= C) continue;
        const land = rr * C + cc;
        const mid: number[] = [];
        let ok = true;
        for (let k = 1; k < n; k++) {
          const j = (r + DR[dir] * k) * C + (c + DC[dir] * k);
          if (used.has(j) || d.cells[j] === HOLE || d.cells[j] > 0) { ok = false; break; }
          mid.push(j);
        }
        if (!ok || used.has(land) || d.cells[land] > 0 || d.cells[land] === WATER) continue;
        for (const j of mid) used.add(j);
        used.add(land);
        shots.push({ from: at, dir, len: n });
        if (d.cells[land] === HOLE) out.push({ ball: b, shots: shots.slice(), cells: [...used], hole: land });
        else rec(land, n - 1);
        shots.pop();
        for (const j of mid) used.delete(j);
        used.delete(land);
      }
    };
    rec(b, d.cells[b]);
    return out;
  });
  return { ...d, balls, holes, paths };
}

/** Per-cell values (shot directions) for a set of chosen paths. */
export function valuesOf(p: Golf, chosen: Path[]): number[] {
  const v = new Array(p.rows * p.cols).fill(0);
  for (const q of chosen) for (const s of q.shots) v[s.from] = s.dir;
  return v;
}

export const TECHNIQUES: Technique[] = [
  { id: 'one-way', name: 'Only one way', tier: 1, summary: 'A ball has just one route left into a hole, so it takes it. Its cells and hole are closed to every other ball.' },
  { id: 'one-ball', name: 'Only one ball', tier: 1, summary: 'A hole that only one ball can still reach must take that ball.' },
  { id: 'shared', name: 'Every route goes here', tier: 2, summary: 'All of a ball’s routes pass a cell (or end in a hole), so no other ball can use it.' },
  { id: 'pairs', name: 'Pairs', tier: 3, summary: 'Two balls between them must fill two holes, or share their routes so that a third route is blocked by whichever they choose.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Try one route for a ball and follow the easier steps. If another ball is left with no way in, the route is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

/** Candidate route indices per ball. */
type Cand = number[][];
const clash = (a: Path, b: Path) => a.hole === b.hole || a.cells.some((x) => b.cells.includes(x));

function oneWay(p: Golf, c: Cand): boolean {
  for (let k = 0; k < c.length; k++) {
    if (c[k].length !== 1) continue;
    const mine = p.paths[k][c[k][0]];
    let hit = false;
    for (let j = 0; j < c.length; j++) {
      if (j === k) continue;
      const keep = c[j].filter((x) => !clash(mine, p.paths[j][x]));
      if (keep.length !== c[j].length) { c[j] = keep; hit = true; }
    }
    if (hit) return true;
  }
  return false;
}

function oneBall(p: Golf, c: Cand): boolean {
  for (const h of p.holes) {
    const who = c.map((xs, k) => (xs.some((x) => p.paths[k][x].hole === h) ? k : -1)).filter((k) => k >= 0);
    if (who.length !== 1) continue;
    const k = who[0], keep = c[k].filter((x) => p.paths[k][x].hole === h);
    if (keep.length !== c[k].length) { c[k] = keep; return true; }
  }
  return false;
}

function shared(p: Golf, c: Cand): boolean {
  for (let k = 0; k < c.length; k++) {
    if (c[k].length < 2) continue;
    const routes = c[k].map((x) => p.paths[k][x]);
    const cells = routes[0].cells.filter((x) => routes.every((q) => q.cells.includes(x)));
    const hole = routes.every((q) => q.hole === routes[0].hole) ? routes[0].hole : -1;
    let hit = false;
    for (let j = 0; j < c.length; j++) {
      if (j === k) continue;
      const keep = c[j].filter((x) => { const q = p.paths[j][x]; return q.hole !== hole && !q.cells.some((y) => cells.includes(y)); });
      if (keep.length !== c[j].length) { c[j] = keep; hit = true; }
    }
    if (hit) return true;
  }
  return false;
}

/** For each pair of balls, drop a route of a third ball that clashes with every joint choice of the pair. */
function pairs(p: Golf, c: Cand): boolean {
  const n = c.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    if (c[a].length * c[b].length > 400) continue;
    const joint: [Path, Path][] = [];
    for (const x of c[a]) for (const y of c[b]) { const P = p.paths[a][x], Q = p.paths[b][y]; if (!clash(P, Q)) joint.push([P, Q]); }
    if (!joint.length) return false;
    // A route of a or b with no partner goes.
    const ka = c[a].filter((x) => joint.some(([P]) => P === p.paths[a][x])), kb = c[b].filter((y) => joint.some(([, Q]) => Q === p.paths[b][y]));
    if (ka.length !== c[a].length || kb.length !== c[b].length) { c[a] = ka; c[b] = kb; return true; }
    for (let j = 0; j < n; j++) {
      if (j === a || j === b) continue;
      const keep = c[j].filter((x) => { const q = p.paths[j][x]; return joint.some(([P, Q]) => !clash(P, q) && !clash(Q, q)); });
      if (keep.length !== c[j].length) { c[j] = keep; return true; }
    }
  }
  return false;
}

const ELIMS: [number, string, (p: Golf, c: Cand) => boolean][] = [
  [1, 'one-way', oneWay], [1, 'one-ball', oneBall], [2, 'shared', shared], [3, 'pairs', pairs],
];

function broken(p: Golf, c: Cand): boolean {
  if (c.some((xs) => !xs.length)) return true;
  // Every hole must still be reachable.
  return p.holes.some((h) => !c.some((xs, k) => xs.some((x) => p.paths[k][x].hole === h)));
}

function reduce(p: Golf, c: Cand, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 2000; guard++) {
    if (broken(p, c)) return;
    let hit = false;
    for (const [t, id, f] of ELIMS) {
      if (t > maxTier) continue;
      if (f(p, c)) { used.add(id); hit = true; break; }
    }
    if (!hit) return;
  }
}

/** Routes that agree with the shots already played. */
export function candidates(p: Golf, v: ArrayLike<number>): Cand {
  return p.paths.map((routes) => routes.map((q, x) => (q.shots.every((s) => !v[s.from] || v[s.from] === s.dir) && q.cells.every((cell) => !v[cell] || q.shots.some((s) => s.from === cell)) ? x : -1)).filter((x) => x >= 0));
}

function whatIf(p: Golf, c: Cand): boolean {
  for (let k = 0; k < c.length; k++) {
    if (c[k].length < 2) continue;
    for (const x of c[k]) {
      const t = c.map((xs) => xs.slice());
      t[k] = [x];
      reduce(p, t, 3, new Set());
      if (broken(p, t)) { c[k] = c[k].filter((y) => y !== x); return true; }
    }
  }
  return false;
}

/** Shots every remaining route of a ball agrees on, not yet played. */
function settled(p: Golf, c: Cand, v: ArrayLike<number>): { i: number; v: number; ball: number }[] {
  const out: { i: number; v: number; ball: number }[] = [];
  c.forEach((xs, k) => {
    if (!xs.length) return;
    const first = p.paths[k][xs[0]];
    // Walk the shots in order while every route agrees.
    for (let s = 0; s < first.shots.length; s++) {
      const sh = first.shots[s];
      if (!xs.every((x) => { const q = p.paths[k][x].shots[s]; return q && q.from === sh.from && q.dir === sh.dir; })) break;
      if (!v[sh.from]) out.push({ i: sh.from, v: sh.dir, ball: p.balls[k] });
    }
  });
  return out;
}

export function deductions(p: Golf, v: ArrayLike<number>, maxTier = 4): Deduction[] {
  const c = candidates(p, v), used = new Set<string>();
  for (let tier = 1; tier <= maxTier; tier++) {
    reduce(p, c, Math.min(tier, 3), used);
    if (tier === 4) {
      let guard = 0;
      while (!settled(p, c, v).length && guard++ < 100 && whatIf(p, c)) { used.add('what-if'); reduce(p, c, 3, used); }
    }
    const s = settled(p, c, v);
    if (s.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'one-way';
      // One hint per ball: its next shot.
      const seen = new Set<number>();
      return s.filter((x) => (seen.has(x.ball) ? false : (seen.add(x.ball), true))).map((x) => ({ technique: hardest, set: [{ i: x.i, v: x.v }], focus: [x.ball, x.i] }));
    }
  }
  return [];
}

export function grade(p: Golf, maxTier = 4): { tier: number; steps: number } {
  const v = new Array(p.rows * p.cols).fill(0);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 400; guard++) {
    const c = candidates(p, v);
    if (c.every((xs, k) => xs.length === 1 && p.paths[k][xs[0]].shots.every((s) => v[s.from] === s.dir))) return { tier, steps };
    const ds = deductions(p, v, maxTier);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

/** Whole solutions (per-cell shot directions), up to limit. */
export function solve(p: Golf, limit = 2, all?: number[][]): { count: number; first?: number[] } {
  const order = p.balls.map((_, k) => k).sort((a, b) => p.paths[a].length - p.paths[b].length);
  const chosen: Path[] = [];
  let count = 0, first: number[] | undefined, nodes = 0;
  const taken = new Set<number>(), holes = new Set<number>();
  const rec = (t: number) => {
    if (count >= limit || nodes++ > 2e6) return;
    if (t === order.length) {
      if (holes.size !== p.holes.length) return;
      count++;
      first ??= valuesOf(p, chosen);
      all?.push(valuesOf(p, chosen));
      return;
    }
    for (const q of p.paths[order[t]]) {
      if (holes.has(q.hole) || q.cells.some((x) => taken.has(x))) continue;
      holes.add(q.hole); q.cells.forEach((x) => taken.add(x)); chosen.push(q);
      rec(t + 1);
      chosen.pop(); q.cells.forEach((x) => taken.delete(x)); holes.delete(q.hole);
      if (count >= limit) return;
    }
  };
  rec(0);
  return { count: nodes > 2e6 && count < limit ? -1 : count, first };
}

/** Does a set of shots finish the puzzle? */
export function isSolved(p: Golf, v: ArrayLike<number>): boolean {
  const c = candidates(p, v);
  const chosen: Path[] = [];
  for (let k = 0; k < c.length; k++) {
    const full = c[k].map((x) => p.paths[k][x]).filter((q) => q.shots.every((s) => v[s.from] === s.dir));
    if (full.length !== 1) return false;
    chosen.push(full[0]);
  }
  for (let a = 0; a < chosen.length; a++) for (let b = a + 1; b < chosen.length; b++) if (clash(chosen[a], chosen[b])) return false;
  const vv = valuesOf(p, chosen);
  return vv.every((x, i) => x === (v[i] || 0)) && new Set(chosen.map((q) => q.hole)).size === p.holes.length;
}
