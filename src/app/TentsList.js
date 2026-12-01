import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { ICONS } from './catalog';
import { Back, Star } from './icons';
import { toggleFavourite, useData } from './store';
import { chapters, PACK } from './tents/pack';
import { GRADE_NAMES } from '../packs/types';
import { TECHNIQUES } from '../engine/tents/solver';
import { Modal } from './Settings';
import { TentsRules } from './tents/Rules';
export const MASTERY = 3;
export function TentsList() {
    const d = useData();
    const [rules, setRules] = useState(false);
    const [techs, setTechs] = useState(false);
    const fav = d.favourites.includes('tents');
    const recs = d.puzzles.tents ?? {};
    const used = d.techniques.tents ?? {};
    const mastered = TECHNIQUES.filter((t) => (used[t.id] ?? 0) >= MASTERY).length;
    const next = PACK.puzzles.find((p) => !recs[p.n]?.solved)?.n ?? 1;
    const nextTech = TECHNIQUES.find((t) => (used[t.id] ?? 0) < MASTERY);
    return (_jsxs("main", { className: "screen", children: [_jsxs("nav", { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, children: [_jsx("a", { className: "round-btn", href: "#/puzzles", "aria-label": "Back to puzzles", children: _jsx(Back, {}) }), _jsxs("div", { style: { display: 'flex', gap: 8 }, children: [_jsx("button", { className: `round-btn${fav ? ' star-on' : ''}`, "aria-pressed": fav, "aria-label": fav ? 'Remove from favourites' : 'Add to favourites', onClick: () => toggleFavourite('tents'), children: _jsx(Star, { filled: fav }) }), _jsx("button", { className: "pill-btn", onClick: () => setRules(true), children: "How to play" })] })] }), _jsxs("header", { style: { display: 'flex', gap: 16, alignItems: 'center' }, children: [_jsx("div", { style: { width: 72, height: 72, borderRadius: 20, background: 'var(--tents-tint)', display: 'flex', alignItems: 'center', justifyContent: 'center' }, children: _jsx(ICONS.TentsIcon, { size: 50 }) }), _jsxs("div", { children: [_jsx("h1", { style: { fontSize: 32, fontWeight: 600, letterSpacing: '-0.02em' }, children: "Tents" }), _jsx("p", { className: "muted", style: { fontSize: 15, marginTop: 2 }, children: "A tent beside every tree. Tents never touch." })] })] }), _jsxs("button", { onClick: () => setTechs(true), style: { background: 'var(--card)', borderRadius: 20, padding: 16, boxShadow: 'var(--shadow)', border: 0, textAlign: 'left' }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }, children: [_jsx("h2", { style: { fontSize: 16, fontWeight: 600 }, children: "Techniques" }), _jsxs("span", { className: "muted", style: { fontSize: 13 }, children: [mastered, " of ", TECHNIQUES.length, " mastered"] })] }), _jsx("div", { style: { display: 'grid', gridTemplateColumns: `repeat(${TECHNIQUES.length}, minmax(0,1fr))`, gap: 6, marginTop: 12 }, children: TECHNIQUES.map((t) => {
                            const n = used[t.id] ?? 0;
                            return _jsx("div", { style: { height: 8, borderRadius: 4, background: n >= MASTERY ? 'var(--tents)' : n > 0 ? 'color-mix(in srgb, var(--tents) 35%, var(--chip))' : 'var(--chip)' } }, t.id);
                        }) }), nextTech && (_jsxs("p", { className: "muted", style: { fontSize: 13, marginTop: 10 }, children: ["Next to learn: ", _jsx("span", { style: { color: 'var(--ink)', fontWeight: 500 }, children: nextTech.name })] }))] }), chapters().map((ch) => (_jsxs("section", { style: { display: 'flex', flexDirection: 'column', gap: 10 }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '0 2px' }, children: [_jsxs("h2", { style: { fontSize: 17, fontWeight: 600 }, children: ["Chapter ", ch.index + 1, " ", _jsxs("span", { className: "muted", style: { fontWeight: 400 }, children: ["\u00B7 ", ch.first, " to ", ch.last] })] }), _jsxs("span", { className: "muted", style: { fontSize: 13 }, children: [[...new Set(ch.grades.map((g) => GRADE_NAMES[g]))].join(' to '), " \u00B7 ", ch.size] })] }), _jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 8 }, children: PACK.puzzles.slice(ch.first - 1, ch.last).map((p) => {
                            const r = recs[p.n];
                            const style = r?.solved
                                ? { background: 'var(--tents)', color: '#fff' }
                                : p.n === next
                                    ? { background: 'var(--card)', boxShadow: 'inset 0 0 0 2px var(--tents)', fontWeight: 700 }
                                    : r?.board
                                        ? { background: 'var(--card)', boxShadow: 'inset 0 0 0 1.5px var(--faint)', color: 'var(--ink)' }
                                        : { background: 'var(--card)', color: 'var(--muted)', boxShadow: 'inset 0 0 0 1px var(--line)' };
                            return (_jsxs("a", { href: `#/tents/${p.n}`, className: "num", "aria-label": `Puzzle ${p.n}${r?.solved ? ', solved' : ''}`, style: { height: 56, borderRadius: 14, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 500, ...style }, children: [p.n, r?.clean && _jsx("span", { style: { width: 4, height: 4, borderRadius: 2, background: '#fff', marginTop: 3, opacity: 0.85 } })] }, p.n));
                        }) })] }, ch.index))), _jsx("p", { className: "muted", style: { fontSize: 13, textAlign: 'center' }, children: "A dot marks a clean solve: no hints, no mistakes." }), rules && _jsx(Modal, { onClose: () => setRules(false), title: "How to play Tents", children: _jsx(TentsRules, {}) }), techs && (_jsxs(Modal, { onClose: () => setTechs(false), title: "Techniques", children: [_jsxs("p", { className: "muted", style: { fontSize: 14 }, children: ["Use a technique ", MASTERY, " times without a hint to master it."] }), _jsx("ol", { style: { listStyle: 'none', padding: 0, margin: '14px 0 0', display: 'flex', flexDirection: 'column', gap: 14 }, children: TECHNIQUES.map((t) => {
                            const n = Math.min(used[t.id] ?? 0, MASTERY);
                            return (_jsxs("li", { style: { display: 'flex', gap: 12 }, children: [_jsx("span", { className: "num", style: { width: 28, height: 28, borderRadius: 14, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600, background: n >= MASTERY ? 'var(--tents)' : 'var(--chip)', color: n >= MASTERY ? '#fff' : 'var(--ink-2)' }, children: t.tier }), _jsxs("div", { children: [_jsxs("div", { style: { fontWeight: 600 }, children: [t.name, " ", _jsxs("span", { className: "muted num", style: { fontWeight: 400, fontSize: 13 }, children: [n, "/", MASTERY] })] }), _jsx("div", { className: "muted", style: { fontSize: 14, marginTop: 2, lineHeight: 1.4 }, children: t.summary })] })] }, t.id));
                        }) })] }))] }));
}
