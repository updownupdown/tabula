import { describe, expect, it } from 'vitest';
import { edgeOf, ends, isolated, join, lay, Net, TRACK } from './gates';

/** A plain N×N grid with no givens. */
function grid(N: number): Net {
  const edge: [number, number][] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c + 1 < N; c++) edge.push([r * N + c, r * N + c + 1]);
  for (let r = 0; r + 1 < N; r++) for (let c = 0; c < N; c++) edge.push([r * N + c, (r + 1) * N + c]);
  const around: number[][] = Array.from({ length: N * N }, () => []);
  edge.forEach(([a, b], k) => { around[a].push(k); around[b].push(k); });
  return { E: edge.length, edge, around, stubs: () => 0, locked: () => false, blocked: () => false };
}
const none = () => {};

describe('doorway line rules', () => {
  it('never lets the line branch, and drops the shorter branch', () => {
    const n = grid(4), v = new Uint8Array(n.E + 16);
    // A long run 0-1-2-3-7 and a short spur 5 joined to 1... laid as 1-5.
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 7]]) lay(n, v, edgeOf(n, a, b), none);
    lay(n, v, edgeOf(n, 1, 5), none);
    expect(ends(n, v, 1)).toBe(2);
    expect(v[edgeOf(n, 1, 5)]).toBe(TRACK);
    // The short side (back to 0) went; the long side (on to 2, 3, 7) stayed.
    expect(v[edgeOf(n, 0, 1)]).toBe(0);
    expect(v[edgeOf(n, 1, 2)]).toBe(TRACK);
  });

  it('joins a cell to neighbours with a free end', () => {
    const n = grid(3), v = new Uint8Array(n.E + 9);
    lay(n, v, edgeOf(n, 0, 1), none);
    lay(n, v, edgeOf(n, 5, 8), none);
    expect(join(n, v, 2, none, () => true)).toBe(true);
    expect(v[edgeOf(n, 1, 2)]).toBe(TRACK);
    expect(v[edgeOf(n, 2, 5)]).toBe(TRACK);
  });

  it('finds runs not joined to the main line', () => {
    const n = grid(3), v = new Uint8Array(n.E + 9);
    lay(n, v, edgeOf(n, 0, 1), none);
    lay(n, v, edgeOf(n, 1, 2), none);
    lay(n, v, edgeOf(n, 6, 7), none);
    expect([...isolated(n, v)]).toEqual([edgeOf(n, 6, 7)]);
    expect([...isolated(n, v, [6])].sort()).toEqual([edgeOf(n, 0, 1), edgeOf(n, 1, 2)].sort());
  });
});
