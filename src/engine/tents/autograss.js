import { around, EMPTY, GRASS, TENT } from './model';
/** Per-cell auto-grass state. */
export const MANUAL = 0;
/** Grass the game filled in; it goes away again once nothing justifies it. */
export const AUTO = 1;
/** The player cleared auto grass here; leave it alone while it stays justified. */
export const HELD = 2;
/** Cells that auto-grass may fill: around a tent, or in a line that already has all its tents. */
export function justified(p, b, ls) {
    const j = new Set();
    for (let i = 0; i < b.length; i++)
        if (b[i] === TENT)
            for (const x of around(p, i))
                j.add(x);
    for (const l of ls) {
        let t = 0;
        for (const i of l.cells)
            if (b[i] === TENT)
                t++;
        if (t > 0 && t === l.clue)
            for (const i of l.cells)
                j.add(i);
    }
    return j;
}
/**
 * Bring auto-grass in line with the board after the player changed `changed`.
 * Cells the player touched become theirs. Auto grass that is no longer
 * justified is withdrawn, and justified empty cells are filled.
 */
export function reconcile(p, ls, b, mask, changed, on) {
    const nb = b.slice();
    const nm = mask.slice();
    for (const i of changed)
        nm[i] = mask[i] === AUTO && nb[i] === EMPTY ? HELD : MANUAL;
    if (!on) {
        for (let i = 0; i < nm.length; i++)
            if (nm[i] === AUTO && nb[i] !== GRASS)
                nm[i] = MANUAL;
        return { b: nb, mask: nm };
    }
    const j = justified(p, nb, ls);
    for (let i = 0; i < nb.length; i++) {
        if (j.has(i)) {
            if (nb[i] === EMPTY && nm[i] !== HELD) {
                nb[i] = GRASS;
                nm[i] = AUTO;
            }
        }
        else if (nm[i] === AUTO) {
            if (nb[i] === GRASS)
                nb[i] = EMPTY;
            nm[i] = MANUAL;
        }
        else if (nm[i] === HELD)
            nm[i] = MANUAL;
    }
    return { b: nb, mask: nm };
}
