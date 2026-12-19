/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Rules } from './fun';

/** One difficulty setting from a pack script's plan. */
export interface Row {
  grade: number;
  /** Takes seconds on a phone: made ahead of time, never while the player waits (if the level has a quicker row). */
  slow?: boolean;
  [k: string]: any;
}

export interface Made {
  d: unknown;
  sol: number[];
  /** For pick recipes: higher is harder. */
  score?: number;
}

export interface Recipe {
  load: () => Promise<any>;
  /** The puzzle's rules, whose hint steps measure how fun a candidate is to solve (see fun.ts). */
  rules?: () => Promise<Rules>;
  rows: Row[];
  /** One attempt: a puzzle that passes this row's difficulty test, or null. */
  make: (m: any, row: any, seed: number) => Made | null;
  /** Grade by comparing a few candidates (row.pick: easy, mid or hard) instead of a pass test. */
  pick?: boolean;
}

/** Endless levels, as pack grades. */
export const LEVELS = [
  { grade: 2, name: 'Easy', slug: 'easy' },
  { grade: 3, name: 'Medium', slug: 'medium' },
  { grade: 4, name: 'Hard', slug: 'hard' },
  { grade: 5, name: 'Expert', slug: 'expert' },
] as const;

export const levelBySlug = (slug: string) => LEVELS.find((l) => l.slug === slug);
