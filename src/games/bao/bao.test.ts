import { describe, expect, it } from 'vitest';
import { BaoState, capturing, facing, initial, moves, outcome, play, RING, sowTurn, total } from './rules';

const all = (s: BaoState) => total(s.b[0]) + total(s.b[1]);

describe('bao', () => {
  it('starts with 64 seeds, and the opening moves must capture', () => {
    const s = initial();
    expect(all(s)).toBe(64);
    const ms = moves(s);
    expect(ms.length).toBeGreaterThan(0);
    expect(ms.every((m) => capturing(s, m))).toBe(true);
  });
  it('captures the facing pit and sows it from the nearer end', () => {
    const s: BaoState = { b: [new Array(RING).fill(0), new Array(RING).fill(0)], turn: 0, n: 0 };
    s.b[0][1] = 2; s.b[0][3] = 1; // sowing pit 1 rightwards ends on pit 3, occupied
    s.b[1][facing(3)] = 3; // three rival seeds facing it
    s.b[1][9] = 2;
    const r = sowTurn(s, { pit: 1, dir: 1 });
    expect(r.firstCapture).toBe(true);
    expect(r.captured).toBe(3);
    // Pit 3 is in the left half, so the three seeds go into pits 0, 1 and 2 from the left end.
    expect(r.b[1][facing(3)]).toBe(0);
    expect(r.b[0][0]).toBe(1);
    expect(all({ ...s, b: r.b })).toBe(all(s));
  });
  it('relays from an occupied pit with nothing to capture', () => {
    const s: BaoState = { b: [new Array(RING).fill(0), new Array(RING).fill(0)], turn: 0, n: 0 };
    s.b[0][10] = 2; s.b[0][12] = 1; // outer row: lands on 12, picks up 2, sows 13, 14
    s.b[1][0] = 2;
    const r = sowTurn(s, { pit: 10, dir: 1 });
    expect(r.b[0][12]).toBe(0);
    expect(r.b[0][13]).toBe(1);
    expect(r.b[0][14]).toBe(1);
  });
  it('loses with an empty inner row', () => {
    const s: BaoState = { b: [new Array(RING).fill(0), new Array(RING).fill(1)], turn: 0, n: 0 };
    s.b[0][12] = 4;
    expect(outcome(s)?.winner).toBe(1);
  });
  it('plays random games to the end, keeping every seed', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let g = 0; g < 30; g++) {
      let s = initial();
      while (!outcome(s)) {
        const ms = moves(s);
        s = play(s, ms[Math.floor(rnd() * ms.length)]);
        expect(all(s)).toBe(64);
      }
    }
  });
  it('never loses a seed, even when a turn hits the lap limit', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let g = 0; g < 400; g++) {
      let s = initial();
      while (!outcome(s)) {
        const ms = moves(s);
        s = play(s, ms[Math.floor(rnd() * ms.length)]);
        expect(total(s.b[0]) + total(s.b[1])).toBe(64);
      }
    }
  }, 60000);
});
