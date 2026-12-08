import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Back, Chevron, Close, InfoI, Instructions, Play, Star } from './icons';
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
  /** The story behind the game, shown when the intro card is opened. */
  about: ReactNode;
  /** The game's own settings, shown above the progress. */
  settings?: ReactNode;
  /** Personal stats, shown under the levels. */
  stats?: ReactNode;
  /** The Endless block, between the levels and the stats. */
  endless?: ReactNode;
}

/**
 * Living header: the art draws itself in once when the page opens. Tiles and
 * pieces appear in the order they are drawn, lines trace themselves, and the
 * big background shapes stay put. Off when the phone asks for reduced motion.
 */
function useLiveArt(host: React.RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const svg = host.current?.querySelector(':scope > svg') as SVGSVGElement | null;
    if (!svg || typeof svg.animate !== 'function') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const vb = svg.viewBox.baseVal;
    const area = (vb && vb.width ? vb.width * vb.height : 366 * 300);
    const shapes = Array.from(svg.querySelectorAll('rect, circle, ellipse, path, polygon, polyline, line, text')) as SVGGraphicsElement[];
    const live: { el: SVGGraphicsElement; draw: boolean; scale: boolean }[] = [];
    for (const el of shapes) {
      if (el.closest('defs, clipPath, mask, pattern, linearGradient, radialGradient')) continue;
      let b: DOMRect;
      try { b = el.getBBox(); } catch { continue; }
      if (b.width * b.height > area * 0.2) continue;
      const cs = getComputedStyle(el);
      const fill = el.getAttribute('fill') ?? cs.fill;
      const stroked = (el.getAttribute('stroke') ?? cs.stroke) !== 'none' && !el.getAttribute('stroke-dasharray');
      const draw = stroked && (fill === 'none' || fill === 'transparent') && el instanceof SVGGeometryElement;
      live.push({ el, draw, scale: !draw && !el.hasAttribute('transform') && el.tagName !== 'text' });
    }
    if (live.length < 3) return;
    const n = live.length;
    const anims: Animation[] = [];
    live.forEach(({ el, draw, scale }, i) => {
      const delay = 120 + (i / n) * 900;
      if (draw) {
        el.setAttribute('pathLength', '1');
        anims.push(el.animate([{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], { duration: 520, delay, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'backwards' }));
        anims[anims.length - 1].onfinish = () => el.removeAttribute('pathLength');
      } else {
        const st = el.style;
        if (scale) { st.transformBox = 'fill-box'; st.transformOrigin = 'center'; }
        anims.push(el.animate(scale ? [{ opacity: 0, transform: 'scale(.55)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 0 }, { opacity: 1 }],
          { duration: 360, delay, easing: 'cubic-bezier(.3,1.25,.5,1)', fill: 'backwards' }));
      }
    });
    return () => anims.forEach((a) => a.cancel());
  }, [host]);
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
  const heroRef = useRef<HTMLElement>(null);
  useLiveArt(heroRef);
  const [about, setAbout] = useState(false);
  const [spin, setSpin] = useState(0);
  // The Next label is big when it fits, and steps down until it does.
  const fitLine = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = fitLine.current;
    if (!el) return;
    const fit = () => {
      for (let px = 22; px >= 15; px--) { el.style.fontSize = `${px}px`; if (el.scrollWidth <= el.clientWidth + 0.5) break; }
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [p.next.label, p.next.kicker]);
  return (
    <>
      <section ref={heroRef} className="gh-hero" style={{ background: h.bg, color: h.ink, maxWidth: 456, marginInline: 'max(12px, calc(50% - 228px))' }}>
        {h.art}
        <div className="fade" style={{ background: `linear-gradient(180deg, transparent 16%, ${h.fade} 50%)` }} />
        <button className="text" onClick={() => setAbout(true)} aria-label={`About ${h.title}`}>
          <div className="kicker" style={{ color: h.sub }}>{h.kicker}</div>
          <h1>{h.title}</h1>
          <p style={{ color: h.sub }}>{h.intro}</p>
        </button>
      </section>
      {/* How to play on the left; About and favourite on the right. They stay on top while the page scrolls. */}
      <div className="gh-icons">
        <button className="round-btn how-pill" onClick={p.onHowTo}><Instructions />How to play</button>
        <div className="gh-icons-r">
          <button className="round-btn" aria-label={`About ${h.title}`} onClick={() => setAbout(true)}><InfoI /></button>
          <button className={`round-btn${fav ? ' star-on' : ''}`} aria-pressed={fav} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} onClick={() => { setSpin((n) => n + 1); toggleFavourite(p.id); }}>
            <span key={spin} className={spin ? (fav ? 'star-spin on' : 'star-spin') : undefined}><Star filled={fav} /></span>
            {spin > 0 && fav && <span key={`r${spin}`} className="star-ring" />}
          </button>
        </div>
      </div>
      {about && <AboutCard hero={h} from={heroRef} onClose={() => setAbout(false)}>{p.about}</AboutCard>}

      <main className="gh-body">
        {p.settings}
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
        {p.endless}
        {p.stats}
      </main>

      <div className="gh-float">
        <div>
          <a className="how back" href={p.back}><Back />Back</a>
          <a className="next" href={p.next.href} style={{ background: p.accent }}>
            <span className="line" ref={fitLine}><span className="k">{p.next.kicker ?? 'Next'}:</span> <b>{p.next.label}</b></span>
            <span className="play"><Play /></span>
          </a>
        </div>
      </div>
    </>
  );
}

/**
 * The intro card opens into the full story. The top of the panel is the
 * header itself, drawn in the same place, so the two line up; the story
 * follows below on a plain card. No grow or slide: the panel simply appears.
 */
function AboutCard({ hero, from, onClose, children }: { hero: GameHomeProps['hero']; from: React.RefObject<HTMLElement | null>; onClose: () => void; children: ReactNode }) {
  const [box] = useState(() => {
    const r = from.current?.getBoundingClientRect();
    return r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  const wide = window.innerWidth >= 900;
  const place: React.CSSProperties = box && !wide ? { position: 'absolute', top: Math.max(0, box.top), left: box.left, width: box.width, bottom: 'calc(env(safe-area-inset-bottom) + 12px)' } : {};
  return (
    <div className="about-layer on" onClick={onClose}>
      <div className="about-card" role="dialog" aria-modal="true" aria-label={`About ${hero.title}`} style={place} onClick={(e) => e.stopPropagation()}>
        <div className="about-top" style={{ background: hero.bg, color: hero.ink, height: box?.height ?? 300 }}>
          {hero.art}
          <div className="fade" style={{ background: `linear-gradient(180deg, transparent 16%, ${hero.fade} 50%)` }} />
          <div className="about-head">
            <div className="kicker" style={{ color: hero.sub }}>{hero.kicker}</div>
            <h2>{hero.title}</h2>
            <p style={{ color: hero.sub }}>{hero.intro}</p>
          </div>
        </div>
        <button className="modal-x about-close" aria-label="Close" onClick={onClose}><Close size={28} /></button>
        <div className="about-text on">
          <div className="about" style={{ ['--about-lead' as string]: hero.sub }}>{children}</div>
        </div>
      </div>
    </div>
  );
}
