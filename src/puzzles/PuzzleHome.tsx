import { Techniques } from '../app/Techniques';
import { EndlessPanel, endlessOpen } from '../endless/EndlessCard';
import { PuzzleDemo } from '../app/Demo';
import { useState } from 'react';
import { GameHome, Level } from '../app/GameHome';
import { LevelTiles } from '../app/LevelTiles';
import { PuzzleSettings } from '../app/Settings';
import { HowToModal } from '../app/HowToModal';
import { useData } from '../app/store';
import { GRADE_NAMES } from '../packs/types';
import type { PuzzleDef } from './kit';

const BANDS = ['Easy', 'Medium', 'Hard', 'Expert'];

/** The home screen of any puzzle: story, progress, numbered puzzles by difficulty. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function PuzzleHome({ def }: { def: PuzzleDef<any, any> }) {
  const d = useData();
  const [modal, setModal] = useState<null | 'how'>(null);
  const recs = d.puzzles[def.id] ?? {};
  const used = d.techniques[def.id] ?? {};
  const all = def.pack.puzzles;
  const next = all.find((p) => !recs[p.n]?.solved)?.n ?? 1;
  const resume = !!recs[next]?.board && !recs[next]?.solved;
  const solved = all.filter((p) => recs[p.n]?.solved).length;
  const bands = BANDS.map((name) => all.filter((p) => GRADE_NAMES[p.grade] === name));
  const nextBand = bands.findIndex((b) => b.some((p) => p.n === next));
  const levels: Level[] = bands.map((ps, i) => ({
    name: BANDS[i],
    right: ps.length ? `${ps.filter((p) => recs[p.n]?.solved).length} of ${ps.length}` : 'Coming soon',
    body: <LevelTiles type={def.id} puzzles={ps.map((p) => ({ n: p.n }))} recs={recs} next={next} theme={def.theme} />,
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
        next={{ kicker: resume ? 'Resume' : 'Next', label: `#${next}`, href: `#/${def.id}/${next}` }}
        onHowTo={() => setModal('how')}
        about={<def.About />}
        settings={def.options?.length ? <PuzzleSettings puzzle={def} /> : undefined}
        endless={{ locked: !endlessOpen(solved, all.length), body: <EndlessPanel type={def.id} solved={solved} total={all.length} /> }}
      />
      {modal === 'how' && (
        <HowToModal name={def.name} theme={def.theme} kind="puzzle" onClose={() => setModal(null)} example={<PuzzleDemo def={def} />}
          techniques={<Techniques techniques={def.techniques} used={used} accent={def.theme.accent} />}>
          <def.Rules />
        </HowToModal>
      )}
    </>
  );
}
