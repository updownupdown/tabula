import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, load, rectCells, RectsData } from './engine';

/** Tiles the grid with rectangles, filling the first empty cell in reading order each time. */
function tile(R: number, C: number, maxArea: number, rnd: () => number): number[][] | null {
  const used = new Uint8Array(R * C);
  const out: number[][] = [];
  for (let i = 0; i < R * C; i++) {
    if (used[i]) continue;
    const r = Math.floor(i / C), c = i % C;
    const opts: [number, number][] = [];
    for (let h = 1; r + h <= R; h++) for (let w = 1; c + w <= C; w++) {
      const a = h * w;
      if (a > maxArea) break;
      if (rectCells(C, r, c, h, w).some((j) => used[j])) break;
      // Avoid single cells and very thin long strips.
      const weight = a === 1 ? 0.15 : Math.max(h, w) > 5 ? 0.3 : 1;
      if (rnd() < weight) opts.push([h, w]);
    }
    if (!opts.length) { out.push([i]); used[i] = 1; continue; }
    // Lean towards middling sizes.
    const [h, w] = shuffle(opts, rnd).sort((a, b) => Math.abs(a[0] * a[1] - 5) - Math.abs(b[0] * b[1] - 5) + (rnd() - 0.5) * 6)[0];
    const cells = rectCells(C, r, c, h, w);
    for (const j of cells) used[j] = 1;
    out.push(cells);
  }
  return out;
}

export function generate(R: number, C: number, seed: number, maxArea = 10) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 40; attempt++) {
    const rects = tile(R, C, maxArea, rnd);
    if (!rects || rects.filter((x) => x.length === 1).length > 2) continue;
    for (let place = 0; place < 4; place++) {
      const clues = rects.map((cells) => ({ i: cells[Math.floor(rnd() * cells.length)], n: cells.length })).sort((a, b) => a.i - b.i);
      const d: RectsData = { rows: R, cols: C, clues };
      const p = load(d);
      if (countSolutions(p) !== 1) continue;
      const g = grade(p);
      if (!g.tier) continue;
      const sol = new Array(R * C).fill(0);
      for (const cells of rects) { const k = clues.findIndex((q) => cells.includes(q.i)); for (const j of cells) sol[j] = k + 1; }
      return { d, sol, tier: g.tier, steps: g.steps };
    }
  }
  return null;
}
