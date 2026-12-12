/**
 * The shared shape of every grid puzzle after Tents. A puzzle's state is a flat
 * array of small numbers (one per cell or edge, whatever the puzzle calls a
 * "slot"), plus optional pencil marks as bitmasks. The player shell handles
 * timing, undo, saving, checking, hints and the solved screen; a puzzle only
 * supplies its board, its rules and its solver.
 */
import type { ComponentType, ReactNode } from 'react';
import type { LazyPack } from './lazyPack';

export interface Technique {
  id: string;
  name: string;
  /** 1 (easiest) to 5. Grade names come from the hardest tier a puzzle needs. */
  tier: number;
  summary: string;
}

export interface Deduction {
  technique: string;
  /** What the step decides. */
  set: { i: number; v: number }[];
  /** Slots to look at for the "why" stage of a hint. */
  focus: number[];
}

export interface St {
  v: Uint8Array<ArrayBuffer>;
  /** Pencil marks: bit k set means candidate k. Only puzzles with digits use them. */
  notes?: Uint16Array<ArrayBuffer>;
}

export interface PackEntry<D> {
  n: number;
  grade: number;
  seed: number;
  /** Puzzle-specific givens. */
  d: D;
  /** Solution, one value per slot. */
  sol: number[];
}

export interface Pack<D> {
  type: string;
  version: number;
  puzzles: PackEntry<D>[];
}

export interface Marks {
  hl: Set<number>;
  focus: Set<number>;
  wrong: Set<number>;
}

export interface BoardProps<P> {
  p: P;
  st: St;
  /** Commit a finished change (one undo step). */
  commit: (next: St, how?: 'place' | 'soft' | 'none') => void;
  /** Show an in-progress drag without committing it. */
  preview: (next: St | null) => void;
  marks: Marks;
  /** Width available for the board, in CSS pixels. */
  width: number;
  readOnly?: boolean;
  /** True once the puzzle is solved, for the board's own finishing flourish. */
  solved?: boolean;
  /** Per-puzzle settings, as stored. */
  opts: Record<string, boolean>;
}

export interface PuzzleDef<D, P> {
  id: string;
  name: string;
  /** The numbered puzzles; their givens arrive on first use (see lazyPack). */
  pack: LazyPack<D>;
  load: (e: PackEntry<D>) => P;
  sizeLabel: (p: P) => string;
  /** Progress shown above the board, such as "3 of 8 tents", where the total is known from the clues. A node is shown as is. */
  count?: (p: P, st: St) => ReactNode;
  empty: (p: P) => St;
  /** Slots that disagree with the solution (only filled slots count). */
  wrong: (p: P, st: St, sol: Uint8Array) => number[];
  solved: (p: P, st: St, sol: Uint8Array) => boolean;
  /** Fill the rest of the board for the solved picture. */
  finish?: (p: P, st: St, sol: Uint8Array) => St;
  /** Every deduction available now, easiest first. */
  deductions: (p: P, st: St) => Deduction[];
  techniques: Technique[];
  Board: ComponentType<BoardProps<P>>;
  Rules: ComponentType;
  About: ComponentType;
  Art: ComponentType;
  /** Per-puzzle settings: key, label, description, default. */
  options?: { key: string; label: string; sub: string; def: boolean }[];
  /** pen: the colour of digits the player writes (the accent unless set), kept clearly apart from the black givens. */
  theme: { accent: string; tint: string; ink: string; sky: string; fade: string; pen?: string };
  kicker: string;
  intro: string;
  howTo: string;
  /** Most changes one move can make and still earn technique credit (default 3). */
  creditMax?: number;
  /** Applying a hint: some puzzles also want to clear notes etc. */
  applyHint?: (p: P, st: St, d: Deduction) => St;
  extra?: ReactNode;
  /** Mistakes a move makes on its own, for puzzles where a move can reveal one (a mine dug up). */
  mistakes?: (p: P, before: St, after: St) => number;
}

export const enc = (st: St) => {
  // One base-36 digit per cell; boards with values of 36 or more (paths, links) use a separated form.
  const big = st.v.some((x) => x >= 36);
  const v = big ? '~' + Array.from(st.v, (x) => x.toString(36)).join('.') : Array.from(st.v, (x) => x.toString(36)).join('');
  if (!st.notes || !st.notes.some((x) => x)) return v;
  return v + '|' + Array.from(st.notes, (x) => x.toString(36)).join(',');
};

export function dec(s: string, len: number, withNotes: boolean): St | null {
  const [a, b] = s.split('|');
  const cells = a.startsWith('~') ? a.slice(1).split('.') : [...a];
  if (cells.length !== len) return null;
  const v = Uint8Array.from(cells, (c) => parseInt(c, 36));
  let notes: Uint16Array<ArrayBuffer> | undefined;
  if (withNotes) {
    notes = new Uint16Array(len);
    if (b) b.split(',').forEach((x, i) => { if (i < len) notes![i] = parseInt(x, 36) || 0; });
  }
  return { v, notes };
}

export const cloneSt = (st: St): St => ({ v: st.v.slice(), notes: st.notes?.slice() });

export function sameSt(a: St, b: St) {
  for (let i = 0; i < a.v.length; i++) if (a.v[i] !== b.v[i]) return false;
  if (a.notes && b.notes) for (let i = 0; i < a.notes.length; i++) if (a.notes[i] !== b.notes[i]) return false;
  return true;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function optsFor(def: PuzzleDef<any, any>, saved: Record<string, boolean> | undefined) {
  const o: Record<string, boolean> = {};
  for (const x of def.options ?? []) o[x.key] = saved?.[x.key] ?? x.def;
  return o;
}

/**
 * Mouse and keyboard: a right-click (or Shift-click) on a board is an
 * "alternate" press. The player sets this before the board sees the press.
 * Boards with a hold-to-mark gesture do it at once; boards that cycle marks
 * on a tap cycle the other way, so the second mark is one right-click away.
 */
export const press = { alt: false };
/** How long a hold takes: instant for an alternate press. */
export const holdMs = (ms = 420) => (press.alt ? 0 : ms);
/** Tap cycle empty → a → b → empty; an alternate press goes the other way. */
export const cyc3 = (v: number, a: number, b: number) => (press.alt ? (v === 0 ? b : v === b ? a : 0) : v === 0 ? a : v === a ? b : 0);

/**
 * A right-click's press and release can arrive in the same instant, before
 * a board's (zero-length) hold timer has run. Hold the release back a moment
 * and send it again, so the board sees the hold first.
 */
export function deferAltUp(ev: { nativeEvent: PointerEvent; stopPropagation: () => void }) {
  const ne = ev.nativeEvent as PointerEvent & { again?: boolean };
  if (!press.alt || ne.again) return false;
  ev.stopPropagation();
  const target = ne.target;
  setTimeout(() => {
    const e = new PointerEvent('pointerup', { bubbles: true, cancelable: true, clientX: ne.clientX, clientY: ne.clientY, pointerId: ne.pointerId, pointerType: ne.pointerType, button: ne.button, buttons: 0, shiftKey: ne.shiftKey }) as PointerEvent & { again?: boolean };
    e.again = true;
    target?.dispatchEvent(e);
  }, 30);
  return true;
}
