/**
 * Lasers (Kin-Kon-Kan): put one slanted mirror in every room. The two lamps
 * marked with the same letter are the two ends of one beam, and their number is
 * how many mirrors it bounces off. Every mirror is hit by at least one beam.
 *
 * Values are per cell: 1 a mirror like /, 2 a mirror like \, 3 marked empty.
 */
import type { Technique } from '../kit';
import { ladder, type Trial } from '../ladder';

export const RISE = 1, FALL = 2, DOT = 3;
/** Ports run round the edge: top left to right, right side down, bottom left to right, left side down. */
export interface LasersData { rows: number; cols: number; room: number[]; beams: [number, number, number][] }
export interface Lasers extends LasersData { rooms: number[][]; ports: { r: number; c: number; d: number }[] }

// Directions: 0 right, 1 down, 2 left, 3 up.
export const DR = [0, 1, 0, -1], DC = [1, 0, -1, 0];
export const bounce = (d: number, m: number) => (m === RISE ? 3 - d : m === FALL ? [1, 0, 3, 2][d] : d);

export function load(d: LasersData): Lasers {
  const rooms: number[][] = [];
  d.room.forEach((k, i) => (rooms[k] ??= []).push(i));
  const ports = [];
  for (let c = 0; c < d.cols; c++) ports.push({ r: -1, c, d: 1 });
  for (let r = 0; r < d.rows; r++) ports.push({ r, c: d.cols, d: 2 });
  for (let c = 0; c < d.cols; c++) ports.push({ r: d.rows, c, d: 3 });
  for (let r = 0; r < d.rows; r++) ports.push({ r, c: -1, d: 0 });
  return { ...d, rooms, ports };
}
const portAt = (p: Lasers, r: number, c: number) => (r < 0 ? c : c >= p.cols ? p.cols + r : r >= p.rows ? p.cols + p.rows + c : 2 * p.cols + p.rows + r);

/** Follow the light in from a port, with cells that aren't mirrors taken as empty. */
export function shine(p: Lasers, v: ArrayLike<number>, port: number) {
  let { r, c, d } = p.ports[port];
  const pts: [number, number][] = [[r, c]], hits: number[] = [];
  for (let guard = 0; guard < 500; guard++) {
    r += DR[d]; c += DC[d];
    if (r < 0 || c < 0 || r >= p.rows || c >= p.cols) { pts.push([r, c]); return { pts, hits, end: portAt(p, r, c) }; }
    const i = r * p.cols + c;
    if (v[i] === RISE || v[i] === FALL) { pts.push([r, c]); hits.push(i); d = bounce(d, v[i]); }
  }
  return { pts, hits, end: -1 };
}

export const TECHNIQUES: Technique[] = [
  { id: 'one-each', name: 'One mirror per room', tier: 1, summary: 'A room with its mirror has no other, and a room with one cell left must have its mirror there.' },
  { id: 'one-route', name: 'Only one route', tier: 1, summary: 'A beam with a single way to get from lamp to lamp in the right number of bounces.' },
  { id: 'always', name: 'Every route agrees', tier: 2, summary: 'List the routes a beam could take. Where they all agree on a cell, that is what it holds.' },
  { id: 'must-hit', name: 'No mirror left dark', tier: 3, summary: 'Every mirror is hit by a beam, so a mirror can’t stand where no beam’s route bounces.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Try a mirror and follow the easier steps. If a beam can’t get home, the mirror doesn’t go there.' },
];

/** Per cell: bit 0 empty, bit 1 /, bit 2 \. */
type C = { m: Uint8Array; routes: (Uint8Array[] | null)[] };
const BIT = [1, 2, 4];
const CAP = 1500;

/** Every route of a beam that fits what is possible, each as the cells it fixes (0 untouched, else a bit). Null if there are too many. */
function routes(p: Lasers, m: Uint8Array, [a, b, n]: [number, number, number]): Uint8Array[] | null {
  const out: Uint8Array[] = [], at = new Uint8Array(m.length), full = new Uint8Array(p.rooms.length);
  let nodes = 0;
  // Least mirrors still needed is unknown; walk every way, one mirror per room.
  const go = (r0: number, c0: number, d: number, left: number) => {
    if (out.length > CAP || ++nodes > 60000) return;
    const r = r0 + DR[d], c = c0 + DC[d];
    if (r < 0 || c < 0 || r >= p.rows || c >= p.cols) { if (!left && portAt(p, r, c) === b) out.push(at.slice()); return; }
    const i = r * p.cols + c, was = at[i], k = p.room[i];
    for (const x of [0, 1, 2]) {
      const bit = BIT[x];
      if (!(m[i] & bit) || (was && was !== bit)) continue;
      if (x && !left) continue;
      if (x && !was && full[k]) continue;
      at[i] = bit;
      if (x && !was) full[k] = 1;
      go(r, c, bounce(d, x), left - (x ? 1 : 0));
      if (x && !was) full[k] = 0;
    }
    at[i] = was;
  };
  const s = p.ports[a];
  go(s.r, s.c, s.d, n);
  return out.length > CAP || nodes > 60000 ? null : out;
}
const fits = (r: Uint8Array, m: Uint8Array) => { for (let i = 0; i < m.length; i++) if (r[i] && !(m[i] & r[i])) return false; return true; };
/** A route that leaves some room without its mirror (every cell of it crossed empty) is no route. */
const roomy = (p: Lasers, r: Uint8Array, m: Uint8Array) => p.rooms.every((cs) => cs.some((i) => (r[i] ? r[i] > 1 : m[i] > 1)));
function live(p: Lasers, c: C, k: number): Uint8Array[] | null {
  if (!c.routes[k]) c.routes[k] = routes(p, c.m, p.beams[k]);
  const rs = c.routes[k];
  return rs && (c.routes[k] = rs.filter((r) => fits(r, c.m) && roomy(p, r, c.m)));
}
function agree(p: Lasers, c: C, most: number) {
  for (let k = 0; k < p.beams.length; k++) {
    const rs = live(p, c, k);
    if (!rs || rs.length > most) continue;
    if (!rs.length) { c.m[0] = 0; return true; }
    let hit = false;
    for (let i = 0; i < c.m.length; i++) {
      let m = 0;
      for (const r of rs) { if (!r[i]) { m = 7; break; } m |= r[i]; }
      if ((c.m[i] & m) !== c.m[i]) { c.m[i] &= m; hit = true; }
    }
    if (hit) return true;
  }
  return false;
}

const L = ladder<Lasers, C>({
  techniques: TECHNIQUES,
  blank: (p) => new Uint8Array(p.room.length),
  done: (p, v) => p.rooms.every((cs) => cs.some((i) => v[i] === RISE || v[i] === FALL)),
  start: (p, v) => ({ m: Uint8Array.from(p.room, (_, i) => (v[i] === DOT ? 1 : v[i] === RISE ? 2 : v[i] === FALL ? 4 : 7)), routes: p.beams.map(() => null) }),
  copy: (c) => ({ m: c.m.slice(), routes: c.routes.slice() }),
  broken: (p, c) => c.m.some((x) => !x) || p.rooms.some((cs) => cs.every((i) => c.m[i] === 1)) || p.rooms.some((cs) => cs.filter((i) => !(c.m[i] & 1)).length > 1),
  elims: {
    'one-each': (p, c) => {
      let hit = false;
      for (const cs of p.rooms) {
        const sure = cs.find((i) => !(c.m[i] & 1));
        if (sure !== undefined) { for (const i of cs) if (i !== sure && c.m[i] !== 1) { c.m[i] = 1; hit = true; } }
        else { const can = cs.filter((i) => c.m[i] > 1); if (can.length === 1) { c.m[can[0]] &= 6; hit = true; } }
      }
      return hit;
    },
    'one-route': (p, c) => agree(p, c, 1),
    always: (p, c) => agree(p, c, CAP),
    'must-hit': (p, c) => {
      const all = p.beams.map((_, k) => live(p, c, k));
      if (all.some((x) => !x)) return false;
      let hit = false;
      for (let i = 0; i < c.m.length; i++) for (const b of [2, 4]) {
        if (c.m[i] & b && !all.some((rs) => rs!.some((r) => r[i] === b))) { c.m[i] &= ~b; hit = true; }
      }
      return hit;
    },
  },
  settled: (p, c, v) => p.rooms.flatMap((cs) => {
    if (cs.some((i) => v[i] === RISE || v[i] === FALL)) return [];
    const i = cs.find((x) => c.m[x] === 2 || c.m[x] === 4);
    return i === undefined ? [] : [{ set: [{ i, v: c.m[i] === 2 ? RISE : FALL }], focus: cs }];
  }),
  trials: (p, c) => {
    const out: Trial<C>[] = [];
    const rooms = p.rooms.map((cs) => cs.flatMap((i) => [2, 4].filter((b) => c.m[i] & b).map((b) => [i, b]))).filter((o) => o.length > 1).sort((a, b) => a.length - b.length);
    for (const o of rooms) for (const [i, b] of o) out.push({ take: (t) => { t.m[i] = b; }, drop: (t) => { t.m[i] &= ~b; } });
    return out;
  },
});
export const deductions = L.deductions, grade = L.grade;

/** Every beam gets home with the right count, every room has one mirror, and no mirror is dark. */
export function isSolved(p: Lasers, v: ArrayLike<number>) {
  if (!p.rooms.every((cs) => cs.filter((i) => v[i] === RISE || v[i] === FALL).length === 1)) return false;
  const lit = new Set<number>();
  for (const [a, b, n] of p.beams) { const s = shine(p, v, a); if (s.end !== b || s.hits.length !== n) return false; s.hits.forEach((i) => lit.add(i)); }
  return lit.size === p.rooms.length;
}

/** Whole answers, up to limit; -1 if it gave up. Plain search along the beams, independent of the hints. */
export function solve(p: Lasers, limit = 2, maxNodes = 60000): { count: number; first?: number[] } {
  const N = p.room.length, s = new Int8Array(N).fill(-1), has = new Uint8Array(p.rooms.length), free = p.rooms.map((x) => x.length);
  let count = 0, nodes = 0, first: number[] | undefined;
  /** Walk in from a port until an undecided cell: how many bounces so far, and where it stopped or came out. */
  const walk = (port: number) => {
    let { r, c, d } = p.ports[port], n = 0;
    for (;;) {
      r += DR[d]; c += DC[d];
      if (r < 0 || c < 0 || r >= p.rows || c >= p.cols) return { n, end: portAt(p, r, c), at: -1 };
      const i = r * p.cols + c;
      if (s[i] < 0) return { n, end: -1, at: i };
      if (s[i]) { n++; d = bounce(d, s[i]); }
    }
  };
  const go = () => {
    if (count >= limit || ++nodes > maxNodes) return;
    let at = -1;
    for (const [a, b, n] of p.beams) {
      const t = walk(a);
      if (t.end >= 0) { if (t.end !== b || t.n !== n) return; continue; }
      if (t.n > n || walk(b).n > n) return;
      if (at < 0) at = t.at;
    }
    if (at < 0) {
      // Beams are all home: a room still without a mirror could only hold a dark one.
      if (has.some((x) => !x)) return;
      const v = Array.from(s, (x) => Math.max(0, x));
      if (isSolved(p, v)) { count++; first ??= v; }
      return;
    }
    const k = p.room[at];
    free[k]--;
    if (!has[k]) { has[k] = 1; for (const m of [RISE, FALL]) { s[at] = m; go(); } has[k] = 0; }
    if (has[k] || free[k]) { s[at] = 0; go(); }
    s[at] = -1;
    free[k]++;
  };
  go();
  return { count: nodes > maxNodes && count < limit ? -1 : count, first };
}
