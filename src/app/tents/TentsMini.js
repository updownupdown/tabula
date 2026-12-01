import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { GRASS, TENT } from '../../engine/tents/model';
import { getPuzzle, solutionBoard } from './pack';
/** A small picture of a Tents puzzle: the trees, plus progress if there is any. */
export function TentsMini({ n, size, board, solved }) {
    const pp = getPuzzle(n);
    if (!pp)
        return null;
    const cells = solved ? Array.from(solutionBoard(pp)) : board ? Array.from(board, Number) : [];
    const trees = new Set(pp.trees);
    const k = Math.max(pp.rows, pp.cols);
    const c = 100 / k;
    return (_jsxs("svg", { width: size, height: size, viewBox: "-4 -4 108 108", "aria-hidden": "true", style: { flexShrink: 0 }, children: [_jsx("rect", { x: "-4", y: "-4", width: "108", height: "108", rx: "16", fill: "var(--card)" }), Array.from({ length: pp.rows * pp.cols }, (_, i) => {
                const x = (i % pp.cols) * c, y = Math.floor(i / pp.cols) * c;
                if (trees.has(i))
                    return _jsx("circle", { cx: x + c / 2, cy: y + c / 2, r: c * 0.36, fill: "var(--tree)" }, i);
                if (cells[i] === TENT)
                    return _jsx("path", { d: `M${x + c * 0.15} ${y + c * 0.85} L${x + c / 2} ${y + c * 0.18} L${x + c * 0.85} ${y + c * 0.85} Z`, fill: "var(--tent)" }, i);
                if (cells[i] === GRASS)
                    return _jsx("rect", { x: x + 1, y: y + 1, width: c - 2, height: c - 2, rx: c * 0.2, fill: "var(--tents-grass)" }, i);
                return _jsx("circle", { cx: x + c / 2, cy: y + c / 2, r: 0.9, fill: "var(--faint)" }, i);
            })] }));
}
