import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { Back, Book, Chevron, Info, Play, Sliders, Star } from './icons';
import { toggleFavourite, useData } from './store';
export const LEVEL_COLOURS = ['var(--lv-0)', 'var(--lv-1)', 'var(--lv-2)', 'var(--lv-3)'];
export function GameHome(p) {
    const d = useData();
    const fav = d.favourites.includes(p.id);
    const [open, setOpen] = useState(() => new Set(p.open));
    const toggle = (i) => setOpen((s) => {
        const n = new Set(s);
        if (n.has(i))
            n.delete(i);
        else
            n.add(i);
        return n;
    });
    const h = p.hero;
    return (_jsxs(_Fragment, { children: [_jsxs("section", { className: "gh-hero", style: { background: h.bg, color: h.ink, maxWidth: 456, marginInline: 'max(12px, calc(50% - 228px))' }, children: [h.art, _jsx("div", { className: "fade", style: { background: `linear-gradient(180deg, transparent 34%, ${h.fade} 64%)` } }), _jsxs("div", { className: "icons", children: [_jsx("a", { className: "round-btn", href: p.back, "aria-label": "Back", children: _jsx(Back, {}) }), _jsxs("div", { style: { display: 'flex', gap: 8 }, children: [_jsx("button", { className: `round-btn${fav ? ' star-on' : ''}`, "aria-pressed": fav, "aria-label": fav ? 'Remove from favourites' : 'Add to favourites', onClick: () => toggleFavourite(p.id), children: _jsx(Star, { filled: fav }) }), _jsx("button", { className: "round-btn", "aria-label": "About", onClick: p.onAbout, children: _jsx(Info, {}) }), p.onSettings && _jsx("button", { className: "round-btn", "aria-label": `${h.title} settings`, onClick: p.onSettings, children: _jsx(Sliders, {}) })] })] }), _jsxs("div", { className: "text", children: [_jsx("div", { className: "kicker", style: { color: h.sub }, children: h.kicker }), _jsx("h1", { children: h.title }), _jsx("p", { style: { color: h.sub }, children: h.intro })] })] }), _jsxs("main", { className: "gh-body", children: [_jsxs("section", { className: "gh-progress", "aria-label": p.progress.label, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }, children: [_jsx("span", { style: { fontSize: 15, fontWeight: 600 }, children: p.progress.label }), _jsx("span", { className: "num muted", style: { fontSize: 14 }, children: p.progress.right })] }), _jsx("div", { className: "segs", children: p.progress.parts.map((x, i) => (_jsx("div", { style: { flex: x.total, background: `color-mix(in srgb, ${LEVEL_COLOURS[i]} 18%, var(--chip))` }, children: _jsx("div", { style: { width: `${(100 * x.done) / Math.max(1, x.total)}%`, background: LEVEL_COLOURS[i] } }) }, i))) })] }), p.levels.map((lv, i) => {
                        const isOpen = open.has(i);
                        return (_jsxs("section", { className: "gh-level", children: [_jsxs("button", { "aria-expanded": isOpen, onClick: () => toggle(i), children: [_jsx("span", { className: "lv-name", style: { color: LEVEL_COLOURS[i] }, children: lv.name }), _jsx("span", { className: "lv-right", children: lv.right }), _jsx("span", { className: "muted", style: { display: 'flex' }, children: _jsx(Chevron, { open: isOpen }) })] }), isOpen && _jsx("div", { className: "lv-body", children: lv.body })] }, lv.name));
                    })] }), _jsx("div", { className: "gh-float", children: _jsxs("div", { children: [_jsxs("button", { className: "how", onClick: p.onHowTo, children: [_jsx(Book, {}), "How to play"] }), _jsxs("a", { className: "next", href: p.next.href, style: { background: p.accent }, children: [_jsxs("span", { className: "lines", children: [_jsx("span", { style: { opacity: 0.85 }, children: "Next" }), _jsx("span", { style: { fontWeight: 600 }, children: p.next.label })] }), _jsx("span", { className: "play", children: _jsx(Play, {}) })] })] }) })] }));
}
