import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';

/**
 * Whether the player is looking at the app right now: the page is visible and
 * the window has focus. On a phone that rules out the app switcher, the lock
 * screen and another app; on a computer, another window or tab.
 */
export const looking = () => document.visibilityState === 'visible' && document.hasFocus();

/**
 * A play timer in ms that only counts while the player is looking at the app.
 * Each tick also checks the wall clock: a tick that comes late (the app was
 * frozen in the background and just woke) adds no more than one second.
 */
export function usePlayClock(start: number, running: boolean): [number, Dispatch<SetStateAction<number>>] {
  const [elapsed, setElapsed] = useState(start);
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const gap = now - last;
      last = now;
      if (looking()) setElapsed((x) => x + Math.min(gap, 1000));
    };
    // Coming back restarts the measure, so time spent away is never counted.
    const back = () => { last = performance.now(); };
    const id = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', back);
    window.addEventListener('focus', back);
    window.addEventListener('pageshow', back);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('focus', back);
      window.removeEventListener('pageshow', back);
    };
  }, [running]);
  return [elapsed, setElapsed];
}
