import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { GameHome } from './GameHome';
import { Modal, SettingsModal } from './Settings';
import { useData } from './store';
import { PACK } from './tents/pack';
import { GRADE_NAMES } from '../packs/types';
import { TECHNIQUES } from '../engine/tents/solver';
import { TentsRules } from './tents/Rules';
export const MASTERY = 3;
const BANDS = ['Easy', 'Medium', 'Hard', 'Expert'];
const pine = (x, y, k) => (_jsxs("g", { transform: `translate(${x} ${y}) scale(${k}) translate(-50 -90)`, children: [_jsx("rect", { x: "46", y: "74", width: "8", height: "16", rx: "2", fill: "var(--trunk)" }), _jsx("path", { d: "M50 8 L74 42 L26 42 Z M50 26 L80 62 L20 62 Z M50 44 L86 80 L14 80 Z", fill: "var(--tree)" }), _jsx("path", { d: "M50 8 L74 42 L50 42 Z M50 26 L80 62 L50 62 Z M50 44 L86 80 L50 80 Z", fill: "var(--tree-dark)" })] }));
const tent = (x, y, k) => (_jsxs("g", { transform: `translate(${x} ${y}) scale(${k}) translate(-50 -84)`, children: [_jsx("path", { d: "M32 20 L70 26 L90 84 L54 84 Z", fill: "var(--tent-dark)" }), _jsx("path", { d: "M10 84 L32 20 L54 84 Z", fill: "var(--tent)" }), _jsx("path", { d: "M32 44 L24 84 L40 84 Z", fill: "var(--tent-door)" }), _jsx("path", { d: "M32 20 L70 26", stroke: "var(--tent-rope)", strokeWidth: "2.5", strokeLinecap: "round" })] }));
export const TentsArt = () => (_jsxs("svg", { viewBox: "0 0 366 300", preserveAspectRatio: "xMidYMin slice", "aria-hidden": "true", children: [_jsx("rect", { width: "366", height: "300", fill: "var(--tents-sky)" }), _jsx("circle", { cx: "300", cy: "78", r: "22", fill: "var(--tents-sun)" }), _jsx("path", { d: "M0 128 C70 96 130 106 200 122 S310 94 366 112 V300 H0Z", fill: "var(--tents-hill)" }), _jsx("path", { d: "M0 156 C90 134 170 148 240 154 S330 138 366 146 V300 H0Z", fill: "var(--tents-hill-2)" }), pine(36, 130, 0.46), pine(68, 140, 0.32), pine(326, 134, 0.44), pine(290, 146, 0.3), tent(160, 142, 0.56), pine(218, 140, 0.52)] }));
export function TentsList() {
    const d = useData();
    const [modal, setModal] = useState(null);
    const recs = d.puzzles.tents ?? {};
    const used = d.techniques.tents ?? {};
    const next = PACK.puzzles.find((p) => !recs[p.n]?.solved)?.n ?? 1;
    const solved = PACK.puzzles.filter((p) => recs[p.n]?.solved).length;
    const bands = BANDS.map((name) => PACK.puzzles.filter((p) => GRADE_NAMES[p.grade] === name));
    const nextBand = bands.findIndex((b) => b.some((p) => p.n === next));
    const levels = bands.map((ps, i) => {
        const done = ps.filter((p) => recs[p.n]?.solved).length;
        return {
            name: BANDS[i],
            right: ps.length ? `${done} of ${ps.length}` : 'Coming soon',
            body: (_jsx("div", { className: "gh-tiles", children: ps.map((p) => {
                    const r = recs[p.n];
                    const style = r?.solved
                        ? { background: 'var(--tents)', color: '#fff' }
                        : p.n === next
                            ? { background: 'var(--card)', boxShadow: 'inset 0 0 0 2.5px var(--tents)', fontWeight: 700 }
                            : r?.board
                                ? { background: 'var(--card)', boxShadow: 'inset 0 0 0 1.5px var(--faint)' }
                                : { background: 'var(--card)', color: 'var(--muted)', boxShadow: 'inset 0 0 0 1px var(--line)' };
                    return (_jsxs("a", { href: `#/tents/${p.n}`, "aria-label": `Puzzle ${p.n}, ${p.rows} by ${p.cols}${r?.solved ? ', solved' : ''}`, style: style, children: [p.n, r?.clean && _jsx("span", { style: { width: 4, height: 4, borderRadius: 2, background: '#fff', marginTop: 3, opacity: 0.85 } })] }, p.n));
                }) })),
        };
    });
    return (_jsxs(_Fragment, { children: [_jsx(GameHome, { id: "tents", back: "#/puzzles", hero: {
                    art: _jsx(TentsArt, {}), bg: 'var(--tents-sky)', fade: 'var(--tents-hill-2)', ink: 'var(--ink)', sub: 'var(--tents-ink)',
                    kicker: 'Netherlands · 1989', title: 'Tents',
                    intro: 'Every tree needs one tent beside it, and no two tents may touch, not even at a corner.',
                }, progress: { label: 'Progress', right: `${solved} of ${PACK.puzzles.length}`, parts: bands.map((ps) => ({ total: ps.length, done: ps.filter((p) => recs[p.n]?.solved).length })) }, levels: levels, open: [Math.max(0, nextBand)], accent: "var(--tents)", next: { label: `No. ${next}`, href: `#/tents/${next}` }, onHowTo: () => setModal('how'), onAbout: () => setModal('about'), onSettings: () => setModal('settings') }), modal === 'how' && (_jsxs(Modal, { onClose: () => setModal(null), title: "How to play Tents", children: [_jsx(TentsRules, {}), _jsx("h3", { style: { fontSize: 16, fontWeight: 600, marginTop: 22 }, children: "Techniques" }), _jsxs("p", { className: "muted", style: { fontSize: 14, marginTop: 4 }, children: ["Use a technique ", MASTERY, " times without a hint to master it."] }), _jsx("ol", { style: { listStyle: 'none', padding: 0, margin: '12px 0 0', display: 'flex', flexDirection: 'column', gap: 14 }, children: TECHNIQUES.map((t) => {
                            const n = Math.min(used[t.id] ?? 0, MASTERY);
                            return (_jsxs("li", { style: { display: 'flex', gap: 12 }, children: [_jsx("span", { className: "num", style: { width: 28, height: 28, borderRadius: 14, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600, background: n >= MASTERY ? 'var(--tents)' : 'var(--chip)', color: n >= MASTERY ? '#fff' : 'var(--ink-2)' }, children: t.tier }), _jsxs("div", { children: [_jsxs("div", { style: { fontWeight: 600 }, children: [t.name, " ", _jsxs("span", { className: "muted num", style: { fontWeight: 400, fontSize: 13 }, children: [n, "/", MASTERY] })] }), _jsx("div", { className: "muted", style: { fontSize: 14, marginTop: 2, lineHeight: 1.4 }, children: t.summary })] })] }, t.id));
                        }) })] })), modal === 'about' && (_jsx(Modal, { onClose: () => setModal(null), title: "About Tents", children: _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 12, fontSize: 15, lineHeight: 1.5, color: 'var(--ink-2)' }, children: [_jsx("p", { children: "Tents was invented by L\u00E9on Balmaekers in the Netherlands in 1989 and first appeared in the Dutch puzzle magazine Breinbrekers. It is also known as Tents and Trees." }), _jsx("p", { children: "It is a placement puzzle: every tent belongs to one tree, so the counts on the edges and the no-touching rule have to work together. That pairing is what makes it unusual." }), _jsx("p", { children: "Every puzzle here has exactly one solution, found by reasoning alone. Numbers run from easiest to hardest, and the difficulty comes from the hardest technique a puzzle needs." })] }) })), modal === 'settings' && _jsx(SettingsModal, { game: "tents", onClose: () => setModal(null) })] }));
}
