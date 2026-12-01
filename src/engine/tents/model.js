/**
 * Tents rules model, shared by the solver, the generator and the UI.
 *
 * Rules: every tree has exactly one tent orthogonally next to it (one-to-one),
 * tents never touch each other (not even diagonally), and the number of tents
 * in each row and column matches its clue.
 */
export const EMPTY = 0;
export const TENT = 1;
export const GRASS = 2;
export const TREE = 3;
export function emptyBoard(p) {
    const b = new Uint8Array(p.rows * p.cols);
    for (const t of p.trees)
        b[t] = TREE;
    return b;
}
export function orth(p, i) {
    const r = Math.floor(i / p.cols), c = i % p.cols;
    const out = [];
    if (r > 0)
        out.push(i - p.cols);
    if (r < p.rows - 1)
        out.push(i + p.cols);
    if (c > 0)
        out.push(i - 1);
    if (c < p.cols - 1)
        out.push(i + 1);
    return out;
}
export function around(p, i) {
    const r = Math.floor(i / p.cols), c = i % p.cols;
    const out = [];
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (!dr && !dc)
                continue;
            const rr = r + dr, cc = c + dc;
            if (rr >= 0 && rr < p.rows && cc >= 0 && cc < p.cols)
                out.push(rr * p.cols + cc);
        }
    }
    return out;
}
export function lines(p) {
    const out = [];
    for (let r = 0; r < p.rows; r++) {
        const cells = [];
        for (let c = 0; c < p.cols; c++)
            cells.push(r * p.cols + c);
        out.push({ kind: 'row', index: r, cells, clue: p.rowClues[r] });
    }
    for (let c = 0; c < p.cols; c++) {
        const cells = [];
        for (let r = 0; r < p.rows; r++)
            cells.push(r * p.cols + c);
        out.push({ kind: 'col', index: c, cells, clue: p.colClues[c] });
    }
    return out;
}
/**
 * Can every tree be matched to its own adjacent tent-or-empty cell, and every
 * tent to its own adjacent tree? (Both matchings existing implies one that
 * covers both sides.)
 */
function matchingOk(p, b) {
    const cand = (i) => b[i] === TENT || b[i] === EMPTY;
    // trees -> candidate cells
    const owner = new Map();
    const tryTree = (t, seen) => {
        for (const n of orth(p, t)) {
            if (!cand(n) || seen.has(n))
                continue;
            seen.add(n);
            const o = owner.get(n);
            if (o === undefined || tryTree(o, seen)) {
                owner.set(n, t);
                return true;
            }
        }
        return false;
    };
    for (const t of p.trees)
        if (!tryTree(t, new Set()))
            return false;
    // tents -> trees
    const treeOwner = new Map();
    const tryTent = (x, seen) => {
        for (const n of orth(p, x)) {
            if (b[n] !== TREE || seen.has(n))
                continue;
            seen.add(n);
            const o = treeOwner.get(n);
            if (o === undefined || tryTent(o, seen)) {
                treeOwner.set(n, x);
                return true;
            }
        }
        return false;
    };
    for (let i = 0; i < b.length; i++)
        if (b[i] === TENT && !tryTent(i, new Set()))
            return false;
    return true;
}
/** True if the board already breaks a rule or can no longer be completed. */
export function contradiction(p, b) {
    let tents = 0, open = 0;
    for (let i = 0; i < b.length; i++) {
        if (b[i] === TENT) {
            tents++;
            for (const n of around(p, i))
                if (b[n] === TENT)
                    return true;
            if (!orth(p, i).some((n) => b[n] === TREE))
                return true;
        }
        else if (b[i] === EMPTY)
            open++;
    }
    if (tents > p.trees.length || tents + open < p.trees.length)
        return true;
    for (const line of lines(p)) {
        let t = 0, e = 0;
        for (const i of line.cells) {
            if (b[i] === TENT)
                t++;
            else if (b[i] === EMPTY)
                e++;
        }
        if (t > line.clue || t + e < line.clue)
            return true;
    }
    return !matchingOk(p, b);
}
export function isComplete(p, b) {
    for (let i = 0; i < b.length; i++)
        if (b[i] === EMPTY)
            return false;
    return !contradiction(p, b);
}
/** Tents placed match the solution's tents exactly (grass marks optional). */
export function matchesSolution(b, solution) {
    for (let i = 0; i < b.length; i++) {
        if ((b[i] === TENT) !== (solution[i] === TENT))
            return false;
    }
    return true;
}
