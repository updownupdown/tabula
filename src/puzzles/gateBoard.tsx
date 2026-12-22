import { useRef, type ReactElement, type RefObject } from 'react';
import { cloneSt, holdMs, St } from './kit';
import { haptic } from '../app/sound';
import { edgeOf, ends, join, lay, Net, on, other, own, TRACK, WALL, zone } from './gates';

/** What a puzzle tells the shared doorway controls about itself. */
export interface GateRules {
  net: Net;
  N: number;
  cell: number;
  /** Top-left of the grid inside the SVG's viewBox, and the viewBox size. */
  ox: number;
  oy: number;
  W: number;
  H: number;
  /** Cell mark values: "no line here" and "line goes here, way unknown". */
  cross: number;
  mark: number;
  /** Cells the player can't mark (givens, entrance, exit). */
  fixed: (i: number) => boolean;
  /** Doorways shown on the board; a press near a side without one counts as the cell's middle. */
  door: (k: number) => boolean;
  /** Every drag draws line, wherever it starts (no painting crosses). */
  dragDraws?: boolean;
}

type Mode = 'press' | 'extend' | 'cross' | 'uncross';

/**
 * Doorway controls, shared by Tracks and Detour.
 * - Tap a doorway: lay line through it, or take it away. Hold (or right-click) a doorway: close it.
 * - Tap the middle of a cell: take away its line; else cycle cross, line, nothing.
 *   Hold (or right-click) the middle: cross, or clear it.
 * - Drag from line: extend it, cell to cell (go back to undo). Drag from anywhere else: cross cells,
 *   unless the puzzle says every drag draws.
 */
export function useGates(svg: RefObject<SVGSVGElement | null>, r: GateRules, st: St, commit: (s: St, sound?: 'place' | 'soft') => void, preview: (s: St | null) => void, readOnly?: boolean) {
  const { net, N, cell, E } = { ...r, E: r.net.E };
  const g = useRef<{ trail: number[]; snaps: Uint8Array[]; next: St; mode: Mode; at: { i: number; d: number }; timer?: ReturnType<typeof setTimeout>; done?: boolean } | null>(null);

  const posOf = (e: React.PointerEvent) => {
    const b = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - b.left) * r.W) / b.width - r.ox, y = ((e.clientY - b.top) * r.H) / b.height - r.oy;
    const c = Math.floor(x / cell), row = Math.floor(y / cell);
    if (c < 0 || row < 0 || c >= N || row >= N) return null;
    const i = row * N + c;
    let d = zone(x / cell - c - 0.5, y / cell - row - 0.5);
    if (d >= 0) { const k = doorOf(i, d); if (k < 0 || !r.door(k)) d = -1; }
    return { i, d };
  };
  const doorOf = (i: number, d: number) => {
    const row = Math.floor(i / N) + [-1, 0, 1, 0][d], c = (i % N) + [0, 1, 0, -1][d];
    return row < 0 || c < 0 || row >= N || c >= N ? -1 : edgeOf(net, i, row * N + c);
  };
  const clearMark = (v: Uint8Array) => (i: number) => { if (!r.fixed(i)) v[E + i] = 0; };
  const openCell = (v: Uint8Array) => (j: number) => v[E + j] !== r.cross;
  const hasLine = (v: Uint8Array, i: number) => ends(net, v, i) > 0 || v[E + i] === r.mark;

  const tap = (at: { i: number; d: number }): St | null => {
    const next = cloneSt(st), v = next.v, { i, d } = at;
    if (d >= 0) {
      const k = doorOf(i, d);
      if (net.locked(k)) return null;
      if (v[k] === TRACK) v[k] = 0;
      else if (!lay(net, v, k, clearMark(v))) return null;
      return next;
    }
    if (net.blocked(i)) return null;
    const mine = own(net, v, i);
    if (mine.length) { mine.forEach((k) => { v[k] = 0; }); return next; }
    if (r.fixed(i)) return join(net, v, i, clearMark(v), openCell(v)) ? next : null;
    const x = v[E + i];
    if (x === 0) v[E + i] = r.cross;
    else if (x === r.cross) { v[E + i] = 0; if (!join(net, v, i, clearMark(v), openCell(v))) v[E + i] = r.mark; }
    else v[E + i] = 0;
    return next;
  };
  const hold = (at: { i: number; d: number }): St | null => {
    const next = cloneSt(st), v = next.v, { i, d } = at;
    if (d >= 0) {
      const k = doorOf(i, d);
      if (net.locked(k)) return null;
      v[k] = v[k] === WALL ? 0 : WALL;
      return next;
    }
    if (net.blocked(i) || r.fixed(i)) return null;
    own(net, v, i).forEach((k) => { v[k] = 0; });
    v[E + i] = v[E + i] === r.cross ? 0 : r.cross;
    return next;
  };
  const paint = (v: Uint8Array, i: number, mode: Mode) => {
    if (net.blocked(i) || r.fixed(i) || ends(net, v, i)) return;
    if (mode === 'cross') v[E + i] = r.cross;
    else if (v[E + i] === r.cross) v[E + i] = 0;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (readOnly) return;
    const at = posOf(e);
    if (!at) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const cur: NonNullable<typeof g.current> = { trail: [at.i], snaps: [], next: cloneSt(st), mode: 'press', at };
    g.current = cur;
    if (e.button === 2) { cur.done = true; const n = hold(at); if (n) commit(n, 'soft'); return; }
    cur.timer = setTimeout(() => {
      if (g.current !== cur || cur.mode !== 'press') return;
      cur.done = true;
      const n = hold(at);
      if (n) { haptic(15); commit(n, 'soft'); }
    }, holdMs(420));
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.done) return;
    const at = posOf(e);
    if (!at) return;
    let last = cur.trail[cur.trail.length - 1];
    if (at.i === last) return;
    clearTimeout(cur.timer);
    const v = cur.next.v;
    if (cur.mode === 'press') {
      const s = cur.trail[0];
      cur.mode = r.dragDraws || hasLine(st.v, s) ? 'extend' : st.v[E + s] === r.cross ? 'uncross' : 'cross';
      if (cur.mode !== 'extend') paint(v, s, cur.mode);
    }
    for (let guard = 0; at.i !== last && guard < 2 * N; guard++) {
      const lr = Math.floor(last / N), lc = last % N, row = Math.floor(at.i / N), c = at.i % N;
      const b = row !== lr && Math.abs(row - lr) >= Math.abs(c - lc) ? last + Math.sign(row - lr) * N : last + Math.sign(c - lc);
      if (cur.mode === 'extend') {
        const prev = cur.trail[cur.trail.length - 2];
        if (b === prev && cur.snaps.length) { v.set(cur.snaps.pop()!); cur.trail.pop(); last = prev; continue; }
        if (net.blocked(b)) break;
        const k = edgeOf(net, last, b);
        cur.snaps.push(v.slice());
        if (!on(net, v, k)) lay(net, v, k, clearMark(v));
      } else paint(v, b, cur.mode);
      cur.trail.push(b);
      last = b;
    }
    preview(cloneSt(cur.next));
  };
  const onPointerUp = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.done) return;
    if (cur.mode !== 'press') return commit(cur.next, cur.mode === 'extend' ? 'place' : 'soft');
    const n = tap(cur.at);
    if (n) commit(n, 'place');
    else preview(null);
  };
  const onPointerCancel = () => { if (g.current) clearTimeout(g.current.timer); g.current = null; preview(null); };
  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onContextMenu: (e: React.MouseEvent) => e.preventDefault() };
}

/**
 * Cells as tiles with a gap between them, joined by a doorway on each side the
 * line can pass. A closed doorway shows a short wall across the gap instead.
 */
export function Doorways({ net, N, cell, ox, oy, v, tile, door, wall, wallWidth }: {
  net: Net; N: number; cell: number; ox: number; oy: number; v: ArrayLike<number>;
  tile: (i: number) => string; door: (k: number) => boolean; wall: string; wallWidth?: number;
}) {
  const gap = cell * 0.06, wide = cell * 0.4, out: ReactElement[] = [], walls: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = ox + (i % N) * cell, y = oy + Math.floor(i / N) * cell;
    out.push(<rect key={`t${i}`} x={x + gap} y={y + gap} width={cell - gap * 2} height={cell - gap * 2} rx={cell * 0.16} fill={tile(i)} />);
  }
  net.edge.forEach(([a, b], k) => {
    if (!door(k)) return;
    const ax = ox + (a % N) * cell, ay = oy + Math.floor(a / N) * cell, across = b === a + 1;
    // The doorway sits in the gap on the shared side; both halves take their own tile's colour.
    const mx = across ? ax + cell : ax + cell / 2, my = across ? ay + cell / 2 : ay + cell;
    if (v[k] === WALL) {
      walls.push(across
        ? <line key={`w${k}`} x1={mx} y1={my - wide / 2} x2={mx} y2={my + wide / 2} stroke={wall} strokeWidth={wallWidth ?? Math.max(3, cell * 0.07)} strokeLinecap="round" />
        : <line key={`w${k}`} x1={mx - wide / 2} y1={my} x2={mx + wide / 2} y2={my} stroke={wall} strokeWidth={wallWidth ?? Math.max(3, cell * 0.07)} strokeLinecap="round" />);
      return;
    }
    const h = gap + 1, near = tile(a), far = tile(other(net, k, a));
    // One piece where both sides match, so no seam shows down the middle.
    if (near === far) { out.push(<rect key={`d${k}`} x={mx - (across ? h : wide / 2)} y={my - (across ? wide / 2 : h)} width={across ? 2 * h : wide} height={across ? wide : 2 * h} fill={near} />); return; }
    out.push(across
      ? <g key={`d${k}`}><rect x={mx - h} y={my - wide / 2} width={h} height={wide} fill={near} /><rect x={mx} y={my - wide / 2} width={h} height={wide} fill={far} /></g>
      : <g key={`d${k}`}><rect x={mx - wide / 2} y={my - h} width={wide} height={h} fill={near} /><rect x={mx - wide / 2} y={my} width={wide} height={h} fill={far} /></g>);
  });
  return <g pointerEvents="none">{out}{walls}</g>;
}
