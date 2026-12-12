import { EndlessPanel, endlessOpen } from '../endless/EndlessCard';
import { Techniques } from './Techniques';
import { TentsDemo } from './Demo';
import { useState } from 'react';
import { GameHome, Level } from './GameHome';
import { HowToModal, TENTS_THEME } from './HowToModal';
import { useData } from './store';
import { PACK } from './tents/pack';
import { GRADE_NAMES } from '../packs/types';
import { TECHNIQUES } from '../engine/tents/solver';
import { TentsRules } from './tents/Rules';

export const MASTERY = 3;
const BANDS = ['Easy', 'Medium', 'Hard', 'Expert'];

const pine = (x: number, y: number, k: number) => (
  <g transform={`translate(${x} ${y}) scale(${k}) translate(-50 -90)`}>
    <rect x="46" y="74" width="8" height="16" rx="2" fill="var(--trunk)" />
    <path d="M50 8 L74 42 L26 42 Z M50 26 L80 62 L20 62 Z M50 44 L86 80 L14 80 Z" fill="var(--tree)" />
    <path d="M50 8 L74 42 L50 42 Z M50 26 L80 62 L50 62 Z M50 44 L86 80 L50 80 Z" fill="var(--tree-dark)" />
  </g>
);
const tent = (x: number, y: number, k: number) => (
  <g transform={`translate(${x} ${y}) scale(${k}) translate(-50 -84)`}>
    <path d="M32 20 L70 26 L90 84 L54 84 Z" fill="var(--tent-dark)" />
    <path d="M10 84 L32 20 L54 84 Z" fill="var(--tent)" />
    <path d="M32 44 L24 84 L40 84 Z" fill="var(--tent-door)" />
    <path d="M32 20 L70 26" stroke="var(--tent-rope)" strokeWidth="2.5" strokeLinecap="round" />
  </g>
);

export const TentsArt = () => (
  <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    <rect width="366" height="300" fill="var(--tents-sky)" />
    <circle cx="300" cy="78" r="22" fill="var(--tents-sun)" />
    <path d="M0 128 C70 96 130 106 200 122 S310 94 366 112 V300 H0Z" fill="var(--tents-hill)" />
    <path d="M0 156 C90 134 170 148 240 154 S330 138 366 146 V300 H0Z" fill="var(--tents-hill-2)" />
    {pine(36, 130, 0.46)}{pine(68, 140, 0.32)}{pine(326, 134, 0.44)}{pine(290, 146, 0.3)}
    {tent(160, 142, 0.56)}{pine(218, 140, 0.52)}
  </svg>
);

export function TentsList() {
  const d = useData();
  const [modal, setModal] = useState<null | 'how'>(null);
  const recs = d.puzzles.tents ?? {};
  const used = d.techniques.tents ?? {};
  const next = PACK.puzzles.find((p) => !recs[p.n]?.solved)?.n ?? 1;
  const solved = PACK.puzzles.filter((p) => recs[p.n]?.solved).length;

  const bands = BANDS.map((name) => PACK.puzzles.filter((p) => GRADE_NAMES[p.grade] === name));
  const nextBand = bands.findIndex((b) => b.some((p) => p.n === next));
  const levels: Level[] = bands.map((ps, i) => {
    const done = ps.filter((p) => recs[p.n]?.solved).length;
    return {
      name: BANDS[i],
      right: ps.length ? `${done} of ${ps.length}` : 'Coming soon',
      body: (
        <div className="gh-tiles">
          {ps.map((p) => {
            const r = recs[p.n];
            const style: React.CSSProperties = r?.solved
              ? { background: 'var(--tents)', color: '#fff' }
              : p.n === next
                ? { background: 'var(--card)', boxShadow: 'inset 0 0 0 2.5px var(--tents)', fontWeight: 700 }
                : r?.board
                  ? { background: 'var(--card)', boxShadow: 'inset 0 0 0 1.5px var(--faint)' }
                  : { background: 'var(--card)', color: 'var(--muted)', boxShadow: 'inset 0 0 0 1px var(--line)' };
            return (
              <a key={p.n} href={`#/tents/${p.n}`} aria-label={`Puzzle ${p.n}, ${p.rows} by ${p.cols}${r?.solved ? (r.clean ? ', solved clean' : ', solved') : ''}`} style={style}>
                {p.n}
                {r?.clean && <span className="clean-dot" aria-hidden="true" />}
              </a>
            );
          })}
        </div>
      ),
    };
  });

  return (
    <>
      <GameHome
        id="tents"
        back="#/puzzles"
        hero={{
          art: <TentsArt />, bg: 'var(--tents-sky)', fade: 'var(--tents-hill-2)', ink: 'var(--ink)', sub: 'var(--tents-ink)',
          kicker: 'Netherlands · 1989', title: 'Tents',
          intro: 'Every tree needs one tent beside it, and no two tents may touch, not even at a corner.',
        }}
        progress={{ label: 'Progress', right: `${solved} of ${PACK.puzzles.length}`, parts: bands.map((ps) => ({ total: ps.length, done: ps.filter((p) => recs[p.n]?.solved).length })) }}
        levels={levels}
        open={[Math.max(0, nextBand)]}
        accent="var(--tents)"
        next={{ label: `#${next}`, href: `#/tents/${next}` }}
        onHowTo={() => setModal('how')}
        endless={{ locked: !endlessOpen(solved, PACK.puzzles.length), body: <EndlessPanel type="tents" solved={solved} total={PACK.puzzles.length} /> }}
        about={<TentsAbout />}
      />
      {modal === 'how' && (
        <HowToModal name="Tents" theme={TENTS_THEME} kind="puzzle" onClose={() => setModal(null)} example={<TentsDemo />}
          techniques={<Techniques techniques={TECHNIQUES} used={used} accent={'var(--tents)'} />}>
          <TentsRules />
        </HowToModal>
      )}
    </>
  );
}

function TentsAbout() {
  return (
    <>
      <p>Tents was invented by Léon Balmaekers in the Netherlands in 1989 and first appeared in the Dutch puzzle magazine Breinbrekers. It is also known as Tents and Trees.</p>
      <p>It is a placement puzzle: every tent belongs to one tree, so the counts on the edges and the no-touching rule have to work together. That pairing is what makes it unusual.</p>
      <p>Every puzzle here has exactly one solution, found by reasoning alone. Numbers run from easiest to hardest, and the difficulty comes from the hardest technique a puzzle needs.</p>
    </>
  );
}
