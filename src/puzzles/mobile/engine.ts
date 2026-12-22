/**
 * Mobile: hang the weights 1 to n, one on each hook, so that every bar
 * balances. A weight pulls by its size times its distance from the bar's
 * string; a bar hanging from another counts there as the sum of its weights.
 *
 * Values are per hook, left to right: the weight hung there, or 0.
 */
import type { Technique } from '../kit';
import { ladder, type Trial } from '../ladder';

/** A bar: what hangs at each distance (negative = left). A number is a hook, anything else another bar. */
export interface Bar { at: number[]; on: (number | Bar)[] }
export interface MobileData { n: number; top: Bar; }
export interface Mobile extends MobileData {
  /** Every bar, as [hook, distance] pairs for all hooks below it. */
  bars: [number, number][][];
}

export const hooksOf = (b: number | Bar): number[] => (typeof b === 'number' ? [b] : b.on.flatMap(hooksOf));
export function load(d: MobileData): Mobile {
  const bars: [number, number][][] = [];
  const walk = (b: Bar) => {
    bars.push(b.on.flatMap((x, k) => hooksOf(x).map((h) => [h, b.at[k]] as [number, number])));
    for (const x of b.on) if (typeof x !== 'number') walk(x);
  };
  walk(d.top);
  return { ...d, bars };
}

export const TECHNIQUES: Technique[] = [
  { id: 'last-hook', name: 'Last hook on a bar', tier: 1, summary: 'With every other weight on a bar known, the last one is whatever makes it balance.' },
  { id: 'last-weight', name: 'Only place', tier: 1, summary: 'A weight that can go on just one hook must hang there. A weight already hung can’t be used again.' },
  { id: 'reach', name: 'Too heavy or too light', tier: 2, summary: 'Even with the heaviest or lightest weights on the rest of the bar, this weight can’t be balanced.' },
  { id: 'combos', name: 'Sums that work', tier: 3, summary: 'List the sets of different weights that balance a bar. Weights that appear in none of them can be ruled out.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Try a weight on a hook and follow the easier steps. If a bar can no longer balance, it doesn’t go there.' },
];

/** Possible weights per hook, as bits. */
type C = Uint16Array;
const bits = (m: number) => { const o: number[] = []; for (let k = 1; k < 16; k++) if (m & (1 << k)) o.push(k); return o; };
const one = (m: number) => m !== 0 && (m & (m - 1)) === 0;
const low = (m: number) => 31 - Math.clz32(m & -m), high = (m: number) => 31 - Math.clz32(m);

function reach(p: Mobile, c: C) {
  let hit = false;
  for (const b of p.bars) {
    let lo = 0, hi = 0;
    const L = b.map(([h, d]) => { const a = d * low(c[h]), z = d * high(c[h]); const r = [Math.min(a, z), Math.max(a, z)]; lo += r[0]; hi += r[1]; return r; });
    b.forEach(([h, d], k) => {
      for (const w of bits(c[h])) {
        const x = w * d;
        if (lo - L[k][0] + x > 0 || hi - L[k][1] + x < 0) { c[h] &= ~(1 << w); hit = true; }
      }
    });
    if (hit) return true;
  }
  return false;
}
function combos(p: Mobile, c: C) {
  for (const b of [...p.bars].sort((x, y) => x.length - y.length)) {
    if (b.length > 5) continue;
    const ok = new Uint16Array(b.length), take: number[] = [];
    const rec = (k: number, sum: number, used: number) => {
      if (k === b.length) { if (!sum) take.forEach((w, j) => { ok[j] |= 1 << w; }); return; }
      for (const w of bits(c[b[k][0]])) if (!(used & (1 << w))) { take[k] = w; rec(k + 1, sum + w * b[k][1], used | (1 << w)); }
    };
    rec(0, 0, 0);
    let hit = false;
    b.forEach(([h], k) => { const m = c[h] & ok[k]; if (m !== c[h]) { c[h] = m; hit = true; } });
    if (hit) return true;
  }
  return false;
}

const L = ladder<Mobile, C>({
  techniques: TECHNIQUES,
  blank: (p) => new Uint8Array(p.n),
  done: (p, v) => { for (let i = 0; i < p.n; i++) if (!v[i]) return false; return true; },
  start: (p, v) => {
    const all = ((1 << (p.n + 1)) - 2);
    let used = 0;
    for (let i = 0; i < p.n; i++) if (v[i]) used |= 1 << v[i];
    return Uint16Array.from({ length: p.n }, (_, i) => (v[i] ? 1 << v[i] : all & ~used));
  },
  copy: (c) => c.slice(),
  broken: (_p, c) => c.some((x) => !x),
  elims: {
    'last-hook': (p, c) => {
      let hit = false;
      for (const b of p.bars) {
        const open = b.filter(([h]) => !one(c[h]));
        if (open.length !== 1) continue;
        const [h, d] = open[0], need = -b.reduce((s, [k, e]) => s + (k === h ? 0 : e * low(c[k])), 0) / d;
        const m = Number.isInteger(need) && need > 0 && need < 16 ? c[h] & (1 << need) : 0;
        if (m !== c[h]) { c[h] = m; hit = true; }
      }
      return hit;
    },
    'last-weight': (p, c) => {
      let hit = false;
      for (let i = 0; i < p.n; i++) if (one(c[i])) for (let j = 0; j < p.n; j++) if (j !== i && c[j] & c[i]) { c[j] &= ~c[i]; hit = true; }
      for (let w = 1; w <= p.n; w++) {
        const at: number[] = [];
        for (let i = 0; i < p.n; i++) if (c[i] & (1 << w)) at.push(i);
        if (at.length === 1 && !one(c[at[0]])) { c[at[0]] = 1 << w; hit = true; }
        if (!at.length && !c.some((x) => !x)) { c[0] = 0; return true; }
      }
      return hit;
    },
    reach, combos,
  },
  settled: (p, c, v) => {
    const out = [];
    for (let i = 0; i < p.n; i++) if (!v[i] && one(c[i])) {
      const bar = p.bars.filter((b) => b.some(([h]) => h === i)).sort((a, b) => a.length - b.length)[0];
      out.push({ set: [{ i, v: low(c[i]) }], focus: bar.map(([h]) => h) });
    }
    return out;
  },
  trials: (p, c) => {
    const out: Trial<C>[] = [];
    const order = Array.from({ length: p.n }, (_, i) => i).filter((i) => !one(c[i])).sort((a, b) => bits(c[a]).length - bits(c[b]).length);
    for (const i of order) for (const w of bits(c[i])) out.push({ take: (t) => { t[i] = 1 << w; }, drop: (t) => { t[i] &= ~(1 << w); } });
    return out;
  },
});
export const deductions = L.deductions, grade = L.grade;

/** Whole answers, up to limit. */
export function solve(p: Mobile, limit = 2): { count: number; first?: number[] } {
  const v = new Array(p.n).fill(0), used = new Uint8Array(p.n + 1);
  const ends = p.bars.map((b) => Math.max(...b.map(([h]) => h)));
  let count = 0, first: number[] | undefined;
  const go = (i: number) => {
    if (i === p.n) { count++; first ??= v.slice(); return; }
    for (let w = 1; w <= p.n && count < limit; w++) {
      if (used[w]) continue;
      v[i] = w; used[w] = 1;
      if (p.bars.every((b, k) => ends[k] !== i || !b.reduce((s, [h, d]) => s + d * v[h], 0))) go(i + 1);
      used[w] = 0;
    }
    v[i] = 0;
  };
  go(0);
  return { count, first };
}
export const isSolved = (p: Mobile, v: ArrayLike<number>) => new Set(Array.from(v)).size === p.n && p.bars.every((b) => b.every(([h]) => v[h]) && !b.reduce((s, [h, d]) => s + d * v[h], 0));
