import { useEffect, useState } from 'react';

/**
 * Picking a move that follows a path of points, such as a chain of jumps.
 * Tap a piece, then where it ends. When two or more routes end on the same
 * point (they take different pieces, or go round a different way), tapping
 * that point asks for the route: tap each square the piece lands on, in
 * order, until only one route is left. Nothing is ever dropped, so every
 * legal move can be played.
 */
export function useRoute<M>(legal: M[], path: (m: M) => number[], reset: unknown, onMove: (m: M) => void) {
  const [sel, setSel] = useState<number | null>(null);
  // While choosing between routes that share an end: that end, and the landings tapped so far.
  const [pick, setPick] = useState<{ end: number; steps: number[] } | null>(null);
  useEffect(() => { setSel(null); setPick(null); }, [reset]);
  const movable = new Set(legal.map((m) => path(m)[0]));
  // Auto-select when only one piece can move.
  const active = sel ?? (movable.size === 1 ? [...movable][0] : null);
  const fromSel = active === null ? [] : legal.filter((m) => path(m)[0] === active);
  const targets = routeTargets(fromSel, path, pick);
  const tap = (i: number) => {
    if (!legal.length) return;
    const g = targets.get(i);
    if (!g) {
      if (pick) { setPick(null); return; }
      if (movable.has(i)) setSel(i === sel ? null : i);
      return;
    }
    // Routes with the very same path are the same move.
    const distinct = g.filter((m, k) => g.findIndex((x) => path(x).join() === path(m).join()) === k);
    if (distinct.length === 1) { onMove(distinct[0]); return; }
    if (!pick) setPick({ end: i, steps: [] });
    else setPick({ end: pick.end, steps: [...pick.steps, i] });
  };
  /** The route so far while picking, from the piece: for drawing a line. */
  const sofar = pick && active !== null ? [active, ...pick.steps] : null;
  return { active, movable, targets, tap, pick, sofar, cancel: () => setPick(null) };
}

/**
 * Where a tap can go next, from one piece's routes: each route's end, or,
 * while choosing between routes that share an end, each one's next landing.
 */
export function routeTargets<M>(fromSel: M[], path: (m: M) => number[], pick: { end: number; steps: number[] } | null) {
  const end = (m: M) => { const p = path(m); return p[p.length - 1]; };
  const live = pick ? fromSel.filter((m) => end(m) === pick.end && pick.steps.every((q, k) => path(m)[k + 1] === q)) : fromSel;
  const targets = new Map<number, M[]>();
  for (const m of live) {
    const p = path(m);
    const at = pick ? p[Math.min(pick.steps.length + 1, p.length - 1)] : p[p.length - 1];
    targets.set(at, [...(targets.get(at) ?? []), m]);
  }
  return targets;
}
