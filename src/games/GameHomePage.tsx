import { GameDemo } from '../app/Demo';
import { useState } from 'react';
import { GameHome, Level, LEVEL_COLOURS } from '../app/GameHome';
import { Modal } from '../app/Settings';
import { gameRecord, useData } from '../app/store';
import { GameDef, LEVELS } from './kit';

/** The home screen of a two-player game: story, record, and the four opponents. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function GameHomePage({ def }: { def: GameDef<any, any> }) {
  const d = useData();
  const [modal, setModal] = useState<null | 'how' | 'about'>(null);
  const rec = gameRecord(d, def.id);
  const beaten = LEVELS.map((_, i) => (rec.results[i]?.w ?? 0) > 0);
  // Suggested opponent: the one you're playing, else the first not yet beaten.
  const suggest = rec.current?.level ?? Math.max(0, beaten.indexOf(false) === -1 ? 3 : beaten.indexOf(false));
  const levels: Level[] = LEVELS.map((lv, i) => {
    const r = rec.results[i] ?? { w: 0, l: 0, d: 0 };
    const played = r.w + r.l + r.d;
    const inProgress = rec.current?.level === i;
    return {
      name: lv.name,
      right: played ? `${r.w}–${r.l}${r.d ? `–${r.d}` : ''}` : inProgress ? 'In progress' : 'Not played',
      body: (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 4 }}>
          <p className="muted" style={{ fontSize: 14, lineHeight: 1.45 }}>{lv.blurb}</p>
          {played > 0 && (
            <div className="num" style={{ display: 'flex', gap: 14, fontSize: 14 }}>
              <span><strong>{r.w}</strong> <span className="muted">won</span></span>
              <span><strong>{r.l}</strong> <span className="muted">lost</span></span>
              {r.d > 0 && <span><strong>{r.d}</strong> <span className="muted">drawn</span></span>}
            </div>
          )}
          <a className="big-btn" href={`#/${def.id}/${i + 1}`} style={{ flex: 'none', background: LEVEL_COLOURS[i], color: '#fff' }}>
            {inProgress ? 'Continue game' : `Play ${lv.name}`}
          </a>
        </div>
      ),
    };
  });

  return (
    <>
      <GameHome
        id={def.id}
        back="#/games"
        hero={{ art: <def.Art />, bg: def.theme.sky, fade: def.theme.fade, ink: 'var(--ink)', sub: def.theme.ink, kicker: def.kicker, title: def.name, intro: def.intro }}
        progress={{ label: 'Opponents beaten', right: `${beaten.filter(Boolean).length} of 4`, parts: beaten.map((b) => ({ total: 1, done: b ? 1 : 0 })) }}
        levels={levels}
        open={[suggest]}
        accent={def.theme.accent}
        next={{ kicker: rec.current ? 'Continue' : 'Play', label: `vs ${LEVELS[suggest].name}`, href: `#/${def.id}/${suggest + 1}` }}
        onHowTo={() => setModal('how')}
        onAbout={() => setModal('about')}
      />
      {modal === 'how' && <Modal onClose={() => setModal(null)} title={`How to play ${def.name}`}><GameDemo def={def} /><def.Rules /></Modal>}
      {modal === 'about' && <Modal onClose={() => setModal(null)} title={`About ${def.name}`}><div className="about"><def.About /></div></Modal>}
    </>
  );
}
