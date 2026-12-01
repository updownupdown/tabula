import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { around, emptyBoard, EMPTY, GRASS, lines, matchesSolution, TENT, TREE } from '../../engine/tents/model';
import { AUTO, reconcile } from '../../engine/tents/autograss';
import { attribute, nextDeduction, TECHNIQUE_BY_ID } from '../../engine/tents/solver';
import { GRADE_NAMES } from '../../packs/types';
import { Arrow, Back, Bulb, Help, Check, Grass, Redo, Sliders, Tent, Tree, Undo } from '../icons';
import { getData, record, setRecord, update, useData } from '../store';
import { Modal, SettingsModal } from '../Settings';
import { sound, haptic } from '../sound';
import { MASTERY } from '../TentsList';
import { getPuzzle, PACK, solutionBoard, toPuzzle } from './pack';
import { TentsRules } from './Rules';
const encode = (b) => Array.from(b).join('');
const decode = (s) => Uint8Array.from(s, (c) => Number(c));
function fmt(ms) {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function useWidth() {
    const [w, setW] = useState(() => window.innerWidth);
    useEffect(() => {
        const on = () => setW(window.innerWidth);
        window.addEventListener('resize', on);
        return () => window.removeEventListener('resize', on);
    }, []);
    return w;
}
export function TentsGame({ n }) {
    const pp = getPuzzle(n);
    if (!pp) {
        return (_jsxs("main", { className: "screen", children: [_jsx("a", { className: "round-btn", href: "#/tents", "aria-label": "Back", children: _jsx(Back, {}) }), _jsxs("p", { children: ["There is no Tents No. ", n, " yet."] })] }));
    }
    return _jsx(Game, { n: n }, n);
}
function Game({ n }) {
    const pp = getPuzzle(n);
    const p = useMemo(() => toPuzzle(pp), [pp]);
    const ls = useMemo(() => lines(p), [p]);
    const sol = useMemo(() => solutionBoard(pp), [pp]);
    const { settings } = useData();
    const rec0 = useMemo(() => record(getData(), 'tents', n), [n]);
    const [state, setState] = useState(() => {
        const b = rec0.board && !rec0.solved ? decode(rec0.board) : emptyBoard(p);
        const mask = new Uint8Array(b.length);
        if (rec0.board && !rec0.solved)
            for (const i of rec0.auto ?? [])
                if (b[i] === GRASS)
                    mask[i] = AUTO;
        return { b, mask };
    });
    const board = state.b;
    const setBoard = (b) => setState({ b, mask: new Uint8Array(b.length) });
    const [preview, setPreview] = useState(null);
    const [past, setPast] = useState([]);
    const [future, setFuture] = useState([]);
    const [elapsed, setElapsed] = useState(rec0.solved ? 0 : rec0.elapsed);
    const [solved, setSolved] = useState(false);
    const [hint, setHint] = useState(null);
    const [wrong, setWrong] = useState(new Set());
    const [toast, setToast] = useState(null);
    const [rules, setRules] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [newTechs, setNewTechs] = useState([]);
    const [lastSet, setLastSet] = useState(null);
    const hintsRef = useRef(rec0.solved ? 0 : rec0.hints);
    const mistakesRef = useRef(rec0.solved ? 0 : rec0.mistakes);
    const shown = preview ?? board;
    useEffect(() => {
        update((d) => { d.lastPlayed = { type: 'tents', n }; });
    }, [n]);
    // Timer, paused when hidden or solved.
    useEffect(() => {
        if (solved)
            return;
        const id = setInterval(() => {
            if (document.visibilityState === 'visible')
                setElapsed((e) => e + 1000);
        }, 1000);
        return () => clearInterval(id);
    }, [solved]);
    // Save progress.
    useEffect(() => {
        if (solved)
            return;
        const t = setTimeout(() => {
            setRecord('tents', n, (r) => {
                r.board = encode(board);
                r.auto = state.mask.reduce((a, v, i) => (v === AUTO ? (a.push(i), a) : a), []);
                r.elapsed = elapsed;
                r.hints = hintsRef.current;
                r.mistakes = mistakesRef.current;
            });
        }, 300);
        return () => clearTimeout(t);
    }, [board, state.mask, elapsed, n, solved]);
    useEffect(() => {
        if (!toast)
            return;
        const t = setTimeout(() => setToast(null), 2200);
        return () => clearTimeout(t);
    }, [toast]);
    const wrongCells = useCallback((b) => {
        const out = [];
        for (let i = 0; i < b.length; i++) {
            if (b[i] === TENT && sol[i] !== TENT)
                out.push(i);
            else if (b[i] === GRASS && sol[i] === TENT)
                out.push(i);
        }
        return out;
    }, [sol]);
    const finish = useCallback((final) => {
        const done = final.slice();
        for (let i = 0; i < done.length; i++)
            if (done[i] === EMPTY)
                done[i] = GRASS;
        setBoard(done);
        setSolved(true);
        setHint(null);
        sound.solved();
        haptic(20);
        setRecord('tents', n, (r) => {
            r.solved = true;
            r.board = undefined;
            r.auto = undefined;
            r.elapsed = 0;
            r.bestMs = r.bestMs ? Math.min(r.bestMs, elapsed) : elapsed;
            r.clean = (r.clean ?? false) || (hintsRef.current === 0 && mistakesRef.current === 0);
            r.hints = hintsRef.current;
            r.mistakes = mistakesRef.current;
        });
    }, [n, elapsed]);
    const credit = useCallback((prev, changes) => {
        if (wrongCells(prev).length)
            return;
        const fresh = [];
        update((d) => {
            d.techniques.tents ??= {};
            for (const { i, v } of changes.slice(0, 3)) {
                const correct = v === TENT ? sol[i] === TENT : v === GRASS ? sol[i] !== TENT : false;
                if (!correct)
                    continue;
                const id = attribute(p, prev, i, v);
                if (!id)
                    continue;
                const before = d.techniques.tents[id] ?? 0;
                d.techniques.tents[id] = before + 1;
                if (before + 1 === MASTERY)
                    fresh.push(TECHNIQUE_BY_ID[id].name);
            }
        });
        if (fresh.length)
            setNewTechs((t) => [...t, ...fresh]);
    }, [p, sol, wrongCells]);
    const commit = useCallback((prev, next, opts) => {
        const changes = [];
        for (let i = 0; i < next.length; i++)
            if (next[i] !== prev[i])
                changes.push({ i, v: next[i] });
        if (!changes.length)
            return;
        const r = reconcile(p, ls, next, state.mask, changes.map((c) => c.i), settings.autoGrass);
        const final = r.b;
        setPast((h) => [...h.slice(-199), state]);
        setFuture([]);
        setState(r);
        setWrong(new Set());
        if (opts.credit)
            credit(prev, changes);
        if (matchesSolution(final, sol))
            finish(final);
    }, [settings.autoGrass, p, ls, state, credit, sol, finish]);
    // ---- Gestures: tap cycles, drag paints or erases grass ----
    const drag = useRef(null);
    const cellAt = (x, y) => {
        const el = document.elementFromPoint(x, y)?.closest('[data-i]');
        return el ? Number(el.dataset.i) : -1;
    };
    const onDown = (e) => {
        if (solved)
            return;
        const i = cellAt(e.clientX, e.clientY);
        if (i < 0 || board[i] === TREE)
            return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { start: i, mode: board[i] === EMPTY ? 'paint' : board[i] === GRASS ? 'erase' : null, moved: false, base: board, cur: board.slice() };
    };
    const paintCell = (dr, i) => {
        if (dr.mode === 'paint' && dr.cur[i] === EMPTY)
            dr.cur[i] = GRASS;
        else if (dr.mode === 'erase' && dr.cur[i] === GRASS)
            dr.cur[i] = EMPTY;
    };
    const onMove = (e) => {
        const dr = drag.current;
        if (!dr || !dr.mode)
            return;
        const j = cellAt(e.clientX, e.clientY);
        if (j < 0 || (j === dr.start && !dr.moved))
            return;
        if (!dr.moved) {
            dr.moved = true;
            paintCell(dr, dr.start);
        }
        const before = dr.cur[j];
        paintCell(dr, j);
        if (before !== dr.cur[j]) {
            sound.soft();
            setPreview(dr.cur.slice());
        }
    };
    const onUp = () => {
        const dr = drag.current;
        drag.current = null;
        if (!dr)
            return;
        setPreview(null);
        if (dr.moved) {
            commit(dr.base, dr.cur, { credit: true });
            return;
        }
        const i = dr.start;
        const next = board.slice();
        next[i] = board[i] === EMPTY ? TENT : board[i] === TENT ? GRASS : EMPTY;
        if (next[i] === TENT)
            sound.place();
        else
            sound.soft();
        haptic();
        setLastSet(i);
        commit(board, next, { credit: true });
    };
    const undo = () => {
        if (!past.length)
            return;
        setFuture((f) => [state, ...f]);
        setState(past[past.length - 1]);
        setPast((h) => h.slice(0, -1));
        setWrong(new Set());
    };
    const redo = () => {
        if (!future.length)
            return;
        setPast((h) => [...h, state]);
        setState(future[0]);
        setFuture((f) => f.slice(1));
    };
    const check = () => {
        const w = wrongCells(board);
        if (!w.length) {
            setToast('No mistakes so far');
            return;
        }
        mistakesRef.current += w.length;
        setWrong(new Set(w));
        setToast(w.length === 1 ? 'One cell is wrong' : `${w.length} cells are wrong`);
    };
    const openHint = () => {
        const w = wrongCells(board);
        hintsRef.current += 1;
        setRecord('tents', n, (r) => { r.hints = hintsRef.current; });
        if (w.length)
            return setHint({ kind: 'mistake', cells: w, stage: 0 });
        const d = nextDeduction(p, board, 5, ls);
        setHint(d ? { kind: 'step', d, stage: 0 } : { kind: 'none', stage: 0 });
    };
    const applyHint = () => {
        if (!hint)
            return;
        const next = board.slice();
        if (hint.kind === 'mistake')
            for (const i of hint.cells)
                next[i] = EMPTY;
        else if (hint.kind === 'step')
            for (const s of hint.d.set)
                next[s.i] = s.v;
        setHint(null);
        commit(board, next, { credit: false });
    };
    // ---- Layout ----
    const width = useWidth();
    const avail = Math.min(width, 480) - 32 - 22 - 28;
    const cell = Math.max(22, Math.min(44, Math.floor(avail / p.cols)));
    const clueSize = cell >= 34 ? 15 : 13;
    const highlight = new Set();
    const focus = new Set();
    if (hint?.kind === 'mistake')
        hint.cells.forEach((i) => highlight.add(i));
    if (hint?.kind === 'step') {
        hint.d.set.forEach((s) => highlight.add(s.i));
        if (hint.stage >= 1) {
            hint.d.focus.forEach((i) => focus.add(i));
            if (hint.d.line) {
                const l = ls.find((x) => x.kind === hint.d.line.kind && x.index === hint.d.line.index);
                l?.cells.forEach((i) => focus.add(i));
            }
        }
    }
    const lineState = (cells, clue) => {
        const t = cells.filter((i) => shown[i] === TENT).length;
        return t > clue ? 'over' : t === clue && settings.showClueState ? 'done' : '';
    };
    const placed = shown.filter((v) => v === TENT).length;
    // Rule breaks show at once; a legal but wrong placement only shows on Check.
    const touching = new Set();
    for (let i = 0; i < shown.length; i++)
        if (shown[i] === TENT && around(p, i).some((x) => shown[x] === TENT))
            touching.add(i);
    if (solved)
        return _jsx(Solved, { n: n, elapsed: elapsed, board: board, cell: Math.min(cell, 30), newTechs: newTechs });
    return (_jsxs("main", { className: "screen", style: { gap: 14, minHeight: '100dvh' }, children: [_jsxs("nav", { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, children: [_jsx("a", { className: "round-btn", href: "#/tents", "aria-label": "Back to Tents", children: _jsx(Back, {}) }), _jsxs("div", { style: { textAlign: 'center' }, children: [_jsx("div", { className: "muted", style: { fontSize: 13, fontWeight: 500 }, children: "Tents" }), _jsxs("div", { style: { fontSize: 22, fontWeight: 300, marginTop: -2 }, children: ["No. ", _jsx("span", { style: { fontWeight: 600 }, className: "num", children: n })] })] }), _jsx("button", { className: "round-btn", "aria-label": "Settings", onClick: () => setSettingsOpen(true), children: _jsx(Sliders, {}) })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'center', gap: 10, alignItems: 'center' }, children: [_jsx("span", { className: "chip", style: { background: 'var(--tents-tint)', color: 'var(--tents-ink)' }, children: GRADE_NAMES[pp.grade] }), _jsx("span", { className: "num muted", style: { fontSize: 13 }, children: fmt(elapsed) }), _jsx("span", { className: "muted", style: { fontSize: 13 }, children: "\u00B7" }), _jsxs("span", { className: "num muted", style: { fontSize: 13 }, children: [placed, " of ", p.trees.length, " tents"] })] }), _jsx("div", { className: "board-wrap", children: _jsx("div", { className: "board", children: _jsxs("div", { role: "grid", "aria-label": `Tents puzzle ${n}, ${p.rows} by ${p.cols}`, onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp, style: { display: 'grid', gridTemplateColumns: `28px repeat(${p.cols}, ${cell}px)`, gridTemplateRows: `26px repeat(${p.rows}, ${cell}px)`, touchAction: 'none' }, children: [_jsx("div", {}), p.colClues.map((c, k) => (_jsx("div", { className: `clue ${lineState(ls[p.rows + k].cells, c)}`, style: { fontSize: clueSize }, children: c }, `c${k}`))), Array.from({ length: p.rows }, (_, r) => [
                                _jsx("div", { className: `clue ${lineState(ls[r].cells, p.rowClues[r])}`, style: { fontSize: clueSize }, children: p.rowClues[r] }, `r${r}`),
                                ...Array.from({ length: p.cols }, (_, c) => {
                                    const i = r * p.cols + c;
                                    const v = shown[i];
                                    const bg = wrong.has(i) || touching.has(i) ? 'color-mix(in srgb, var(--error) 22%, var(--card))'
                                        : highlight.has(i) ? 'color-mix(in srgb, var(--tents) 20%, var(--card))'
                                            : focus.has(i) ? 'color-mix(in srgb, var(--tents) 9%, var(--card))'
                                                : v === GRASS ? 'var(--tents-grass)' : 'var(--card)';
                                    return (_jsxs("div", { "data-i": i, role: "gridcell", "aria-label": `Row ${r + 1}, column ${c + 1}: ${v === TREE ? 'tree' : v === TENT ? (touching.has(i) ? 'tent, touching another tent' : 'tent') : v === GRASS ? 'grass' : 'empty'}`, className: `cell${highlight.has(i) ? ' hl' : ''}`, style: { background: bg, boxShadow: `inset ${c ? 1 : 0}px ${r ? 1 : 0}px 0 var(--line)`, transition: 'background 160ms' }, children: [v === TREE && _jsx(Tree, { size: cell * 0.72 }), v === TENT && _jsx("span", { className: "pop", style: { display: 'flex' }, children: _jsx(Tent, { size: cell * 0.72 }) }, `t${i}${lastSet === i ? 'x' : ''}`), v === GRASS && _jsx(Grass, { size: Math.max(10, cell * 0.36) })] }, i));
                                }),
                            ])] }) }) }), toast && (_jsx("div", { role: "status", style: { position: 'fixed', left: '50%', bottom: 'calc(110px + env(safe-area-inset-bottom))', transform: 'translateX(-50%)', background: 'var(--hero)', color: 'var(--hero-ink)', padding: '10px 16px', borderRadius: 14, fontSize: 14, fontWeight: 500, zIndex: 30, animation: 'rise 200ms ease' }, children: toast })), !hint && (_jsxs(_Fragment, { children: [_jsx("p", { className: "muted", style: { textAlign: 'center', fontSize: 13 }, children: "Tap for a tent, tap again for grass. Drag to paint grass." }), _jsxs("div", { className: "toolbar", children: [_jsxs("button", { className: "tool", onClick: undo, disabled: !past.length, children: [_jsx(Undo, {}), "Undo"] }), _jsxs("button", { className: "tool", onClick: redo, disabled: !future.length, children: [_jsx(Redo, {}), "Redo"] }), _jsxs("button", { className: "tool", onClick: openHint, children: [_jsx(Bulb, {}), "Hint"] }), _jsxs("button", { className: "tool", onClick: check, children: [_jsx(Check, {}), "Check"] }), _jsxs("button", { className: "tool", onClick: () => setRules(true), children: [_jsx(Help, {}), "Rules"] })] })] })), hint && _jsx(HintPanel, { hint: hint, setStage: (s) => setHint({ ...hint, stage: s }), onApply: applyHint, onClose: () => setHint(null) }), rules && _jsx(Modal, { onClose: () => setRules(false), title: "How to play Tents", children: _jsx(TentsRules, {}) }), settingsOpen && _jsx(SettingsModal, { game: "tents", onClose: () => setSettingsOpen(false) })] }));
}
function HintPanel({ hint, setStage, onApply, onClose }) {
    let title = '', body = '', tag = '';
    if (hint.kind === 'mistake') {
        title = 'Something is off';
        body = hint.stage === 0
            ? 'Before the next step: the highlighted cells don\'t match the solution.'
            : 'Clearing them gets you back on track. Everything else you have placed is right.';
    }
    else if (hint.kind === 'step') {
        const t = TECHNIQUE_BY_ID[hint.d.technique];
        title = t.name;
        tag = `Technique ${['no-tree', 'full-line', 'around-tent', 'only-spot', 'fill-line', 'line-count', 'what-if'].indexOf(t.id) + 1} of 7`;
        body = hint.stage === 0 ? 'Look at the highlighted cells. There is something you can be sure of here.' : t.summary;
    }
    else {
        title = 'Nothing to add';
        body = 'Every cell is already decided. Check your tents against the numbers.';
    }
    return (_jsxs("section", { "aria-label": "Hint", style: { background: 'var(--card)', borderRadius: 28, padding: '16px 20px 18px', boxShadow: '0 -8px 40px -12px rgba(29,27,23,.35)', animation: 'rise 220ms cubic-bezier(.2,.9,.25,1)' }, children: [hint.kind !== 'none' && (_jsxs("div", { className: "seg", children: [_jsx("button", { "aria-pressed": hint.stage === 0, onClick: () => setStage(0), children: "1 \u00B7 Where" }), _jsx("button", { "aria-pressed": hint.stage === 1, onClick: () => setStage(1), children: "2 \u00B7 Why" }), _jsx("button", { "aria-pressed": false, onClick: onApply, children: "3 \u00B7 Answer" })] })), _jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }, children: [_jsx("h2", { style: { fontSize: 21, fontWeight: 600, letterSpacing: '-0.01em' }, children: title }), tag && _jsx("span", { className: "chip", style: { background: 'var(--tents-tint)', color: 'var(--tents-ink)' }, children: tag })] }), _jsx("p", { style: { marginTop: 8, fontSize: 15, lineHeight: 1.45, color: 'var(--ink-2)' }, children: body }), _jsxs("div", { style: { display: 'flex', gap: 10, marginTop: 14 }, children: [_jsx("button", { className: "big-btn", style: { background: 'var(--sunk)', fontWeight: 500 }, onClick: onApply, disabled: hint.kind === 'none', children: "Show answer" }), _jsx("button", { className: "big-btn", style: { background: 'var(--tents)', color: '#fff' }, onClick: onClose, children: "Got it" })] })] }));
}
function Solved({ n, elapsed, board, cell, newTechs }) {
    const pp = getPuzzle(n);
    const r = record(getData(), 'tents', n);
    const next = n < PACK.puzzles.length ? n + 1 : null;
    const used = getData().techniques.tents ?? {};
    const masteredCount = Object.values(used).filter((v) => v >= MASTERY).length;
    return (_jsx("main", { className: "screen", style: { background: 'var(--tents-tint)', maxWidth: 'none', alignItems: 'center' }, children: _jsxs("div", { style: { width: '100%', maxWidth: 448, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, flex: 1 }, children: [_jsx("div", { className: "board", style: { padding: 10, marginTop: 12, animation: 'pop 380ms cubic-bezier(.3,1.4,.5,1)' }, children: _jsx("div", { style: { display: 'grid', gridTemplateColumns: `repeat(${pp.cols}, ${cell}px)` }, children: Array.from(board, (v, i) => (_jsxs("div", { className: "cell", style: { width: cell, height: cell, background: v === GRASS ? 'var(--tents-grass)' : 'var(--card)', boxShadow: `inset ${i % pp.cols ? 1 : 0}px ${i >= pp.cols ? 1 : 0}px 0 var(--line)` }, children: [v === TREE && _jsx(Tree, { size: cell * 0.72 }), v === TENT && _jsx(Tent, { size: cell * 0.72 })] }, i))) }) }), _jsxs("div", { style: { textAlign: 'center' }, children: [_jsxs("div", { style: { fontSize: 15, color: 'var(--tents-ink)', fontWeight: 500 }, children: ["Tents \u00B7 No. ", n] }), _jsx("h1", { style: { fontSize: 40, fontWeight: 600, letterSpacing: '-0.02em' }, children: "Solved" })] }), _jsxs("section", { style: { marginTop: 'auto', width: '100%', background: 'var(--card)', borderRadius: 28, padding: 18, display: 'flex', flexDirection: 'column', gap: 14, boxShadow: 'var(--shadow)' }, children: [_jsx("div", { style: { display: 'flex', gap: 8 }, children: [[fmt(elapsed), 'Time'], [String(r.hints), 'Hints'], [String(r.mistakes), 'Mistakes']].map(([v, l]) => (_jsxs("div", { style: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '12px 0', borderRadius: 16, background: 'var(--sunk)' }, children: [_jsx("span", { className: "num", style: { fontSize: 22, fontWeight: 600 }, children: v }), _jsx("span", { className: "muted", style: { fontSize: 12 }, children: l })] }, l))) }), (newTechs.length > 0 || (r.hints === 0 && r.mistakes === 0)) && (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 16, background: 'var(--tents-tint)' }, children: [_jsxs("svg", { width: "34", height: "34", viewBox: "0 0 34 34", "aria-hidden": "true", children: [_jsx("circle", { cx: "17", cy: "17", r: "16", fill: "var(--tents)" }), _jsx("path", { d: "M10 17.5l4.5 4.5L24 12.5", fill: "none", stroke: "#fff", strokeWidth: "2.6", strokeLinecap: "round", strokeLinejoin: "round" })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 15, fontWeight: 600 }, children: newTechs.length ? `Mastered: ${newTechs.join(', ')}` : 'Clean solve' }), _jsx("div", { style: { fontSize: 13, color: 'var(--tents-ink)' }, children: newTechs.length ? `${masteredCount} of 7 Tents techniques mastered` : 'No hints, no mistakes' })] })] })), _jsxs("div", { style: { display: 'flex', gap: 10 }, children: [_jsx("a", { href: "#/tents", className: "big-btn", style: { background: 'var(--sunk)', fontWeight: 500 }, children: "All puzzles" }), next && _jsxs("a", { href: `#/tents/${next}`, className: "big-btn", style: { background: 'var(--tents)', color: '#fff', flex: 1.4 }, children: ["Next: No. ", next, " ", _jsx(Arrow, {})] })] })] })] }) }));
}
