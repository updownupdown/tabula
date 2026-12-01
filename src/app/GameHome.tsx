import { ReactNode, useState } from 'react';
import { Back, Book, Chevron, Info, Play, Sliders, Star } from './icons';
import { toggleFavourite, useData } from './store';

/** One difficulty step (a puzzle band or an AI opponent). Index picks its shared colour. */
export interface Level {
  name: string;
  right: string;
  /** Shown when the block is open. */
  body: ReactNode;
}

export interface GameHomeProps {
  id: string;
  back: string;
  hero: {
    art: ReactNode;
    /** Background of the card, and the colour the art fades into behind the text. */
    bg: string;
    fade: string;
    ink: string;
    sub: string;
    kicker: string;
    title: string;
    intro: string;
  };
  progress: { label: string; right: string; parts: { total: number; done: number }[] };
  levels: Level[];
  /** Levels open on arrival. */
  open: number[];
  accent: string;
  next: { label: string; href: string; kicker?: string };
  onHowTo: () => void;
  onAbout: () => void;
  /** Only when the game has its own settings. */
  onSettings?: () => void;
}

export const LEVEL_COLOURS = ['var(--lv-0)', 'var(--lv-1)', 'var(--lv-2)', 'var(--lv-3)'];

export function GameHome(p: GameHomeProps) {
  const d = useData();
  const fav = d.favourites.includes(p.id);
  const [open, setOpen] = useState(() => new Set(p.open));
  const toggle = (i: number) => setOpen((s) => {
    const n = new Set(s);
    if (n.has(i)) n.delete(i); else n.add(i);
    return n;
  });
  const h = p.hero;
  return (
    <>
      <section className="gh-hero" style={{ background: h.bg, color: h.ink, maxWidth: 456, marginInline: 'max(12px, calc(50% - 228px))' }}>
        {h.art}
        <div className="fade" style={{ background: `linear-gradient(180deg, transparent 34%, ${h.fade} 64%)` }} />
        <div className="icons">
          <a className="round-btn" href={p.back} aria-label="Back"><Back /></a>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className={`round-btn${fav ? ' star-on' : ''}`} aria-pressed={fav} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} onClick={() => toggleFavourite(p.id)}><Star filled={fav} /></button>
            <button className="round-btn" aria-label="About" onClick={p.onAbout}><Info /></button>
            {p.onSettings && <button className="round-btn" aria-label={`${h.title} settings`} onClick={p.onSettings}><Sliders /></button>}
          </div>
        </div>
        <div className="text">
          <div className="kicker" style={{ color: h.sub }}>{h.kicker}</div>
          <h1>{h.title}</h1>
          <p style={{ color: h.sub }}>{h.intro}</p>
        </div>
      </section>

      <main className="gh-body">
        <section className="gh-progress" aria-label={p.progress.label}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: 15, fontWeight: 600 }}>{p.progress.label}</span>
            <span className="num muted" style={{ fontSize: 14 }}>{p.progress.right}</span>
          </div>
          <div className="segs">
            {p.progress.parts.map((x, i) => (
              <div key={i} style={{ flex: x.total, background: `color-mix(in srgb, ${LEVEL_COLOURS[i]} 18%, var(--chip))` }}>
                <div style={{ width: `${(100 * x.done) / Math.max(1, x.total)}%`, background: LEVEL_COLOURS[i] }} />
              </div>
            ))}
          </div>
        </section>

        {p.levels.map((lv, i) => {
          const isOpen = open.has(i);
          return (
            <section key={lv.name} className="gh-level">
              <button aria-expanded={isOpen} onClick={() => toggle(i)}>
                <span className="lv-name" style={{ color: LEVEL_COLOURS[i] }}>{lv.name}</span>
                <span className="lv-right">{lv.right}</span>
                <span className="muted" style={{ display: 'flex' }}><Chevron open={isOpen} /></span>
              </button>
              {isOpen && <div className="lv-body">{lv.body}</div>}
            </section>
          );
        })}
      </main>

      <div className="gh-float">
        <div>
          <button className="how" onClick={p.onHowTo}><Book />How to play</button>
          <a className="next" href={p.next.href} style={{ background: p.accent }}>
            <span className="lines"><span style={{ opacity: 0.85 }}>{p.next.kicker ?? 'Next'}</span><span style={{ fontWeight: 600 }}>{p.next.label}</span></span>
            <span className="play"><Play /></span>
          </a>
        </div>
      </div>
    </>
  );
}
