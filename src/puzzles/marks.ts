import { useRef } from 'react';
import { cloneSt, holdMs, press, type St } from './kit';
import { haptic, sound } from '../app/sound';

/**
 * The shared controls of "place a thing, rule cells out" puzzles, the same
 * as Tents: a tap cycles thing → ruled out → empty; a long press (or a
 * right-click) rules a cell out, or clears that mark; a drag rules out every
 * empty cell it crosses, or clears the marks if it started on one. A drag
 * may start outside the grid.
 */
export function useMarkGesture({ st, commit, preview, readOnly, cellAt, editable, thing, out }: {
  st: St;
  commit: (next: St, how?: 'place' | 'soft' | 'none') => void;
  preview: (next: St | null) => void;
  readOnly?: boolean;
  /** The cell under the pointer, or -1 off the grid. */
  cellAt: (e: React.PointerEvent) => number;
  editable: (i: number) => boolean;
  /** The values of the two marks. A thing with several forms lists them in the order a tap turns through them. */
  thing: number | number[];
  out: number;
}) {
  type G = { start: number; mode: 'paint' | 'erase' | null; moved: boolean; long: boolean; next: St; timer?: ReturnType<typeof setTimeout> };
  const g = useRef<G | null>(null);
  const modeFor = (v: number) => (v === 0 ? 'paint' : v === out ? 'erase' : null);
  const paint = (cur: G, i: number) => {
    if (!editable(i)) return false;
    if (cur.mode === 'paint' && cur.next.v[i] === 0) { cur.next.v[i] = out; return true; }
    if (cur.mode === 'erase' && cur.next.v[i] === out) { cur.next.v[i] = 0; return true; }
    return false;
  };
  const onPointerDown = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i >= 0 && !editable(i)) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const cur: G = { start: i, mode: i >= 0 ? modeFor(st.v[i]) : null, moved: false, long: false, next: cloneSt(st) };
    g.current = cur;
    if (i < 0) return;
    cur.timer = setTimeout(() => {
      if (g.current !== cur || cur.moved) return;
      // Long press (or right-click): rule the cell out, or clear that mark.
      cur.long = !press.alt;
      const next = cloneSt(st);
      next.v[i] = st.v[i] === out ? 0 : out;
      if (press.alt) {
        // A right-drag goes on painting the same way.
        cur.moved = true;
        cur.mode = next.v[i] === out ? 'paint' : 'erase';
        cur.next = next;
        preview(cloneSt(next));
        return;
      }
      sound.soft();
      haptic(15);
      commit(next, 'soft');
    }, holdMs(420));
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.long) return;
    const j = cellAt(e);
    if (j < 0 || (j === cur.start && !cur.moved)) return;
    if (!cur.mode) cur.mode = cur.start < 0 ? modeFor(cur.next.v[j]) : null;
    if (!cur.mode) return;
    if (!cur.moved) {
      cur.moved = true;
      clearTimeout(cur.timer);
      if (cur.start >= 0) paint(cur, cur.start);
    }
    if (paint(cur, j)) { sound.soft(); preview(cloneSt(cur.next)); }
  };
  const onPointerUp = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long) return;
    if (cur.moved) { commit(cur.next, 'soft'); return; }
    preview(null);
    if (cur.start < 0) return;
    const i = cur.start, v = st.v[i];
    const next = cloneSt(st);
    const forms = Array.isArray(thing) ? thing : [thing], k = forms.indexOf(v);
    next.v[i] = v === 0 ? forms[0] : k < 0 ? 0 : forms[k + 1] ?? out;
    commit(next, forms.includes(next.v[i]) ? 'place' : 'soft');
  };
  const onPointerCancel = () => {
    const cur = g.current;
    g.current = null;
    if (cur) clearTimeout(cur.timer);
    preview(null);
  };
  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel };
}

/**
 * Long press on a tap-to-cycle cell: after a moment, if the press is still
 * live (not turned into a drag), fire puts the second mark. A right-click
 * already gives that mark through the reversed cycle, so it starts nothing.
 */
export function holdMark(live: () => boolean, fire: () => void) {
  if (press.alt) return undefined;
  return setTimeout(() => { if (live()) { haptic(15); fire(); } }, holdMs(420));
}
