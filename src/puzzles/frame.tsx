/** Small shared drawing helpers for boards that draw everything in one SVG. */
import type { PointerEvent, RefObject } from 'react';
import type { Marks } from './kit';

/** Pointer position in the board's own coordinates. */
export function boardPoint(svg: RefObject<SVGSVGElement | null>, e: PointerEvent, W: number, H: number) {
  const r = svg.current!.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
}

/** The rings a hint draws on a cell: solid for what it sets, dashed for where to look. */
export function HintRing({ marks, i, x, y, s, inset = 3, r = 7, color = 'var(--accent)' }: { marks: Marks; i: number; x: number; y: number; s: number; inset?: number; r?: number; color?: string }) {
  const on = marks.hl.has(i);
  if (!on && !marks.focus.has(i)) return null;
  return <rect className={on ? 'hl' : undefined} pointerEvents="none" x={x + inset} y={y + inset} width={s - 2 * inset} height={s - 2 * inset} rx={r} fill="none" stroke={color}
    strokeWidth={on ? 3 : 2} strokeOpacity={on ? 1 : 0.7} strokeDasharray={on ? undefined : '4 4'} />;
}

/** Thin lines between cells. */
export const gridPath = (R: number, C: number, s: number, x0 = 0, y0 = 0) =>
  Array.from({ length: C - 1 }, (_, c) => `M${x0 + (c + 1) * s} ${y0}v${R * s}`).join('') + Array.from({ length: R - 1 }, (_, r) => `M${x0} ${y0 + (r + 1) * s}h${C * s}`).join('');

/** Lines between cells that belong to different groups. */
export function wallPath(R: number, C: number, s: number, of: ArrayLike<number>, x0 = 0, y0 = 0) {
  let d = '';
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const i = r * C + c;
    if (c < C - 1 && of[i] !== of[i + 1]) d += `M${x0 + (c + 1) * s} ${y0 + r * s}v${s}`;
    if (r < R - 1 && of[i] !== of[i + C]) d += `M${x0 + c * s} ${y0 + (r + 1) * s}h${s}`;
  }
  return d;
}

/** Centred text. */
export function Num({ x, y, size, children, fill, weight = 650, className }: { x: number; y: number; size: number; children: React.ReactNode; fill: string; weight?: number; className?: string }) {
  return <text x={x} y={y + size * 0.03} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={weight} fill={fill} className={`num${className ? ` ${className}` : ''}`} pointerEvents="none">{children}</text>;
}
