import { useEffect, useState } from 'react';
import { Chevron, Lock } from '../app/icons';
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

/** The Endless block on a puzzle's home: pick a level for a fresh puzzle. */
export function EndlessCard({ type, solved, total }: { type: string; solved: number; total: number }) {
  const d = useData();
  const open = endlessOpen(solved, total);
  // Have a puzzle of each level ready before one is picked.
  useEffect(() => { if (open) prepare(type, LEVELS.map((l) => l.grade)); }, [type, open]);
  const recs = LEVELS.map((l) => endlessRecord(d, type, l.grade));
  const all = recs.reduce((a, r) => a + r.solved, 0);
  const [shown, setShown] = useState(false);
  const expanded = open && shown;
  return (
    <section className={`gh-level gh-endless${open ? '' : ' locked'}`} aria-label="Endless">
      <button aria-expanded={open ? expanded : undefined} disabled={!open} onClick={() => setShown((x) => !x)}>
        <span className="lv-name">Endless</span>
        {open ? (
          <>
            {all > 0 && <span className="lv-right num">{all} solved</span>}
            <span className="muted" style={{ display: 'flex' }}><Chevron open={expanded} /></span>
          </>
        ) : (
          <>
            <span className="lv-right num">{solved} of {total}</span>
            <span className="muted" style={{ display: 'flex' }} aria-label="Locked"><Lock /></span>
          </>
        )}
      </button>
      {!open && <p className="muted ge-lock">Solve all {total} puzzles to unlock a fresh puzzle at any level, whenever you like.</p>}
      {expanded && (
        <div className="lv-body">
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
      )}
    </section>
  );
}
