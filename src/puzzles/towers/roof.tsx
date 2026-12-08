/** Towers seen from above: each tower is a square roof, larger and warmer the taller it is. Shared by Towers and Tower Sums. */

const STOPS = 5;

/** Roof colour for height h on an N board: slate for low towers, turning to copper at the top. */
export function roofFill(h: number, N: number) {
  const t = N > 1 ? ((h - 1) / (N - 1)) * (STOPS - 1) : 0;
  const i = Math.min(STOPS - 2, Math.floor(t)), f = t - i;
  if (f < 0.01) return `var(--tw-r${i + 1})`;
  return `color-mix(in srgb, var(--tw-r${i + 2}) ${Math.round(f * 100)}%, var(--tw-r${i + 1}))`;
}

/** The roof never reaches the cell edges: the tallest tower covers 90% of the cell. */
export function Roof({ x, y, s, h, N }: { x: number; y: number; s: number; h: number; N: number }) {
  const k = 0.56 + (N > 1 ? (0.34 * (h - 1)) / (N - 1) : 0.34), w = s * k;
  return <rect className="tw-roof" x={x + (s - w) / 2} y={y + (s - w) / 2} width={w} height={w} rx={s * 0.08} fill={roofFill(h, N)} pointerEvents="none" />;
}

/** Fine lines between cells and a frame round the grid, drawn over the roofs. */
export function CityGrid({ ox, oy, cell, N }: { ox: number; oy: number; cell: number; N: number }) {
  const d: string[] = [];
  for (let k = 1; k < N; k++) d.push(`M${ox + k * cell} ${oy}V${oy + N * cell}`, `M${ox} ${oy + k * cell}H${ox + N * cell}`);
  return (
    <g pointerEvents="none">
      <path d={d.join('')} stroke="var(--tw-fine)" strokeWidth={1} fill="none" />
      <rect x={ox} y={oy} width={N * cell} height={N * cell} rx={4} fill="none" stroke="var(--tw-edge)" strokeWidth={1.6} />
    </g>
  );
}
