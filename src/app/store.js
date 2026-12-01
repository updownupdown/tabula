/**
 * Progress and settings, kept on the device. localStorage is enough for this
 * size of data; every access is guarded so private modes still work.
 */
import { useSyncExternalStore } from 'react';
const KEY = 'tabula:v1';
const DEFAULTS = {
    settings: { theme: 'system', sound: false, autoGrass: true, showClueState: true },
    puzzles: {},
    techniques: {},
    favourites: [],
};
function load() {
    try {
        const raw = localStorage.getItem(KEY);
        if (!raw)
            return structuredClone(DEFAULTS);
        const d = JSON.parse(raw);
        return { ...structuredClone(DEFAULTS), ...d, settings: { ...DEFAULTS.settings, ...d.settings } };
    }
    catch {
        return structuredClone(DEFAULTS);
    }
}
let data = load();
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
