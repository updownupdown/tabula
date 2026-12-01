import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { byId, CATALOG, GAME_FAMILIES, PUZZLE_FAMILIES } from './catalog';
import { GridIcon, HomeIcon, Sliders, Star, StonesIcon } from './icons';
import { record, useData } from './store';
import { PACK } from './tents/pack';
import { GRADE_NAMES } from '../packs/types';
import { SettingsModal } from './Settings';
import { TentsMini } from './tents/TentsMini';
const TABS = [
    { id: 'today', label: 'Today', icon: _jsx(HomeIcon, {}) },
    { id: 'puzzles', label: 'Puzzles', icon: _jsx(GridIcon, {}) },
    { id: 'games', label: 'Games', icon: _jsx(StonesIcon, {}) },
];
function nextUnsolved(d, type) {
    const recs = d.puzzles[type] ?? {};
    for (const p of PACK.puzzles)
        if (!recs[p.n]?.solved)
            return p.n;
    return PACK.puzzles.length;
}
/** Same puzzle for everyone on a given local date. Drawn from the middle of the list. */
export function dailyPuzzle(date = new Date()) {
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
    const h = Math.imul(day ^ 0x9e3779b9, 2654435761) >>> 0;
    return { type: 'tents', n: 26 + (h % 125) };
}
function fmtTime(ms) {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function PuzzleCard({ type, n, label }) {
    const d = useData();
    const c = byId(type);
    const pp = PACK.puzzles[n - 1];
    const r = record(d, type, n);
    const status = r.solved ? 'Solved' : r.elapsed > 0 ? `${fmtTime(r.elapsed)} so far` : `${pp.rows}×${pp.cols}`;
    return (_jsxs("a", { href: `#/${type}/${n}`, style: { display: 'flex', alignItems: 'center', gap: 16, borderRadius: 24, background: c.tint, padding: '16px 16px 16px 20px', boxShadow: 'var(--shadow)' }, children: [_jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [_jsx("div", { style: { fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', color: c.inkColor, fontWeight: 600 }, children: label }), _jsxs("div", { style: { display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 6 }, children: [_jsx("span", { style: { fontSize: 24, fontWeight: 600 }, children: c.name }), _jsxs("span", { className: "num", style: { fontSize: 24, fontWeight: 300 }, children: ["No. ", n] })] }), _jsxs("div", { style: { display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }, children: [_jsx("span", { className: "chip", style: { background: c.color, color: '#fff' }, children: GRADE_NAMES[pp.grade] }), _jsx("span", { className: "num", style: { fontSize: 13, color: c.inkColor }, children: status })] })] }), _jsx(TentsMini, { n: n, size: 88, board: r.solved ? undefined : r.board, solved: r.solved })] }));
}
function EntryRow({ c, d }) {
    const fav = d.favourites.includes(c.id);
    const solved = c.ready && c.id === 'tents' ? Object.values(d.puzzles[c.id] ?? {}).filter((r) => r.solved).length : 0;
    const total = c.ready && c.id === 'tents' ? PACK.puzzles.length : 0;
    const next = c.ready && c.id === 'tents' ? nextUnsolved(d, c.id) : 0;
    const Row = c.ready ? 'a' : 'div';
    return (_jsxs(Row, { className: "row", href: c.ready ? `#/${c.id}` : undefined, "aria-disabled": !c.ready, children: [_jsx("div", { className: "tile", style: { background: c.tint }, children: c.icon }), _jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [_jsxs("div", { className: "name", style: { display: 'flex', alignItems: 'center', gap: 6 }, children: [c.name, fav && _jsx("span", { className: "star-on", "aria-label": "Favourite", children: _jsx(Star, { filled: true, size: 15 }) })] }), _jsx("div", { className: "sub", children: c.ready ? `Next: No. ${next} · ${GRADE_NAMES[PACK.puzzles[next - 1].grade]}` : 'Coming soon' })] }), c.ready && total > 0 && (_jsxs("div", { className: "num muted", style: { fontSize: 13, textAlign: 'right' }, children: [solved, " / ", total, _jsx("div", { className: "bar", children: _jsx("div", { style: { width: `${(solved / total) * 100}%`, background: c.color } }) })] }))] }));
}
function Listing({ kind, families }) {
    const d = useData();
    const all = CATALOG.filter((c) => c.kind === kind);
    const favs = all.filter((c) => d.favourites.includes(c.id));
    const rest = all.filter((c) => !d.favourites.includes(c.id));
    const groups = families.map((f) => ({ f, items: rest.filter((c) => c.family === f) })).filter((g) => g.items.length);
    return (_jsxs(_Fragment, { children: [favs.length > 0 && (_jsxs("section", { className: "group", children: [_jsx("h2", { className: "group-title", children: "Favourites" }), favs.map((c) => _jsx(EntryRow, { c: c, d: d }, c.id))] })), groups.map((g) => (_jsxs("section", { className: "group", children: [_jsx("h2", { className: "group-title", children: g.f }), g.items.map((c) => _jsx(EntryRow, { c: c, d: d }, c.id))] }, g.f)))] }));
}
function Header({ title, onSettings }) {
    return (_jsxs("header", { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10 }, children: [title === 'Tabula' && _jsx("img", { src: `${import.meta.env.BASE_URL}icon.svg`, width: 32, height: 32, alt: "", style: { borderRadius: 8 } }), _jsx("h1", { style: { fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em' }, children: title })] }), _jsx("button", { className: "round-btn", "aria-label": "Settings", onClick: onSettings, children: _jsx(Sliders, {}) })] }));
}
function Today({ onSettings }) {
    const d = useData();
    const daily = dailyPuzzle();
    const last = d.lastPlayed;
    const lastRec = last ? record(d, last.type, last.n) : undefined;
    const inProgress = last && lastRec && !lastRec.solved && lastRec.board && !(last.type === daily.type && last.n === daily.n) ? last : null;
    const upNext = { type: 'tents', n: nextUnsolved(d, 'tents') };
    const favs = CATALOG.filter((c) => d.favourites.includes(c.id));
    return (_jsxs("main", { className: "screen", children: [_jsx(Header, { title: "Tabula", onSettings: onSettings }), _jsx(PuzzleCard, { type: daily.type, n: daily.n, label: "Puzzle of the day" }), inProgress
                ? _jsx(PuzzleCard, { type: inProgress.type, n: inProgress.n, label: "Continue" })
                : upNext.n !== daily.n && _jsx(PuzzleCard, { type: upNext.type, n: upNext.n, label: "Up next" }), _jsxs("section", { className: "group", children: [_jsx("h2", { className: "group-title", children: "Favourites" }), favs.length
                        ? favs.map((c) => _jsx(EntryRow, { c: c, d: d }, c.id))
                        : _jsx("p", { className: "muted", style: { fontSize: 14, padding: '4px 4px 0', lineHeight: 1.45 }, children: "Tap the star on any puzzle or game to keep it here and at the top of its list." })] })] }));
}
export function Home({ tab }) {
    const [settings, setSettings] = useState(false);
    const pager = useRef(null);
    const first = useRef(true);
    const idx = TABS.findIndex((t) => t.id === tab);
    // Keep the pager on the routed tab.
    useEffect(() => {
        const el = pager.current;
        if (!el)
            return;
        const left = idx * el.clientWidth;
        if (Math.abs(el.scrollLeft - left) > 4)
            el.scrollTo({ left, behavior: first.current ? 'instant' : 'smooth' });
        first.current = false;
    }, [idx]);
    // A swipe updates the route once it settles.
    useEffect(() => {
        const el = pager.current;
        if (!el)
            return;
        let t;
        const onScroll = () => {
            clearTimeout(t);
            t = setTimeout(() => {
                const i = Math.round(el.scrollLeft / el.clientWidth);
                const id = TABS[i]?.id;
                if (id && id !== tab)
                    location.replace(id === 'today' ? '#/' : `#/${id}`);
            }, 120);
        };
        el.addEventListener('scroll', onScroll, { passive: true });
        return () => { el.removeEventListener('scroll', onScroll); clearTimeout(t); };
    }, [tab]);
    const open = () => setSettings(true);
    return (_jsxs(_Fragment, { children: [_jsxs("div", { className: "pager", ref: pager, children: [_jsx("div", { className: "page", children: _jsx(Today, { onSettings: open }) }), _jsx("div", { className: "page", children: _jsxs("main", { className: "screen", children: [_jsx(Header, { title: "Puzzles", onSettings: open }), _jsx(Listing, { kind: "puzzle", families: PUZZLE_FAMILIES })] }) }), _jsx("div", { className: "page", children: _jsxs("main", { className: "screen", children: [_jsx(Header, { title: "Games", onSettings: open }), _jsx(Listing, { kind: "game", families: GAME_FAMILIES })] }) })] }), _jsx("nav", { className: "tabbar", role: "tablist", "aria-label": "Sections", children: TABS.map((t) => (_jsxs("button", { role: "tab", "aria-selected": t.id === tab, onClick: () => location.replace(t.id === 'today' ? '#/' : `#/${t.id}`), children: [t.icon, t.label] }, t.id))) }), settings && _jsx(SettingsModal, { onClose: () => setSettings(false) })] }));
}
