/**
 * For puzzles whose open (unshaded) cells must all join up: the open cells
 * already cut off from the rest. Cells that are not walls (open or still
 * blank) are split into connected pieces; when two or more pieces hold a cell
 * that is surely open, every such piece but the biggest is cut off.
 */
export function cutOff(rows: number, cols: number, wall: (i: number) => boolean, sure: (i: number) => boolean): Set<number> {
  const N = rows * cols;
  const seen = new Uint8Array(N);
  const pieces: number[][] = [];
  for (let s0 = 0; s0 < N; s0++) {
    if (seen[s0] || wall(s0)) continue;
    const part = [s0];
    seen[s0] = 1;
    for (let q = 0; q < part.length; q++) {
      const k = part[q], r = Math.floor(k / cols), c = k % cols;
      for (const n of [r > 0 ? k - cols : -1, r < rows - 1 ? k + cols : -1, c > 0 ? k - 1 : -1, c < cols - 1 ? k + 1 : -1]) {
        if (n >= 0 && !seen[n] && !wall(n)) { seen[n] = 1; part.push(n); }
      }
    }
    if (part.some(sure)) pieces.push(part);
  }
  const out = new Set<number>();
  if (pieces.length < 2) return out;
  const big = pieces.reduce((a, b) => (b.length > a.length ? b : a));
  for (const p of pieces) if (p !== big) p.forEach((i) => out.add(i));
  return out;
}
