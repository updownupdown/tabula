import { describe, expect, it } from 'vitest';
import { routeTargets } from './route';
import { moves as intMoves, initial as intInitial, N } from './intdraughts/rules';

describe('choosing between capture routes', () => {
  const a = { path: [10, 20, 30], caps: [15, 25] }, b = { path: [10, 22, 30], caps: [16, 26] }, c = { path: [10, 40], caps: [] };
  const path = (m: { path: number[] }) => m.path;
  it('groups routes by where they end', () => {
    const t = routeTargets([a, b, c], path, null);
    expect(t.get(30)).toEqual([a, b]);
    expect(t.get(40)).toEqual([c]);
  });
  it('then by the next landing, so every route can be picked', () => {
    const t = routeTargets([a, b, c], path, { end: 30, steps: [] });
    expect([...t.keys()].sort()).toEqual([20, 22]);
    expect(t.get(20)).toEqual([a]);
    expect(routeTargets([a, b, c], path, { end: 30, steps: [22] }).get(30)).toEqual([b]);
  });
  it('international draughts: every capture can be picked, even when routes share an end square', () => {
    // A king that can take three either way round, taking different men, and land on the same square.
    const s = intInitial();
    s.b.fill(0);
    const at = (r: number, c: number) => r * N + c;
    s.b[at(1, 2)] = 2;
    for (const [r, c] of [[2, 3], [4, 3], [8, 5], [5, 4]]) s.b[at(r, c)] = 3;
    s.turn = 0;
    const ms = intMoves(s);
    const ends = ms.map((m) => m.path[m.path.length - 1]);
    expect(ends.length).toBeGreaterThan(new Set(ends).size);
    const distinct = (xs: typeof ms) => xs.filter((x, k) => xs.findIndex((y) => y.path.join() === x.path.join()) === k);
    for (const m of ms) {
      // Tap as a player would: the end, then each landing in turn, until one route is left.
      const end = m.path[m.path.length - 1];
      let pick: { end: number; steps: number[] } | null = null, target = end;
      for (let guard = 0; guard < 20; guard++) {
        const g = routeTargets(ms, path, pick).get(target)!;
        expect(g, 'a tap there is accepted').toBeTruthy();
        if (distinct(g).length === 1) { expect(g[0].path.join()).toBe(m.path.join()); break; }
        pick = pick ? { end, steps: [...pick.steps, target] } : { end, steps: [] };
        target = m.path[Math.min(pick.steps.length + 1, m.path.length - 1)];
      }
    }
  });
});
