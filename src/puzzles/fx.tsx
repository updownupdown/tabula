/**
 * Small shared effects for puzzle boards. Every effect animates only opacity, or a transform that
 * stays inside its own element, so nothing ever moves the board or the page around it.
 */
import { useRef, type ReactElement } from 'react';

/**
 * Units (a row, a region, a clue's cells…) that became complete since the board appeared, each with
 * a stamp that changes when it completes again. Units already complete when the board first shows
 * are left quiet, so opening a saved board doesn't set everything glowing.
 */
export function useFreshDone(done: Iterable<string>): Map<string, number> {
  const seen = useRef<Set<string> | null>(null);
  const fresh = useRef(new Map<string, number>());
  const stamp = useRef(0);
  const cur = new Set(done);
  if (seen.current === null) { seen.current = cur; return fresh.current; }
  for (const u of cur) if (!seen.current.has(u)) fresh.current.set(u, ++stamp.current);
  for (const u of [...fresh.current.keys()]) if (!cur.has(u)) fresh.current.delete(u);
  seen.current = cur;
  return fresh.current;
}

/**
 * A soft light that runs once along a unit's cells, in order, the moment it is complete.
 * cellBox gives a cell's rectangle in the board's SVG coordinates.
 */
export function UnitSweeps({ fresh, cells, cellBox, color = 'var(--accent)', inset = 2, radius = 5, step = 38 }: {
  fresh: Map<string, number>;
  cells: (unit: string) => number[];
  cellBox: (i: number) => [number, number, number, number];
  color?: string; inset?: number; radius?: number; step?: number;
}) {
  const out: ReactElement[] = [];
  for (const [u, s] of fresh) {
    cells(u).forEach((i, k) => {
      const [x, y, w, h] = cellBox(i);
      out.push(<rect key={`${u}:${s}:${i}`} className="unit-sweep" x={x + inset} y={y + inset} width={w - 2 * inset} height={h - 2 * inset} rx={radius}
        fill={color} style={{ animationDelay: `${k * step}ms` }} pointerEvents="none" />);
    });
  }
  return <g aria-hidden="true">{out}</g>;
}

/** Row, column and box units for a square grid of n cells a side, for useFreshDone keys. */
export const lineCells = (n: number) => (u: string): number[] => {
  const k = Number(u.slice(1));
  return Array.from({ length: n }, (_, j) => (u[0] === 'r' ? k * n + j : j * n + k));
};

/**
 * Sweeps for number grids: each row and column (less any skipped cells), plus any extra units, glows
 * once the moment it is full with no repeats and nothing marked wrong. A unit can add its own test,
 * such as a run adding up to its clue. Nothing is said about whether the digits match the answer.
 */
export function GridSweeps({ n, v, wrong, at, cell, solved, units, lines = true, skip, free, ok, color }: {
  n: number; v: ArrayLike<number>; wrong: Set<number>; at: (i: number) => { x: number; y: number }; cell: number; solved?: boolean;
  units?: Record<string, number[]>; lines?: boolean; skip?: (i: number) => boolean; free?: number; ok?: (unit: string, cells: number[]) => boolean; color?: string;
}) {
  const all: Record<string, number[]> = {};
  if (lines) for (let k = 0; k < n; k++) {
    all[`r${k}`] = Array.from({ length: n }, (_, j) => k * n + j).filter((i) => !skip?.(i));
    all[`c${k}`] = Array.from({ length: n }, (_, j) => j * n + k).filter((i) => !skip?.(i));
  }
  Object.assign(all, units);
  const done: string[] = [];
  for (const [u, cells] of Object.entries(all)) {
    if (cells.length < 2 || !cells.every((i) => v[i] > 0 && !wrong.has(i))) continue;
    const vals = cells.map((i) => v[i]).filter((x) => x !== free);
    if (new Set(vals).size !== vals.length) continue;
    if (ok && !ok(u, cells)) continue;
    done.push(u);
  }
  const fresh = useFreshDone(solved ? [] : done);
  return <UnitSweeps fresh={fresh} cells={(u) => all[u] ?? []} cellBox={(i) => { const { x, y } = at(i); return [x, y, cell, cell]; }}
    color={color} inset={Math.max(1.5, cell * 0.05)} radius={Math.max(3, cell * 0.14)} step={34} />;
}

/** The boxes of a number-place grid n cells a side, bw by bh cells each, as units named b0, b1… */
export function boxUnits(n: number, bw: number, bh: number): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  let k = 0;
  for (let br = 0; br < n; br += bh) for (let bc = 0; bc < n; bc += bw) {
    const u: number[] = [];
    for (let r = br; r < br + bh; r++) for (let c = bc; c < bc + bw; c++) u.push(r * n + c);
    out[`b${k++}`] = u;
  }
  return out;
}
