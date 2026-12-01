import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { byId, CATALOG, eraOf, ERAS, GAME_FAMILIES, PUZZLE_FAMILIES, REGIONS } from './catalog';
import { GridIcon, HomeIcon, Play, Sliders, Star, StonesIcon } from './icons';
import { record, update, useData } from './store';
import { PACK } from './tents/pack';
import { GRADE_NAMES } from '../packs/types';
import { SettingsModal } from './Settings';
import { TentsArt } from './TentsList';
const TABS = [
    { id: 'today', label: 'Home', icon: _jsx(HomeIcon, {}) },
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
/** Same puzzle for everyone on a given local date. Drawn from Medium and Hard. */
export function dailyPuzzle(date = new Date()) {
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
    const h = Math.imul(day ^ 0x9e3779b9, 2654435761) >>> 0;
    return { type: 'tents', n: 52 + (h % 149) };
}
function fmtTime(ms) {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
/** The puzzle of the day, drawn in its puzzle's scenery. Name and number sit on separate lines so long names fit. */
function DailyCard() {
    const d = useData();
    const { type, n } = dailyPuzzle();
    const pp = PACK.puzzles[n - 1];
    const r = record(d, type, n);
    const status = r.solved ? 'Solved' : r.elapsed > 0 ? `${fmtTime(r.elapsed)} so far` : `${pp.rows}×${pp.cols}`;
    return (_jsxs("a", { href: `#/${type}/${n}`, className: "daily", children: [_jsx(TentsArt, {}), _jsx("div", { className: "fade" }), _jsxs("div", { className: "text", children: [_jsxs("div", { children: [_jsx("div", { className: "kicker", children: "Puzzle of the day" }), _jsx("div", { className: "title", children: byId(type).name }), _jsxs("div", { className: "meta num", children: ["No. ", n, " \u00B7 ", GRADE_NAMES[pp.grade], " \u00B7 ", status] })] }), _jsx("span", { className: "go", "aria-hidden": "true", children: _jsx(Play, {}) })] })] }));
}
function MiniCard({ label, c, title, sub, href }) {
    return (_jsxs("a", { href: href, className: "mini-card", style: { background: c.tint }, children: [_jsx("div", { className: "kicker", style: { color: c.inkColor }, children: label }), _jsx("div", { className: "title", children: title }), _jsx("div", { className: "sub num", children: sub })] }));
}
function EntryRow({ c, d, detail }) {
    const fav = d.favourites.includes(c.id);
    const isTents = c.ready && c.id === 'tents';
    const solved = isTents ? Object.values(d.puzzles[c.id] ?? {}).filter((r) => r.solved).length : 0;
    const total = isTents ? PACK.puzzles.length : 0;
    const next = isTents ? nextUnsolved(d, c.id) : 0;
    const Row = c.ready ? 'a' : 'div';
    const sub = c.ready ? `Next: No. ${next} · ${GRADE_NAMES[PACK.puzzles[next - 1].grade]}` : detail ? `${detail} · Coming soon` : 'Coming soon';
    return (_jsxs(Row, { className: "row", href: c.ready ? `#/${c.id}` : undefined, "aria-disabled": !c.ready, children: [_jsx("div", { className: "tile", style: { background: c.tint }, children: c.icon }), _jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [_jsxs("div", { className: "name", style: { display: 'flex', alignItems: 'center', gap: 6 }, children: [c.name, fav && _jsx("span", { className: "star-on", "aria-label": "Favourite", children: _jsx(Star, { filled: true, size: 15 }) })] }), _jsx("div", { className: "sub", children: c.ready && detail ? `${detail} · ${sub}` : sub })] }), total > 0 && (_jsxs("div", { className: "num muted", style: { fontSize: 13, textAlign: 'right' }, children: [solved, " / ", total, _jsx("div", { className: "bar", children: _jsx("div", { style: { width: `${(solved / total) * 100}%`, background: c.color } }) })] }))] }));
}
const AZ = { id: 'az', label: 'A to Z', group: (c) => c.name[0].toUpperCase(), order: [], sort: (a, b) => a.name.localeCompare(b.name) };
const REGION = { id: 'region', label: 'Region', group: (c) => c.origin.region, order: REGIONS, detail: (c) => c.origin.place };
const ERA = { id: 'era', label: 'Era', group: (c) => eraOf(c.origin.year), order: ERAS.map((e) => e.name), detail: (c) => c.origin.place, sort: (a, b) => a.origin.year - b.origin.year };
const GROUPINGS = {
    puzzle: [{ id: 'type', label: 'Type', group: (c) => c.family, order: PUZZLE_FAMILIES }, REGION, ERA, AZ],
    game: [{ id: 'type', label: 'Type', group: (c) => c.family, order: GAME_FAMILIES }, REGION, ERA, AZ],
};
function Listing({ kind }) {
    const d = useData();
    const options = GROUPINGS[kind];
    const g = options.find((o) => o.id === d.listSort?.[kind]) ?? options[0];
    const all = CATALOG.filter((c) => c.kind === kind);
    const favs = all.filter((c) => d.favourites.includes(c.id));
    const rest = all.filter((c) => !d.favourites.includes(c.id)).sort(g.sort ?? (() => 0));
    const names = [...new Set(rest.map(g.group))].sort((a, b) => (g.order.length ? g.order.indexOf(a) - g.order.indexOf(b) : a.localeCompare(b)));
    return (_jsxs(_Fragment, { children: [_jsx("div", { className: "seg", role: "group", "aria-label": "Group by", children: options.map((o) => (_jsx("button", { "aria-pressed": o.id === g.id, onClick: () => update((x) => { x.listSort = { ...x.listSort, [kind]: o.id }; }), children: o.label }, o.id))) }), favs.length > 0 && (_jsxs("section", { className: "group", children: [_jsx("h2", { className: "group-title", children: "Favourites" }), favs.map((c) => _jsx(EntryRow, { c: c, d: d, detail: g.detail?.(c) }, c.id))] })), names.map((name) => (_jsxs("section", { className: "group", children: [_jsx("h2", { className: "group-title", children: name }), rest.filter((c) => g.group(c) === name).map((c) => _jsx(EntryRow, { c: c, d: d, detail: g.detail?.(c) }, c.id))] }, name)))] }));
}
function Header({ title, onSettings }) {
    return (_jsxs("header", { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10 }, children: [title === 'Tabula' && _jsx("img", { src: `${import.meta.env.BASE_URL}icon.svg`, width: 32, height: 32, alt: "", style: { borderRadius: 8 } }), _jsx("h1", { style: { fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em' }, children: title })] }), _jsx("button", { className: "round-btn", "aria-label": "Settings", onClick: onSettings, children: _jsx(Sliders, {}) })] }));
}
function Today({ onSettings }) {
    const d = useData();
    const daily = dailyPuzzle();
    const last = d.lastPlayed;
    const lastRec = last ? record(d, last.type, last.n) : undefined;
    const cont = last && lastRec && !lastRec.solved && lastRec.board && !(last.type === daily.type && last.n === daily.n) ? last : null;
    const nextN = nextUnsolved(d, 'tents');
    const showNext = nextN !== daily.n && !(cont && cont.type === 'tents' && cont.n === nextN);
    const tents = byId('tents');
    const favs = CATALOG.filter((c) => d.favourites.includes(c.id));
    return (_jsxs("main", { className: "screen", children: [_jsx(Header, { title: "Tabula", onSettings: onSettings }), _jsx(DailyCard, {}), (cont || showNext) && (_jsxs("div", { style: { display: 'flex', gap: 10 }, children: [cont && (() => {
                        const c = byId(cont.type);
                        const r = record(d, cont.type, cont.n);
                        return _jsx(MiniCard, { label: "Continue", c: c, title: c.name, sub: `No. ${cont.n} · ${fmtTime(r.elapsed)}`, href: `#/${cont.type}/${cont.n}` });
                    })(), showNext && _jsx(MiniCard, { label: "Up next", c: tents, title: tents.name, sub: `No. ${nextN} · ${GRADE_NAMES[PACK.puzzles[nextN - 1].grade]}`, href: `#/tents/${nextN}` })] })), _jsxs("section", { className: "group", children: [_jsx("h2", { className: "group-title", children: "Favourites" }), favs.length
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
    return (_jsxs(_Fragment, { children: [_jsxs("div", { className: "pager", ref: pager, children: [_jsx("div", { className: "page", children: _jsx(Today, { onSettings: open }) }), _jsx("div", { className: "page", children: _jsxs("main", { className: "screen", children: [_jsx(Header, { title: "Puzzles", onSettings: open }), _jsx(Listing, { kind: "puzzle" })] }) }), _jsx("div", { className: "page", children: _jsxs("main", { className: "screen", children: [_jsx(Header, { title: "Games", onSettings: open }), _jsx(Listing, { kind: "game" })] }) })] }), _jsx("nav", { className: "tabbar", role: "tablist", "aria-label": "Sections", children: TABS.map((t) => (_jsxs("button", { role: "tab", "aria-selected": t.id === tab, onClick: () => location.replace(t.id === 'today' ? '#/' : `#/${t.id}`), children: [t.icon, t.label] }, t.id))) }), settings && _jsx(SettingsModal, { onClose: () => setSettings(false) })] }));
}
