import { Techniques } from '../app/Techniques';
import { PuzzleDemo } from '../app/Demo';
import { useState } from 'react';
import { GameHome, Level } from '../app/GameHome';
import { Modal, SettingsModal } from '../app/Settings';
import { useData } from '../app/store';
import { GRADE_NAMES } from '../packs/types';
import type { PuzzleDef } from './kit';

const BANDS = ['Easy', 'Medium', 'Hard', 'Expert'];

/** The home screen of any puzzle: story, progress, numbered puzzles by difficulty. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function PuzzleHome({ def }: { def: PuzzleDef<any, any> }) {
  const d = useData();
  const [modal, setModal] = useState<null | 'how' | 'settings'>(null);
  const recs = d.puzzles[def.id] ?? {};
  const used = d.techniques[def.id] ?? {};
  const all = def.pack.puzzles;
  const next = all.find((p) => !recs[p.n]?.solved)?.n ?? 1;
  const solved = all.filter((p) => recs[p.n]?.solved).length;
  const bands = BANDS.map((name) => all.filter((p) => GRADE_NAMES[p.grade] === name));
  const nextBand = bands.findIndex((b) => b.some((p) => p.n === next));
  const levels: Level[] = bands.map((ps, i) => ({
    name: BANDS[i],
    right: ps.length ? `${ps.filter((p) => recs[p.n]?.solved).length} of ${ps.length}` : 'Coming soon',
    body: (
      <div className="gh-tiles">
        {ps.map((p) => {
          const r = recs[p.n];
          const style: React.CSSProperties = r?.solved
            ? { background: def.theme.accent, color: '#fff' }
            : p.n === next
              ? { background: 'var(--card)', boxShadow: `inset 0 0 0 2.5px ${def.theme.accent}`, fontWeight: 700 }
              : r?.board
                ? { background: 'var(--card)', boxShadow: 'inset 0 0 0 1.5px var(--faint)' }
                : { background: 'var(--card)', color: 'var(--muted)', boxShadow: 'inset 0 0 0 1px var(--line)' };
          return (
            <a key={p.n} href={`#/${def.id}/${p.n}`} aria-label={`Puzzle ${p.n}${r?.solved ? ', solved' : ''}`} style={style}>
              {p.n}
              {r?.clean && <span style={{ width: 4, height: 4, borderRadius: 2, background: '#fff', marginTop: 3, opacity: 0.85 }} />}
            </a>
          );
        })}
      </div>
    ),
  }));

  return (
    <>
      <GameHome
        id={def.id}
        back="#/puzzles"
        hero={{ art: <def.Art />, bg: def.theme.sky, fade: def.theme.fade, ink: 'var(--ink)', sub: def.theme.ink, kicker: def.kicker, title: def.name, intro: def.intro }}
        progress={{ label: 'Progress', right: `${solved} of ${all.length}`, parts: bands.map((ps) => ({ total: ps.length, done: ps.filter((p) => recs[p.n]?.solved).length })) }}
        levels={levels}
        open={[Math.max(0, nextBand)]}
        accent={def.theme.accent}
        next={{ label: `No. ${next}`, href: `#/${def.id}/${next}` }}
        onHowTo={() => setModal('how')}
        about={<def.About />}
        onSettings={def.options?.length ? () => setModal('settings') : undefined}
      />
      {modal === 'how' && (
        <Modal onClose={() => setModal(null)} title={`How to play ${def.name}`}>
          <PuzzleDemo def={def} />
          <def.Rules />
          <Techniques techniques={def.techniques} used={used} accent={def.theme.accent} />
        </Modal>
      )}
      {modal === 'settings' && <SettingsModal puzzle={def} onClose={() => setModal(null)} />}
    </>
  );
}
