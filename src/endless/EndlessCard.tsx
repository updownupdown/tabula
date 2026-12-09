import { useEffect } from 'react';
import { LEVEL_COLOURS } from '../app/GameHome';
import { endlessRecord, useData } from '../app/store';
import { prepare } from './client';
import { LEVELS } from './types';

/**
 * Endless opens once every numbered puzzle of a type is solved (clean or
 * not). Flip this to false to open it for everyone while testing.
 */
export const ENDLESS_LOCKED = true;

export const endlessOpen = (solved: number, total: number) => !ENDLESS_LOCKED || (total > 0 && solved >= total);

function fmt(ms: number) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The Endless tab on a puzzle's home: pick a level for a fresh puzzle, or what it takes to unlock. */
export function EndlessPanel({ type, solved, total }: { type: string; solved: number; total: number }) {
  const d = useData();
  const open = endlessOpen(solved, total);
  // Have a puzzle of each level ready before one is picked.
  useEffect(() => { if (open) prepare(type, LEVELS.map((l) => l.grade)); }, [type, open]);
  if (!open) {
    return (
      <div className="ge-locked">
        <p className="ge-count num">{solved} of {total} solved</p>
        <p className="muted">Solve all {total} puzzles to unlock a fresh puzzle at any level.</p>
      </div>
    );
  }
  const recs = LEVELS.map((l) => endlessRecord(d, type, l.grade));
  return (
    <div className="ge-open">
      <p className="muted">A fresh puzzle every time, made on your phone. Pick a level.</p>
      <div className="ge-levels">
        {LEVELS.map((l, i) => {
          const r = recs[i];
          const sub = r.cur ? 'In progress' : r.solved ? `${r.solved} solved` : 'New';
          return (
            <a key={l.slug} href={`#/${type}/endless/${l.slug}`} style={{ ['--lv' as string]: LEVEL_COLOURS[i] }}
              aria-label={`Endless ${l.name}, ${sub}${r.bestMs ? `, best ${fmt(r.bestMs)}` : ''}`}>
              <b>{l.name}</b>
              <span>{sub}</span>
              {r.bestMs ? <span className="num">Best {fmt(r.bestMs)}</span> : null}
            </a>
          );
        })}
      </div>
    </div>
  );
}
