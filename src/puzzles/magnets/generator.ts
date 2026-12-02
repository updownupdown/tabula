import { makeRng, shuffle } from '../../engine/rng';
import { tiling } from '../dominoes/generator';
import { BLANK, countSolutions, grade, load, MagnetsData, MINUS, PLUS } from './engine';

export function generate(R: number, C: number, seed: number, maxTier: number, hide = 0) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 60; attempt++) {
    const tiles = tiling(R, C, rnd);
    if (!tiles) continue;
    const pair = new Array(R * C).fill(0);
    for (const [a, b] of tiles) { pair[a] = b; pair[b] = a; }
    const v = new Array(R * C).fill(0);
    const ok = (i: number, x: number) => {
      const r = Math.floor(i / C), c = i % C;
      return ![[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(([rr, cc]) => rr >= 0 && cc >= 0 && rr < R && cc < C && v[rr * C + cc] === x);
    };
    for (const [a, b] of shuffle(tiles.slice(), rnd)) {
      const opts: [number, number][] = rnd() < 0.5 ? [[PLUS, MINUS], [MINUS, PLUS]] : [[MINUS, PLUS], [PLUS, MINUS]];
      v[a] = v[b] = BLANK;
      if (rnd() < 0.72) for (const [x, y] of opts) if (ok(a, x) && ok(b, y)) { v[a] = x; v[b] = y; break; }
    }
    const count = (cells: number[], x: number) => cells.filter((k) => v[k] === x).length;
    const rowCells = (r: number) => Array.from({ length: C }, (_, c) => r * C + c), colCells = (c: number) => Array.from({ length: R }, (_, r) => r * C + c);
    const d: MagnetsData = {
      rows: R, cols: C, pair,
      rowPlus: Array.from({ length: R }, (_, r) => count(rowCells(r), PLUS)),
      rowMinus: Array.from({ length: R }, (_, r) => count(rowCells(r), MINUS)),
      colPlus: Array.from({ length: C }, (_, c) => count(colCells(c), PLUS)),
      colMinus: Array.from({ length: C }, (_, c) => count(colCells(c), MINUS)),
    };
    if (countSolutions(load(d)) !== 1) continue;
    // Harder puzzles hide some clues, as long as the answer stays unique and in range.
    const keys = shuffle([...['rowPlus', 'rowMinus'].flatMap((k) => Array.from({ length: R }, (_, j) => [k, j] as const)),
      ...['colPlus', 'colMinus'].flatMap((k) => Array.from({ length: C }, (_, j) => [k, j] as const))], rnd) as [keyof MagnetsData, number][];
    let hidden = 0;
    for (const [k, j] of keys) {
      if (hidden >= hide) break;
      const arr = d[k] as number[], keep = arr[j];
      arr[j] = -1;
      const g = countSolutions(load(d)) === 1 ? grade(load(d)).tier : 0;
      if (!g || g > maxTier) arr[j] = keep; else hidden++;
    }
    const g = grade(load(d));
    if (!g.tier || g.tier > maxTier) continue;
    return { d, sol: v, tier: g.tier, steps: g.steps };
  }
  return null;
}
