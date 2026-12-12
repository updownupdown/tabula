import { useSyncExternalStore } from 'react';

/** Hash routes: #/ , #/tents , #/tents/37 , #/tents/endless/hard */
export type Tab = 'today' | 'puzzles' | 'games' | 'search';
export type Route =
  | { name: 'home'; tab: Tab }
  | { name: 'type'; type: string }
  | { name: 'play'; type: string; n: number }
  | { name: 'endless'; type: string; level: string };

function parse(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts.length === 0) return { name: 'home', tab: 'today' };
  if (parts[0] === 'puzzles' || parts[0] === 'games' || parts[0] === 'search') return { name: 'home', tab: parts[0] };
  if (parts.length === 1) return { name: 'type', type: parts[0] };
  if (parts[1] === 'endless') return parts[2] ? { name: 'endless', type: parts[0], level: parts[2] } : { name: 'type', type: parts[0] };
  const n = Number(parts[1]);
  return Number.isInteger(n) && n > 0 ? { name: 'play', type: parts[0], n } : { name: 'type', type: parts[0] };
}

/*
 * Scroll memory. Leaving a screen notes where it was scrolled to (the window,
 * plus each Home tab's own scroller); coming back up to it puts it back exactly,
 * once it has drawn. Going deeper always starts at the top.
 */
type Spot = { y: number; pages: number[] };
const spots = new Map<string, Spot>();
const level = (r: Route) => (r.name === 'home' ? 0 : r.name === 'type' ? 1 : 2);
const spotKey = (r: Route) => (r.name === 'home' ? 'home' : r.name === 'type' ? `type/${r.type}` : null);
let pending: Spot | null = null;

/** Put a returning screen back where it was. App calls this once the new screen has drawn. */
export function restoreScroll() {
  const s = pending;
  pending = null;
  if (!s) return;
  const apply = () => {
    document.querySelectorAll<HTMLElement>('.pager > .page').forEach((p, i) => { if (s.pages[i]) p.scrollTop = s.pages[i]; });
    window.scrollTo({ top: s.y, behavior: 'instant' });
  };
  apply();
  // Late layout (fonts, art) can make the page taller after the first draw; try again briefly.
  let n = 0;
  const again = () => {
    if (++n > 6) return;
    const short = Math.round(window.scrollY) < Math.round(s.y) || [...document.querySelectorAll<HTMLElement>('.pager > .page')].some((p, i) => Math.round(p.scrollTop) < Math.round(s.pages[i] ?? 0));
    if (!short) return;
    apply();
    requestAnimationFrame(again);
  };
  requestAnimationFrame(again);
}

let current = parse(location.hash);
window.addEventListener('hashchange', () => {
  const next = parse(location.hash);
  const from = spotKey(current);
  if (from) spots.set(from, { y: window.scrollY, pages: [...document.querySelectorAll<HTMLElement>('.pager > .page')].map((p) => p.scrollTop) });
  if (!(next.name === 'home' && current.name === 'home')) {
    const to = spotKey(next);
    pending = to && level(next) < level(current) ? spots.get(to) ?? null : null;
    if (to && !pending) spots.delete(to);
    window.scrollTo(0, 0);
  }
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

/*
 * Back means "up". In-app links that go deeper add a history entry; links
 * that go up or sideways reuse the entries we already have, so the system
 * back gesture always climbs the same hierarchy as the on-screen back button.
 */
const depth = (hash: string) => {
  const r = parse(hash);
  return r.name === 'home' ? 0 : r.name === 'type' ? 1 : 2;
};
const norm = (h: string) => (h && h !== '#' ? h : '#/');
const STACK_KEY = 'tabula:stack';
let stack: string[] = (() => {
  try { const s = JSON.parse(sessionStorage.getItem(STACK_KEY) || 'null'); if (Array.isArray(s) && s[s.length - 1] === norm(location.hash)) return s; } catch { /* ignore */ }
  return [norm(location.hash)];
})();
let replacing = false;
let afterBack: string | null = null;
const save = () => { try { sessionStorage.setItem(STACK_KEY, JSON.stringify(stack)); } catch { /* ignore */ } };

window.addEventListener('hashchange', () => {
  const h = norm(location.hash);
  if (replacing) { replacing = false; stack[stack.length - 1] = h; }
  else if (stack.length > 1 && stack[stack.length - 2] === h) stack.pop();
  else if (afterBack) stack[stack.length - 1] = h;
  else stack.push(h);
  save();
  if (afterBack) {
    const t = afterBack;
    afterBack = null;
    if (t !== h) { replacing = true; location.replace(t); }
  }
});

export function navigate(href: string) {
  const to = norm(href), here = norm(location.hash);
  if (to === here) return;
  if (depth(to) > depth(here)) { location.hash = to; return; }
  const prev = stack[stack.length - 2];
  if (prev !== undefined && depth(prev) === depth(to)) {
    // Climb back to the entry we came from; land on the exact target if it differs (another tab, say).
    if (prev !== to) afterBack = to;
    history.back();
    return;
  }
  replacing = true;
  location.replace(to);
}

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
  if (!a || a.target) return;
  e.preventDefault();
  navigate(a.getAttribute('href')!);
});
