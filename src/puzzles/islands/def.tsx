import { useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { deductions, Islands, IslandsData, LAND, load, SEA, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { joinedCell, Palm, tuftPath } from '../theme';

const pack = lazyPack<IslandsData>('islands', () => import('../../packs/islands.json'));

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<Islands>) {
  const { rows, cols } = p;
  const pad = 6;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / cols);
  const W = cols * cell + pad * 2, H = rows * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ start: number; val: number; painting: boolean; long: boolean; timer?: ReturnType<typeof setTimeout>; next: St } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= cols || rr >= rows ? -1 : rr * cols + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0 || p.clues[i]) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const next = cloneSt(st);
    const val = cyc3(st.v[i], SEA, LAND);
    next.v[i] = val;
    const cur = { start: i, val, painting: false, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined, next };
    // Holding puts the second mark at once (or clears it), like Tents.
    cur.timer = holdMark(() => g.current === cur && !cur.painting, () => { cur.long = true; const nx = cloneSt(st); nx.v[i] = st.v[i] === LAND ? 0 : LAND; commit(nx, 'soft'); });
    g.current = cur;
    preview(cloneSt(next));
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.long) return;
    const i = cellAt(e);
    if (i < 0 || p.clues[i] || (i === cur.start && !cur.painting)) return;
    cur.painting = true; clearTimeout(cur.timer);
    if (cur.next.v[i] !== cur.val) { cur.next.v[i] = cur.val; preview(cloneSt(cur.next)); }
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long) return;
    commit(cur.next, cur.val === SEA ? 'place' : 'soft');
  };

  const sea = (i: number) => st.v[i] === SEA;
  const land = (i: number) => !!p.clues[i] || st.v[i] === LAND || (!!solved && !st.v[i]);
  // Which cells just turned to sea or land, so only those animate.
  const prev = useRef<Uint8Array | null>(null);
  const fresh = useRef<Set<number>>(new Set());
  if (prev.current !== st.v) {
    if (prev.current) { const was = prev.current; fresh.current = new Set(); st.v.forEach((v, i) => { if (v !== was[i] && v) fresh.current.add(i); }); }
    prev.current = st.v;
  }
  const join = (i: number, f: (k: number) => boolean) => {
    const c = i % cols, r = Math.floor(i / cols);
    return { l: c > 0 && f(i - 1), r: c < cols - 1 && f(i + 1), t: r > 0 && f(i - cols), b: r < rows - 1 && f(i + cols) };
  };
  const water = [], lip = [], sand = [], top = [];
  for (let i = 0; i < rows * cols; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const x = pad + c * cell, y = pad + r * cell;
    const wrong = marks.wrong.has(i);
    const anim = fresh.current.has(i) ? ' th-pop' : '';
    if (sea(i)) {
      water.push(<path key={`s${i}`} d={joinedCell(x, y, cell, join(i, sea), 1.5, cell * 0.2)} fill={wrong ? 'var(--error)' : 'var(--isl-sea)'} />);
      const sh = ((r * 5 + c * 3) % 3 - 1) * cell * 0.08;
      top.push(<path key={`w${i}`} className={`th-piece${anim}`} d={`M${x + cell * 0.28 + sh} ${y + cell * 0.5}q${cell * 0.11} ${-cell * 0.09} ${cell * 0.22} 0t${cell * 0.22} 0`} fill="none" stroke="var(--isl-wave)" strokeWidth={Math.max(1.4, cell * 0.04)} strokeLinecap="round" pointerEvents="none" />);
    } else if (land(i)) {
      const j = join(i, land);
      lip.push(<path key={`p${i}`} d={joinedCell(x, y + cell * 0.07, cell, j, 1.5, cell * 0.2)} fill="var(--isl-sand-2)" />);
      sand.push(<path key={`l${i}`} d={joinedCell(x, y, cell, j, 1.5, cell * 0.2)} fill="var(--isl-sand)" />);
      if (p.clues[i]) top.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5} fontWeight={650} fill="var(--isl-ink)" className="num" pointerEvents="none">{p.clues[i]}</text>);
      else if (solved && (r * 7 + c * 11) % 3 === 0) top.push(<g key={`palm${i}`} className="th-piece th-pop" style={{ animationDelay: `${200 + (r + c) * 60}ms`, transformOrigin: '50% 100%' }}><Palm x={x + cell / 2} y={y + cell * 0.5} s={cell * 0.8} /></g>);
      else top.push(<path key={`t${i}`} className={`th-piece${anim}`} style={{ transformOrigin: '50% 100%' }} d={tuftPath(x + cell / 2, y + cell * 0.64, cell * 0.014)} fill={wrong ? 'var(--error)' : 'var(--isl-grass)'} pointerEvents="none" />);
    } else {
      water.push(<rect key={`u${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.2} fill="var(--card)" />);
    }
    if (marks.focus.has(i) && !marks.hl.has(i)) top.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--accent)" fillOpacity={0.14} pointerEvents="none" />);
    if (marks.hl.has(i)) top.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${cols} by ${rows} islands puzzle`} style={{ touchAction: 'none' }}>
        <rect x={pad} y={pad} width={cols * cell} height={rows * cell} rx={cell * 0.22} fill="var(--line)" opacity={0.4} />
        {water}{lip}{sand}{top}
      </svg>
    </div>
  );
}

const Mini = ({ n, cells }: { n: number; cells: string }) => {
  const s = 13;
  return (
    <svg width={n * s + 2} height={Math.ceil(cells.length / n) * s + 2} viewBox={`0 0 ${n * s + 2} ${Math.ceil(cells.length / n) * s + 2}`} aria-hidden="true">
      {[...cells].map((ch, k) => {
        const x = 1 + (k % n) * s, y = 1 + Math.floor(k / n) * s;
        return (
          <g key={k}>
            <rect x={x + 0.5} y={y + 0.5} width={s - 1} height={s - 1} rx={2.5} fill={ch === '~' ? 'var(--isl-sea)' : ch === '.' ? 'var(--card)' : 'var(--isl-sand)'} stroke="var(--line)" strokeWidth={0.5} />
            {/\d/.test(ch) && <text x={x + s / 2} y={y + s / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={8.5} fontWeight={700} fill="var(--isl-ink)">{ch}</text>}
          </g>
        );
      })}
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Mini n={4} cells={'3o~2~o~o~~~~1~~~'} /></span>Each number sits on an island of exactly that many cells. Every island has one number. Everything else is sea.</li>
        <li><span className="ic"><Mini n={3} cells={'2~1o~~~~~'} /></span>Islands never touch side by side (corners are fine), and all the sea joins up into one piece.</li>
        <li><span className="ic"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><rect x="2" y="2" width="14" height="14" rx="3" fill="var(--isl-sea)" /><rect x="18" y="2" width="14" height="14" rx="3" fill="var(--isl-sea)" /><rect x="2" y="18" width="14" height="14" rx="3" fill="var(--isl-sea)" /><rect x="18" y="18" width="14" height="14" rx="3" fill="var(--isl-sea)" opacity="0.35" /><path d="M21 21l8 8M29 21l-8 8" stroke="var(--error)" strokeWidth="2" strokeLinecap="round" /></svg></span>The sea never forms a 2×2 pool. Every puzzle has one answer.</li>
      </ul>
      <h3>Controls</h3>
      <p>Tap a cell for sea, again for a dot (land), and once more to clear it. Drag from a cell to paint the same thing across several.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>This puzzle was first published in Japan in 1991, where its name means roughly “wall”: you are building the sea walls around the islands.</p>
      <p>Two habits get you far: close off finished islands with sea straight away, and keep an eye on the sea, which has to stay in one piece and can never pool.</p>
    </>
  );
}

function Art() {
  const s = 42, ox = 15, oy = 6, n = 8;
  const map = [
    '~~~~~~~~', '~3o~~2~~', '~o~~~o~~', '~~~1~~~4', '~~~~~~oo', '2o~~5o~o', '~~~~oo~~',
  ];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--isl-sky)" />
      {map.flatMap((row, r) => [...row].map((ch, c) => {
        const x = ox + c * s, y = oy + r * s, k = r * n + c;
        return (
          <g key={k}>
            <rect x={x + 1.5} y={y + 1.5} width={s - 3} height={s - 3} rx="8" fill={ch === '~' ? 'var(--isl-sea)' : 'var(--isl-sand)'} />
            {ch === '~' && <path d={`M${x + 12} ${y + 23}q4.5 -4 9 0t9 0`} fill="none" stroke="var(--isl-wave)" strokeWidth="1.8" strokeLinecap="round" />}
            {/\d/.test(ch) && <text x={x + s / 2} y={y + s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight="650" fill="var(--isl-ink)" style={{ fontFamily: 'var(--font)' }}>{ch}</text>}
          </g>
        );
      }))}
    </svg>
  );
}

export const islands: PuzzleDef<IslandsData, Islands> = {
  id: 'islands',
  name: 'Islands',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (p, st) => `${st.v.filter((x) => x === SEA).length} of ${p.seaTotal} sea cells`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.clues[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (p, st, sol) => st.v.every((x, i) => p.clues[i] || (x === SEA) === (sol[i] === SEA)),
  finish: (p, _st, sol) => ({ v: Uint8Array.from(sol, (x, i) => (p.clues[i] ? 0 : x === SEA ? SEA : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 6,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--isl)', tint: 'var(--isl-tint)', ink: 'var(--isl-ink)', sky: 'var(--isl-sky)', fade: 'var(--isl-fade)' },
  kicker: 'Japan · 1991',
  intro: 'Every number is an island of that size. Shade the sea around them: one connected sea, no islands touching, and no 2×2 pools.',
  howTo: 'Tap for sea, again for land. Hold for land, drag to paint.',
};
