import { registerSW } from 'virtual:pwa-register';

let ready = false;
const subs = new Set<() => void>();
let registration: ServiceWorkerRegistration | undefined;
const update = registerSW({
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

export function applyUpdate() {
  void update(true);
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
  for (let i = 0; i < 20 && !ready && (registration.installing || !registration.waiting); i++) {
    if (!registration.installing && !registration.waiting) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  return ready || registration.waiting ? 'ready' : 'current';
}
