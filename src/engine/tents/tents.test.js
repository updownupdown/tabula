import { describe, expect, it } from 'vitest';
import { contradiction, emptyBoard, TENT, GRASS, isComplete } from './model';
import { countSolutions, solve, nextDeduction } from './solver';
import { generate } from './generator';
// A hand-checked 8x8 puzzle with one solution (A = tent, T = tree).
const SOLUTION = ['AT...ATA', '..TA.T..', 'T....TTA', 'A....A..', 'T.TA....', 'A....AT.', '......TA', '...TA...'];
function fromRows(rows) {
    const trees = [];
    const rowClues = [], colClues = Array(rows[0].length).fill(0);
    rows.forEach((row, r) => {
        rowClues.push([...row].filter((c) => c === 'A').length);
        [...row].forEach((ch, c) => {
            if (ch === 'T')
                trees.push(r * row.length + c);
            if (ch === 'A')
                colClues[c]++;
        });
    });
    return { rows: rows.length, cols: rows[0].length, trees, rowClues, colClues };
}
describe('tents', () => {
    const p = fromRows(SOLUTION);
    it('finds exactly one solution for the reference puzzle', () => {
        expect(countSolutions(p, 3)).toBe(1);
    });
    it('solves the reference puzzle by logic and matches the answer', () => {
        const res = solve(p);
        expect(res.solved).toBe(true);
        SOLUTION.forEach((row, r) => [...row].forEach((ch, c) => {
            expect(res.board[r * 8 + c] === TENT).toBe(ch === 'A');
        }));
    });
    it('every step of the proof is consistent with the answer', () => {
        const res = solve(p);
        for (const step of res.steps) {
            for (const s of step.set) {
                const ch = SOLUTION[Math.floor(s.i / 8)][s.i % 8];
                expect(s.v === TENT).toBe(ch === 'A');
            }
        }
    });
    it('detects touching tents and broken counts', () => {
        const b = emptyBoard(p);
        b[0] = TENT;
        b[9] = TENT;
        expect(contradiction(p, b)).toBe(true);
    });
    it('does not call a board with grass everywhere complete', () => {
        const b = emptyBoard(p);
        for (let i = 0; i < b.length; i++)
            if (!b[i])
                b[i] = GRASS;
        expect(isComplete(p, b)).toBe(false);
    });
    it('generated puzzles are unique and solvable by logic', () => {
        let made = 0;
        for (let seed = 1; made < 15 && seed < 400; seed++) {
            const g = generate(8, 8, seed);
            if (!g)
                continue;
            made++;
            expect(countSolutions(g.puzzle, 2)).toBe(1);
            const res = solve(g.puzzle);
            expect(res.solved).toBe(true);
            // Replaying the proof never contradicts the stored solution.
            for (const step of res.steps)
                for (const s of step.set)
                    expect(s.v === TENT).toBe(g.solution[s.i] === TENT);
        }
        expect(made).toBeGreaterThan(5);
    });
    it('offers a hint on a fresh board', () => {
        expect(nextDeduction(p, emptyBoard(p))).not.toBeNull();
    });
});
describe('tents pack', () => {
    it('every published puzzle is numbered in order, unique, and matches its stored solution', async () => {
        const { default: pack } = await import('../../packs/tents.json');
        pack.puzzles.forEach((pp, k) => {
            expect(pp.n).toBe(k + 1);
            const p = { rows: pp.rows, cols: pp.cols, trees: pp.trees, rowClues: pp.rowClues, colClues: pp.colClues };
            expect(countSolutions(p, 2)).toBe(1);
            const res = solve(p);
            expect(res.solved).toBe(true);
            const tents = [...res.board.keys()].filter((i) => res.board[i] === TENT);
            expect(tents).toEqual(pp.tents);
        });
    }, 60000);
});
