/**
 * Cipher: a sum with its digits swapped for letters. Each letter is a
 * different digit, no number starts with 0, and the sum has to work.
 *
 * Values are per letter, in the order they first appear: the digit plus one
 * (so 1 means 0 and 10 means 9), or 0 while unknown.
 */
import type { Technique } from '../kit';
import { ladder, type Trial } from '../ladder';

export interface CipherData { adds: string[]; sum: string; /** Letters whose digit is given away, such as { A: 3 }. */ known?: Record<string, number> }
export interface Cipher extends CipherData {
  letters: string[];
  /** Per letter: the value printed at the start, or 0. */
  givens: Uint8Array;
  /** Letters that start a number, so can't be 0. */
  lead: Set<number>;
  /** Columns from the right: the letters added, and the letter below (or -1). */
  cols: { add: number[]; out: number }[];
}
export function load(d: CipherData): Cipher {
  const letters = [...new Set([...d.adds, d.sum].join(''))], at = (w: string, k: number) => (k < w.length ? letters.indexOf(w[w.length - 1 - k]) : -1);
  const n = Math.max(d.sum.length, ...d.adds.map((w) => w.length));
  return {
    ...d, letters,
    givens: Uint8Array.from(letters, (x) => (d.known?.[x] === undefined ? 0 : d.known[x] + 1)),
    lead: new Set([...d.adds, d.sum].filter((w) => w.length > 1).map((w) => letters.indexOf(w[0]))),
    cols: Array.from({ length: n }, (_, k) => ({ add: d.adds.map((w) => at(w, k)).filter((x) => x >= 0), out: at(d.sum, k) })),
  };
}

export const TECHNIQUES: Technique[] = [
  { id: 'carry-one', name: 'A lone carry', tier: 1, summary: 'A column with nothing to add can only hold what was carried into it.' },
  { id: 'used', name: 'Digit taken', tier: 1, summary: 'Each letter is a different digit, so a digit already found can’t be used again. A letter with one digit left must be it.' },
  { id: 'column', name: 'Work out the column', tier: 2, summary: 'Only one letter in the column is open, so the sum and its carry decide it.' },
  { id: 'column-fits', name: 'What fits the column', tier: 3, summary: 'List the digits and carries that make one column work. Digits that never appear can be ruled out.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Try a digit for a letter and follow the easier steps. If a column can’t be made to work, it isn’t that digit.' },
];

/** let: possible digits per letter, as bits. carry: possible carries into each column, as bits. */
interface C { let: Uint16Array; carry: Uint8Array }
const count = (m: number) => { let n = 0; for (; m; m &= m - 1) n++; return n; };
const low = (m: number) => 31 - Math.clz32(m & -m);
const bits = (m: number) => { const o: number[] = []; for (; m; m &= m - 1) o.push(low(m)); return o; };

/** Narrow one column to the digits and carries that make it work. */
function column(p: Cipher, c: C, k: number) {
  const { add, out } = p.cols[k], who = [...new Set(add)], ok = new Map<number, number>(who.map((x) => [x, 0]));
  let okOut = 0, cin = 0, cout = 0;
  const put = new Map<number, number>();
  const rec = (j: number, used: number) => {
    if (j < who.length) {
      for (const d of bits(c.let[who[j]] & ~used)) { put.set(who[j], d); rec(j + 1, used | (1 << d)); }
      return;
    }
    const s0 = add.reduce((a, x) => a + put.get(x)!, 0);
    for (const e of bits(c.carry[k])) {
      const s = s0 + e, d = s % 10, z = Math.floor(s / 10);
      if (!(c.carry[k + 1] & (1 << z))) continue;
      if (out < 0) { if (d) continue; }
      else if (put.has(out) ? put.get(out) !== d : !(c.let[out] & (1 << d)) || used & (1 << d)) continue;
      put.forEach((x, l) => ok.set(l, ok.get(l)! | (1 << x)));
      okOut |= 1 << d; cin |= 1 << e; cout |= 1 << z;
    }
  };
  rec(0, 0);
  let hit = false;
  const cut = (l: number, m: number) => { if ((c.let[l] & m) !== c.let[l]) { c.let[l] &= m; hit = true; } };
  ok.forEach((m, l) => cut(l, m));
  if (out >= 0) cut(out, okOut);
  if ((c.carry[k] & cin) !== c.carry[k]) { c.carry[k] &= cin; hit = true; }
  if ((c.carry[k + 1] & cout) !== c.carry[k + 1]) { c.carry[k + 1] &= cout; hit = true; }
  return hit;
}
const open = (p: Cipher, c: C, k: number) => new Set([...p.cols[k].add, p.cols[k].out].filter((x) => x >= 0 && count(c.let[x]) > 1)).size;

const L = ladder<Cipher, C>({
  techniques: TECHNIQUES,
  blank: (p) => p.givens.slice(),
  done: (p, v) => p.letters.every((_, i) => v[i]),
  start: (p, v) => {
    let used = 0;
    p.letters.forEach((_, i) => { if (v[i]) used |= 1 << (v[i] - 1); });
    const n = p.cols.length, carry = new Uint8Array(n + 1);
    // The most a column can carry, whatever its letters.
    for (let k = 0, most = 0; k < n; k++) { carry[k] = (1 << (most + 1)) - 1; most = Math.floor((9 * p.cols[k].add.length + most) / 10); }
    carry[n] = 1;
    return { let: Uint16Array.from(p.letters, (_, i) => (v[i] ? 1 << (v[i] - 1) : 1023 & ~used & (p.lead.has(i) ? ~1 : ~0))), carry };
  },
  copy: (c) => ({ let: c.let.slice(), carry: c.carry.slice() }),
  broken: (_p, c) => c.let.some((x) => !x) || c.carry.some((x) => !x),
  elims: {
    'carry-one': (p, c) => p.cols.some((q, k) => !q.add.length && column(p, c, k)),
    used: (p, c) => {
      let hit = false;
      for (let i = 0; i < c.let.length; i++) if (count(c.let[i]) === 1) for (let j = 0; j < c.let.length; j++) if (j !== i && c.let[j] & c.let[i]) { c.let[j] &= ~c.let[i]; hit = true; }
      // With ten letters every digit is used by one of them.
      if (p.letters.length === 10) for (let d = 0; d < 10; d++) { const at = [...c.let.keys()].filter((i) => c.let[i] & (1 << d)); if (at.length === 1 && count(c.let[at[0]]) > 1) { c.let[at[0]] = 1 << d; hit = true; } }
      return hit;
    },
    column: (p, c) => p.cols.some((_, k) => open(p, c, k) <= 1 && column(p, c, k)),
    'column-fits': (p, c) => p.cols.map((_, k) => k).sort((a, b) => open(p, c, a) - open(p, c, b)).some((k) => column(p, c, k)),
  },
  settled: (p, c, v) => p.letters.flatMap((_, i) => (!v[i] && count(c.let[i]) === 1 ? [{ set: [{ i, v: low(c.let[i]) + 1 }], focus: [...new Set(p.cols.filter((q) => q.out === i || q.add.includes(i)).slice(0, 1).flatMap((q) => [...q.add, q.out]).filter((x) => x >= 0))] }] : [])),
  trials: (_p, c) => {
    const o: Trial<C>[] = [];
    for (const i of [...c.let.keys()].filter((x) => count(c.let[x]) > 1).sort((a, b) => count(c.let[a]) - count(c.let[b]))) for (const d of bits(c.let[i])) o.push({ take: (t) => { t.let[i] = 1 << d; }, drop: (t) => { t.let[i] &= ~(1 << d); } });
    return o;
  },
});
export const deductions = L.deductions, grade = L.grade;

/** Whole answers, up to limit. Plain search, column by column. */
export function solve(p: Cipher, limit = 2): { count: number; first?: number[] } {
  const v = Array.from(p.givens, (x) => x - 1);
  let used = v.reduce((a, x) => (x < 0 ? a : a | (1 << x)), 0), n = 0, first: number[] | undefined;
  const put = (l: number, d: number, then: () => void) => {
    if (v[l] >= 0) { if (v[l] === d) then(); return; }
    if (used & (1 << d) || (!d && p.lead.has(l))) return;
    v[l] = d; used |= 1 << d; then(); v[l] = -1; used &= ~(1 << d);
  };
  const go = (k: number, j: number, s: number) => {
    if (n >= limit) return;
    if (k === p.cols.length) { if (!s) { n++; first ??= v.map((x) => x + 1); } return; }
    const q = p.cols[k];
    if (j < q.add.length) { const l = q.add[j]; if (v[l] >= 0) go(k, j + 1, s + v[l]); else for (let d = 0; d < 10; d++) put(l, d, () => go(k, j + 1, s + d)); return; }
    const next = () => go(k + 1, 0, Math.floor(s / 10));
    if (q.out < 0) { if (s % 10 === 0) next(); } else put(q.out, s % 10, next);
  };
  go(0, 0, 0);
  return { count: n, first };
}
export const isSolved = (p: Cipher, v: ArrayLike<number>) => {
  if (new Set(Array.from(v)).size !== p.letters.length || p.letters.some((_, i) => !v[i] || (v[i] === 1 && p.lead.has(i)))) return false;
  const val = (w: string) => [...w].reduce((a, ch) => a * 10 + v[p.letters.indexOf(ch)] - 1, 0);
  return p.adds.reduce((a, w) => a + val(w), 0) === val(p.sum);
};
