/** How a mobile is laid out: pure sizes, shared by the board and the generator. */
import type { Bar } from './engine';

/** Sizes in hook-widths: how far a thing hangs at the least, and how high a bar hangs in its own space. */
export const DROP = 0.5, LEAF = 0.42;
const UNITS = [0.3, 0.36, 0.43, 0.52, 0.62, 0.75, 0.9, 1.1, 1.35, 1.6], GAP = 0.1, STEP = 0.28;

/** Something taking up room, relative to where its string starts: left, right, top, bottom. */
type Box = [number, number, number, number];
export interface Plan {
  /** Width of one step of distance on this bar. */
  unit: number;
  /** Length of the string it hangs from. */
  drop: number;
  l: number; r: number; h: number;
  bar?: Bar;
  kids: Plan[];
  hook: number;
  boxes: Box[];
}
const hits = (a: Box, b: Box) => a[0] < b[1] + GAP && b[0] < a[1] + GAP && a[2] < b[3] + GAP && b[2] < a[3] + GAP;
const lower = (q: Plan, by: number): Plan => ({
  ...q, drop: q.drop + by, h: q.h + by,
  boxes: [[-0.02, 0.02, 0, q.drop + by], ...q.boxes.slice(1).map(([a, b, c, d]) => [a, b, c + by, d + by] as Box)],
});
const cost = (w: number, h: number) => Math.max(w, h * 0.8) + 0.25 * (w + h);

/**
 * Distances along a bar are always true to scale, but each bar has its own
 * scale, and strings are as long as they need to be for nothing to overlap.
 */
export function plan(b: number | Bar): Plan {
  if (typeof b === 'number') return { unit: 0, drop: DROP, l: 0.46, r: 0.46, h: DROP + 2 * LEAF, kids: [], hook: b, boxes: [[-0.02, 0.02, 0, DROP], [-0.44, 0.44, DROP, DROP + 2 * LEAF]] };
  const plain = b.on.map(plan);
  let best: Plan | null = null;
  for (const unit of UNITS) {
    // Hang the shallow things first; the rest drop until they clear them.
    const kids: Plan[] = [], placed: Box[] = [];
    let ok = true;
    for (const k of b.on.map((_, i) => i).sort((x, y) => plain[x].h - plain[y].h)) {
      const x = b.at[k] * unit;
      let done = false;
      for (let t = 0; t < 14 && !done; t++) {
        const q = t ? lower(plain[k], t * STEP) : plain[k], boxes = q.boxes.map(([a, z, c, d]) => [a + x, z + x, c, d] as Box);
        if (boxes.some((p) => placed.some((o) => hits(p, o)))) continue;
        kids[k] = q; placed.push(...boxes); done = true;
      }
      if (!done) { ok = false; break; }
    }
    if (!ok) continue;
    const at = b.at.map((d) => d * unit), l = Math.max(0.15, ...kids.map((q, k) => q.l - at[k])), r = Math.max(0.15, ...kids.map((q, k) => q.r + at[k])), h = DROP + Math.max(...kids.map((q) => q.h));
    if (best && cost(best.l + best.r, best.h) <= cost(l + r, h)) continue;
    best = {
      unit, drop: DROP, l, r, h, bar: b, kids, hook: -1,
      boxes: [[-0.02, 0.02, 0, DROP], [at[0] - 0.12, at[at.length - 1] + 0.12, DROP - 0.36, DROP + 0.08], ...placed.map(([a, z, c, d]) => [a, z, c + DROP, d + DROP] as Box)],
    };
  }
  return best ?? { unit: 1, drop: DROP, l: 99, r: 99, h: 99, bar: b, kids: plain, hook: -1, boxes: [] };
}
