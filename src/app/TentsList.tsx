import { useState } from 'react';
import { ICONS } from './catalog';
import { Back, Star } from './icons';
import { toggleFavourite, useData } from './store';
import { chapters, PACK } from './tents/pack';
import { GRADE_NAMES } from '../packs/types';
import { TECHNIQUES } from '../engine/tents/solver';
import { Modal } from './Settings';
import { TentsRules } from './tents/Rules';

export const MASTERY = 3;

export function TentsList() {
  const d = useData();
  const [rules, setRules] = useState(false);
  const [techs, setTechs] = useState(false);
  const fav = d.favourites.includes('tents');
  const recs = d.puzzles.tents ?? {};
  const used = d.techniques.tents ?? {};
  const mastered = TECHNIQUES.filter((t) => (used[t.id] ?? 0) >= MASTERY).length;
  const next = PACK.puzzles.find((p) => !recs[p.n]?.solved)?.n ?? 1;
  const nextTech = TECHNIQUES.find((t) => (used[t.id] ?? 0) < MASTERY);

  return (
    <main className="screen">
      <nav style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <a className="round-btn" href="#/puzzles" aria-label="Back to puzzles"><Back /></a>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className={`round-btn${fav ? ' star-on' : ''}`} aria-pressed={fav} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} onClick={() => toggleFavourite('tents')}><Star filled={fav} /></button>
          <button className="pill-btn" onClick={() => setRules(true)}>How to play</button>
        </div>
      </nav>

      <header style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <div style={{ width: 72, height: 72, borderRadius: 20, background: 'var(--tents-tint)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ICONS.TentsIcon size={50} />
        </div>
        <div>
          <h1 style={{ fontSize: 32, fontWeight: 600, letterSpacing: '-0.02em' }}>Tents</h1>
          <p className="muted" style={{ fontSize: 15, marginTop: 2 }}>A tent beside every tree. Tents never touch.</p>
        </div>
      </header>

      <button onClick={() => setTechs(true)} style={{ background: 'var(--card)', borderRadius: 20, padding: 16, boxShadow: 'var(--shadow)', border: 0, textAlign: 'left' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>Techniques</h2>
          <span className="muted" style={{ fontSize: 13 }}>{mastered} of {TECHNIQUES.length} mastered</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${TECHNIQUES.length}, minmax(0,1fr))`, gap: 6, marginTop: 12 }}>
          {TECHNIQUES.map((t) => {
            const n = used[t.id] ?? 0;
            return <div key={t.id} style={{ height: 8, borderRadius: 4, background: n >= MASTERY ? 'var(--tents)' : n > 0 ? 'color-mix(in srgb, var(--tents) 35%, var(--chip))' : 'var(--chip)' }} />;
          })}
        </div>
        {nextTech && (
          <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>
            Next to learn: <span style={{ color: 'var(--ink)', fontWeight: 500 }}>{nextTech.name}</span>
          </p>
        )}
      </button>

      {chapters().map((ch) => (
        <section key={ch.index} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '0 2px' }}>
            <h2 style={{ fontSize: 17, fontWeight: 600 }}>
              Chapter {ch.index + 1} <span className="muted" style={{ fontWeight: 400 }}>· {ch.first} to {ch.last}</span>
            </h2>
            <span className="muted" style={{ fontSize: 13 }}>{[...new Set(ch.grades.map((g) => GRADE_NAMES[g]))].join(' to ')} · {ch.size}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 8 }}>
            {PACK.puzzles.slice(ch.first - 1, ch.last).map((p) => {
              const r = recs[p.n];
              const style: React.CSSProperties = r?.solved
                ? { background: 'var(--tents)', color: '#fff' }
                : p.n === next
                  ? { background: 'var(--card)', boxShadow: 'inset 0 0 0 2px var(--tents)', fontWeight: 700 }
                  : r?.board
                    ? { background: 'var(--card)', boxShadow: 'inset 0 0 0 1.5px var(--faint)', color: 'var(--ink)' }
                    : { background: 'var(--card)', color: 'var(--muted)', boxShadow: 'inset 0 0 0 1px var(--line)' };
              return (
                <a key={p.n} href={`#/tents/${p.n}`} className="num" aria-label={`Puzzle ${p.n}${r?.solved ? ', solved' : ''}`}
                  style={{ height: 56, borderRadius: 14, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 500, ...style }}>
                  {p.n}
                  {r?.clean && <span style={{ width: 4, height: 4, borderRadius: 2, background: '#fff', marginTop: 3, opacity: 0.85 }} />}
                </a>
              );
            })}
          </div>
        </section>
      ))}

      <p className="muted" style={{ fontSize: 13, textAlign: 'center' }}>A dot marks a clean solve: no hints, no mistakes.</p>

      {rules && <Modal onClose={() => setRules(false)} title="How to play Tents"><TentsRules /></Modal>}
      {techs && (
        <Modal onClose={() => setTechs(false)} title="Techniques">
          <p className="muted" style={{ fontSize: 14 }}>Use a technique {MASTERY} times without a hint to master it.</p>
          <ol style={{ listStyle: 'none', padding: 0, margin: '14px 0 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
            {TECHNIQUES.map((t) => {
              const n = Math.min(used[t.id] ?? 0, MASTERY);
              return (
                <li key={t.id} style={{ display: 'flex', gap: 12 }}>
                  <span className="num" style={{ width: 28, height: 28, borderRadius: 14, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600, background: n >= MASTERY ? 'var(--tents)' : 'var(--chip)', color: n >= MASTERY ? '#fff' : 'var(--ink-2)' }}>{t.tier}</span>
                  <div>
                    <div style={{ fontWeight: 600 }}>{t.name} <span className="muted num" style={{ fontWeight: 400, fontSize: 13 }}>{n}/{MASTERY}</span></div>
                    <div className="muted" style={{ fontSize: 14, marginTop: 2, lineHeight: 1.4 }}>{t.summary}</div>
                  </div>
                </li>
              );
            })}
          </ol>
        </Modal>
      )}
    </main>
  );
}
