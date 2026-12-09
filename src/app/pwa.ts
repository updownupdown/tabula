import { registerSW } from 'virtual:pwa-register';

let ready = false;
const subs = new Set<() => void>();
let registration: ServiceWorkerRegistration | undefined;
registerSW({
  onRegisteredSW(_url, reg) { registration = reg; },
  onNeedRefresh() {
    ready = true;
    subs.forEach((s) => s());
  },
});

export function onUpdateReady(fn: () => void) {
  if (ready) fn();
  subs.add(fn);
  return () => { subs.delete(fn); };
}

let applying = false;

/**
 * Swap to the new build and reload. The waiting worker is told to take over,
 * and the page reloads as soon as it does. If that hand-over stalls (it can,
 * on iOS home-screen apps), the page reloads anyway after a short wait, so
 * pressing Reload always does something.
 */
export function applyUpdate() {
  if (applying) return;
  applying = true;
  let done = false;
  const reload = () => { if (!done) { done = true; location.reload(); } };
  const sw = navigator.serviceWorker;
  if (!sw) { reload(); return; }
  sw.addEventListener('controllerchange', reload, { once: true });
  const skip = (w: ServiceWorker | null | undefined) => w?.postMessage({ type: 'SKIP_WAITING' });
  const reg = registration;
  if (reg?.waiting) skip(reg.waiting);
  else if (reg?.installing) {
    // Still downloading: hand over the moment it finishes.
    const w = reg.installing;
    w.addEventListener('statechange', () => { if (w.state === 'installed') skip(w); });
  }
  setTimeout(reload, reg?.installing ? 6000 : 1200);
}

/** Ask the server for a newer build now. Resolves with whether one is waiting. */
export async function checkForUpdate(): Promise<'ready' | 'current' | 'offline' | 'unavailable'> {
  if (!registration) return 'unavailable';
  if (!navigator.onLine) return 'offline';
  try {
    await registration.update();
  } catch {
    return 'offline';
  }
  // A new worker installs in the background; give it a moment to reach "waiting".
  for (let i = 0; i < 40 && !ready && registration.installing; i++) {
    await new Promise((r) => setTimeout(r, 250));
  }
  return ready || registration.waiting ? 'ready' : 'current';
}
