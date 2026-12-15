import { describe, expect, it } from 'vitest';
import { continueItems, playedOrder } from './Home';
import type { Data } from './store';

const base = (): Data => ({ settings: { theme: 'system', sound: false, showClueState: true }, puzzles: {}, techniques: {}, favourites: [] } as unknown as Data);
const rec = (o: Partial<{ board: string; solved: boolean }>) => ({ elapsed: 0, hints: 0, mistakes: 0, ...o });
const noDaily = { type: 'none', n: 0 };

describe('Continue on the home page', () => {
  it('lists games played lately, newest first, with the puzzle in progress', () => {
    const d = base();
    d.played = ['bridges', 'lights'];
    d.puzzles = { bridges: { 4: rec({ board: '0' }) }, lights: { 1: rec({ solved: true }) } };
    const items = continueItems(d, noDaily);
    expect(items.map((x) => [x.id, x.n, x.kind])).toEqual([['bridges', 4, 'open'], ['lights', 2, 'next']]);
  });

  it('shows the first unsolved puzzle when nothing is in progress', () => {
    const d = base();
    d.played = ['pearls'];
    d.puzzles = { pearls: { 1: rec({ solved: true }), 2: rec({ solved: true }), 4: rec({ solved: true }) } };
    expect(continueItems(d, noDaily)[0]).toMatchObject({ id: 'pearls', n: 3, kind: 'next', kicker: 'Up next' });
  });

  it('prefers the puzzle opened last when several are in progress', () => {
    const d = base();
    d.played = ['bridges'];
    d.lastN = { bridges: 2 };
    d.puzzles = { bridges: { 2: rec({ board: '0' }), 7: rec({ board: '0' }) } };
    expect(continueItems(d, noDaily)[0].n).toBe(2);
  });

  it('pieces the order together for saves without a played list', () => {
    const d = base();
    d.lastPlayed = { type: 'lights', n: 1 };
    d.recentItems = ['bridges', 'stars'];
    d.puzzles = { bridges: { 1: rec({ solved: true }) }, lights: { 1: rec({ board: '0' }) } };
    expect(playedOrder(d)).toEqual(['lights', 'bridges']);
  });

  it('keeps at most ten', () => {
    const d = base();
    const ids = ['bridges', 'lights', 'pearls', 'stars', 'tents', 'fleet', 'galaxies', 'mosaic', 'islands', 'statues', 'loop', 'links'];
    d.played = ids;
    expect(continueItems(d, noDaily)).toHaveLength(10);
  });
});
