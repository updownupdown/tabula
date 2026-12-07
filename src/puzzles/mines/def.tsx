import { useEffect, useRef } from 'react';
import { haptic } from '../../app/sound';
import { BoardProps, cloneSt, PuzzleDef, holdMs } from '../kit';
import { lazyPack } from '../lazyPack';
import { allOpen, applyStep, BOOM, deductions, dig, FLAG, load, MINE, Mines, MinesData, OPEN, startState, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { tuftPath } from '../theme';

const pack = lazyPack<MinesData>('mines', () => import('../../packs/mines.json'));

const Flag = ({ x, y, s, plant, wave }: { x: number; y: number; s: number; plant?: boolean; wave?: number }) => (
  // The animation lives on an inner group so it doesn't replace the placement transform.
  <g transform={`translate(${x} ${y}) scale(${s / 24})`} pointerEvents="none">
    <g className={plant ? 'mines-flag' : wave !== undefined ? 'mines-wave' : undefined} style={wave !== undefined ? { animationDelay: `${wave}ms` } : undefined}>
      <path d="M11 4.5v15" stroke="var(--mines-pole)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M11.5 4.6l8 3.4-8 3.6z" fill="var(--mines-flag)" strokeLinejoin="round" stroke="var(--mines-flag)" strokeWidth="1" />
      <path d="M8 19.5h6" stroke="var(--mines-pole)" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  </g>
);

const Mine = ({ x, y, s, burst }: { x: number; y: number; s: number; burst?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${s / 24})`} pointerEvents="none">
    {burst && <circle cx="12" cy="12" r="11" fill="var(--error)" opacity="0.9" className="mines-burst" />}
    {[0, 45, 90, 135].map((a) => <path key={a} d="M12 4.5v15" transform={`rotate(${a} 12 12)`} stroke="var(--mines-mine)" strokeWidth="1.8" strokeLinecap="round" />)}
    <circle cx="12" cy="12" r="5.2" fill="var(--mines-mine)" />
    <circle cx="10.3" cy="10.3" r="1.5" fill="#fff" opacity="0.7" />
  </g>
);

function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<Mines>) {
  const { rows, cols } = p;
  const pad = 8;
  const cell = Math.min(46 * useBig(), (width - pad * 2) / cols);
  const W = cols * cell + pad * 2, H = rows * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ i: number; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const origin = useRef(p.start);
  const before = useRef<Uint8Array>(new Uint8Array(rows * cols));
  const was = before.current;
  useEffect(() => { before.current = st.v; });
  const flagFirst = !!opts.flagFirst;

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= cols || rr >= rows ? -1 : rr * cols + c;
  };

  const flag = (i: number) => {
    if (st.v[i] !== 0 && st.v[i] !== FLAG) return;
    const next = cloneSt(st);
    next.v[i] = st.v[i] === FLAG ? 0 : FLAG;
    commit(next, next.v[i] === FLAG ? 'place' : 'soft');
  };
  const open = (i: number) => {
    const next = cloneSt(st);
    origin.current = i;
    if (st.v[i] === 0) dig(p, next.v, i);
    else if (st.v[i] === OPEN && p.num[i]) {
      // Tapping a number whose mines are all flagged opens the rest around it.
      const flags = p.nb[i].filter((j) => st.v[j] === FLAG || st.v[j] === BOOM).length;
      if (flags !== p.num[i]) return;
      for (const j of p.nb[i]) if (next.v[j] === 0) dig(p, next.v, j);
    } else return;
    if (next.v.some((x, k) => x === BOOM && st.v[k] !== BOOM)) haptic(40);
    commit(next, 'place');
  };

  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    const cur = { i, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    if (st.v[i] === 0 || st.v[i] === FLAG) {
      cur.timer = setTimeout(() => {
        if (g.current !== cur) return;
        cur.long = true;
        haptic(15);
        if (flagFirst && st.v[i] === 0) open(i); else flag(i);
      }, holdMs(380));
    }
    g.current = cur;
  };
  const up = (e: React.PointerEvent) => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long || cellAt(e) !== cur.i) return;
    const v = st.v[cur.i];
    if (v === FLAG) { if (flagFirst) flag(cur.i); return; }
    if (v === 0 && flagFirst) return flag(cur.i);
    open(cur.i);
  };

  const oc = origin.current % cols, or = Math.floor(origin.current / cols);
  const els = [];
  for (let i = 0; i < rows * cols; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const x = pad + c * cell, y = pad + r * cell;
    const v = st.v[i];
    const rr = cell * 0.16;
    if (v === OPEN || v === BOOM) {
      const fresh = was[i] !== v && was.length === st.v.length;
      const delay = fresh ? Math.min(600, Math.hypot(c - oc, r - or) * 28) : 0;
      els.push(<rect key={`o${i}`} x={x + 0.75} y={y + 0.75} width={cell - 1.5} height={cell - 1.5} rx={rr * 0.6} fill={v === BOOM ? 'var(--mines-boom-bg)' : 'var(--mines-open)'}
        className={fresh ? 'mines-open' : undefined} style={fresh ? { animationDelay: `${delay}ms` } : undefined} />);
      if (v === BOOM) els.push(<Mine key={`m${i}`} x={x + cell * 0.14} y={y + cell * 0.14} s={cell * 0.72} burst />);
      else if (p.num[i]) els.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.52} fontWeight={650}
        fill={`var(--mn-${p.num[i]})`} className={fresh ? 'num mines-open' : 'num'} style={fresh ? { animationDelay: `${delay}ms` } : undefined} pointerEvents="none">{p.num[i]}</text>);
    } else {
      els.push(
        <g key={`c${i}`}>
          <rect x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={rr} fill="var(--mines-cover)" />
          <rect x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={rr} fill="none" stroke="var(--mines-cover-edge)" strokeWidth={1} />
          <path d={`M${x + 1.5 + rr} ${y + 2.4}H${x + cell - 1.5 - rr}`} stroke="var(--mines-cover-hi)" strokeWidth={1.4} strokeLinecap="round" />
          {/* Turf: a few blades on some of the covered squares, so the field reads as a meadow. */}
          {v === 0 && (r * 5 + c * 3) % 4 === 0 && <path d={tuftPath(x + cell * (0.3 + ((r + c) % 3) * 0.2), y + cell * 0.8, cell * 0.017)} fill="var(--mines-blade)" pointerEvents="none" />}
        </g>,
      );
      if (v === FLAG) {
        const fresh = was[i] !== FLAG && was.length === st.v.length && !readOnly;
        els.push(<Flag key={`f${i}`} x={x + cell * 0.14} y={y + cell * 0.15} s={cell * 0.68} plant={fresh} wave={solved ? (r + c) * 60 : undefined} />);
        // A soft ring spreads from the cell, so a flag planted under your thumb is still felt.
        if (fresh) els.push(<circle key={`r${i}`} cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.5} fill="none" stroke="var(--mines-flag)" strokeWidth={2} className="mines-ring" pointerEvents="none" />);
      }
      if (v === FLAG && marks.wrong.has(i)) els.push(<rect key={`w${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={rr} fill="none" stroke="var(--error)" strokeWidth={2.5} />);
    }
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`fo${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={rr * 0.8} fill="none" stroke="var(--accent)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="4 3" pointerEvents="none" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={rr * 0.8} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" data-grid={`${pad},${pad},${cell},${cols},${rows}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerUp={up}
        onPointerCancel={() => { if (g.current) clearTimeout(g.current.timer); g.current = null; }} onContextMenu={(e) => e.preventDefault()}
        role="img" aria-label={`${cols} by ${rows} minefield`} style={{ touchAction: 'none', WebkitUserSelect: 'none' }}>
        <rect x={pad} y={pad} width={cols * cell} height={rows * cell} rx={cell * 0.18} fill="var(--mines-bed)" />
        {els}
      </svg>
    </div>
  );
}

const Tile = ({ x, y, kind, n }: { x: number; y: number; kind: 'cover' | 'open' | 'flag'; n?: number }) => (
  <g>
    <rect x={x} y={y} width={20} height={20} rx={4} fill={kind === 'open' ? 'var(--mines-open)' : 'var(--mines-cover)'} stroke="var(--mines-cover-edge)" />
    {kind === 'flag' && <Flag x={x + 2} y={y + 3} s={15} />}
    {n ? <text x={x + 10} y={y + 10.5} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={700} fill={`var(--mn-${n})`}>{n}</text> : null}
  </g>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><svg width="66" height="44" viewBox="0 0 66 44" aria-hidden="true"><Tile x={1} y={1} kind="flag" /><Tile x={22} y={1} kind="open" n={2} /><Tile x={43} y={1} kind="flag" /><Tile x={1} y={22} kind="open" n={1} /><Tile x={22} y={22} kind="open" n={1} /><Tile x={43} y={22} kind="open" n={1} /></svg></span>Each number says how many mines touch it, sideways or diagonally.</li>
        <li><span className="ic"><svg width="44" height="44" viewBox="0 0 24 24" aria-hidden="true"><Mine x={1} y={1} s={22} burst /></svg></span>Open every square that has no mine. Dig up a mine and it counts as a mistake, but you carry on.</li>
        <li><span className="ic"><svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><rect x="2" y="2" width="40" height="40" rx="9" fill="var(--mines-open)" stroke="var(--mines-cover-edge)" /><path d="M14 23l6 6 11-13" fill="none" stroke="var(--mines)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></span>No guessing, ever. Every board can be cleared by reasoning from where it opens.</li>
      </ul>
      <h3>Controls</h3>
      <p>Tap a covered square to open it. Press and hold to plant a flag where you know a mine is (or to take one away). Tap a number whose mines are all flagged to open everything else around it. In settings you can swap tap and hold.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Minefield games go back to the 1960s and 70s, and one came free with millions of office computers in the early 1990s, which made it one of the most played games in the world.</p>
      <p>The classic version sometimes leaves you a coin toss. These boards don’t: each one was checked so that logic alone gets you to the end.</p>
    </>
  );
}

function Art() {
  const s = 40, ox = 23, oy = 10;
  // 8 columns × 7 rows: o open, c covered, f flag; numbers drawn on open cells.
  const g = [
    'oooooccc',
    'o1121fcc',
    'o1f11211',
    'o11100co',
    'oooo01fc',
    'o1110111',
    'o1fc1ooo',
  ];
  const nums = ['00000000', '01121000', '01011211', '01110000', '00000100', '01110111', '01001000'];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--mines-sky)" />
      {g.map((row, r) => [...row].map((k, c) => {
        const x = ox + c * s, y = oy + r * s, n = +nums[r][c];
        return (
          <g key={`${r},${c}`}>
            <rect x={x + 1.5} y={y + 1.5} width={s - 3} height={s - 3} rx="7" fill={k === 'o' ? 'var(--mines-open)' : 'var(--mines-cover)'} />
            {k === 'f' && <Flag x={x + 7} y={y + 6} s={26} />}
            {k === 'o' && n > 0 && <text x={x + s / 2} y={y + s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight="650" fill={`var(--mn-${n})`} style={{ fontFamily: 'var(--font)' }}>{n}</text>}
          </g>
        );
      }))}
    </svg>
  );
}

export const mines: PuzzleDef<MinesData, Mines> = {
  id: 'mines',
  name: 'Mines',
  pack,
  load: (e) => load(e.d, e.sol),
  sizeLabel: (p) => `${p.cols}×${p.rows} · ${p.mine.reduce((a, x) => a + x, 0)} mines`,
  count: (p, st) => `${st.v.filter((x) => x === FLAG).length} of ${p.mine.filter((x) => x === MINE).length} mines flagged`,
  empty: (p) => ({ v: startState(p) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x === FLAG && sol[i] !== MINE) w.push(i); }); return w; },
  solved: (p, st) => allOpen(p, st.v),
  finish: (p, st) => ({ v: Uint8Array.from(st.v, (x, i) => (x === BOOM ? BOOM : p.mine[i] ? FLAG : OPEN)) }),
  deductions: (p, st) => deductions(p, st.v),
  applyHint: (p, st, d) => { const next = cloneSt(st); applyStep(p, next.v, d); return next; },
  mistakes: (_p, before, after) => after.v.reduce((a, x, i) => a + (x === BOOM && before.v[i] !== BOOM ? 1 : 0), 0),
  creditMax: 40,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  options: [{ key: 'flagFirst', label: 'Tap to flag', sub: 'Tapping plants a flag; press and hold to open a square.', def: false }],
  theme: { accent: 'var(--mines)', tint: 'var(--mines-tint)', ink: 'var(--mines-ink)', sky: 'var(--mines-sky)', fade: 'var(--mines-fade)' },
  kicker: 'United States · 1990',
  intro: 'Clear the field without touching a mine. The numbers tell you how many are hiding next door, and there’s never a guess to make.',
  howTo: 'Tap to open, hold to flag. Tap a finished number to clear around it.',
};
