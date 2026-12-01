/**
 * Progress and settings, kept on the device. localStorage is enough for this
 * size of data; every access is guarded so private modes still work.
 */
import { useSyncExternalStore } from 'react';
import TENTS_V2 from '../packs/tents-v2-map.json';
const KEY = 'tabula:v1';
const DEFAULTS = {
    settings: { theme: 'system', sound: false, autoGrass: true, showClueState: true },
    puzzles: {},
    techniques: {},
    favourites: [],
    packVersions: { tents: 2 },
};
function load() {
    try {
        const raw = localStorage.getItem(KEY);
        if (!raw)
            return structuredClone(DEFAULTS);
        const d = JSON.parse(raw);
        // Migrate before defaults fill in, so a missing pack version reads as version 1.
        const m = migrate(d);
        return { ...structuredClone(DEFAULTS), ...m, settings: { ...DEFAULTS.settings, ...m.settings } };
    }
    catch {
        return structuredClone(DEFAULTS);
    }
}
/** Tents pack v2 renumbered puzzles by difficulty: carry progress to the new numbers. */
function migrate(d) {
    const v = d.packVersions?.tents ?? 1;
    if (v < 2) {
        d.puzzles ??= {};
        const old = d.puzzles.tents ?? {};
        const moved = {};
        for (const [k, r] of Object.entries(old)) {
            const n = TENTS_V2[k];
            if (n)
                moved[n] = r;
        }
        d.puzzles.tents = moved;
        if (d.lastPlayed?.type === 'tents') {
            const n = TENTS_V2[String(d.lastPlayed.n)];
            d.lastPlayed = n ? { type: 'tents', n } : undefined;
        }
    }
    d.packVersions = { ...d.packVersions, tents: 2 };
    return d;
}
let data = load();
save();
const listeners = new Set();
function save() {
    try {
        localStorage.setItem(KEY, JSON.stringify(data));
    }
    catch {
        /* storage unavailable: progress lives for this session only */
    }
}
export function update(fn) {
    const next = structuredClone(data);
    fn(next);
    data = next;
    save();
    listeners.forEach((l) => l());
}
export function getData() {
    return data;
}
export function useData() {
    return useSyncExternalStore((l) => {
        listeners.add(l);
        return () => listeners.delete(l);
    }, () => data);
}
export function record(d, type, n) {
    return d.puzzles[type]?.[n] ?? { elapsed: 0, hints: 0, mistakes: 0 };
}
export function setRecord(type, n, fn) {
    update((d) => {
        d.puzzles[type] ??= {};
        const r = d.puzzles[type][n] ?? { elapsed: 0, hints: 0, mistakes: 0 };
        fn(r);
        d.puzzles[type][n] = r;
    });
}
export function applyTheme(theme) {
    const root = document.documentElement;
    if (theme === 'system')
        root.removeAttribute('data-theme');
    else
        root.setAttribute('data-theme', theme);
}
export function toggleFavourite(id) {
    update((d) => {
        d.favourites = d.favourites.includes(id) ? d.favourites.filter((x) => x !== id) : [...d.favourites, id];
    });
}
