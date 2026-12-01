/**
 * Puzzle packs are big (a few hundred puzzles each), so the app ships only a
 * small index of every pack (number, grade, size) and fetches a pack's
 * puzzles the first time one is opened. Packs are cached for offline play.
 */
import index from '../packs/index.json';
import type { Pack, PackEntry } from './kit';

type Index = Record<string, { grades: string; sizes: string[]; size: string }>;
const IDX = index as unknown as Index;

export interface LazyPack<D> extends Pack<D> {
  loaded: boolean;
  ensure(): Promise<void>;
  /** Size label for puzzle n, without loading the pack. */
  size(n: number): string;
}

export function lazyPack<D>(type: string, load: () => Promise<{ default: unknown }>): LazyPack<D> {
  const ix = IDX[type];
  // Until the real pack arrives, entries carry only number and grade.
  const stub: PackEntry<D>[] = ix ? [...ix.grades].map((g, k) => ({ n: k + 1, grade: +g, seed: 0, d: undefined as unknown as D, sol: [] })) : [];
  let pending: Promise<void> | null = null;
  const pack: LazyPack<D> = {
    type,
    version: 0,
    puzzles: stub,
    loaded: false,
    size: (n) => (ix ? ix.sizes[parseInt(ix.size[n - 1] ?? "0", 36)] ?? "" : ""),
    ensure() {
      if (pack.loaded) return Promise.resolve();
      pending ??= load().then((m) => {
        const real = m.default as Pack<D>;
        pack.version = real.version;
        pack.puzzles = real.puzzles;
        pack.loaded = true;
      });
      return pending;
    },
  };
  return pack;
}
