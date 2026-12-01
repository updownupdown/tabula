import { ReactNode, useEffect, useRef, useState } from 'react';
import { byId, CATALOG, CatalogEntry, eraOf, ERAS, GAME_FAMILIES, PUZZLE_FAMILIES, REGIONS } from './catalog';
import { GridIcon, HomeIcon, Play, Sliders, Star, StonesIcon } from './icons';
import { Data, record, update, useData } from './store';
import { GRADE_NAMES } from '../packs/types';
import { SettingsModal } from './Settings';
import type { Tab } from './router';
import { GAMES, KIT, PLAYABLE } from './registry';
import { LEVELS } from '../games/kit';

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

/** The puzzle of the day, drawn in its puzzle's scenery. Name and number sit on separate lines so long names fit. */
function DailyCard() {
  const d = useData();
  const { type, n } = dailyPuzzle();
  const P = PLAYABLE[type];
  const r = record(d, type, n);
  const status = r.solved ? 'Solved' : r.elapsed > 0 ? `${fmtTime(r.elapsed)} so far` : P.size(n);
  const c = byId(type)!;
  const th = KIT[type]?.theme;
  const vars = th ? { ['--d-sky' as string]: th.sky, ['--d-fade' as string]: th.fade, ['--d-ink' as string]: th.ink, ['--d-accent' as string]: th.accent } : { ['--d-ink' as string]: c.inkColor };
  return (
    <a href={`#/${type}/${n}`} className="daily" style={vars}>
      <P.Art />
      <div className="fade" />
      <div className="text">
        <div>
          <div className="kicker">Puzzle of the day</div>
          <div className="title">{byId(type)!.name}</div>
          <div className="meta num">No. {n} · {gradeOf(type, n)} · {status}</div>
        </div>
        <span className="go" aria-hidden="true"><Play /></span>
      </div>
    </a>
  );
}

function MiniCard({ label, c, title, sub, href }: { label: string; c: CatalogEntry; title: string; sub: string; href: string }) {
  return (
    <a href={href} className="mini-card" style={{ background: c.tint }}>
      <div className="kicker" style={{ color: c.inkColor }}>{label}</div>
      <div className="title">{title}</div>
      <div className="sub num">{sub}</div>
    </a>
  );
}

function EntryRow({ c, d, detail }: { c: CatalogEntry; d: Data; detail?: string }) {
  const fav = d.favourites.includes(c.id);
  const ok = c.ready && !!PLAYABLE[c.id];
  const solved = ok ? Object.values(d.puzzles[c.id] ?? {}).filter((r) => r.solved).length : 0;
  const total = ok ? PLAYABLE[c.id].list.length : 0;
  const next = ok ? nextUnsolved(d, c.id) : 0;
  const Row = c.ready ? 'a' : 'div';
  const sub = ok ? `Next: No. ${next} · ${gradeOf(c.id, next)}` : c.ready ? 'Play' : detail ? `${detail} · Coming soon` : 'Coming soon';
  return (
    <Row className="row" href={c.ready ? `#/${c.id}` : undefined} aria-disabled={!c.ready}>
      <div className="tile" style={{ background: c.tint }}>{c.icon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="name" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {c.name}
          {fav && <span className="star-on" aria-label="Favourite"><Star filled size={15} /></span>}
        </div>
        <div className="sub">{c.ready && detail ? `${detail} · ${sub}` : sub}</div>
      </div>
      {total > 0 && (
        <div className="num muted" style={{ fontSize: 13, textAlign: 'right' }}>
          {solved} / {total}
          <div className="bar"><div style={{ width: `${(solved / total) * 100}%`, background: c.color }} /></div>
        </div>
      )}
    </Row>
  );
}

type Grouping = { id: string; label: string; group: (c: CatalogEntry) => string; order: string[]; detail?: (c: CatalogEntry) => string; sort?: (a: CatalogEntry, b: CatalogEntry) => number };
const AZ: Grouping = { id: 'az', label: 'A to Z', group: (c) => c.name[0].toUpperCase(), order: [], sort: (a, b) => a.name.localeCompare(b.name) };
const REGION: Grouping = { id: 'region', label: 'Region', group: (c) => c.origin.region, order: REGIONS, detail: (c) => c.origin.place };
const ERA: Grouping = { id: 'era', label: 'Era', group: (c) => eraOf(c.origin.year), order: ERAS.map((e) => e.name), detail: (c) => c.origin.place, sort: (a, b) => a.origin.year - b.origin.year };
const GROUPINGS: Record<'puzzle' | 'game', Grouping[]> = {
  puzzle: [{ id: 'type', label: 'Type', group: (c) => c.family, order: PUZZLE_FAMILIES }, REGION, ERA, AZ],
  game: [{ id: 'type', label: 'Type', group: (c) => c.family, order: GAME_FAMILIES }, REGION, ERA, AZ],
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
          {favs.map((c) => <EntryRow key={c.id} c={c} d={d} detail={g.detail?.(c)} />)}
        </section>
      )}
      {names.map((name) => (
        <section className="group" key={name}>
          <h2 className="group-title">{name}</h2>
          {rest.filter((c) => g.group(c) === name).map((c) => <EntryRow key={c.id} c={c} d={d} detail={g.detail?.(c)} />)}
        </section>
      ))}
    </>
  );
}

function Header({ title, onSettings }: { title: string; onSettings: () => void }) {
  return (
    <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {title === 'Tabula' && <img src={`${import.meta.env.BASE_URL}icon.svg`} width={32} height={32} alt="" style={{ borderRadius: 8 }} />}
        <h1 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em' }}>{title}</h1>
      </div>
      <button className="round-btn" aria-label="Settings" onClick={onSettings}><Sliders /></button>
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
  const items: { key: string; label: string; c: CatalogEntry; title: string; sub: string; href: string }[] = [];
  const last = d.lastPlayed;
  const open: { type: string; n: number }[] = [];
  for (const [type, recs] of Object.entries(d.puzzles)) {
    if (!PLAYABLE[type]) continue;
    for (const [n, r] of Object.entries(recs)) if (r.board && !r.solved && !(type === daily.type && +n === daily.n)) open.push({ type, n: +n });
  }
  open.sort((a, b) => (a.type === last?.type && a.n === last?.n ? -1 : b.type === last?.type && b.n === last?.n ? 1 : 0));
  for (const o of open.slice(0, 6)) {
    const c = byId(o.type)!;
    items.push({ key: `p${o.type}${o.n}`, label: 'Continue', c, title: c.name, sub: `No. ${o.n} · ${fmtTime(record(d, o.type, o.n).elapsed)}`, href: `#/${o.type}/${o.n}` });
  }
  for (const [id, g] of Object.entries(d.games ?? {})) {
    if (!g.current || !GAMES[id]) continue;
    const c = byId(id)!;
    items.push({ key: `g${id}`, label: 'Your move', c, title: c.name, sub: `vs ${LEVELS[g.current.level].name}`, href: `#/${id}/${g.current.level + 1}` });
  }
  const upType = last && PLAYABLE[last.type] ? last.type : 'tents';
  const nextN = nextUnsolved(d, upType);
  if (!open.some((o) => o.type === upType && o.n === nextN) && !(upType === daily.type && nextN === daily.n)) {
    const c = byId(upType)!;
    items.push({ key: 'next', label: 'Up next', c, title: c.name, sub: `No. ${nextN} · ${gradeOf(upType, nextN)}`, href: `#/${upType}/${nextN}` });
  }
  if (!items.length) return null;
  return (
    <section className="group">
      <h2 className="group-title">Keep going</h2>
      <div className="rail">
        {items.map((x) => <MiniCard key={x.key} label={x.label} c={x.c} title={x.title} sub={x.sub} href={x.href} />)}
      </div>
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
      <h2 className="group-title">Try something new</h2>
      <div className="rail">
        {order.map((c) => {
          const Art = c.kind === 'puzzle' ? PLAYABLE[c.id].Art : GAMES[c.id].Art;
          const th = c.kind === 'puzzle' ? KIT[c.id]?.theme : GAMES[c.id].theme;
          return (
            <a key={c.id} href={`#/${c.id}`} className="try-card" style={{ background: th?.sky ?? c.tint }}>
              <div className="try-art"><Art /></div>
              <div className="try-text">
                <div className="kicker" style={{ color: c.inkColor }}>{c.kind === 'puzzle' ? 'Puzzle' : 'Game'} · {c.family}</div>
                <div className="title">{c.name}</div>
                <div className="sub">{c.tagline}</div>
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}

function Today({ onSettings }: { onSettings: () => void }) {
  const d = useData();
  const favs = CATALOG.filter((c) => d.favourites.includes(c.id));
  return (
    <main className="screen">
      <Header title="Tabula" onSettings={onSettings} />
      <DailyCard />
      <WeekStrip />
      <JumpBackIn />
      {favs.length > 0 && (
        <section className="group">
          <h2 className="group-title">Favourites</h2>
          {favs.map((c) => <EntryRow key={c.id} c={c} d={d} />)}
        </section>
      )}
      <TrySomethingNew />
      {!favs.length && <p className="muted" style={{ fontSize: 13, padding: '0 4px', lineHeight: 1.45 }}>Tip: tap the star on any puzzle or game to keep it here.</p>}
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
        <div className="page"><Today onSettings={open} /></div>
        <div className="page"><main className="screen"><Header title="Puzzles" onSettings={open} /><Listing kind="puzzle" /></main></div>
        <div className="page"><main className="screen"><Header title="Games" onSettings={open} /><Listing kind="game" /></main></div>
      </div>
      <nav className="tabbar" role="tablist" aria-label="Sections">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={t.id === tab} onClick={() => location.replace(t.id === 'today' ? '#/' : `#/${t.id}`)}>
            {t.icon}{t.label}
          </button>
        ))}
      </nav>
      {settings && <SettingsModal onClose={() => setSettings(false)} />}
    </>
  );
}
