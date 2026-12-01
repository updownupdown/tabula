/**
 * Progress and settings, kept on the device. localStorage is enough for this
 * size of data; every access is guarded so private modes still work.
 */
import { useSyncExternalStore } from 'react';

export interface PuzzleRecord {
  /** Current board as a string of digits (cell values), if in progress. */
  board?: string;
  /** Cells filled by auto-grass (so they can be withdrawn when a tent goes). */
  auto?: number[];
  elapsed: number; // ms
  hints: number;
  mistakes: number;
  solved?: boolean;
  bestMs?: number;
  clean?: boolean;
}

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  sound: boolean;
  autoGrass: boolean;
  showClueState: boolean;
}

export interface Data {
  settings: Settings;
  /** type -> puzzle number -> record */
  puzzles: Record<string, Record<number, PuzzleRecord>>;
  /** type -> technique id -> times used without a hint */
  techniques: Record<string, Record<string, number>>;
  lastPlayed?: { type: string; n: number };
  favourites: string[];
}

const KEY = 'tabula:v1';
const DEFAULTS: Data = {
  settings: { theme: 'system', sound: false, autoGrass: true, showClueState: true },
  puzzles: {},
  techniques: {},
  favourites: [],
};

function load(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const d = JSON.parse(raw) as Data;
    return { ...structuredClone(DEFAULTS), ...d, settings: { ...DEFAULTS.settings, ...d.settings } };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

let data = load();
const listeners = new Set<() => void>();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage unavailable: progress lives for this session only */
  }
}

export function update(fn: (d: Data) => void) {
  const next = structuredClone(data);
  fn(next);
  data = next;
  save();
  listeners.forEach((l) => l());
}

export function getData() {
  return data;
}

export function useData(): Data {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => data,
  );
}

export function record(d: Data, type: string, n: number): PuzzleRecord {
  return d.puzzles[type]?.[n] ?? { elapsed: 0, hints: 0, mistakes: 0 };
}

export function setRecord(type: string, n: number, fn: (r: PuzzleRecord) => void) {
  update((d) => {
    d.puzzles[type] ??= {};
    const r = d.puzzles[type][n] ?? { elapsed: 0, hints: 0, mistakes: 0 };
    fn(r);
    d.puzzles[type][n] = r;
  });
}

export function applyTheme(theme: Settings['theme']) {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
}

export function toggleFavourite(id: string) {
  update((d) => {
    d.favourites = d.favourites.includes(id) ? d.favourites.filter((x) => x !== id) : [...d.favourites, id];
  });
}
