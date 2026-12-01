import { makeRng } from '../../engine/rng';
import { fromImage, grade, Nonogram } from './engine';

/**
 * A random picture that looks like something: noise smoothed into blobs,
 * often mirrored so it reads as a motif. Only pictures a person can solve by
 * reasoning are kept, which also proves the answer is unique.
 */
export function makeImage(rows: number, cols: number, seed: number, density = 0.52): Uint8Array {
  const rnd = makeRng(seed);
  let img = new Uint8Array(rows * cols);
  for (let i = 0; i < img.length; i++) img[i] = rnd() < density ? 1 : 0;
  const passes = rows >= 10 ? 2 : 1;
  for (let p = 0; p < passes; p++) {
    const next = new Uint8Array(img.length);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      let n = 0, t = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
        t++; n += img[rr * cols + cc];
      }
      next[r * cols + c] = n * 2 > t ? 1 : n * 2 === t ? img[r * cols + c] : 0;
    }
    img = next;
  }
  const sym = rnd();
  if (sym < 0.45) for (let r = 0; r < rows; r++) for (let c = 0; c < cols / 2; c++) img[r * cols + cols - 1 - c] = img[r * cols + c];
  else if (sym < 0.6) for (let r = 0; r < rows / 2; r++) for (let c = 0; c < cols; c++) img[(rows - 1 - r) * cols + c] = img[r * cols + c];
  return img;
}

export function generate(rows: number, cols: number, seed: number, density?: number): { p: Nonogram; sol: number[]; tier: number; steps: number } | null {
  const img = makeImage(rows, cols, seed, density);
  const filled = img.reduce((a, b) => a + b, 0);
  if (filled < img.length * 0.3 || filled > img.length * 0.75) return null;
  const p = fromImage(rows, cols, img);
  // Every line should have something to say.
  if (p.rowClues.some((c) => !c.length) || p.colClues.some((c) => !c.length)) return null;
  const g = grade(p);
  if (!g.tier) return null;
  return { p, sol: Array.from(img), tier: g.tier, steps: g.steps };
}
