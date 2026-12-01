/**
 * Human-style Tents solver. Each technique looks at the board and returns one
 * deduction (cells to set, plus the cells that justify it). The solver always
 * applies the cheapest technique that finds something, so the list of steps is
 * a proof a person could follow, and the hardest step sets the grade.
 */
import { around, contradiction, EMPTY, GRASS, lines, orth, TENT, TREE, } from './model';
export const TECHNIQUES = [
    { id: 'no-tree', name: 'No tree nearby', tier: 1, summary: 'A tent must sit right beside a tree, so a cell with no tree above, below or to either side is grass.' },
    { id: 'full-line', name: 'Full line', tier: 1, summary: 'This line already has all the tents its number asks for, so every other cell in it is grass.' },
    { id: 'around-tent', name: 'Room around a tent', tier: 1, summary: 'Tents never touch, not even at the corners, so every cell around a tent is grass.' },
    { id: 'only-spot', name: 'Only spot for a tree', tier: 2, summary: 'This tree still needs its tent, and only one cell beside it is left open.' },
    { id: 'fill-line', name: 'Fill the line', tier: 2, summary: 'This line has exactly as many open cells as tents still missing, so they are all tents.' },
    { id: 'line-count', name: 'Line counting', tier: 3, summary: 'Try every way this line could hold its remaining tents. A cell that is the same in every way is settled, including cells next door that every way would touch.' },
    { id: 'what-if', name: 'What if?', tier: 4, summary: 'Suppose this cell were the other way. Following the simple rules from there breaks the puzzle, so it can only be this.' },
];
export const TECHNIQUE_BY_ID = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t]));
const noTree = (p, b) => {
    const set = [];
    for (let i = 0; i < b.length; i++) {
        if (b[i] === EMPTY && !orth(p, i).some((n) => b[n] === TREE))
            set.push({ i, v: GRASS });
    }
    return set.length ? [{ technique: 'no-tree', tier: 1, set, focus: [] }] : [];
};
const fullLine = (_p, b, ls, all) => {
    const out = [];
    for (const line of ls) {
        let t = 0;
        const open = [];
        for (const i of line.cells) {
            if (b[i] === TENT)
                t++;
            else if (b[i] === EMPTY)
                open.push(i);
        }
        if (t === line.clue && open.length) {
            out.push({ technique: 'full-line', tier: 1, set: open.map((i) => ({ i, v: GRASS })), focus: line.cells.filter((i) => b[i] === TENT), line: { kind: line.kind, index: line.index } });
            if (!all)
                return out;
        }
    }
    return out;
};
const aroundTent = (p, b, _ls, all) => {
    const out = [];
    for (let i = 0; i < b.length; i++) {
        if (b[i] !== TENT)
            continue;
        const open = around(p, i).filter((n) => b[n] === EMPTY);
        if (open.length) {
            out.push({ technique: 'around-tent', tier: 1, set: open.map((n) => ({ i: n, v: GRASS })), focus: [i] });
            if (!all)
                return out;
        }
    }
    return out;
};
const onlySpot = (p, b, _ls, all) => {
    const out = [];
    for (const t of p.trees) {
        const ns = orth(p, t);
        if (ns.some((n) => b[n] === TENT))
            continue;
        const open = ns.filter((n) => b[n] === EMPTY);
        if (open.length === 1) {
            out.push({ technique: 'only-spot', tier: 2, set: [{ i: open[0], v: TENT }], focus: [t] });
            if (!all)
                return out;
        }
    }
    return out;
};
const fillLine = (_p, b, ls, all) => {
    const out = [];
    for (const line of ls) {
        let t = 0;
        const open = [];
        for (const i of line.cells) {
            if (b[i] === TENT)
                t++;
            else if (b[i] === EMPTY)
                open.push(i);
        }
        if (open.length && t + open.length === line.clue) {
            out.push({ technique: 'fill-line', tier: 2, set: open.map((i) => ({ i, v: TENT })), focus: [], line: { kind: line.kind, index: line.index } });
            if (!all)
                return out;
        }
    }
    return out;
};
/** Enumerate the ways to put `need` tents in `open` cells (in line order) with none adjacent. */
function placements(open, step, need, limit = 20000) {
    const out = [];
    const cur = [];
    let overflow = false;
    const rec = (start) => {
        if (overflow)
            return;
        if (cur.length === need) {
            out.push(cur.slice());
            if (out.length > limit)
                overflow = true;
            return;
        }
        if (open.length - start < need - cur.length)
            return;
        for (let k = start; k < open.length; k++) {
            const i = open[k];
            if (cur.length && i - cur[cur.length - 1] <= step)
                continue; // adjacent along the line
            cur.push(i);
            rec(k + 1);
            cur.pop();
        }
    };
    rec(0);
    return overflow ? null : out;
}
const lineCount = (p, b, ls, all) => {
    const out = [];
    for (const line of ls) {
        let t = 0;
        const open = [];
        for (const i of line.cells) {
            if (b[i] === TENT)
                t++;
            else if (b[i] === EMPTY)
                open.push(i);
        }
        const need = line.clue - t;
        if (!open.length || need <= 0)
            continue;
        const step = line.kind === 'row' ? 1 : p.cols;
        const ways = placements(open, step, need);
        if (!ways || !ways.length)
            continue;
        const set = [];
        for (const i of open) {
            const inAll = ways.every((w) => w.includes(i));
            const inNone = ways.every((w) => !w.includes(i));
            if (inAll)
                set.push({ i, v: TENT });
            else if (inNone)
                set.push({ i, v: GRASS });
        }
        // Neighbouring cells outside the line that every way would touch.
        const lineSet = new Set(line.cells);
        const candidates = new Set();
        for (const i of open)
            for (const n of around(p, i))
                if (!lineSet.has(n) && b[n] === EMPTY)
                    candidates.add(n);
        for (const n of candidates) {
            if (ways.every((w) => w.some((i) => around(p, i).includes(n))))
                set.push({ i: n, v: GRASS });
        }
        if (set.length) {
            out.push({ technique: 'line-count', tier: 3, set, focus: [], line: { kind: line.kind, index: line.index } });
            if (!all)
                return out;
        }
    }
    return out;
};
const BASIC = [noTree, fullLine, aroundTent, onlySpot, fillLine, lineCount];
const BASIC_TIER = [1, 1, 1, 2, 2, 3];
export function apply(b, d) {
    const nb = b.slice();
    for (const { i, v } of d.set)
        nb[i] = v;
    return nb;
}
/** Apply basic techniques up to maxTier until stuck. Returns the board and whether it broke. */
function propagate(p, b, ls, maxTier) {
    let cur = b;
    for (;;) {
        if (contradiction(p, cur))
            return { board: cur, broken: true };
        let found = null;
        for (let k = 0; k < BASIC.length; k++) {
            if (BASIC_TIER[k] > maxTier)
                break;
            found = BASIC[k](p, cur, ls)[0] ?? null;
            if (found)
                break;
        }
        if (!found)
            return { board: cur, broken: false };
        cur = apply(cur, found);
    }
}
function whatIf(p, b, ls, innerTier) {
    // Prefer cells next to trees; try tent first (more often breaks quickly).
    for (let i = 0; i < b.length; i++) {
        if (b[i] !== EMPTY)
            continue;
        for (const v of [TENT, GRASS]) {
            const trial = b.slice();
            trial[i] = v;
            if (propagate(p, trial, ls, innerTier).broken) {
                return { technique: 'what-if', tier: innerTier <= 2 ? 4 : 5, set: [{ i, v: v === TENT ? GRASS : TENT }], focus: [i] };
            }
        }
    }
    return null;
}
/** The next deduction a person could make, cheapest first. */
export function nextDeduction(p, b, maxTier = 5, ls = lines(p)) {
    for (let k = 0; k < BASIC.length; k++) {
        if (BASIC_TIER[k] > maxTier)
            return null;
        const d = BASIC[k](p, b, ls)[0];
        if (d)
            return d;
    }
    if (maxTier >= 4) {
        const d = whatIf(p, b, ls, 2);
        if (d)
            return d;
    }
    if (maxTier >= 5)
        return whatIf(p, b, ls, 3);
    return null;
}
export function solve(p, start, maxTier = 5) {
    const ls = lines(p);
    let b = start ? start.slice() : new Uint8Array(p.rows * p.cols);
    if (!start)
        for (const t of p.trees)
            b[t] = TREE;
    const steps = [];
    let hardest = 0;
    for (;;) {
        if (contradiction(p, b))
            return { solved: false, board: b, steps, maxTier: hardest };
        if (!b.includes(EMPTY))
            return { solved: true, board: b, steps, maxTier: hardest };
        const d = nextDeduction(p, b, maxTier, ls);
        if (!d)
            return { solved: false, board: b, steps, maxTier: hardest };
        steps.push(d);
        hardest = Math.max(hardest, d.tier);
        b = apply(b, d);
    }
}
/**
 * Exhaustive check, independent of the grading path: propagate with the basic
 * (sound) techniques, then branch. Counts solutions up to `limit`.
 */
export function countSolutions(p, limit = 2, start) {
    const ls = lines(p);
    let b = start ? start.slice() : new Uint8Array(p.rows * p.cols);
    if (!start)
        for (const t of p.trees)
            b[t] = TREE;
    let count = 0;
    const rec = (board) => {
        if (count >= limit)
            return;
        const { board: nb, broken } = propagate(p, board, ls, 3);
        if (broken)
            return;
        const open = nb.indexOf(EMPTY);
        if (open < 0) {
            count++;
            return;
        }
        for (const v of [TENT, GRASS]) {
            const next = nb.slice();
            next[open] = v;
            rec(next);
            if (count >= limit)
                return;
        }
    };
    rec(b);
    return count;
}
/**
 * Which technique, at the lowest tier, would justify setting cell i to v on
 * board b? Used to credit the player with techniques they actually use.
 */
export function attribute(p, b, i, v) {
    const ls = lines(p);
    for (const f of BASIC) {
        for (const d of f(p, b, ls, true)) {
            if (d.set.some((s) => s.i === i && s.v === v))
                return d.technique;
        }
    }
    if (v === TENT || v === GRASS) {
        const trial = b.slice();
        trial[i] = v === TENT ? GRASS : TENT;
        if (propagate(p, trial, ls, 3).broken)
            return 'what-if';
    }
    return null;
}
