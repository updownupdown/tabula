/**
 * Twins (Double Choco): break the bar into pieces. Each piece is a milk half
 * and a dark half of exactly the same shape, turned or flipped if need be. A
 * number is how many squares of its own colour its piece has.
 *
 * Values are per inner edge: 1 a break, 2 marked as joined. Edges run right of
 * each cell first (rows × (cols − 1)), then below each cell.
 */
import type { Technique } from '../kit';
import { ladder, type Settled } from '../ladder';
import { brokenCover, copyLive, countCovers, coverTrials, leavesGap, live, type Live, liveAt, makeCover, onlyCell, together, type Cover } from '../cover';

export const CUT = 1, JOIN = 2;
export interface TwinsData { rows: number; cols: number; dark: number[]; nums: number[]; /** Largest half in the puzzle. */ max: number }
export interface Twins extends TwinsData { edges: [number, number][]; cover: Cover; edgesOf: number[][] }

export function edgeList(rows: number, cols: number) {
  const o: [number, number][] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols - 1; c++) o.push([r * cols + c, r * cols + c + 1]);
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols; c++) o.push([r * cols + c, (r + 1) * cols + c]);
  return o;
}
/** A shape's name, the same however it is turned or flipped. */
export function shapeKey(cells: number[], cols: number) {
  let q = cells.map((i) => [Math.floor(i / cols), i % cols]), best = '';
  for (let f = 0; f < 2; f++) {
    for (let k = 0; k < 4; k++) {
      q = q.map(([r, c]) => [c, -r]);
      const r0 = Math.min(...q.map((x) => x[0])), c0 = Math.min(...q.map((x) => x[1]));
      const s = q.map(([r, c]) => (r - r0) * 20 + c - c0).sort((a, b) => a - b).join();
      if (!best || s < best) best = s;
    }
    q = q.map(([r, c]) => [r, -c]);
  }
  return best;
}
export const nearOf = (rows: number, cols: number) => Array.from({ length: rows * cols }, (_, i) => {
  const r = Math.floor(i / cols), c = i % cols;
  return [r > 0 ? i - cols : -1, c < cols - 1 ? i + 1 : -1, r < rows - 1 ? i + cols : -1, c > 0 ? i - 1 : -1].filter((x) => x >= 0);
});
/** Every joined shape of up to max same-coloured cells. */
export function halves(near: number[][], dark: ArrayLike<number>, max: number) {
  const all: number[][] = [];
  let ring: number[][] = near.map((_, i) => [i]);
  for (let n = 1; n <= max; n++) {
    all.push(...ring);
    if (n === max) break;
    const next = new Map<string, number[]>();
    for (const s of ring) for (const i of s) for (const j of near[i]) if (dark[j] === dark[i] && !s.includes(j)) { const t = [...s, j].sort((a, b) => a - b); next.set(t.join(), t); }
    ring = [...next.values()];
  }
  return all;
}
/** Every piece that could be broken off: two touching halves of the same shape that agree with the numbers. */
export function piecesOf(d: TwinsData): number[][] {
  const near = nearOf(d.rows, d.cols), by = new Map<string, number[][]>(), out = new Map<string, number[]>();
  const ok = (s: number[]) => s.every((i) => !d.nums[i] || d.nums[i] === s.length);
  const all = halves(near, d.dark, d.max).filter(ok);
  for (const s of all) if (d.dark[s[0]]) { const k = shapeKey(s, d.cols); by.set(k, [...(by.get(k) ?? []), s]); }
  const at = new Map<string, Map<number, number[][]>>();
  by.forEach((list, k) => { const m = new Map<number, number[][]>(); for (const s of list) for (const i of s) { if (!m.has(i)) m.set(i, []); m.get(i)!.push(s); } at.set(k, m); });
  for (const s of all) {
    if (d.dark[s[0]]) continue;
    const m = at.get(shapeKey(s, d.cols));
    if (!m) continue;
    for (const i of s) for (const j of near[i]) if (d.dark[j]) for (const t of m.get(j) ?? []) { const u = [...s, ...t].sort((a, b) => a - b); out.set(u.join(), u); }
  }
  return [...out.values()];
}
export function load(d: TwinsData): Twins {
  const N = d.rows * d.cols, edges = edgeList(d.rows, d.cols), edgesOf: number[][] = Array.from({ length: N }, () => []);
  edges.forEach(([a, b], e) => { edgesOf[a].push(e); edgesOf[b].push(e); });
  return { ...d, edges, edgesOf, cover: makeCover(N, Array.from({ length: N }, (_, i) => i), piecesOf(d).map((cells) => ({ cells, group: -1 })), 0) };
}

export const TECHNIQUES: Technique[] = [
  { id: 'only-piece', name: 'Only one piece', tier: 1, summary: 'A square that fits in just one possible piece: break that piece off.' },
  { id: 'never-together', name: 'Never together', tier: 1, summary: 'No piece holds both of these squares, so the bar breaks between them. If every piece holds both, it doesn’t.' },
  { id: 'gap', name: 'Leaves a crumb', tier: 2, summary: 'Broken off like this, a piece would leave a square that fits in no other.' },
  { id: 'together', name: 'Come as one', tier: 3, summary: 'Every piece with one square also takes another, so no other piece may have that one.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Break off a piece and follow the easier steps. If a square is left over, that piece is wrong.' },
];

const L = ladder<Twins, Live>({
  techniques: TECHNIQUES,
  blank: (p) => new Uint8Array(p.edges.length),
  // Done once every piece is broken off: every edge between two pieces is a break.
  done: (p, v) => isSolved(p, v),
  start: (p, v) => {
    const inside = new Uint8Array(p.dark.length);
    return live(p.cover, (o) => {
      for (const i of o.cells) inside[i] = 1;
      const ok = o.cells.every((i) => p.edgesOf[i].every((e) => { const [a, b] = p.edges[e], both = inside[a] && inside[b]; return v[e] === CUT ? !both || !p.cover : v[e] === JOIN ? !!both : true; }));
      for (const i of o.cells) inside[i] = 0;
      return ok;
    });
  },
  copy: copyLive,
  broken: (p, c) => brokenCover(p.cover, c),
  elims: {
    'only-piece': (p, c) => onlyCell(p.cover, c),
    'never-together': () => false,
    gap: (p, c) => leavesGap(p.cover, c),
    together: (p, c) => together(p.cover, c),
  },
  settled: (p, c, v) => {
    const cut: { i: number; v: number }[] = [], out = new Map<string, Settled>();
    p.edges.forEach(([a, b], e) => {
      if (v[e] === CUT) return;
      const ks = liveAt(p.cover, c, a);
      if (!ks.some((k) => p.cover.opts[k].cells.includes(b))) cut.push({ i: e, v: CUT });
    });
    // One step per piece where a whole piece is certain, otherwise one per break.
    const left = new Set(cut.map((x) => x.i));
    p.cover.cells.forEach((i) => {
      if (c.cell[i] !== 1) return;
      const k = liveAt(p.cover, c, i)[0], o = p.cover.opts[k];
      if (out.has(`p${k}`)) return;
      const set = [...new Set(o.cells.flatMap((x) => p.edgesOf[x]))].filter((e) => left.has(e)).map((e) => ({ i: e, v: CUT }));
      for (const x of set) left.delete(x.i);
      if (set.length) out.set(`p${k}`, { set, focus: set.map((x) => x.i), why: 'only-piece' });
    });
    for (const e of left) out.set(`e${e}`, { set: [{ i: e, v: CUT }], focus: [e], why: 'never-together' });
    return [...out.values()];
  },
  trials: (p, c) => coverTrials(p.cover, c),
});
export const deductions = L.deductions, grade = L.grade;

/** The pieces the breaks make: a piece number per cell. */
export function piecesMade(p: { rows: number; cols: number; edges: [number, number][] }, v: ArrayLike<number>) {
  const id = new Int16Array(p.rows * p.cols).map((_, i) => i);
  const root = (i: number): number => (id[i] === i ? i : (id[i] = root(id[i])));
  p.edges.forEach(([a, b], e) => { if (v[e] !== CUT) id[root(a)] = root(b); });
  return Array.from(id, (_, i) => root(i));
}
export function isSolved(p: Twins, v: ArrayLike<number>) {
  const made = piecesMade(p, v), by = new Map<number, number[]>();
  made.forEach((k, i) => by.set(k, [...(by.get(k) ?? []), i]));
  // No loose breaks inside a piece.
  if (p.edges.some(([a, b], e) => v[e] === CUT && made[a] === made[b])) return false;
  const keys = new Set(p.cover.opts.map((o) => o.cells.join()));
  return [...by.values()].every((cs) => keys.has(cs.join()));
}
export function edgesFrom(edges: [number, number][], piece: ArrayLike<number>) { return edges.map(([a, b]) => (piece[a] !== piece[b] ? CUT : 0)); }
export function solve(p: Twins, limit = 2, maxNodes = 6000): { count: number; first?: number[] } {
  const s = countCovers(p.cover, limit, maxNodes);
  if (!s.first) return { count: s.count };
  const id = new Array(p.dark.length).fill(0);
  s.first.forEach((k, n) => { for (const i of p.cover.opts[k].cells) id[i] = n; });
  return { count: s.count, first: edgesFrom(p.edges, id) };
}
