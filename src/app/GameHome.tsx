import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Back, Close, InfoI, Instructions, Lock, Play, Star } from './icons';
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
  /** The level shown on arrival (first entry). */
  open: number[];
  accent: string;
  next: { label: string; href: string; kicker?: string };
  onHowTo: () => void;
  /** The story behind the game, shown when the intro card is opened. */
  about: ReactNode;
  /** The game's own settings, shown above the progress. */
  settings?: ReactNode;
  /** Endless, the last tab: locked until every numbered puzzle is solved. */
  endless?: { locked: boolean; body: ReactNode };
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

/**
 * The header runs full width from the top: the board art, then a panel in a
 * deep shade of the item's own colour with the name and intro on it.
 */
function heroColours(accent: string): React.CSSProperties {
  return {
    ['--deep' as string]: `color-mix(in srgb, ${accent} 58%, #12110e)`,
    ['--deep-sub' as string]: `color-mix(in srgb, ${accent} 22%, #ffffff)`,
  };
}

export const LEVEL_COLOURS = ['var(--lv-0)', 'var(--lv-1)', 'var(--lv-2)', 'var(--lv-3)'];

/** A level's mark: a ring that fills as it goes, then a solid disc with a tick once it's all done. */
function LevelMark({ done, total }: { done: number; total: number }) {
  if (total > 0 && done >= total) {
    return (
      <svg className="lv-mark" width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <circle cx="17" cy="17" r="16" fill="var(--lv)" />
        <path d="M10.5 17.5l4.2 4.2 8.8-9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  const r = 14;
  const c = 2 * Math.PI * r;
  const f = total ? done / total : 0;
  return (
    <svg className="lv-mark" width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <circle cx="17" cy="17" r={r} fill="none" stroke="color-mix(in srgb, var(--lv) 20%, var(--line))" strokeWidth="4" />
      {f > 0 && <circle cx="17" cy="17" r={r} fill="none" stroke="var(--lv)" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${Math.max(c * f, 0.5)} ${c}`} transform="rotate(-90 17 17)" />}
    </svg>
  );
}

const tabKey = (id: string) => `tabula:level:${id}`;

/**
 * The levels as tabs, one grid at a time, with Endless as the last tab. The bar
 * sticks under the top buttons once the page scrolls up to it. The tab you
 * picked is kept for the session, so coming back from a puzzle lands on it.
 */
function LevelTabs({ id, levels, parts, first, endless }: {
  id: string; levels: Level[]; parts: { total: number; done: number }[]; first: number; endless?: { locked: boolean; body: ReactNode };
}) {
  const count = levels.length + (endless ? 1 : 0);
  const [sel, setSel] = useState<number>(() => {
    const saved = Number(sessionStorage.getItem(tabKey(id)));
    return sessionStorage.getItem(tabKey(id)) !== null && saved >= 0 && saved < count ? saved : first;
  });
  const bar = useRef<HTMLElement>(null);
  // Once stuck, the bar gets a band of page colour behind it so the grid doesn't show through above it.
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const check = () => setStuck(window.scrollY > 0 && el.getBoundingClientRect().top <= parseFloat(getComputedStyle(el).top || '0') + 0.5);
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);
  const pick = (i: number) => {
    setSel(i);
    try { sessionStorage.setItem(tabKey(id), String(i)); } catch { /* private mode */ }
    // If the bar is stuck at the top, bring the start of the new grid into view.
    const el = bar.current;
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(el).top || '0');
      if (window.scrollY > top) window.scrollTo({ top, behavior: 'instant' });
    }
  };
  const isEndless = endless && sel === levels.length;
  return (
    <>
      <nav ref={bar} className={`lv-tabs${stuck ? ' stuck' : ''}`} role="tablist" aria-label="Levels">
        {levels.map((lv, i) => {
          const pt = parts[i] ?? { done: 0, total: 0 };
          return (
            <button key={lv.name} role="tab" aria-selected={sel === i} onClick={() => pick(i)} style={{ ['--lv' as string]: LEVEL_COLOURS[i] }}
              aria-label={`${lv.name}, ${lv.right}`}>
              <LevelMark done={pt.done} total={pt.total} />
              <span>{lv.name}</span>
            </button>
          );
        })}
        {endless && (
          <button role="tab" aria-selected={!!isEndless} onClick={() => pick(levels.length)} style={{ ['--lv' as string]: 'var(--sage)' }}
            aria-label={endless.locked ? 'Endless, locked' : 'Endless'}>
            <span className={`lv-mark lv-endless${endless.locked ? ' locked' : ''}`}>{endless.locked ? <Lock size={16} /> : <InfinityIcon />}</span>
            <span>Endless</span>
          </button>
        )}
      </nav>
      <div className="lv-panel" role="tabpanel">
        {isEndless ? endless.body : levels[Math.min(sel, levels.length - 1)]?.body}
      </div>
    </>
  );
}

const InfinityIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7.5 9a3 3 0 1 0 0 6c3 0 6-6 9-6a3 3 0 1 1 0 6c-3 0-6-6-9-6z" />
  </svg>
);

export function GameHome(p: GameHomeProps) {
  const d = useData();
  const fav = d.favourites.includes(p.id);
  const h = p.hero;
  const heroRef = useRef<HTMLElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  useLiveArt(artRef);
  const heroStyle = heroColours(p.accent);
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
      <section ref={heroRef} className="gh-hero" style={heroStyle}>
        <div className="gh-art" ref={artRef}>
          {h.art}
          <div className="fade" />
        </div>
        <button className="text" onClick={() => setAbout(true)} aria-label={`About ${h.title}`}>
          <div className="kicker">{h.kicker}</div>
          <h1>{h.title}</h1>
          <p>{h.intro}</p>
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
      {about && <AboutCard hero={h} accent={p.accent} onClose={() => setAbout(false)}>{p.about}</AboutCard>}

      <main className="gh-body">
        {p.settings}
        <LevelTabs id={p.id} levels={p.levels} parts={p.progress.parts} first={p.open[0] ?? 0} endless={p.endless} />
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
 * The intro card opens into the full story: a card with the same header on
 * top and the story below. No grow or slide: the panel simply appears.
 */
function AboutCard({ hero, accent, onClose, children }: { hero: GameHomeProps['hero']; accent: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="about-layer on" onClick={onClose}>
      <div className="about-card" role="dialog" aria-modal="true" aria-label={`About ${hero.title}`} onClick={(e) => e.stopPropagation()}>
        <div className="about-top gh-hero" style={heroColours(accent)}>
          <div className="gh-art">
            {hero.art}
            <div className="fade" />
          </div>
          <div className="about-head text">
            <div className="kicker">{hero.kicker}</div>
            <h2>{hero.title}</h2>
            <p>{hero.intro}</p>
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
