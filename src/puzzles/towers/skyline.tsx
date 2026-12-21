/** Towers seen from the street: each one stands taller the higher its number, with one row of lit windows per floor. */
import { pinPath } from '../shapes';

const STOPS = 5;

/** A colour along the five skyline stops for height h of N: 'p' for the top face, 'f' for the front. */
function tone(kind: 'p' | 'f', h: number, N: number) {
  const t = N > 1 ? ((h - 1) / (N - 1)) * (STOPS - 1) : 0;
  const i = Math.min(STOPS - 2, Math.floor(t)), k = t - i;
  if (k < 0.01) return `var(--sk-${kind}${i + 1})`;
  return `color-mix(in srgb, var(--sk-${kind}${i + 2}) ${Math.round(k * 100)}%, var(--sk-${kind}${i + 1}))`;
}

/** One building in the cell at (x, y), its number on the top face. A given one has a dark rim. */
export function Building({ x, y, s, h, N, given, wrong, still }: { x: number; y: number; s: number; h: number; N: number; given?: boolean; wrong?: boolean; still?: boolean }) {
  const w = s * 0.77, top = s * 0.46;
  // Floors share the height left under the top face, so the tallest tower always just fits.
  const front = s * (0.07 + 0.385 * (h / N)), floor = front / (h + 0.5);
  const bx = x + (s - w) / 2, by = y + s * 0.93, ty = by - front - top;
  const face = tone('p', h, N), wall = tone('f', h, N), r = s * 0.06;
  const cols = 5, step = (w - s * 0.14) / cols, win = step * 0.58;
  const seed = Math.round(x * 7 + y * 3);
  return (
    <g className={still ? undefined : 'sk-rise'} pointerEvents="none">
      <path d={`M${bx + w - r} ${by}l${s * 0.1} ${-s * 0.05}v${-front + s * 0.05}h${-s * 0.1}z`} fill="var(--sk-shade)" />
      <path d={`M${bx} ${ty + top - r}h${w}v${front + r - r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}z`} fill={wrong ? 'var(--error)' : wall} />
      {Array.from({ length: h }, (_, f) => Array.from({ length: cols }, (_, c) => (
        <rect key={`${f}-${c}`} x={bx + s * 0.07 + (c + 0.21) * step} y={by - front + floor * (f + 0.42)} width={win} height={Math.max(1, floor * 0.52)} rx={0.5}
          fill="var(--sk-lit)" opacity={(seed + f * 3 + c * 5) % 4 === 0 ? 0.35 : 0.95} />
      )))}
      <rect x={bx} y={ty} width={w} height={top} rx={r} fill={wrong ? 'color-mix(in srgb, var(--error) 30%, var(--sk-p1))' : face} />
      <rect x={bx + s * 0.035} y={ty + s * 0.035} width={w - s * 0.07} height={top - s * 0.07} rx={r * 0.7} fill="none" stroke={given ? 'var(--sk-ink)' : wall} strokeWidth={given ? Math.max(1.6, s * 0.036) : 1} strokeOpacity={given ? 0.85 : 0.35} />
      <text x={x + s / 2} y={ty + top / 2 + s * 0.012} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.385} fontWeight={given ? 750 : 600} fill={wrong ? 'var(--error)' : 'var(--sk-ink)'} className="num">{h}</text>
    </g>
  );
}

/** A clue at the edge: a pin pointing down the street it looks along. */
export function CluePin({ x, y, s, dr, dc, n, state, hot }: { x: number; y: number; s: number; dr: number; dc: number; n: number; state: 'over' | 'done' | 'open'; hot: boolean }) {
  const turn = (Math.atan2(dc, -dr) * 180) / Math.PI;
  return (
    <g pointerEvents="none">
      <path d={pinPath(s * 0.265, s * 0.385)} transform={`translate(${x} ${y}) rotate(${turn})`} strokeLinejoin="round" strokeWidth={hot ? 3 : 0} stroke="var(--sk-ring)"
        fill={state === 'over' ? 'var(--error)' : state === 'done' ? 'var(--sk-pin-done)' : 'var(--sk-pin)'} style={{ transition: 'fill 240ms ease' }} />
      <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.35} fontWeight={700} fill={state === 'done' ? 'var(--sk-pin-done-ink)' : state === 'over' ? '#fff' : 'var(--sk-pin-ink)'} className="num">{n}</text>
    </g>
  );
}
