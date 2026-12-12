/** Monster pictures for Mirrors, centred on (x, y) in a cell of size s. Colours are CSS variables. */
export function Ghost({ x, y, s }: { x: number; y: number; s: number }) {
  const w = s * 0.3, bot = y + s * 0.28;
  const d = `M${x - w} ${bot}L${x - w} ${y - s * 0.02}A${w} ${w} 0 0 1 ${x + w} ${y - s * 0.02}L${x + w} ${bot}`
    + `Q${x + w * 0.66} ${bot - s * 0.08} ${x + w * 0.33} ${bot}Q${x} ${bot - s * 0.08} ${x} ${bot}`
    + `Q${x - w * 0.33} ${bot - s * 0.08} ${x - w * 0.66} ${bot}Q${x - w * 0.83} ${bot - s * 0.06} ${x - w} ${bot}Z`;
  return (
    <g>
      <path d={d} fill="var(--mi-ghost)" />
      <ellipse cx={x - w * 0.36} cy={y - s * 0.04} rx={s * 0.045} ry={s * 0.065} fill="var(--mi-ghost-eye)" />
      <ellipse cx={x + w * 0.36} cy={y - s * 0.04} rx={s * 0.045} ry={s * 0.065} fill="var(--mi-ghost-eye)" />
    </g>
  );
}

export function Vampire({ x, y, s }: { x: number; y: number; s: number }) {
  const k = s * 0.42, f = (a: number) => a * s;
  const d = `M${x} ${y - f(0.1)}C${x - f(0.06)} ${y - f(0.22)} ${x - f(0.12)} ${y - f(0.16)} ${x - f(0.1)} ${y - f(0.06)}`
    + `C${x - f(0.22)} ${y - f(0.22)} ${x - k} ${y - f(0.2)} ${x - k} ${y - f(0.02)}`
    + `Q${x - f(0.32)} ${y + f(0.04)} ${x - f(0.26)} ${y + f(0.1)}Q${x - f(0.2)} ${y + f(0.02)} ${x - f(0.14)} ${y + f(0.12)}`
    + `Q${x - f(0.08)} ${y + f(0.06)} ${x} ${y + f(0.2)}`
    + `Q${x + f(0.08)} ${y + f(0.06)} ${x + f(0.14)} ${y + f(0.12)}Q${x + f(0.2)} ${y + f(0.02)} ${x + f(0.26)} ${y + f(0.1)}`
    + `Q${x + f(0.32)} ${y + f(0.04)} ${x + k} ${y - f(0.02)}C${x + k} ${y - f(0.2)} ${x + f(0.22)} ${y - f(0.22)} ${x + f(0.1)} ${y - f(0.06)}`
    + `C${x + f(0.12)} ${y - f(0.16)} ${x + f(0.06)} ${y - f(0.22)} ${x} ${y - f(0.1)}Z`;
  return (
    <g>
      <path d={d} fill="var(--mi-vamp)" />
      <circle cx={x - f(0.045)} cy={y - f(0.02)} r={f(0.028)} fill="var(--mi-vamp-eye)" />
      <circle cx={x + f(0.045)} cy={y - f(0.02)} r={f(0.028)} fill="var(--mi-vamp-eye)" />
    </g>
  );
}

export function Zombie({ x, y, s }: { x: number; y: number; s: number }) {
  const w = s * 0.27;
  return (
    <g>
      <rect x={x - w} y={y - s * 0.28} width={2 * w} height={s * 0.54} rx={s * 0.12} fill="var(--mi-zomb)" />
      <circle cx={x - w * 0.42} cy={y - s * 0.06} r={s * 0.06} fill="var(--mi-zomb-eye)" />
      <circle cx={x + w * 0.42} cy={y - s * 0.07} r={s * 0.04} fill="var(--mi-zomb-eye)" />
      <path d={`M${x - w * 0.55} ${y + s * 0.12}H${x + w * 0.55}`} stroke="var(--mi-zomb-eye)" strokeWidth={s * 0.03} strokeLinecap="round" />
      {[0, 1, 2].map((k) => <path key={k} d={`M${x - w * 0.4 + k * w * 0.4} ${y + s * 0.08}v${s * 0.08}`} stroke="var(--mi-zomb-eye)" strokeWidth={s * 0.025} strokeLinecap="round" />)}
    </g>
  );
}

export const Monster = ({ v, x, y, s }: { v: number; x: number; y: number; s: number }) =>
  v === 1 ? <Ghost x={x} y={y} s={s} /> : v === 2 ? <Vampire x={x} y={y} s={s} /> : v === 3 ? <Zombie x={x} y={y} s={s} /> : null;

/** Grey stone for a given monster: every monster colour swapped for carved stone (James picked "stone statues", 2026-12-12). */
const STONE = {
  ['--mi-ghost' as string]: 'var(--mi-stone-1)', ['--mi-vamp' as string]: 'var(--mi-stone-2)', ['--mi-zomb' as string]: 'var(--mi-stone-3)',
  ['--mi-ghost-eye' as string]: 'var(--mi-stone-eye)', ['--mi-vamp-eye' as string]: 'var(--mi-stone-eye)', ['--mi-zomb-eye' as string]: 'var(--mi-stone-eye)',
};

/** A given monster: a stone statue on a raised stone block filling the cell at (x, y). */
export function Statue({ v, x, y, s }: { v: number; x: number; y: number; s: number }) {
  const b = s * 0.06;
  return (
    <g>
      <rect x={x + 1.5} y={y + 1.5} width={s - 3} height={s - 3} rx={s * 0.14} fill="var(--mi-stone-side)" />
      <rect x={x + 1.5} y={y + 1.5} width={s - 3} height={s - 3 - b} rx={s * 0.14} fill="var(--mi-stone-rim)" />
      <rect x={x + 1.5 + b * 0.6} y={y + 1.5 + b * 0.6} width={s - 3 - b * 1.2} height={s - 3 - b * 2} rx={s * 0.11} fill="var(--mi-stone-top)" />
      <g style={STONE}><Monster v={v} x={x + s / 2} y={y + s / 2 - b * 0.3} s={s * 0.94} /></g>
    </g>
  );
}

/** A two-way mirror across the cell: 1 is "/", 2 is "\". */
export function Glass({ m, x, y, s }: { m: number; x: number; y: number; s: number }) {
  const [x1, y1, x2, y2] = m === 1 ? [x + s * 0.18, y + s * 0.82, x + s * 0.82, y + s * 0.18] : [x + s * 0.18, y + s * 0.18, x + s * 0.82, y + s * 0.82];
  const w = Math.max(3, s * 0.1);
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--mi-glass)" strokeWidth={w} strokeLinecap="round" />
      <line x1={(x1 * 3 + x2) / 4} y1={(y1 * 3 + y2) / 4} x2={(x1 + x2) / 2} y2={(y1 + y2) / 2} stroke="var(--mi-glint)" strokeWidth={w * 0.4} strokeLinecap="round" />
    </g>
  );
}
