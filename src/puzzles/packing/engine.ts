/**
 * Packing: fit the loose five-square pieces into the tray so that they fill it
 * exactly. Pieces may be turned and flipped.
 *
 * Values are per cell: the piece lying there (1 to 12, see shapes.ts), or 0.
 */
import type { Technique } from '../kit';
import { ladder } from '../ladder';
import { brokenCover, copyLive, countCovers, coverTrials, drop, leavesGap, live, type Live, liveIn, makeCover, onlyCell, onlyGroup, onlyOwner, shared, together, type Cover, type Opt } from '../cover';
import { LIES } from './shapes';

export interface PackingData {
  rows: number;
  cols: number;
  /** Cells that are not part of the tray. */
  blocks: number[];
  /** The pieces to fit. */
  pieces: number[];
}
export interface Packing extends PackingData { wall: Uint8Array; cover: Cover }

export function load(d: PackingData): Packing {
  const N = d.rows * d.cols, wall = new Uint8Array(N), opts: Opt[] = [];
  for (const i of d.blocks) wall[i] = 1;
  d.pieces.forEach((pc, group) => {
    for (const lie of LIES[pc - 1]) for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) {
      const cells: number[] = [];
      for (const [a, b] of lie) { const i = (r + a) * d.cols + c + b; if (r + a >= d.rows || c + b >= d.cols || wall[i]) break; cells.push(i); }
      if (cells.length === 5) opts.push({ cells, group });
    }
  });
  const open = Array.from({ length: N }, (_, i) => i).filter((i) => !wall[i]);
  return { ...d, wall, cover: makeCover(N, open, opts, d.pieces.length) };
}

export const TECHNIQUES: Technique[] = [
  { id: 'only-fit', name: 'Only one fits', tier: 1, summary: 'A square that just one piece can fill, lying just one way.' },
  { id: 'only-spot', name: 'Only one spot', tier: 1, summary: 'A piece with a single place left to go.' },
  { id: 'gap', name: 'Leaves a gap', tier: 2, summary: 'Laid like this, a piece would leave a square that nothing can fill, or another piece with nowhere to go.' },
  { id: 'must-use', name: 'Its square', tier: 3, summary: 'However a piece lies, it fills this square, or only that piece can fill it. No other piece may use it.' },
  { id: 'together', name: 'Filled together', tier: 3, summary: 'Whatever fills one square also fills its neighbour, so nothing else can lie on the neighbour.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Lay a piece one way and follow the easier steps. If the rest no longer fits, it doesn’t lie there.' },
];

const L = ladder<Packing, Live>({
  techniques: TECHNIQUES,
  blank: (p) => new Uint8Array(p.rows * p.cols),
  done: (p, v) => p.cover.cells.every((i) => v[i]),
  start: (p, v) => live(p.cover, (o) => {
    const pc = p.pieces[o.group];
    let mine = 0, laid = 0;
    for (const i of o.cells) { if (v[i] && v[i] !== pc) return false; if (v[i]) mine++; }
    for (const i of p.cover.cells) if (v[i] === pc) laid++;
    return mine === laid;
  }),
  copy: copyLive,
  broken: (p, c) => brokenCover(p.cover, c),
  elims: {
    'only-fit': (p, c) => onlyCell(p.cover, c),
    'only-spot': (p, c) => onlyGroup(p.cover, c),
    gap: (p, c) => leavesGap(p.cover, c),
    'must-use': (p, c) => onlyOwner(p.cover, c) || shared(p.cover, c),
    together: (p, c) => together(p.cover, c),
  },
  settled: (p, c, v) => p.pieces.flatMap((pc, g) => {
    if (c.group[g] !== 1) return [];
    const o = p.cover.opts[liveIn(p.cover, c, g)[0]];
    const set = o.cells.filter((i) => !v[i]).map((i) => ({ i, v: pc }));
    return set.length ? [{ set, focus: o.cells }] : [];
  }),
  trials: (p, c) => coverTrials(p.cover, c),
});
export const deductions = L.deductions, grade = L.grade;
export { drop };

export function solve(p: Packing, limit = 2, maxNodes = 300000): { count: number; first?: number[] } {
  const s = countCovers(p.cover, limit, maxNodes);
  if (!s.first) return { count: s.count };
  const v = new Array(p.rows * p.cols).fill(0);
  for (const k of s.first) for (const i of p.cover.opts[k].cells) v[i] = p.pieces[p.cover.opts[k].group];
  return { count: s.count, first: v };
}
export const isSolved = (p: Packing, v: ArrayLike<number>) => p.cover.cells.every((i) => v[i]) && p.pieces.every((pc, g) => p.cover.byGroup[g].some((k) => p.cover.opts[k].cells.every((i) => v[i] === pc)));
