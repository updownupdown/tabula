import { memo, ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { byId, CATALOG, CatalogEntry } from './catalog';
import { GridIcon, HomeIcon, Logo, Play, Resume, Sliders, Star, StonesIcon } from './icons';
import { clearSearches, Data, noteSearch, record, toggleFavourite, update, useData } from './store';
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
  { id: 'search', label: 'Search', icon: <SearchIcon size={22} /> },
];
const tabHref = (t: Tab) => (t === 'today' ? '#/' : `#/${t}`);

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

/** An item's colours and art, the same everywhere it appears. */
function faceOf(id: string) {
  const c = byId(id)!;
  const def = c.kind === 'puzzle' ? KIT[id] : GAMES[id];
  const Art = c.kind === 'puzzle' ? PLAYABLE[id]?.Art : GAMES[id]?.Art;
  return { c, Art, sky: def?.theme.sky ?? c.tint };
}

/** The art, cropped square from the busiest part of the board, as a thumbnail. */
export function Thumb({ id, size = 44 }: { id: string; size?: number }) {
  const f = faceOf(id);
  return (
    <span className="thumb" style={{ width: size, height: size, background: f.sky }} aria-hidden="true">
      {hasBoardArt(id) ? <BoardArt id={id} thumb bg={f.sky} /> : f.Art ? <f.Art /> : f.c.icon}
    </span>
  );
}

/** How far along an item is: puzzles solved, or opponents beaten. */
function progressOf(d: Data, c: CatalogEntry) {
  if (c.kind === 'game') {
    const res = d.games?.[c.id]?.results ?? {};
    return { game: true, beaten: [0, 1, 2, 3].map((i) => (res[i]?.w ?? 0) > 0), solved: 0, total: 0 };
  }
  const total = PLAYABLE[c.id]?.list.length ?? 0;
  const solved = Object.values(d.puzzles[c.id] ?? {}).filter((r) => r.solved).length;
  return { game: false, beaten: [], solved, total };
}

/** Small progress mark: a bar for puzzles, four segments (one per opponent) for games. */
function Bar({ c, d }: { c: CatalogEntry; d: Data }) {
  const p = progressOf(d, c);
  if (p.game) {
    return <span className="pbar segs" aria-label={`${p.beaten.filter(Boolean).length} of 4 opponents beaten`}>{p.beaten.map((b, i) => <i key={i} className={b ? 'on' : undefined} />)}</span>;
  }
  const pct = p.total ? (100 * p.solved) / p.total : 0;
  return <span className="pbar" aria-label={`${p.solved} of ${p.total} solved`}><i style={{ width: p.solved ? `max(3px, ${pct}%)` : 0 }} /></span>;
}

function StarButton({ id, d }: { id: string; d: Data }) {
  const on = d.favourites.includes(id);
  const name = byId(id)?.name ?? id;
  const [taps, setTaps] = useState(0);
  return (
    <button className={`row-star${on ? ' on' : ''}`} aria-pressed={on} aria-label={on ? `Remove ${name} from favourites` : `Add ${name} to favourites`} onClick={() => { setTaps((n) => n + 1); toggleFavourite(id); }}>
      <span key={taps} className={taps ? (on ? 'star-pop' : 'star-drop') : undefined}><Star filled={on} size={22} /></span>
      {taps > 0 && on && (
        <span key={`b${taps}`} className="star-burst" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <i key={k} style={{ '--a': `${k * 45 + 22}deg` } as React.CSSProperties} />)}</span>
      )}
    </button>
  );
}

/** The one row used everywhere: thumbnail, name, a detail line, then progress and a star. */
function Row({ id, d, sub, kicker, href, extra, onOpen, size = 48, bar = true }: {
  id: string; d: Data; sub: ReactNode; kicker?: string; href?: string; extra?: ReactNode; onOpen?: () => void; size?: number; bar?: boolean;
}) {
  const c = byId(id)!;
  const ok = c.ready && (c.kind === 'game' ? !!GAMES[id] : !!PLAYABLE[id]);
  return (
    <div className="irow" aria-disabled={!ok || undefined}>
      <a className="irow-main" href={ok ? href ?? `#/${id}` : undefined} onClick={onOpen}>
        <Thumb id={id} size={size} />
        <span className="body">
          {kicker && <span className="kicker">{kicker}</span>}
          <span className="name">{c.name}</span>
          <span className="meta num">{ok ? sub : 'Coming soon'}</span>
        </span>
      </a>
      {ok && bar && <Bar c={c} d={d} />}
      {ok && <StarButton id={id} d={d} />}
      {extra}
    </div>
  );
}

/** A puzzle's number in a detail line. */
const No = ({ n }: { n: number }) => <b className="no">#{n}</b>;

/** Detail line for a row that opens an item's home. */
function metaOf(d: Data, c: CatalogEntry): string {
  const p = progressOf(d, c);
  if (p.game) {
    const b = p.beaten.filter(Boolean).length;
    return d.games?.[c.id]?.current ? `${c.family} · game in progress` : b ? `${c.family} · ${b} of 4 beaten` : c.family;
  }
  return p.solved ? `${c.family} · ${p.solved} solved` : c.family;
}

/** The puzzle of the day, on its own panel, with a play button. */
function DailyCard({ d }: { d: Data }) {
  const { type, n } = dailyPuzzle();
  const P = PLAYABLE[type];
  const r = record(d, type, n);
  const status = r.solved ? 'Solved' : P.size(n);
  const href = `#/${type}/${n}`;
  return (
    <div className="panel daily-panel">
      <Row id={type} d={d} size={60} bar={false} kicker="Puzzle of the day" href={href} sub={<><No n={n} /> · {gradeOf(type, n)} · {status}</>}
        extra={<a className="go" href={href} aria-label={`Play puzzle of the day, ${byId(type)!.name} #${n}`}><Play /></a>} />
      <WeekStrip />
    </div>
  );
}

/** Letters down the left, the way a phone's contacts list works. */
function letterOf(name: string) {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '')[0].toUpperCase();
}

function LetterList({ items, d, onOpen }: { items: CatalogEntry[]; d: Data; onOpen?: (c: CatalogEntry) => void }) {
  const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name));
  const groups: [string, CatalogEntry[]][] = [];
  for (const c of sorted) {
    const l = letterOf(c.name);
    if (groups[groups.length - 1]?.[0] !== l) groups.push([l, []]);
    groups[groups.length - 1][1].push(c);
  }
  return (
    <div className="letters">
      {groups.map(([l, cs]) => (
        <section key={l} className="letter-group" aria-label={l}>
          <h3 className="letter" aria-hidden="true">{l}</h3>
          <div className="rows">
            {cs.map((c) => <Row key={c.id} id={c.id} d={d} sub={metaOf(d, c)} onOpen={onOpen ? () => onOpen(c) : undefined} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

type Filter = 'all' | 'progress' | 'fav' | 'new';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'progress', label: 'In progress' }, { id: 'fav', label: 'Favourites' }, { id: 'new', label: 'Unplayed' },
];

function played(d: Data, c: CatalogEntry) {
  if (c.kind === 'game') { const g = d.games?.[c.id]; return !!g?.current || Object.keys(g?.results ?? {}).length > 0; }
  return Object.keys(d.puzzles[c.id] ?? {}).length > 0;
}

function finished(d: Data, c: CatalogEntry) {
  const p = progressOf(d, c);
  return p.game ? p.beaten.every(Boolean) : p.total > 0 && p.solved >= p.total;
}

function Listing({ kind }: { kind: 'puzzle' | 'game' }) {
  const d = useData();
  const f = (d.listFilter?.[kind] as Filter) ?? 'all';
  const all = CATALOG.filter((c) => c.kind === kind);
  const shown = all.filter((c) => f === 'all' ? true : f === 'fav' ? d.favourites.includes(c.id) : f === 'new' ? c.ready && !played(d, c) : played(d, c) && !finished(d, c));
  const noun = kind === 'puzzle' ? 'puzzle' : 'game';
  return (
    <>
      <div className="chips" role="group" aria-label="Show">
        {FILTERS.map((x) => (
          <button key={x.id} aria-pressed={x.id === f} onClick={() => update((dd) => { dd.listFilter = { ...dd.listFilter, [kind]: x.id }; })}>{x.label}</button>
        ))}
      </div>
      <p className="list-count muted num">{shown.length} {noun}{shown.length === 1 ? '' : 's'}</p>
      {shown.length ? <LetterList items={shown} d={d} /> : (
        <p className="muted empty-note">{f === 'fav' ? `Tap the star on any ${noun} to keep it here.` : f === 'progress' ? `Nothing in progress. Pick a ${noun} to start.` : `You have tried every ${noun}.`}</p>
      )}
    </>
  );
}

function Header({ title }: { title: string }) {
  return (
    <header className="home-head">
      {title === 'Tabula' && <Logo size={30} />}
      <h1>{title}</h1>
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
function JumpBackIn({ d }: { d: Data }) {
  const daily = dailyPuzzle();
  const items: { key: string; kicker?: string; id: string; sub: ReactNode; href: string }[] = [];
  const last = d.lastPlayed;
  const open: { type: string; n: number }[] = [];
  for (const [type, recs] of Object.entries(d.puzzles)) {
    if (!PLAYABLE[type]) continue;
    for (const [n, r] of Object.entries(recs)) if (r.board && !r.solved && !(type === daily.type && +n === daily.n)) open.push({ type, n: +n });
  }
  // One row per puzzle: the number tried last, with the most recently opened puzzles first.
  const pickN = new Map<string, number>();
  for (const o of open) {
    const cur = pickN.get(o.type);
    const want = d.lastN?.[o.type];
    if (cur === undefined || o.n === want || (cur !== want && o.n > cur)) pickN.set(o.type, o.n);
  }
  const rank = (t: string) => (t === last?.type ? -1 : (d.recentItems ?? []).indexOf(t) + 1 || 99);
  const firsts = [...pickN].map(([type, n]) => ({ type, n })).sort((a, b) => rank(a.type) - rank(b.type));
  for (const o of firsts.slice(0, 6)) {
    items.push({ key: `p${o.type}${o.n}`, id: o.type, sub: <><No n={o.n} /> · {gradeOf(o.type, o.n)}</>, href: `#/${o.type}/${o.n}` });
  }
  for (const [id, g] of Object.entries(d.games ?? {})) {
    if (!g.current || !GAMES[id]) continue;
    items.push({ key: `g${id}`, id, sub: `Your move · vs ${LEVELS[g.current.level].name}`, href: `#/${id}/${g.current.level + 1}` });
  }
  const upType = last && PLAYABLE[last.type] ? last.type : 'tents';
  const nextN = nextUnsolved(d, upType);
  if (!pickN.has(upType) && !(upType === daily.type && nextN === daily.n)) {
    items.push({ key: 'next', kicker: 'Up next', id: upType, sub: <><No n={nextN} /> · {gradeOf(upType, nextN)}</>, href: `#/${upType}/${nextN}` });
  }
  if (!items.length) return null;
  return (
    <section className="group">
      <h2 className="group-title"><Resume />Continue</h2>
      <div className="rows">
        {items.slice(0, 4).map((x) => <Row key={x.key} id={x.id} d={d} kicker={x.kicker} sub={x.sub} href={x.href} />)}
      </div>
    </section>
  );
}

/** Puzzles and games not tried yet. Shrinks as you explore. */
function TrySomethingNew({ d }: { d: Data }) {
  const fresh = CATALOG.filter((c) => c.ready && (c.kind === 'puzzle' ? !!PLAYABLE[c.id] : !!GAMES[c.id]) && !played(d, c));
  if (!fresh.length) return null;
  // A stable shuffle per day, so the list feels alive without jumping around while you look.
  const day = Math.floor(Date.now() / 86400000);
  const order = fresh.map((c, k) => ({ c, h: Math.imul((day + 1) * 2654435761 ^ (k * 40503), 2246822519) >>> 0 })).sort((a, b) => a.h - b.h).map((x) => x.c);
  return (
    <section className="group">
      <h2 className="group-title"><Sparkle />Try something new</h2>
      <div className="rows">
        {order.slice(0, 3).map((c) => <Row key={c.id} id={c.id} d={d} sub={c.tagline} />)}
      </div>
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

const matches = (c: CatalogEntry, t: string) => `${c.name} ${ALSO[c.id] ?? ''} ${c.family} ${c.origin.place}`.toLowerCase().includes(t);

/** The Search tab: the field, what you opened and searched lately, then everything A to Z. */
function SearchPage({ q, setQ, inputRef }: { q: string; setQ: (q: string) => void; inputRef: React.RefObject<HTMLInputElement | null> }) {
  const d = useData();
  const [focused, setFocused] = useState(false);
  const t = q.trim().toLowerCase();
  const hits = t ? CATALOG.filter((c) => matches(c, t)) : [];
  const recent = (d.recentItems ?? []).filter((id) => byId(id)?.ready).slice(0, 4);
  const searches = d.searches ?? [];
  const remember = (c: CatalogEntry) => t && noteSearch(q, c.name);
  return (
    <>
      <div className="search-row">
        <label className="search">
          <SearchIcon />
          <input ref={inputRef} type="search" value={q} enterKeyHint="search" onChange={(e) => setQ(e.target.value)}
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            onKeyDown={(e) => { if (e.key === 'Enter' && t) { noteSearch(q, hits.length === 1 ? hits[0].name : `${hits.length} found`); (e.target as HTMLInputElement).blur(); } }}
            placeholder="Search puzzles and games" aria-label="Search puzzles and games" />
        </label>
        {(focused || q) && <button className="search-cancel" onMouseDown={(e) => e.preventDefault()} onClick={() => { setQ(''); inputRef.current?.blur(); }}>Cancel</button>}
      </div>
      {t ? (
        <section className="group" aria-live="polite">
          <h2 className="group-title">{hits.length ? `${hits.length} found` : 'Nothing found'}</h2>
          {hits.length > 0 && <LetterList items={hits} d={d} onOpen={remember} />}
        </section>
      ) : (
        <>
          {recent.length > 0 && (
            <section className="group">
              <h2 className="group-title">Recently opened</h2>
              <div className="opened">
                {recent.map((id) => (
                  <a key={id} href={`#/${id}`}><Thumb id={id} size={64} /><span>{byId(id)!.name}</span></a>
                ))}
              </div>
            </section>
          )}
          {searches.length > 0 && (
            <section className="group">
              <h2 className="group-title split">Recent<button className="text-btn" onClick={clearSearches}>Clear</button></h2>
              <div className="recent-searches">
                {searches.map((s) => (
                  <button key={s.q} onClick={() => { setQ(s.q); inputRef.current?.focus(); }}>
                    <ClockIcon /><span className="q">{s.q}</span><span className="found muted">{s.found}</span><FillIcon />
                  </button>
                ))}
              </div>
            </section>
          )}
          <section className="group">
            <h2 className="group-title">Everything, A to Z</h2>
            <LetterList items={CATALOG} d={d} />
          </section>
        </>
      )}
    </>
  );
}

const Sparkle = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M12 3.5l2 5.6 5.5 2-5.5 2-2 5.6-2-5.6-5.5-2 5.5-2z" /><path d="M18.5 3v3M17 4.5h3" strokeLinecap="round" /></svg>
);

function SearchIcon({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5l4.5 4.5" /></svg>;
}
const ClockIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
);
const FillIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 17L7 7M7 15V7h8" /></svg>
);

function Today() {
  const d = useData();
  const favs = CATALOG.filter((c) => d.favourites.includes(c.id));
  return (
    <main className="screen today">
      <Header title="Tabula" />
      <DailyCard d={d} />
      <JumpBackIn d={d} />
      {favs.length > 0 && (
        <section className="group">
          <h2 className="group-title"><Star size={18} />Favourites</h2>
          <div className="rows">{favs.map((c) => <Row key={c.id} id={c.id} d={d} sub={metaOf(d, c)} />)}</div>
        </section>
      )}
      <TrySomethingNew d={d} />
      {!favs.length && <p className="muted" style={{ fontSize: 13, padding: '0 4px', lineHeight: 1.45 }}>Tip: tap the star on any puzzle or game to keep it here.</p>}
    </main>
  );
}

// Pages don't redraw when only the tab changes, so switching is instant.
const TodayPage = memo(Today);
const ListPage = memo(function ListPage({ kind }: { kind: 'puzzle' | 'game' }) {
  return <main className="screen"><Header title={kind === 'puzzle' ? 'Puzzles' : 'Games'} /><Listing kind={kind} /></main>;
});
const SearchMemo = memo(SearchPage);

export function Home({ tab }: { tab: Tab }) {
  const [settings, setSettings] = useState(false);
  const [q, setQ] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const pager = useRef<HTMLDivElement>(null);
  // The highlighted tab. It moves the moment a tab is tapped or a swipe crosses halfway;
  // the route (and so the back button) catches up once the pager settles.
  const [shown, setShown] = useState<Tab>(tab);
  const routed = useRef(tab);
  routed.current = tab;

  // Show the page for the route, before paint, whenever the route changes from elsewhere.
  useLayoutEffect(() => {
    setShown(tab);
    const el = pager.current;
    const left = Math.max(0, TABS.findIndex((t) => t.id === tab)) * (el?.clientWidth ?? 0);
    if (el && Math.abs(el.scrollLeft - left) > 4) el.scrollTo({ left, behavior: 'instant' });
  }, [tab]);

  // Swipes: the highlight follows, and the route updates once the pager stops.
  useEffect(() => {
    const el = pager.current;
    if (!el) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const at = () => TABS[Math.round(el.scrollLeft / Math.max(1, el.clientWidth))]?.id;
    const settle = () => {
      clearTimeout(t);
      const id = at();
      if (id && id !== routed.current) location.replace(tabHref(id));
    };
    const onScroll = () => {
      const id = at();
      if (id) setShown(id);
      clearTimeout(t);
      t = setTimeout(settle, 150);
    };
    // Keep the page lined up if the window changes size.
    const onResize = () => {
      const i = Math.max(0, TABS.findIndex((x) => x.id === routed.current));
      el.scrollTo({ left: i * el.clientWidth, behavior: 'instant' });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('scrollend', settle);
    window.addEventListener('resize', onResize);
    return () => {
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('scrollend', settle);
      window.removeEventListener('resize', onResize);
      clearTimeout(t);
    };
  }, []);

  // A tapped tab switches at once, like any phone app: highlight, page, then route.
  const pick = (id: Tab) => {
    setShown(id);
    const el = pager.current;
    if (el) el.scrollTo({ left: TABS.findIndex((t) => t.id === id) * el.clientWidth, behavior: 'instant' });
    if (id !== routed.current) location.replace(tabHref(id));
    // Tapping Search opens the keyboard; swiping there does not.
    if (id === 'search') searchInput.current?.focus({ preventScroll: true });
  };
  const at = Math.max(0, TABS.findIndex((t) => t.id === shown));

  return (
    <>
      <div className="pager" ref={pager}>
        <div className="page"><TodayPage /></div>
        <div className="page"><ListPage kind="puzzle" /></div>
        <div className="page"><ListPage kind="game" /></div>
        <div className="page"><main className="screen search-screen"><SearchMemo q={q} setQ={setQ} inputRef={searchInput} /></main></div>
      </div>
      <nav className="tabbar" role="tablist" aria-label="Sections">
        <span className="tab-key" aria-hidden="true" style={{ transform: `translateX(${at * 100}%)` }} />
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={t.id === shown} onClick={() => pick(t.id)}>
            {t.icon}<span>{t.label}</span>
          </button>
        ))}
      </nav>
      {/* Settings live only here, in a button that stays at the top right. */}
      {tab !== 'search' && <button className="round-btn home-settings" aria-label="Settings" onClick={() => setSettings(true)}><Sliders /></button>}
      {settings && <SettingsModal onClose={() => setSettings(false)} />}
    </>
  );
}
