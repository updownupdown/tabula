import { ReactNode, useEffect, useRef, useState } from 'react';
import { byId, CATALOG, CatalogEntry, eraOf, ERAS, GAME_FAMILIES, PUZZLE_FAMILIES, REGIONS } from './catalog';
import { GridIcon, HomeIcon, Logo, Play, Resume, Sliders, Star, StonesIcon } from './icons';
import { Data, record, update, useData } from './store';
import { GRADE_NAMES } from '../packs/types';
import { SettingsModal } from './Settings';
import type { Tab } from './router';
import { GAMES, KIT, PLAYABLE } from './registry';
import { LEVELS } from '../games/kit';
import { BoardArt, hasBoardArt } from './art/BoardArt';

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'today', label: 'Home', icon: <HomeIcon /> },
  { id: 'puzzles', label: 'Puzzles', icon: <GridIcon /> },
  { id: 'games', label: 'Games', icon: <StonesIcon /> },
];

function nextUnsolved(d: Data, type: string): number {
  const recs = d.puzzles[type] ?? {};
  const list = PLAYABLE[type].list;
  for (const p of list) if (!recs[p.n]?.solved) return p.n;
  return list.length;
}

const gradeOf = (type: string, n: number) => GRADE_NAMES[PLAYABLE[type].list[n - 1].grade];

/** Same puzzle for everyone on a given local date: the puzzles take turns, drawn from Medium and Hard. */
export function dailyPuzzle(date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const h = Math.imul(day ^ 0x9e3779b9, 2654435761) >>> 0;
  const types = Object.keys(PLAYABLE);
  const type = types[day % types.length];
  const pool = PLAYABLE[type].list.filter((p) => p.grade === 3 || p.grade === 4);
  return { type, n: pool[h % pool.length].n };
}

function fmtTime(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** An item's face: its header art, its colours and its kicker, the same everywhere it appears. */
export function faceOf(id: string) {
  const c = byId(id)!;
  const def = c.kind === 'puzzle' ? KIT[id] : GAMES[id];
  const Art = c.kind === 'puzzle' ? PLAYABLE[id]?.Art : GAMES[id]?.Art;
  return {
    c, Art,
    sky: def?.theme.sky ?? c.tint,
    accent: def?.theme.accent ?? c.color,
    ink: def?.theme.ink ?? c.inkColor,
    kicker: def?.kicker ?? (id === 'tents' ? 'Netherlands · 1989' : c.origin.place),
  };
}

/** The art, cropped square from the top middle, as a thumbnail. */
export function Thumb({ id, size = 64 }: { id: string; size?: number }) {
  const f = faceOf(id);
  return (
    <span className="thumb" style={{ width: size, height: size, background: f.sky }} aria-hidden="true">
      {hasBoardArt(id) ? <BoardArt id={id} thumb bg={f.sky} /> : f.Art ? <f.Art /> : f.c.icon}
    </span>
  );
}

/** The one card used across Home and the lists: thumbnail, small caps label, name, details. */
export function ItemCard({ id, label, title, meta, href, right, fav, disabled }: {
  id: string; label?: string; title?: string; meta?: ReactNode; href?: string; right?: ReactNode; fav?: boolean; disabled?: boolean;
}) {
  const f = faceOf(id);
  const Tag = href && !disabled ? 'a' : 'div';
  return (
    <Tag className="item-card" href={href && !disabled ? href : undefined} aria-disabled={disabled || undefined} style={{ ['--a' as string]: f.accent, ['--a-ink' as string]: f.ink, ['--a-sky' as string]: f.sky }}>
      <Thumb id={id} />
      <span className="body">
        {label && <span className="kicker">{label}</span>}
        <span className="name">{title ?? f.c.name}</span>
        {meta && <span className="meta num">{meta}</span>}
      </span>
      {fav && <span className="star-on fav-star" aria-label="Favourite"><Star filled size={20} /></span>}
      {right}
    </Tag>
  );
}

/** A puzzle's number, as "#12", a little larger than the text around it. */
const No = ({ n }: { n: number }) => <span className="no">#{n}</span>;

const GoButton = () => <span className="go" aria-hidden="true"><Play /></span>;

/** The puzzle of the day, as the shared card with a play button. */
function DailyCard() {
  const d = useData();
  const { type, n } = dailyPuzzle();
  const P = PLAYABLE[type];
  const r = record(d, type, n);
  const status = r.solved ? 'Solved' : r.elapsed > 0 ? `${fmtTime(r.elapsed)} so far` : P.size(n);
  return <ItemCard id={type} label="Puzzle of the day" meta={<><No n={n} /> · {gradeOf(type, n)} · {status}</>} href={`#/${type}/${n}`} right={<GoButton />} />;
}

function EntryRow({ c, d, brief }: { c: CatalogEntry; d: Data; brief?: boolean }) {
  const fav = d.favourites.includes(c.id);
  const ok = c.ready && !!PLAYABLE[c.id];
  const solved = ok ? Object.values(d.puzzles[c.id] ?? {}).filter((r) => r.solved).length : 0;
  const next = ok ? nextUnsolved(d, c.id) : 0;
  let meta: ReactNode;
  if (ok) meta = brief ? <No n={next} /> : <>Next: <No n={next} /> · {gradeOf(c.id, next)}{solved ? ` · ${solved} solved` : ''}</>;
  else if (c.kind === 'game') {
    const beaten = Object.values(d.games?.[c.id]?.results ?? {}).filter((r) => r.w > 0).length;
    meta = d.games?.[c.id]?.current ? 'Game in progress' : beaten ? `${beaten} of 4 opponents beaten` : c.tagline;
  } else meta = 'Coming soon';
  return <ItemCard id={c.id} meta={meta} href={`#/${c.id}`} fav={fav} disabled={!c.ready} />;
}

type Grouping = { id: string; label: string; group: (c: CatalogEntry) => string; order: string[]; sort?: (a: CatalogEntry, b: CatalogEntry) => number };
const AZ: Grouping = { id: 'az', label: 'A to Z', group: (c) => c.name[0].toUpperCase(), order: [], sort: (a, b) => a.name.localeCompare(b.name) };
const REGION: Grouping = { id: 'region', label: 'Region', group: (c) => c.origin.region, order: REGIONS };
const ERA: Grouping = { id: 'era', label: 'Era', group: (c) => eraOf(c.origin.year), order: ERAS.map((e) => e.name), sort: (a, b) => a.origin.year - b.origin.year };
const GROUPINGS: Record<'puzzle' | 'game', Grouping[]> = {
  puzzle: [AZ, { id: 'type', label: 'Type', group: (c) => c.family, order: PUZZLE_FAMILIES }, REGION, ERA],
  game: [AZ, { id: 'type', label: 'Type', group: (c) => c.family, order: GAME_FAMILIES }, REGION, ERA],
};

function Listing({ kind }: { kind: 'puzzle' | 'game' }) {
  const d = useData();
  const options = GROUPINGS[kind];
  const g = options.find((o) => o.id === d.listSort?.[kind]) ?? options[0];
  const all = CATALOG.filter((c) => c.kind === kind);
  const favs = all.filter((c) => d.favourites.includes(c.id));
  const rest = all.filter((c) => !d.favourites.includes(c.id)).sort(g.sort ?? (() => 0));
  const names = [...new Set(rest.map(g.group))].sort((a, b) => (g.order.length ? g.order.indexOf(a) - g.order.indexOf(b) : a.localeCompare(b)));
  return (
    <>
      <div className="seg" role="group" aria-label="Group by">
        {options.map((o) => (
          <button key={o.id} aria-pressed={o.id === g.id} onClick={() => update((x) => { x.listSort = { ...x.listSort, [kind]: o.id }; })}>{o.label}</button>
        ))}
      </div>
      {favs.length > 0 && (
        <section className="group">
          <h2 className="group-title">Favourites</h2>
          {favs.map((c) => <EntryRow key={c.id} c={c} d={d} brief />)}
        </section>
      )}
      {names.map((name) => (
        <section className="group" key={name}>
          <h2 className="group-title">{name}</h2>
          {rest.filter((c) => g.group(c) === name).map((c) => <EntryRow key={c.id} c={c} d={d} />)}
        </section>
      ))}
    </>
  );
}

function Header({ title }: { title: string }) {
  return (
    <header style={{ display: 'flex', alignItems: 'center', minHeight: 44, padding: '0 56px 0 4px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {title === 'Tabula' && <Logo size={30} />}
        <h1 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em' }}>{title}</h1>
      </div>
    </header>
  );
}

/** The last seven days of the puzzle of the day: a plain record, no points. */
function WeekStrip() {
  const d = useData();
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, k) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + k);
    const { type, n } = dailyPuzzle(date);
    return { date, solved: !!d.puzzles[type]?.[n]?.solved, today: k === 6 };
  });
  const count = days.filter((x) => x.solved).length;
  return (
    <div className="week" aria-label={`Puzzle of the day solved on ${count} of the last 7 days`}>
      <span className="muted">This week</span>
      <div className="week-days">
        {days.map((x, k) => (
          <div key={k} className={`wd${x.solved ? ' on' : ''}${x.today ? ' now' : ''}`} title={x.date.toDateString()}>
            <span className="dot" />
            <span className="lbl">{x.date.toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Everything unfinished, newest first where we know it, then what comes next. */
function JumpBackIn() {
  const d = useData();
  const daily = dailyPuzzle();
  const items: { key: string; label: string; id: string; sub: ReactNode; href: string }[] = [];
  const last = d.lastPlayed;
  const open: { type: string; n: number }[] = [];
  for (const [type, recs] of Object.entries(d.puzzles)) {
    if (!PLAYABLE[type]) continue;
    for (const [n, r] of Object.entries(recs)) if (r.board && !r.solved && !(type === daily.type && +n === daily.n)) open.push({ type, n: +n });
  }
  open.sort((a, b) => (a.type === last?.type && a.n === last?.n ? -1 : b.type === last?.type && b.n === last?.n ? 1 : 0));
  for (const o of open.slice(0, 6)) {
    items.push({ key: `p${o.type}${o.n}`, label: '', id: o.type, sub: <No n={o.n} />, href: `#/${o.type}/${o.n}` });
  }
  for (const [id, g] of Object.entries(d.games ?? {})) {
    if (!g.current || !GAMES[id]) continue;
    items.push({ key: `g${id}`, label: 'Your move', id, sub: `vs ${LEVELS[g.current.level].name}`, href: `#/${id}/${g.current.level + 1}` });
  }
  const upType = last && PLAYABLE[last.type] ? last.type : 'tents';
  const nextN = nextUnsolved(d, upType);
  if (!open.some((o) => o.type === upType && o.n === nextN) && !(upType === daily.type && nextN === daily.n)) {
    items.push({ key: 'next', label: 'Up next', id: upType, sub: <><No n={nextN} /> · {gradeOf(upType, nextN)}</>, href: `#/${upType}/${nextN}` });
  }
  if (!items.length) return null;
  return (
    <section className="group">
      <h2 className="group-title"><Resume />Continue</h2>
      {items.slice(0, 4).map((x) => <ItemCard key={x.key} id={x.id} label={x.label} meta={x.sub} href={x.href} right={<span className="resume-mark" aria-hidden="true"><Resume size={22} /></span>} />)}
    </section>
  );
}

/** Puzzles and games not tried yet, shown with their scenery. Shrinks as you explore. */
function TrySomethingNew() {
  const d = useData();
  const fresh = CATALOG.filter((c) => {
    if (!c.ready) return false;
    if (c.kind === 'puzzle') return PLAYABLE[c.id] && !Object.keys(d.puzzles[c.id] ?? {}).length;
    const g = d.games?.[c.id];
    return GAMES[c.id] && !g?.current && !Object.keys(g?.results ?? {}).length;
  });
  if (!fresh.length) return null;
  // A stable shuffle per day, so the row feels alive without jumping around while you look.
  const day = Math.floor(Date.now() / 86400000);
  const order = fresh.map((c, k) => ({ c, h: Math.imul((day + 1) * 2654435761 ^ (k * 40503), 2246822519) >>> 0 })).sort((a, b) => a.h - b.h).map((x) => x.c);
  return (
    <section className="group">
      <h2 className="group-title"><Sparkle />Try something new</h2>
      {order.slice(0, 3).map((c) => (
        <ItemCard key={c.id} id={c.id} meta={c.tagline} href={`#/${c.id}`} />
      ))}
    </section>
  );
}

/** Other names people know these by, used only to match a search. */
const ALSO: Record<string, string> = {
  numberplace: 'sudoku', cages: 'kenken calcudoku mathdoku', 'cross-sums': 'kakuro', towers: 'skyscrapers', binary: 'takuzu binairo unruly',
  regions: 'suguru tectonic', ripples: 'ripple effect hakyuu', numpath: 'hidato', shade: 'hitori singles', islands: 'nurikabe', mosaic: 'fill-a-pix',
  wall: 'tapa', sight: 'kuromasu range', rooms: 'heyawake', doubles: 'norinori', tetro: 'lits', statues: 'statue park', weights: 'kakurasu',
  stars: 'star battle', lights: 'akari light up', fleet: 'battleships', tanks: 'aquarium', mines: 'minesweeper', loop: 'slitherlink loopy',
  pearls: 'masyu', detour: 'yajilin', links: 'numberlink flow', bridges: 'hashi hashiwokakero', blocks: 'fillomino', rects: 'shikaku',
  dominoes: 'dominosa', galaxies: 'tentai show spiral galaxies', dotpairs: 'kropki', between: 'sandwich', letters: 'easy as abc',
  draughts: 'checkers', 'four-in-a-row': 'connect four', gomoku: 'five in a row', reversi: 'othello', morris: 'mill nine mens morris',
  mancala: 'kalah', oware: 'awale ayo', ur: 'royal game of ur', hnefatafl: 'tafl', tablut: 'tafl', brandubh: 'tafl', 'nine-holes': 'tic tac toe',
};

function Search({ q, setQ }: { q: string; setQ: (q: string) => void }) {
  const d = useData();
  const t = q.trim().toLowerCase();
  const hits = t ? CATALOG.filter((c) => `${c.name} ${ALSO[c.id] ?? ''} ${c.family} ${c.origin.place}`.toLowerCase().includes(t)) : [];
  return (
    <>
      <label className="search">
        <SearchIcon />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${CATALOG.length} puzzles and games`} aria-label="Search puzzles and games" />
      </label>
      {t && (
        <section className="group" aria-live="polite">
          <h2 className="group-title"><SearchIcon />{hits.length ? `${hits.length} found` : 'Nothing found'}</h2>
          {hits.map((c) => <EntryRow key={c.id} c={c} d={d} />)}
        </section>
      )}
    </>
  );
}

const Sparkle = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M12 3.5l2 5.6 5.5 2-5.5 2-2 5.6-2-5.6-5.5-2 5.5-2z" /><path d="M18.5 3v3M17 4.5h3" strokeLinecap="round" /></svg>
);

const SearchIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M12.2 12.2l3.8 3.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
);

function Today() {
  const d = useData();
  const favs = CATALOG.filter((c) => d.favourites.includes(c.id));
  const [q, setQ] = useState('');
  return (
    <main className="screen">
      <Header title="Tabula" />
      <DailyCard />
      <WeekStrip />
      <Search q={q} setQ={setQ} />
      {!q.trim() && <>
      <JumpBackIn />
      {favs.length > 0 && (
        <section className="group">
          <h2 className="group-title"><Star size={18} />Favourites</h2>
          {favs.map((c) => <EntryRow key={c.id} c={c} d={d} brief />)}
        </section>
      )}
      <TrySomethingNew />
      {!favs.length && <p className="muted" style={{ fontSize: 13, padding: '0 4px', lineHeight: 1.45 }}>Tip: tap the star on any puzzle or game to keep it here.</p>}
      </>}
    </main>
  );
}

export function Home({ tab }: { tab: Tab }) {
  const [settings, setSettings] = useState(false);
  const pager = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const idx = TABS.findIndex((t) => t.id === tab);

  // Keep the pager on the routed tab.
  useEffect(() => {
    const el = pager.current;
    if (!el) return;
    const left = idx * el.clientWidth;
    if (Math.abs(el.scrollLeft - left) > 4) el.scrollTo({ left, behavior: first.current ? 'instant' : 'smooth' });
    first.current = false;
  }, [idx]);

  // A swipe updates the route once it settles.
  useEffect(() => {
    const el = pager.current;
    if (!el) return;
    let t: ReturnType<typeof setTimeout>;
    const onScroll = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const i = Math.round(el.scrollLeft / el.clientWidth);
        const id = TABS[i]?.id;
        if (id && id !== tab) location.replace(id === 'today' ? '#/' : `#/${id}`);
      }, 120);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => { el.removeEventListener('scroll', onScroll); clearTimeout(t); };
  }, [tab]);

  const open = () => setSettings(true);
  return (
    <>
      <div className="pager" ref={pager}>
        <div className="page"><Today /></div>
        <div className="page"><main className="screen"><Header title="Puzzles" /><Listing kind="puzzle" /></main></div>
        <div className="page"><main className="screen"><Header title="Games" /><Listing kind="game" /></main></div>
      </div>
      <nav className="tabbar" role="tablist" aria-label="Sections">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={t.id === tab} onClick={() => location.replace(t.id === 'today' ? '#/' : `#/${t.id}`)}>
            {t.icon}{t.label}
          </button>
        ))}
      </nav>
      {/* Settings live only here, in a button that stays at the top right. */}
      <button className="round-btn home-settings" aria-label="Settings" onClick={open}><Sliders /></button>
      {settings && <SettingsModal onClose={() => setSettings(false)} />}
    </>
  );
}
