import { useEffect, useState } from 'react';
import { KIT, PLAYABLE } from '../app/registry';
import { endlessRecord, getData, PuzzleRecord, setEndless, useData } from '../app/store';
import { PlayHeader, gradeColour } from '../app/PlayHeader';
import { Game as PuzzleGame, Slot } from '../puzzles/PuzzlePlayer';
import { Game as TentsGame } from '../app/tents/TentsGame';
import { makeNow, prepare, shelve, takeReady } from './client';
import { endlessOpen } from './EndlessCard';
import type { Fresh } from './make';
import { levelBySlug } from './types';

const blank = (): PuzzleRecord => ({ elapsed: 0, hints: 0, mistakes: 0 });

/**
 * Plays an Endless puzzle: the level's puzzle in progress if there is one,
 * otherwise a ready one from the shelf, otherwise a new one made now.
 */
export function EndlessPlayer({ type, level }: { type: string; level: string }) {
  const lv = levelBySlug(level);
  const def = KIT[type];
  const data = useData();
  const [active, setActive] = useState<Fresh | null>(() => (lv ? endlessRecord(getData(), type, lv.grade).cur ?? null : null) as Fresh | null);
  const [round, setRound] = useState(0);
  const [failed, setFailed] = useState(false);
  const name = type === 'tents' ? 'Tents' : def?.name;
  const recs = data.puzzles[type] ?? {};
  const list = PLAYABLE[type]?.list ?? [];
  const open = endlessOpen(list.filter((p) => recs[p.n]?.solved).length, list.length);

  useEffect(() => {
    if (!lv || active || !open) return;
    let live = true;
    const begin = (f: Fresh) => {
      if (!live) return;
      setEndless(type, lv.grade, (r) => { r.cur = { seed: f.seed, d: f.d, sol: f.sol, rec: blank() }; });
      setActive(f);
      // Make the one after this while this one is played.
      prepare(type, [lv.grade]);
    };
    const ready = takeReady(type, lv.grade);
    if (ready) begin(ready);
    // If the player leaves before it's ready, keep it for when they come back.
    else makeNow(type, lv.grade).then((f) => (live ? begin(f) : shelve(type, lv.grade, f)), () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [type, lv, active, round, open]);

  if (!lv || !name || !open) {
    return (
      <main className="screen">
        <PlayHeader back={`#/${type}`} backLabel="Back" lead="Endless" name={name ?? ''} right={null} />
        <p style={{ padding: 16 }}>{open ? 'There is no such level.' : `Solve all ${list.length} puzzles to unlock Endless.`}</p>
      </main>
    );
  }

  const lead = 'Endless';
  const levelName = <span style={{ color: gradeColour(lv.grade) }}>{lv.name}</span>;
  if (!active) {
    return (
      <main className="screen play" style={{ minHeight: '100dvh' }}>
        <PlayHeader back={`#/${type}`} backLabel={`Back to ${name}`} lead={lead} name={name} level={levelName} right={null} />
        <div className="endless-wait" role="status">
          {failed ? (
            <>
              <p>That one didn't come out right.</p>
              <button className="big-btn" style={{ background: 'var(--sunk)', flex: 'none', padding: '0 24px' }} onClick={() => { setFailed(false); setRound((n) => n + 1); }}>Try again</button>
            </>
          ) : (
            <>
              <span className="endless-spin" aria-hidden="true" />
              <p>Making a fresh {lv.name} puzzle…</p>
              <p className="muted">Bigger boards can take a few seconds.</p>
            </>
          )}
        </div>
      </main>
    );
  }

  const key = `endless-${type}-${lv.grade}-${active.seed}`;
  const base = {
    key,
    get: () => { const r = endlessRecord(getData(), type, lv.grade); return (r.cur?.seed === active.seed ? r.cur.rec : r.last) ?? blank(); },
    set: (fn: (r: PuzzleRecord) => void) => setEndless(type, lv.grade, (r) => {
      if (r.cur?.seed !== active.seed) return;
      fn(r.cur.rec);
      if (!r.cur.rec.solved) return;
      // Solved: count it, keep its record for the result card, and clear the way for the next.
      const done = r.cur.rec;
      r.solved += 1;
      if (done.clean) r.clean += 1;
      const ms = done.bestMs ?? 0;
      r.totalMs += ms;
      if (ms) r.bestMs = r.bestMs ? Math.min(r.bestMs, ms) : ms;
      r.last = done;
      r.cur = undefined;
    }),
    lead,
    level: levelName,
    back: `#/${type}`,
    listLabel: name,
    next: { label: `Another ${lv.name}`, onClick: () => { setActive(null); setRound((n) => n + 1); } },
  };
  if (type === 'tents') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pp = { n: 0, grade: lv.grade, seed: active.seed, ...(active.d as any) };
    return <TentsGame key={key} slot={{ ...base, pp, label: `Endless ${lv.name} Tents puzzle` }} />;
  }
  const slot: Slot = { ...base, e: { n: 0, grade: lv.grade, seed: active.seed, d: active.d, sol: active.sol } };
  return <PuzzleGame key={key} def={def} slot={slot} />;
}
