import { useState } from 'react';
import { CATALOG } from './catalog';
import { Gear } from './icons';
import { Data, record, useData } from './store';
import { PACK } from './tents/pack';
import { GRADE_NAMES } from '../packs/types';
import { SettingsSheet } from './Settings';

function nextUnsolved(d: Data, type: string): number {
  const recs = d.puzzles[type] ?? {};
  for (const p of PACK.puzzles) if (!recs[p.n]?.solved) return p.n;
  return PACK.puzzles.length;
}

function solvedCount(d: Data, type: string) {
  return Object.values(d.puzzles[type] ?? {}).filter((r) => r.solved).length;
}

function fmtTime(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function Home() {
  const d = useData();
  const [settings, setSettings] = useState(false);
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  const last = d.lastPlayed;
  const lastRec = last ? record(d, last.type, last.n) : undefined;
  const cont = last && lastRec && !lastRec.solved && lastRec.board ? last : { type: 'tents', n: nextUnsolved(d, 'tents') };
  const contPuzzle = PACK.puzzles[cont.n - 1];
  const contRec = record(d, cont.type, cont.n);

  return (
    <main className="screen">
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src={`${import.meta.env.BASE_URL}icon.svg`} width={32} height={32} alt="" style={{ borderRadius: 8 }} />
          <h1 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em' }}>Tabula</h1>
          <span className="muted" style={{ fontSize: 13 }}>{today}</span>
        </div>
        <button className="round-btn" aria-label="Settings" onClick={() => setSettings(true)}><Gear /></button>
      </header>

      <a href={`#/${cont.type}/${cont.n}`} style={{ display: 'block', borderRadius: 24, background: 'var(--hero)', color: 'var(--hero-ink)', padding: '18px 20px' }}>
        <div style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', opacity: 0.7 }}>{contRec.board ? 'Continue' : 'Up next'}</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
          <span style={{ fontSize: 24, fontWeight: 600 }}>Tents</span>
          <span style={{ fontSize: 24, fontWeight: 300, opacity: 0.85 }}>No. {cont.n}</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
          <span className="chip" style={{ background: 'var(--tents)', color: '#fff' }}>{GRADE_NAMES[contPuzzle.grade]}</span>
          <span className="num" style={{ fontSize: 13, opacity: 0.7 }}>
            {contPuzzle.rows}×{contPuzzle.cols}{contRec.elapsed > 0 && !contRec.solved ? ` · ${fmtTime(contRec.elapsed)} so far` : ''}
          </span>
        </div>
      </a>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="section-head"><h2>Puzzles</h2><span className="muted" style={{ fontSize: 13 }}>Every puzzle proven unique</span></div>
        {CATALOG.filter((c) => c.kind === 'puzzle').map((c) => {
          const solved = c.ready ? solvedCount(d, c.id) : 0;
          const total = c.ready ? PACK.puzzles.length : 0;
          const Row = c.ready ? 'a' : 'div';
          return (
            <Row key={c.id} className="row" href={c.ready ? `#/${c.id}` : undefined} aria-disabled={!c.ready}>
              <div className="tile" style={{ background: c.tint }}>{c.icon}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="name">{c.name}</div>
                <div className="sub">{c.ready ? `Next: No. ${nextUnsolved(d, c.id)} · ${GRADE_NAMES[PACK.puzzles[nextUnsolved(d, c.id) - 1].grade]}` : 'Coming soon'}</div>
              </div>
              {c.ready && (
                <div className="num muted" style={{ fontSize: 13, textAlign: 'right' }}>
                  {solved} / {total}
                  <div className="bar"><div style={{ width: `${(solved / total) * 100}%`, background: c.color }} /></div>
                </div>
              )}
            </Row>
          );
        })}
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="section-head"><h2>Games</h2><span className="muted" style={{ fontSize: 13 }}>Against the computer</span></div>
        {CATALOG.filter((c) => c.kind === 'game').map((c) => (
          <div key={c.id} className="row" aria-disabled="true">
            <div className="tile" style={{ background: c.tint }}>{c.icon}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="name">{c.name}</div>
              <div className="sub">Coming soon</div>
            </div>
          </div>
        ))}
      </section>

      <p className="muted" style={{ textAlign: 'center', fontSize: 13 }}>More puzzles and games arrive one or two at a time.</p>
      {settings && <SettingsSheet onClose={() => setSettings(false)} />}
    </main>
  );
}
