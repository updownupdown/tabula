import { createContext, useContext, useEffect, useState } from 'react';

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
