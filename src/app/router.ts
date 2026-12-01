import { useSyncExternalStore } from 'react';

/** Hash routes: #/ , #/tents , #/tents/37 */
export type Route =
  | { name: 'home' }
  | { name: 'type'; type: string }
  | { name: 'play'; type: string; n: number };

function parse(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts.length === 0) return { name: 'home' };
  if (parts.length === 1) return { name: 'type', type: parts[0] };
  const n = Number(parts[1]);
  return Number.isInteger(n) && n > 0 ? { name: 'play', type: parts[0], n } : { name: 'type', type: parts[0] };
}

let current = parse(location.hash);
window.addEventListener('hashchange', () => {
  current = parse(location.hash);
  window.scrollTo(0, 0);
  subs.forEach((s) => s());
});
const subs = new Set<() => void>();

export function useRoute(): Route {
  return useSyncExternalStore(
    (s) => {
      subs.add(s);
      return () => subs.delete(s);
    },
    () => current,
  );
}

export function go(path: string) {
  location.hash = path;
}
