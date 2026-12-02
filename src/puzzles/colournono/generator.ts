import { makeRng } from '../../engine/rng';
import { makeImage } from '../nonograms/generator';
import { ColourNono, fromImage, grade } from './engine';

export const PALETTES = 4;

/** A blob picture, then coloured in patches from a few random seeds, keeping any mirror symmetry. */
export function makeColourImage(rows: number, cols: number, colours: number, seed: number, density = 0.58): Uint8Array {
  const shape = makeImage(rows, cols, seed, density);
  const rnd = makeRng(seed * 31 + 7);
  const n = colours + 1 + Math.floor(rnd() * 3);
  const seeds = Array.from({ length: n }, (_, k) => ({ r: rnd() * rows, c: rnd() * cols, col: (k % colours) + 1 }));
  // Mirror the colour field when the shape is mirrored, so the picture reads as one.
  const mirrorX = shape.every((x, i) => x === shape[Math.floor(i / cols) * cols + cols - 1 - (i % cols)]);
  const mirrorY = !mirrorX && shape.every((x, i) => x === shape[(rows - 1 - Math.floor(i / cols)) * cols + (i % cols)]);
  const img = new Uint8Array(rows * cols);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c;
    if (!shape[i]) continue;
    const rr = mirrorY ? Math.min(r, rows - 1 - r) : r, cc = mirrorX ? Math.min(c, cols - 1 - c) : c;
    let best = 0, bd = Infinity;
    seeds.forEach((s, k) => { const d = (s.r - rr) ** 2 + (s.c - cc) ** 2; if (d < bd) { bd = d; best = k; } });
    img[i] = seeds[best].col;
  }
  return img;
}

export function generate(rows: number, cols: number, colours: number, seed: number, density?: number): { p: ColourNono; sol: number[]; tier: number; steps: number } | null {
  const img = makeColourImage(rows, cols, colours, seed, density);
  const filled = img.reduce((a, b) => a + (b ? 1 : 0), 0);
  if (filled < img.length * 0.35 || filled > img.length * 0.8) return null;
  // Every colour should show up properly.
  for (let k = 1; k <= colours; k++) if (img.filter((x) => x === k).length < img.length * 0.08) return null;
  const p = fromImage(rows, cols, colours, seed % PALETTES, img);
  if (p.rowClues.some((c) => !c.length) || p.colClues.some((c) => !c.length)) return null;
  const g = grade(p);
  if (!g.tier) return null;
  return { p, sol: Array.from(img), tier: g.tier, steps: g.steps };
}
