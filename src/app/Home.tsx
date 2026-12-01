import { useEffect, useRef, useState } from 'react';
import { byId, CATALOG, CatalogEntry, GAME_FAMILIES, PUZZLE_FAMILIES } from './catalog';
import { GridIcon, HomeIcon, Sliders, Star, StonesIcon } from './icons';
import { Data, record, useData } from './store';
import { PACK } from './tents/pack';
import { GRADE_NAMES } from '../packs/types';
import { SettingsModal } from './Settings';
import type { Tab } from './router';
import { TentsMini } from './tents/TentsMini';

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'today', label: 'Today', icon: <HomeIcon /> },
  { id: 'puzzles', label: 'Puzzles', icon: <GridIcon /> },
  { id: 'games', label: 'Games', icon: <StonesIcon /> },
];

function nextUnsolved(d: Data, type: string): number {
  const recs = d.puzzles[type] ?? {};
  for (const p of PACK.puzzles) if (!recs[p.n]?.solved) return p.n;
  return PACK.puzzles.length;
}

/** Same puzzle for everyone on a given local date. Drawn from the middle of the list. */
export function dailyPuzzle(date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const h = Math.imul(day ^ 0x9e3779b9, 2654435761) >>> 0;
  return { type: 'tents', n: 26 + (h % 125) };
}

function fmtTime(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function PuzzleCard({ type, n, label }: { type: string; n: number; label: string }) {
  const d = useData();
  const c = byId(type)!;
  const pp = PACK.puzzles[n - 1];
  const r = record(d, type, n);
  const status = r.solved ? 'Solved' : r.elapsed > 0 ? `${fmtTime(r.elapsed)} so far` : `${pp.rows}×${pp.cols}`;
  return (
    <a href={`#/${type}/${n}`} style={{ display: 'flex', alignItems: 'center', gap: 16, borderRadius: 24, background: c.tint, padding: '16px 16px 16px 20px', boxShadow: 'var(--shadow)' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', color: c.inkColor, fontWeight: 600 }}>{label}</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
          <span style={{ fontSize: 24, fontWeight: 600 }}>{c.name}</span>
          <span className="num" style={{ fontSize: 24, fontWeight: 300 }}>No. {n}</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
          <span className="chip" style={{ background: c.color, color: '#fff' }}>{GRADE_NAMES[pp.grade]}</span>
          <span className="num" style={{ fontSize: 13, color: c.inkColor }}>{status}</span>
        </div>
      </div>
      <TentsMini n={n} size={88} board={r.solved ? undefined : r.board} solved={r.solved} />
    </a>
  );
}

function EntryRow({ c, d }: { c: CatalogEntry; d: Data }) {
  const fav = d.favourites.includes(c.id);
  const solved = c.ready && c.id === 'tents' ? Object.values(d.puzzles[c.id] ?? {}).filter((r) => r.solved).length : 0;
  const total = c.ready && c.id === 'tents' ? PACK.puzzles.length : 0;
  const next = c.ready && c.id === 'tents' ? nextUnsolved(d, c.id) : 0;
  const Row = c.ready ? 'a' : 'div';
  return (
    <Row className="row" href={c.ready ? `#/${c.id}` : undefined} aria-disabled={!c.ready}>
      <div className="tile" style={{ background: c.tint }}>{c.icon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="name" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {c.name}
          {fav && <span className="star-on" aria-label="Favourite"><Star filled size={15} /></span>}
        </div>
        <div className="sub">{c.ready ? `Next: No. ${next} · ${GRADE_NAMES[PACK.puzzles[next - 1].grade]}` : 'Coming soon'}</div>
      </div>
      {c.ready && total > 0 && (
        <div className="num muted" style={{ fontSize: 13, textAlign: 'right' }}>
          {solved} / {total}
          <div className="bar"><div style={{ width: `${(solved / total) * 100}%`, background: c.color }} /></div>
        </div>
      )}
    </Row>
  );
}

function Listing({ kind, families }: { kind: 'puzzle' | 'game'; families: string[] }) {
  const d = useData();
  const all = CATALOG.filter((c) => c.kind === kind);
  const favs = all.filter((c) => d.favourites.includes(c.id));
  const rest = all.filter((c) => !d.favourites.includes(c.id));
  const groups = families.map((f) => ({ f, items: rest.filter((c) => c.family === f) })).filter((g) => g.items.length);
  return (
    <>
      {favs.length > 0 && (
        <section className="group">
          <h2 className="group-title">Favourites</h2>
          {favs.map((c) => <EntryRow key={c.id} c={c} d={d} />)}
        </section>
      )}
      {groups.map((g) => (
        <section className="group" key={g.f}>
          <h2 className="group-title">{g.f}</h2>
          {g.items.map((c) => <EntryRow key={c.id} c={c} d={d} />)}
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

function Today({ onSettings }: { onSettings: () => void }) {
  const d = useData();
  const daily = dailyPuzzle();
  const last = d.lastPlayed;
  const lastRec = last ? record(d, last.type, last.n) : undefined;
  const inProgress = last && lastRec && !lastRec.solved && lastRec.board && !(last.type === daily.type && last.n === daily.n) ? last : null;
  const upNext = { type: 'tents', n: nextUnsolved(d, 'tents') };
  const favs = CATALOG.filter((c) => d.favourites.includes(c.id));
  return (
    <main className="screen">
      <Header title="Tabula" onSettings={onSettings} />
      <PuzzleCard type={daily.type} n={daily.n} label="Puzzle of the day" />
      {inProgress
        ? <PuzzleCard type={inProgress.type} n={inProgress.n} label="Continue" />
        : upNext.n !== daily.n && <PuzzleCard type={upNext.type} n={upNext.n} label="Up next" />}
      <section className="group">
        <h2 className="group-title">Favourites</h2>
        {favs.length
          ? favs.map((c) => <EntryRow key={c.id} c={c} d={d} />)
          : <p className="muted" style={{ fontSize: 14, padding: '4px 4px 0', lineHeight: 1.45 }}>Tap the star on any puzzle or game to keep it here and at the top of its list.</p>}
      </section>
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
        <div className="page"><main className="screen"><Header title="Puzzles" onSettings={open} /><Listing kind="puzzle" families={PUZZLE_FAMILIES} /></main></div>
        <div className="page"><main className="screen"><Header title="Games" onSettings={open} /><Listing kind="game" families={GAME_FAMILIES} /></main></div>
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
