/**
 * Lights: put lamps in white cells so every white cell is lit. A lamp lights
 * its own cell and shines along its row and column until a wall stops it.
 * No lamp may shine on another, and a number on a wall says exactly how many
 * lamps touch it (sides only).
 *
 * Cell values while solving: 0 unknown, 1 lamp, 2 marked as no lamp.
 */
import type { Deduction, Technique } from '../kit';

export interface LightsData {
  rows: number;
  cols: number;
  /** -1 white, 0..4 numbered wall, 5 plain wall. */
  w: number[];
}
export interface Lights extends LightsData {
  whites: number[];
  /** Cells each white cell can see (not itself), stopping at walls. */
  sight: number[][];
  /** White side neighbours of each cell. */
  adj: number[][];
  numbered: number[];
}

export const WHITE = -1, PLAIN = 5;
export const LAMP = 1, DOT = 2;

export const TECHNIQUES: Technique[] = [
  { id: 'count', name: 'Counting lanterns', tier: 1, summary: 'A number with all its lanterns can’t take any more, so its other sides are empty. If it needs every free side, those sides all get lanterns.' },
  { id: 'only-light', name: 'Only one way to light', tier: 1, summary: 'A dark cell has to be lit by something. If just one cell can still light it, that cell takes a lantern.' },
  { id: 'patterns', name: 'Number patterns', tier: 2, summary: 'Try every way a number can have its lanterns. A side that has a lantern every time, or never, is settled, and so is a cell that would be lit in every case.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a lantern in a cell and follow the easier steps. If that leaves some cell impossible to light or a number impossible to satisfy, the cell can’t have a lantern.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

export function load(d: LightsData): Lights {
  const { rows, cols, w } = d;
  const N = rows * cols;
  const whites: number[] = [];
  const sight: number[][] = Array.from({ length: N }, () => []);
  const adj: number[][] = Array.from({ length: N }, () => []);
  const numbered: number[] = [];
  for (let i = 0; i < N; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < rows && cc < cols && w[rr * cols + cc] === WHITE) adj[i].push(rr * cols + cc);
    }
    if (w[i] === WHITE) {
      whites.push(i);
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        for (let rr = r + dr, cc = c + dc; rr >= 0 && cc >= 0 && rr < rows && cc < cols && w[rr * cols + cc] === WHITE; rr += dr, cc += dc) sight[i].push(rr * cols + cc);
      }
    } else if (w[i] <= 4) numbered.push(i);
  }
  return { ...d, whites, sight, adj, numbered };
}

/** Lit[i]: some lamp shines on i (or i is a lamp). */
export function litMap(p: Lights, v: ArrayLike<number>): Uint8Array {
  const lit = new Uint8Array(p.rows * p.cols);
  for (const i of p.whites) if (v[i] === LAMP) { lit[i] = 1; for (const j of p.sight[i]) lit[j] = 1; }
  return lit;
}

type Step = { technique: string; set: { i: number; v: number }[]; focus: number[] };

/** A lamp can go here: still unknown and not in another lamp's light. */
const free = (v: ArrayLike<number>, lit: Uint8Array, i: number) => v[i] === 0 && !lit[i];

function countStep(p: Lights, v: Uint8Array, lit: Uint8Array): Step | null {
  for (const k of p.numbered) {
    const n = p.w[k];
    const lamps = p.adj[k].filter((i) => v[i] === LAMP).length;
    const open = p.adj[k].filter((i) => free(v, lit, i));
    if (!open.length) continue;
    if (lamps === n) return { technique: 'count', set: open.map((i) => ({ i, v: DOT })), focus: [k, ...p.adj[k]] };
    if (lamps + open.length === n) return { technique: 'count', set: open.map((i) => ({ i, v: LAMP })), focus: [k, ...p.adj[k]] };
  }
  return null;
}

function onlyLight(p: Lights, v: Uint8Array, lit: Uint8Array): Step | null {
  for (const i of p.whites) {
    if (lit[i]) continue;
    const can = [i, ...p.sight[i]].filter((j) => free(v, lit, j));
    if (can.length === 1) return { technique: 'only-light', set: [{ i: can[0], v: LAMP }], focus: [i, ...p.sight[i]] };
  }
  return null;
}

function patterns(p: Lights, v: Uint8Array, lit: Uint8Array): Step | null {
  for (const k of p.numbered) {
    const n = p.w[k];
    const lamps = p.adj[k].filter((i) => v[i] === LAMP).length;
    const open = p.adj[k].filter((i) => free(v, lit, i));
    const need = n - lamps;
    if (!open.length || need < 0 || need > open.length) continue;
    let always = (1 << open.length) - 1, never = (1 << open.length) - 1, any = false;
    let litAll = null as Set<number> | null;
    for (let m = 0; m < 1 << open.length; m++) {
      let bits = 0;
      for (let t = m; t; t &= t - 1) bits++;
      if (bits !== need) continue;
      const chosen = open.filter((_, t) => m & (1 << t));
      if (chosen.some((a, x) => chosen.some((b, y) => y > x && p.sight[a].includes(b)))) continue;
      any = true;
      always &= m;
      never &= ~m;
      const l = new Set<number>();
      for (const a of chosen) { l.add(a); for (const j of p.sight[a]) l.add(j); }
      litAll = litAll ? new Set([...litAll].filter((x) => l.has(x))) : l;
    }
    if (!any) continue;
    const set: { i: number; v: number }[] = [];
    open.forEach((i, t) => { if (always & (1 << t)) set.push({ i, v: LAMP }); else if (never & (1 << t)) set.push({ i, v: DOT }); });
    if (set.length) return { technique: 'patterns', set, focus: [k, ...p.adj[k]] };
    // Cells lit whatever the number does can't hold a lamp.
    const forced = Array.from(litAll ?? new Set<number>()).filter((x) => free(v, lit, x) && !open.includes(x));
    if (forced.length) return { technique: 'patterns', set: forced.map((i) => ({ i, v: DOT })), focus: [k, ...p.adj[k], ...forced] };
  }
  return null;
}

export function contradiction(p: Lights, v: ArrayLike<number>): boolean {
  const lit = litMap(p, v);
  for (const i of p.whites) {
    if (v[i] === LAMP && p.sight[i].some((j) => v[j] === LAMP)) return true;
    if (!lit[i] && ![i, ...p.sight[i]].some((j) => free(v, lit, j))) return true;
  }
  for (const k of p.numbered) {
    const lamps = p.adj[k].filter((i) => v[i] === LAMP).length;
    const open = p.adj[k].filter((i) => free(v, lit, i)).length;
    if (lamps > p.w[k] || lamps + open < p.w[k]) return true;
  }
  return false;
}

const STEPS: [number, (p: Lights, v: Uint8Array, lit: Uint8Array) => Step | null][] = [[1, countStep], [1, onlyLight], [2, patterns]];

/** Apply steps up to maxTier until stuck (or contradiction). Mutates v. */
function propagate(p: Lights, v: Uint8Array, maxTier: number) {
  for (let guard = 0; guard < 5000; guard++) {
    if (contradiction(p, v)) return false;
    const lit = litMap(p, v);
    let hit: Step | null = null;
    for (const [t, f] of STEPS) { if (t <= maxTier && (hit = f(p, v, lit))) break; }
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return true;
}

function whatIf(p: Lights, v: Uint8Array): Step | null {
  const lit = litMap(p, v);
  for (const i of p.whites) {
    if (!free(v, lit, i)) continue;
    const t = Uint8Array.from(v);
    t[i] = LAMP;
    if (!propagate(p, t, 2)) return { technique: 'what-if', set: [{ i, v: DOT }], focus: [i] };
  }
  return null;
}

/**
 * The next steps a person could take, easiest technique first. Lamps and
 * marks on cells already lit are skipped: those cells are settled.
 */
export function deductions(p: Lights, v: ArrayLike<number>): Deduction[] {
  const s = Uint8Array.from(v);
  // Clear wrong marks? No: hints build on what is there; Check finds mistakes.
  const lit = litMap(p, s);
  for (const [, f] of STEPS) {
    const hit = f(p, s, lit);
    if (hit) return [hit];
  }
  const w = whatIf(p, s);
  return w ? [w] : [];
}

export function isSolved(p: Lights, v: ArrayLike<number>): boolean {
  const lit = litMap(p, v);
  for (const i of p.whites) {
    if (!lit[i]) return false;
    if (v[i] === LAMP && p.sight[i].some((j) => v[j] === LAMP)) return false;
  }
  return p.numbered.every((k) => p.adj[k].filter((i) => v[i] === LAMP).length === p.w[k]);
}

export function grade(p: Lights): { tier: number; steps: number } {
  const v = new Uint8Array(p.rows * p.cols);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (isSolved(p, v)) return { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const x of d.set) v[x.i] = x.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function countSolutions(p: Lights, limit = 2): number {
  let found = 0;
  const rec = (v: Uint8Array) => {
    if (found >= limit) return;
    if (!propagate(p, v, 1)) return;
    if (isSolved(p, v)) { found++; return; }
    const lit = litMap(p, v);
    // Branch on the dark cell with the fewest ways to be lit.
    let best: number[] | null = null;
    for (const i of p.whites) {
      if (lit[i]) continue;
      const can = [i, ...p.sight[i]].filter((j) => free(v, lit, j));
      if (!best || can.length < best.length) best = can;
    }
    if (!best) return; // all lit but a number unmet
    // Either the first option has a lamp, or it doesn't.
    const a = Uint8Array.from(v); a[best[0]] = LAMP; rec(a);
    if (found >= limit) return;
    const b = Uint8Array.from(v); b[best[0]] = DOT; rec(b);
  };
  rec(new Uint8Array(p.rows * p.cols));
  return found;
}
