import { useRef, useState, type ReactNode } from 'react';
import { cloneSt, holdMs, press, St } from './kit';
import { haptic } from '../app/sound';

/**
 * Shading boards with a "what a tap does" toggle under them (Mosaic, Wall).
 * A tap puts down the chosen mark, or takes it off again; a drag paints the
 * same way across every undecided cell it crosses. Holding still, or a
 * right-click, puts down the other mark.
 */
export function usePaintMode(opts: {
  st: St;
  shaded: number;
  empty: number;
  readOnly?: boolean;
  cellAt: (e: React.PointerEvent) => number;
  skip?: (i: number) => boolean;
  commit: (next: St, how?: 'place' | 'soft' | 'none') => void;
  preview: (next: St | null) => void;
}) {
  const { st, shaded, empty, readOnly, cellAt, skip, commit, preview } = opts;
  const [mode, setMode] = useState(shaded);
  const g = useRef<{ start: number; target: number; paint: boolean; moved: boolean; long: boolean; next: St; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const other = (m: number) => (m === shaded ? empty : shaded);

  const set = (next: St, i: number, target: number, paint: boolean, start: boolean) => {
    if (paint) { if (start || next.v[i] === 0) next.v[i] = target; }
    else if (next.v[i] === target) next.v[i] = 0;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0 || skip?.(i)) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const target = press.alt ? other(mode) : mode;
    const paint = st.v[i] !== target;
    const d = { start: i, target, paint, moved: false, long: false, next: cloneSt(st), timer: undefined as ReturnType<typeof setTimeout> | undefined };
    set(d.next, i, target, paint, true);
    if (!press.alt) d.timer = setTimeout(() => {
      if (g.current !== d || d.moved) return;
      d.long = true;
      const o = other(mode), next = cloneSt(st);
      next.v[i] = st.v[i] === o ? 0 : o;
      haptic(15);
      commit(next, o === shaded && next.v[i] ? 'place' : 'soft');
    }, holdMs(420));
    g.current = d;
  };
  const move = (e: React.PointerEvent) => {
    const d = g.current;
    if (!d || d.long) return;
    const i = cellAt(e);
    if (i < 0 || skip?.(i) || (i === d.start && !d.moved)) return;
    if (!d.moved) { d.moved = true; clearTimeout(d.timer); preview(cloneSt(d.next)); }
    const before = d.next.v[i];
    set(d.next, i, d.target, d.paint, false);
    if (d.next.v[i] !== before) preview(cloneSt(d.next));
  };
  const up = () => {
    const d = g.current;
    g.current = null;
    if (!d) return;
    clearTimeout(d.timer);
    if (d.long) return;
    commit(d.next, d.paint && d.target === shaded ? 'place' : 'soft');
  };
  const cancel = () => {
    if (g.current) clearTimeout(g.current.timer);
    g.current = null;
    preview(null);
  };
  return { mode, setMode, handlers: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: cancel } };
}

/** The toggle under the board. */
export function PaintToggle({ mode, setMode, shaded, empty, shadeIcon, emptyIcon, width }: {
  mode: number; setMode: (m: number) => void; shaded: number; empty: number; shadeIcon: ReactNode; emptyIcon: ReactNode;
  /** The board's width: the switch matches it. */
  width?: number;
}) {
  const btn = { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 } as const;
  return (
    <div className="seg mode-seg" role="group" aria-label="What a tap does" style={{ width: width ?? 260, marginTop: 22 }}>
      <button aria-pressed={mode === shaded} onClick={() => setMode(shaded)} style={btn}>{shadeIcon}Shade</button>
      <button aria-pressed={mode === empty} onClick={() => setMode(empty)} style={btn}>{emptyIcon}Empty</button>
    </div>
  );
}

/** Small steady per-cell jitter in [-1, 1), so hand-laid tiles look hand-laid. */
export const jitter = (i: number, salt = 0) => {
  let h = (i + 1) * 374761393 + salt * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  h ^= h >>> 16;
  return ((h >>> 0) % 2000) / 1000 - 1;
};
