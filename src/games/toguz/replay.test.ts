import { describe, expect, it } from 'vitest';
import { replay } from './def';
import { initial, moves, play, H } from './rules';

describe('toguz replay', () => {
  it('matches the rules on random games', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let g = 0; g < 30; g++) {
      let s = initial();
      for (let k = 0; k < 150; k++) {
        const ms = moves(s);
        if (!ms.length) break;
        const m = ms[Math.floor(rnd() * ms.length)];
        const t = play(s, m);
        const r = replay(s, m);
        const isTuz = t.tuz[0] === r.at || t.tuz[1] === r.at;
        const swept = !moves(t).length;
        if (!isTuz && !swept) {
          const mover = s.turn;
          const captured = (r.at < H ? 0 : 1) !== mover && (r.count % 2 === 0 || (r.count === 3 && t.tuz[mover] === r.at));
          expect(t.h[r.at]).toBe(captured ? 0 : r.count);
        }
        s = t;
      }
    }
  });
});
