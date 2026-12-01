import { useSyncExternalStore } from 'react';

/** Hash routes: #/ , #/tents , #/tents/37 */
export type Tab = 'today' | 'puzzles' | 'games';
export type Route =
  | { name: 'home'; tab: Tab }
  | { name: 'type'; type: string }
  | { name: 'play'; type: string; n: number };

function parse(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts.length === 0) return { name: 'home', tab: 'today' };
  if (parts[0] === 'puzzles' || parts[0] === 'games') return { name: 'home', tab: parts[0] };
  if (parts.length === 1) return { name: 'type', type: parts[0] };
  const n = Number(parts[1]);
  return Number.isInteger(n) && n > 0 ? { name: 'play', type: parts[0], n } : { name: 'type', type: parts[0] };
}

let current = parse(location.hash);
window.addEventListener('hashchange', () => {
  const next = parse(location.hash);
  if (!(next.name === 'home' && current.name === 'home')) window.scrollTo(0, 0);
  current = next;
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
