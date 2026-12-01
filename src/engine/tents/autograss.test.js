import { describe, expect, it } from 'vitest';
import { AUTO, HELD, reconcile } from './autograss';
import { emptyBoard, EMPTY, GRASS, lines, TENT } from './model';
// 4x4, one tree at (1,1); row 0 clue 1, col 1 clue 1.
const p = { rows: 4, cols: 4, trees: [5], rowClues: [1, 0, 0, 0], colClues: [0, 1, 0, 0] };
const ls = lines(p);
function place(b, m, i, v) {
    const nb = b.slice();
    nb[i] = v;
    return reconcile(p, ls, nb, m, [i], true);
}
describe('auto-grass', () => {
    it('fills around a tent and withdraws it when the tent goes', () => {
        let s = { b: emptyBoard(p), mask: new Uint8Array(16) };
        s = place(s.b, s.mask, 1, TENT);
        expect(s.b[0]).toBe(GRASS);
        expect(s.b[2]).toBe(GRASS);
        expect(s.b[3]).toBe(GRASS); // row 0 complete
        expect(s.b[9]).toBe(GRASS); // col 1 complete
        expect(s.mask[0]).toBe(AUTO);
        s = place(s.b, s.mask, 1, GRASS); // tap cycles tent -> grass
        expect(s.b[1]).toBe(GRASS);
        for (const i of [0, 2, 3, 6, 9, 13])
            expect(s.b[i]).toBe(EMPTY);
        expect([...s.mask].every((x) => x === 0)).toBe(true);
    });
    it('keeps grass the player placed', () => {
        let s = { b: emptyBoard(p), mask: new Uint8Array(16) };
        s = place(s.b, s.mask, 0, GRASS);
        s = place(s.b, s.mask, 1, TENT);
        s = place(s.b, s.mask, 1, EMPTY);
        expect(s.b[0]).toBe(GRASS);
        expect(s.b[2]).toBe(EMPTY);
    });
    it('lets the player clear auto grass without it coming straight back', () => {
        let s = { b: emptyBoard(p), mask: new Uint8Array(16) };
        s = place(s.b, s.mask, 1, TENT);
        s = place(s.b, s.mask, 0, EMPTY);
        expect(s.b[0]).toBe(EMPTY);
        expect(s.mask[0]).toBe(HELD);
        s = place(s.b, s.mask, 12, GRASS);
        expect(s.b[0]).toBe(EMPTY);
    });
});
