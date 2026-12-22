/**
 * Code (Bulls and Cows, played backwards): find the hidden code from guesses
 * already scored. Every number in the code is different. A guess scores a
 * filled dot for each number in the right place and a ring for each number
 * that is in the code somewhere else.
 *
 * Values: the first len slots are the code (1 to top). The rest, one per
 * number, are the player's own marks: 1 crossed out, 2 circled as in the code.
 */
import type { Technique } from '../kit';
import { ladder, type Trial } from '../ladder';

export const OUT = 1, IN = 2;
export interface CodeData { len: number; top: number; guesses: { g: number[]; hit: number; near: number }[] }
export type Code = CodeData;
export const load = (d: CodeData): Code => d;

export const TECHNIQUES: Technique[] = [
  { id: 'nothing', name: 'Numbers ruled out', tier: 1, summary: 'A guess whose marks are all accounted for: its other numbers are not in the code.' },
  { id: 'wrong-place', name: 'Not there', tier: 1, summary: 'A guess with no filled dots has every number in the wrong place.' },
  { id: 'all-in', name: 'All needed', tier: 2, summary: 'Just enough numbers are left to earn a guess’s marks, or to fill the code, so they are all in it.' },
  { id: 'dots', name: 'Count the dots', tier: 2, summary: 'A guess’s filled dots are all placed, or can only be earned one way.' },
  { id: 'one-place', name: 'Only place left', tier: 1, summary: 'A number that must be in the code has just one place it can go, or a place has one number left.' },
  { id: 'two-guesses', name: 'Compare two guesses', tier: 3, summary: 'List the numbers that satisfy two guesses together. A number in none of the lists is out; one in all of them is in.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Try a number in a place and check it against every guess. If a score comes out wrong, it doesn’t go there.' },
];

/** at: possible numbers per place, as bits. set: per number, bit 0 can be out, bit 1 can be in. */
interface C { at: Uint16Array; set: Uint8Array }
const count = (m: number) => { let n = 0; for (; m; m &= m - 1) n++; return n; };
const num = (m: number) => 31 - Math.clz32(m);
export const score = (g: ArrayLike<number>, code: ArrayLike<number>) => {
  let hit = 0, near = 0;
  for (let i = 0; i < g.length; i++) { if (g[i] === code[i]) hit++; else for (let j = 0; j < g.length; j++) if (code[j] === g[i]) near++; }
  return { hit, near };
};
const out = (c: C, d: number) => { let hit = false; if (c.set[d] & 2) { c.set[d] &= 1; hit = true; } for (let i = 0; i < c.at.length; i++) if (c.at[i] & (1 << d)) { c.at[i] &= ~(1 << d); hit = true; } return hit; };
const isIn = (c: C, d: number) => { if (c.set[d] === 2) return false; c.set[d] &= 2; return true; };
/** Is number d certainly at place i, or can it be? */
const sure = (c: C, i: number, d: number) => c.at[i] === 1 << d, can = (c: C, i: number, d: number) => (c.at[i] & (1 << d)) !== 0;

const L = ladder<Code, C>({
  techniques: TECHNIQUES,
  blank: (p) => new Uint8Array(p.len + p.top),
  done: (p, v) => { for (let i = 0; i < p.len; i++) if (!v[i]) return false; return true; },
  start: (p, v) => {
    const all = (1 << (p.top + 1)) - 2, c: C = { at: new Uint16Array(p.len).fill(all), set: new Uint8Array(p.top + 1).fill(3) };
    for (let d = 1; d <= p.top; d++) { if (v[p.len + d - 1] === OUT) out(c, d); if (v[p.len + d - 1] === IN) isIn(c, d); }
    for (let i = 0; i < p.len; i++) if (v[i]) { c.at[i] = 1 << v[i]; for (let j = 0; j < p.len; j++) if (j !== i) c.at[j] &= ~(1 << v[i]); isIn(c, v[i]); }
    return c;
  },
  copy: (c) => ({ at: c.at.slice(), set: c.set.slice() }),
  broken: (p, c) => {
    if (c.at.some((x) => !x)) return true;
    let must = 0, may = 0;
    for (let d = 1; d <= p.top; d++) { if (!c.set[d]) return true; if (c.set[d] === 2) must++; if (c.set[d] & 2) may++; if (c.set[d] === 2 && !c.at.some((m) => m & (1 << d))) return true; }
    if (must > p.len || may < p.len) return true;
    return p.guesses.some(({ g, hit, near }) => {
      const lo = g.filter((d) => c.set[d] === 2).length, hi = g.filter((d) => c.set[d] & 2).length;
      return lo > hit + near || hi < hit + near || g.filter((d, i) => sure(c, i, d)).length > hit || g.filter((d, i) => can(c, i, d)).length < hit;
    });
  },
  elims: {
    nothing: (p, c) => {
      let h = false;
      for (const { g, hit, near } of p.guesses) if (g.filter((d) => c.set[d] === 2).length === hit + near) for (const d of g) if (c.set[d] !== 2 && out(c, d)) h = true;
      return h;
    },
    'wrong-place': (p, c) => {
      let h = false;
      for (const { g, hit } of p.guesses) if (!hit) g.forEach((d, i) => { if (can(c, i, d)) { c.at[i] &= ~(1 << d); h = true; } });
      return h;
    },
    'one-place': (p, c) => {
      let h = false;
      for (let i = 0; i < p.len; i++) if (count(c.at[i]) === 1) { const d = num(c.at[i]); if (isIn(c, d)) h = true; for (let j = 0; j < p.len; j++) if (j !== i && can(c, j, d)) { c.at[j] &= ~(1 << d); h = true; } }
      for (let d = 1; d <= p.top; d++) {
        const at = Array.from(c.at.keys()).filter((i) => can(c, i, d));
        if (!at.length && c.set[d] & 2 && c.set[d] !== 2) { c.set[d] = 1; h = true; }
        if (c.set[d] === 2 && at.length === 1 && !sure(c, at[0], d)) { c.at[at[0]] = 1 << d; h = true; }
      }
      return h;
    },
    'all-in': (p, c) => {
      let h = false;
      for (const { g, hit, near } of p.guesses) { const may = g.filter((d) => c.set[d] & 2); if (may.length === hit + near) for (const d of may) if (isIn(c, d)) h = true; }
      const all = Array.from({ length: p.top }, (_, k) => k + 1), may = all.filter((d) => c.set[d] & 2), must = all.filter((d) => c.set[d] === 2);
      if (may.length === p.len) for (const d of may) if (isIn(c, d)) h = true;
      if (must.length === p.len) for (const d of all) if (c.set[d] !== 2 && out(c, d)) h = true;
      return h;
    },
    dots: (p, c) => {
      let h = false;
      for (const { g, hit } of p.guesses) {
        const done = g.filter((d, i) => sure(c, i, d)).length, may = g.filter((d, i) => can(c, i, d)).length;
        g.forEach((d, i) => {
          if (!can(c, i, d) || sure(c, i, d)) return;
          if (done === hit) { c.at[i] &= ~(1 << d); h = true; } else if (may === hit) { c.at[i] = 1 << d; h = true; }
        });
      }
      return h;
    },
    'two-guesses': (p, c) => {
      // Which numbers are in, judged from two scores at a time.
      for (let a = 0; a < p.guesses.length; a++) for (let b = a + 1; b < p.guesses.length; b++) {
        const A = p.guesses[a], B = p.guesses[b], ds = [...new Set([...A.g, ...B.g])], rest = p.top - ds.length;
        let any = 0, all = -1;
        for (let m = 0; m < 1 << ds.length; m++) {
          if (ds.some((d, k) => !(c.set[d] & (m & (1 << k) ? 2 : 1)))) continue;
          const n = count(m);
          if (n > p.len || n + rest < p.len) continue;
          const has = (d: number) => (m >> ds.indexOf(d)) & 1;
          if (A.g.reduce((s, d) => s + has(d), 0) !== A.hit + A.near || B.g.reduce((s, d) => s + has(d), 0) !== B.hit + B.near) continue;
          any |= m; all &= m;
        }
        let h = false;
        ds.forEach((d, k) => { if (!(any & (1 << k))) h = out(c, d) || h; else if (all & (1 << k)) h = isIn(c, d) || h; });
        if (h) return true;
      }
      return false;
    },
  },
  settled: (p, c, v) => {
    const o = [];
    for (let i = 0; i < p.len; i++) if (!v[i] && count(c.at[i]) === 1) o.push({ set: [{ i, v: num(c.at[i]) }], focus: [] });
    return o;
  },
  trials: (p, c) => {
    const o: Trial<C>[] = [];
    for (let i = 0; i < p.len; i++) if (count(c.at[i]) > 1) for (let d = 1; d <= p.top; d++) if (can(c, i, d)) o.push({ take: (t) => { t.at[i] = 1 << d; }, drop: (t) => { t.at[i] &= ~(1 << d); } });
    for (let d = 1; d <= p.top; d++) if (c.set[d] === 3) { o.push({ take: (t) => { isIn(t, d); }, drop: (t) => { out(t, d); } }); o.push({ take: (t) => { out(t, d); }, drop: (t) => { isIn(t, d); } }); }
    return o;
  },
});
export const deductions = L.deductions, grade = L.grade;

/** Every code of this length. */
export function allCodes(len: number, top: number) {
  const o: number[][] = [], cur: number[] = [];
  const go = () => { if (cur.length === len) { o.push(cur.slice()); return; } for (let d = 1; d <= top; d++) if (!cur.includes(d)) { cur.push(d); go(); cur.pop(); } };
  go();
  return o;
}
export const agrees = (p: Code, code: number[]) => p.guesses.every(({ g, hit, near }) => { const s = score(g, code); return s.hit === hit && s.near === near; });
export function solve(p: Code): { count: number; first?: number[] } {
  const ok = allCodes(p.len, p.top).filter((c) => agrees(p, c));
  return { count: ok.length, first: ok[0] };
}
export const isSolved = (p: Code, v: ArrayLike<number>) => { const c = Array.from(v).slice(0, p.len); return new Set(c).size === p.len && !c.includes(0) && agrees(p, c); };
