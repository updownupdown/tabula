import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';

/** Screens at least this wide put the board beside a side column. */
export const WIDE = 900;

function size() {
  return { w: window.innerWidth, h: window.innerHeight };
}

/** The window size, kept current. */
export function useViewport() {
  const [v, setV] = useState(size);
  useEffect(() => {
    const on = () => setV(size());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return v;
}

/**
 * How a play screen lays out: on a wide screen the board grows (up to about
 * 640 px, never taller than the window allows) and the tools sit beside it.
 */
export function playLayout(v: { w: number; h: number }, phone: number) {
  const wide = v.w >= WIDE;
  if (!wide) return { wide, width: Math.min(v.w, 480) - phone, big: 1 };
  const width = Math.max(448, Math.min(640, v.h - 240));
  return { wide, width, big: width / 448 };
}

/** Scale for a board's cell or size caps: 1 on a phone, larger on a wide screen. */
export const BigCtx = createContext(1);
export const useBig = () => useContext(BigCtx);

/** On a phone, small boards may grow past their usual cell cap until they fill the width (or the height). */
export const PHONE_GROW = 1.4;

/**
 * The height a board may take: from the top of the board area (under the
 * header and, on a phone, the toolbar) down to the bottom of the screen, less
 * whatever sits under the board on a phone (the hint card). It is worked out
 * from the screen, not from the board, so it never chases itself. While
 * `hold` is set (a solved board), it keeps its last value.
 */
export function useBoardRoom(wrap: React.RefObject<HTMLElement | null>, v: { w: number; h: number }, wide: boolean, hold = false) {
  const [room, setRoom] = useState(() => v.h - 260);
  useLayoutEffect(() => {
    const el = wrap.current;
    const screen = el?.parentElement;
    if (!el || !screen || hold) return;
    const cs = getComputedStyle(screen);
    const box = el.getBoundingClientRect();
    const top = box.top + window.scrollY;
    const padB = parseFloat(cs.paddingBottom) || 20;
    // The board area stretches to the bottom, so anything under it is what lies between its
    // bottom and the screen's content bottom.
    const under = wide ? 0 : Math.max(0, screen.getBoundingClientRect().bottom - padB - box.bottom);
    const r = Math.round(v.h - top - padB - under);
    if (Math.abs(r - room) > 1) setRoom(r);
  });
  return room;
}

/**
 * Shrink a board to the room it has: renders at full size, measures, and
 * scales down (or back up) until the board and what sits with it fit.
 */
export function useFit(board: React.RefObject<HTMLElement | null>, want: number, off: boolean) {
  const [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const el = board.current;
    if (!el || off) return;
    const h = el.getBoundingClientRect().height;
    if (!h) return;
    let f = fit;
    if (h > want + 1) f = (fit * want) / h;
    else if (fit < 1 && h < want - 6) f = Math.min(1, (fit * want) / h);
    f = Math.max(0.45, f);
    if (Math.abs(f - fit) > 0.004) setFit(f);
  });
  return fit;
}
