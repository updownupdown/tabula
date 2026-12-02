import { describe, expect, it } from 'vitest';
import { dec, enc } from './kit';

describe('saving boards', () => {
  it('round-trips small values in the compact form', () => {
    const st = { v: Uint8Array.from([0, 1, 2, 35, 9]) };
    expect(enc(st)).toBe('012z9');
    expect(Array.from(dec(enc(st), 5, false)!.v)).toEqual([0, 1, 2, 35, 9]);
  });
  it('round-trips values of 36 and more (number paths, links)', () => {
    const st = { v: Uint8Array.from([0, 36, 64, 81, 200, 1]) };
    expect(Array.from(dec(enc(st), 6, false)!.v)).toEqual([0, 36, 64, 81, 200, 1]);
  });
  it('keeps notes', () => {
    const st = { v: Uint8Array.from([40, 0]), notes: Uint16Array.from([0, 511]) };
    const back = dec(enc(st), 2, true)!;
    expect(Array.from(back.v)).toEqual([40, 0]);
    expect(Array.from(back.notes!)).toEqual([0, 511]);
  });
});
