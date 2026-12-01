/**
 * Every playable puzzle, seen the same way by the home screens: its numbered
 * list, how to describe a size, and its scenery.
 */
import type { ComponentType } from 'react';
import { PACK } from './tents/pack';
import { TentsArt } from './TentsList';
import { futoshiki } from '../puzzles/futoshiki/def';
import { nonograms } from '../puzzles/nonograms/def';
import { bridges } from '../puzzles/bridges/def';
import type { PuzzleDef } from '../puzzles/kit';

export interface Playable {
  id: string;
  list: { n: number; grade: number }[];
  size: (n: number) => string;
  Art: ComponentType;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const KIT: Record<string, PuzzleDef<any, any>> = { futoshiki, nonograms, bridges };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fromDef = (def: PuzzleDef<any, any>): Playable => ({
  id: def.id,
  list: def.pack.puzzles,
  size: (n) => def.sizeLabel(def.load(def.pack.puzzles[n - 1])),
  Art: def.Art,
});

export const PLAYABLE: Record<string, Playable> = {
  tents: { id: 'tents', list: PACK.puzzles, size: (n) => { const p = PACK.puzzles[n - 1]; return `${p.rows}×${p.cols}`; }, Art: TentsArt },
  ...Object.fromEntries(Object.values(KIT).map((d) => [d.id, fromDef(d)])),
};
