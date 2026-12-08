import { useEffect } from 'react';
import { useData } from './store';

type Sentinel = { release: () => Promise<void> };

/**
 * Keep the screen on while this component is shown, if the player allows it
 * (Settings, on by default). The browser drops the lock when the app is
 * hidden, so take it again when the app comes back.
 */
export function useKeepAwake(active = true) {
  const on = useData().settings.keepAwake !== false && active;
  useEffect(() => {
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock;
    if (!on || !wl) return;
    let lock: Sentinel | null = null;
    let live = true;
    const take = () => {
      if (document.visibilityState !== 'visible') return;
      wl.request('screen').then((l) => { if (live) lock = l; else l.release().catch(() => {}); }).catch(() => {});
    };
    take();
    document.addEventListener('visibilitychange', take);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', take);
      lock?.release().catch(() => {});
    };
  }, [on]);
}
