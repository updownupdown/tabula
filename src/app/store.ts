/**
 * Progress and settings, kept on the device. localStorage is enough for this
 * size of data; every access is guarded so private modes still work.
 */
import { useSyncExternalStore } from 'react';
import TENTS_V2 from '../packs/tents-v2-map.json';
import GUESS_V2 from '../packs/guess-v2-replaced.json';
import FUN_V3 from '../packs/fun-v3-replaced.json';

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

export interface GameRecord {
  /** Per level (0 Novice .. 3 Elder): wins, losses, draws. */
  results: Record<number, { w: number; l: number; d: number }>;
  /** A game in progress: level, your side, and the moves so far. */
  current?: { level: number; you: 0 | 1; moves: unknown[] };
  /** Who started the last game, so starts alternate. */
  lastYou?: 0 | 1;
}

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  sound: boolean;
  showClueState: boolean;
  /** Show the clock while playing and on the result card. */
  showTimer?: boolean;
  /** Light vibration on taps and wins, where the phone supports it. Default on. */
  haptics?: boolean;
  /** Keep the screen on during two-player games. Default on. */
  keepAwake?: boolean;
}

export interface Data {
  settings: Settings;
  /** type -> puzzle number -> record */
  puzzles: Record<string, Record<number, PuzzleRecord>>;
  /** type -> technique id -> times used without a hint */
  techniques: Record<string, Record<string, number>>;
  lastPlayed?: { type: string; n: number };
  /** The numbered puzzle last opened for each type. */
  lastN?: Record<string, number>;
  favourites: string[];
  /** Pack numbering each type's progress refers to. */
  packVersions?: Record<string, number>;
  /** How each list on the home screen is grouped: kind -> grouping id. */
  listSort?: Record<string, string>;
  /** Two-player games: id -> record. */
  games?: Record<string, GameRecord>;
  /** Controls the player has shown they know: game id -> action -> times used. */
  learned?: Record<string, Record<string, number>>;
  /** Per-puzzle settings: type -> key -> on. */
  puzzleOpts?: Record<string, Record<string, boolean>>;
  /** Endless: type -> grade -> the puzzle in progress and totals. */
  endless?: Record<string, Record<number, EndlessRecord>>;
  /** Filter chip chosen on each list: kind -> all | progress | fav | new. */
  listFilter?: Record<string, string>;
  /** Puzzles and games opened lately, newest first. */
  recentItems?: string[];
  /** Puzzles and games played lately (a board opened), newest first. */
  played?: string[];
  /** Searches made lately, newest first, with what they found. */
  searches?: { q: string; found: string }[];
}

export interface EndlessRecord {
  /** The puzzle being played: its givens and solution (as made), and the usual record. */
  cur?: { seed: number; d: unknown; sol: number[]; rec: PuzzleRecord };
  /** The last finished puzzle's record, for its result card. */
  last?: PuzzleRecord;
  solved: number;
  clean: number;
  bestMs?: number;
  /** Total solving time, for the average. */
  totalMs: number;
}

const KEY = 'tabula:v1';
/** Packs whose v2 swapped puzzles that needed long guessing: type -> replaced number ranges. */
const GUESS_RANGES = GUESS_V2 as unknown as Record<string, [number, number][]>;
const GUESS_VERSIONS = Object.fromEntries(Object.keys(GUESS_RANGES).map((t) => [t, 2]));
/** Packs whose v3 swapped puzzles for ones that are more fun to solve: type -> replaced number ranges. */
const FUN_RANGES = FUN_V3 as unknown as Record<string, [number, number][]>;
const FUN_VERSIONS = Object.fromEntries(Object.keys(FUN_RANGES).map((t) => [t, 3]));
const DEFAULTS: Data = {
  settings: { theme: 'system', sound: false, showClueState: true },
  puzzles: {},
  techniques: {},
  favourites: [],
  packVersions: { tents: 2, galaxies: 2, stars: 2, islands: 2, ...GUESS_VERSIONS, ...FUN_VERSIONS },
};

function load(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    return normalise(JSON.parse(raw) as Data);
  } catch {
    return structuredClone(DEFAULTS);
  }
}

function normalise(d: Data): Data {
  // Migrate before defaults fill in, so a missing pack version reads as version 1.
  const m = migrate(d);
  return { ...structuredClone(DEFAULTS), ...m, settings: { ...DEFAULTS.settings, ...m.settings } };
}

/** Tents pack v2 renumbered puzzles by difficulty: carry progress to the new numbers. */
function migrate(d: Data): Data {
  const v = d.packVersions?.tents ?? 1;
  if (v < 2) {
    d.puzzles ??= {};
    const old = d.puzzles.tents ?? {};
    const moved: Record<number, PuzzleRecord> = {};
    for (const [k, r] of Object.entries(old)) {
      const n = (TENTS_V2 as Record<string, number>)[k];
      if (n) moved[n] = r;
    }
    d.puzzles.tents = moved;
    if (d.lastPlayed?.type === 'tents') {
      const n = (TENTS_V2 as Record<string, number>)[String(d.lastPlayed.n)];
      d.lastPlayed = n ? { type: 'tents', n } : undefined;
    }
  }
  // Galaxies pack v2 swapped its boards for less obvious ones: a board in progress belongs to the
  // old puzzle, so it starts afresh. Solved marks and times stay.
  if ((d.packVersions?.galaxies ?? 1) < 2) {
    for (const r of Object.values(d.puzzles?.galaxies ?? {})) { delete r.board; delete r.auto; if (!r.solved) r.elapsed = 0; }
  }
  // Islands pack v2 swapped every board for ones with fewer, larger islands: a board in progress
  // belongs to the old puzzle, so it starts afresh. Solved marks and times stay.
  if ((d.packVersions?.islands ?? 1) < 2) {
    for (const r of Object.values(d.puzzles?.islands ?? {})) { delete r.board; delete r.auto; if (!r.solved) r.elapsed = 0; }
  }
  // Stars pack v2 swapped #101-#125 and #151-#200 for puzzles that need no guessing: boards in
  // progress there belong to the old puzzles, so they start afresh. Solved marks and times stay.
  if ((d.packVersions?.stars ?? 1) < 2) {
    for (const [k, r] of Object.entries(d.puzzles?.stars ?? {})) {
      const n = Number(k);
      if ((n >= 101 && n <= 125) || n >= 151) { delete r.board; delete r.auto; if (!r.solved) r.elapsed = 0; }
    }
  }
  // These packs' v2 swapped hard puzzles that needed long guessing for ones that don't, the same way.
  for (const [type, ranges] of Object.entries(GUESS_RANGES)) {
    if ((d.packVersions?.[type] ?? 1) >= 2) continue;
    for (const [k, r] of Object.entries(d.puzzles?.[type] ?? {})) {
      const n = Number(k);
      if (ranges.some(([a, b]) => n >= a && n <= b)) { delete r.board; delete r.auto; if (!r.solved) r.elapsed = 0; }
    }
  }
  // These packs' v3 swapped puzzles for ones with a steadier, more varied solve, the same way.
  for (const [type, ranges] of Object.entries(FUN_RANGES)) {
    if ((d.packVersions?.[type] ?? 1) >= 3) continue;
    for (const [k, r] of Object.entries(d.puzzles?.[type] ?? {})) {
      const n = Number(k);
      if (ranges.some(([a, b]) => n >= a && n <= b)) { delete r.board; delete r.auto; if (!r.solved) r.elapsed = 0; }
    }
  }
  d.packVersions = { ...d.packVersions, tents: 2, galaxies: 2, stars: 2, islands: 2, ...GUESS_VERSIONS, ...FUN_VERSIONS };
  return d;
}

let data = load();
save();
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

export const endlessRecord = (d: Data, type: string, grade: number): EndlessRecord => d.endless?.[type]?.[grade] ?? { solved: 0, clean: 0, totalMs: 0 };

export function setEndless(type: string, grade: number, fn: (r: EndlessRecord) => void) {
  update((d) => {
    const r = endlessRecord(d, type, grade);
    fn(r);
    ((d.endless ??= {})[type] ??= {})[grade] = r;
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

export function gameRecord(d: Data, id: string): GameRecord {
  return d.games?.[id] ?? { results: {} };
}

export function setGame(id: string, fn: (r: GameRecord) => void) {
  update((d) => {
    d.games ??= {};
    const r = d.games[id] ?? { results: {} };
    fn(r);
    d.games[id] = r;
  });
}

/** Put a puzzle or game first in the played list, for Home's Continue. Call inside update(). */
export function markPlayed(d: Data, id: string) {
  d.played = [id, ...(d.played ?? []).filter((x) => x !== id)].slice(0, 16);
}

/** Remember a puzzle or game as played, for Home's Continue. */
export function notePlayed(id: string) {
  if (getData().played?.[0] === id) return;
  update((d) => markPlayed(d, id));
}

/** Remember an item as opened, for Search's "Recently opened". */
export function noteOpened(id: string) {
  if (getData().recentItems?.[0] === id) return;
  update((d) => { d.recentItems = [id, ...(d.recentItems ?? []).filter((x) => x !== id)].slice(0, 8); });
}

/** Remember a search and what it led to. */
export function noteSearch(q: string, found: string) {
  const t = q.trim();
  if (!t) return;
  update((d) => { d.searches = [{ q: t, found }, ...(d.searches ?? []).filter((x) => x.q.toLowerCase() !== t.toLowerCase())].slice(0, 6); });
}

export function clearSearches() {
  update((d) => { d.searches = []; });
}

/** Count a use of a control, so its help line can fade once it is familiar. */
export function noteUse(id: string, action: string) {
  const cur = getData().learned?.[id]?.[action] ?? 0;
  if (cur >= 20) return;
  update((d) => { d.learned = { ...d.learned, [id]: { ...d.learned?.[id], [action]: cur + 1 } }; });
}
export const knows = (d: Data, id: string, needs: Record<string, number>) => Object.entries(needs).every(([a, k]) => (d.learned?.[id]?.[a] ?? 0) >= k);

/** Everything saved, as a file the player can keep somewhere safe. */
export function backupText(): string {
  return JSON.stringify({ app: 'tabula', backup: 1, savedAt: new Date().toISOString(), data }, null, 0);
}

/** What a backup file holds, or null if it isn't one. */
export function readBackup(text: string): { savedAt?: string; data: Data; solved: number } | null {
  try {
    const o = JSON.parse(text);
    const d = (o?.app === 'tabula' ? o.data : o) as Data;
    if (!d || typeof d !== 'object' || typeof d.puzzles !== 'object' || !d.settings) return null;
    let solved = 0;
    for (const t of Object.values(d.puzzles)) for (const r of Object.values(t ?? {})) if ((r as PuzzleRecord)?.solved) solved++;
    return { savedAt: o?.savedAt, data: d, solved };
  } catch {
    return null;
  }
}

/** Replace all progress and settings with a backup's. */
export function restore(d: Data) {
  data = normalise(structuredClone(d));
  save();
  applyTheme(data.settings.theme);
  listeners.forEach((l) => l());
}

/** Ask the browser not to clear our storage when space runs low. */
export function keepStorage() {
  try {
    navigator.storage?.persist?.().catch(() => {});
  } catch {
    /* not supported */
  }
}
