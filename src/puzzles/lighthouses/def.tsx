import { useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, cyc3 } from '../kit';
import { lazyPack } from '../lazyPack';
import { BOAT, deductions, LH, LHData, load, TECHNIQUES, WATER } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<LHData>('lighthouses', () => import('../../packs/lighthouses.json'));

export const Boat = ({ x, y, s, wrong }: { x: number; y: number; s: number; wrong?: boolean }) => (
  <g pointerEvents="none">
    <path d={`M${x - s * 0.3} ${y + s * 0.06}H${x + s * 0.3}L${x + s * 0.2} ${y + s * 0.24}H${x - s * 0.2}Z`} fill={wrong ? 'var(--error)' : 'var(--lh-hull)'} />
    <path d={`M${x + s * 0.02} ${y - s * 0.3}V${y + s * 0.02}H${x - s * 0.22}Z`} fill={wrong ? 'var(--error)' : 'var(--lh-sail)'} />
    <path d={`M${x + s * 0.06} ${y - s * 0.22}V${y + s * 0.02}H${x + s * 0.2}Z`} fill={wrong ? 'var(--error)' : 'var(--lh-sail-2)'} />
  </g>
);

/** A lighthouse tower with its number in the lantern. */
export const Tower = ({ x, y, s, n, state }: { x: number; y: number; s: number; n: number; state: 'open' | 'done' | 'over' }) => (
  <g pointerEvents="none">
    <path d={`M${x - s * 0.2} ${y + s * 0.38}L${x - s * 0.12} ${y - s * 0.12}H${x + s * 0.12}L${x + s * 0.2} ${y + s * 0.38}Z`} fill="var(--lh-tower)" />
    <path d={`M${x - s * 0.17} ${y + s * 0.2}H${x + s * 0.17}L${x + s * 0.155} ${y + s * 0.1}H${x - s * 0.155}Z`} fill="var(--lh-stripe)" />
    <circle cx={x} cy={y - s * 0.2} r={s * 0.24} fill={state === 'over' ? 'var(--error)' : state === 'done' ? 'var(--lh-lamp-done)' : 'var(--lh-lamp)'} stroke="var(--lh-tower)" strokeWidth={1.4} />
    <text x={x} y={y - s * 0.19} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.3} fontWeight={700} fill={state === 'over' ? '#fff' : 'var(--lh-num)'} className="num">{n}</text>
  </g>
);

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<LH>) {
  const { rows: R, cols: C } = p;
  const pad = 8;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const gesture = useRef<{ start: number; drag: boolean; mode: 0 | 2; cur: typeof st } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    if (c < 0 || rr < 0 || c >= C || rr >= R) return -1;
    const i = rr * C + c;
    return p.light[i] < 0 ? i : -1;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    gesture.current = { start: i, drag: false, mode: st.v[i] === WATER ? 0 : 2, cur: cloneSt(st) };
  };
  const paint = (g: NonNullable<typeof gesture.current>, i: number) => {
    if (g.mode === 2 && g.cur.v[i] === 0) g.cur.v[i] = WATER;
    else if (g.mode === 0 && g.cur.v[i] === WATER) g.cur.v[i] = 0;
  };
  const move = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const i = cellAt(e);
    if (i < 0 || (i === g.start && !g.drag)) return;
    // Dragging marks water (or clears it if the drag started on water).
    if (!g.drag) { g.drag = true; paint(g, g.start); }
    paint(g, i);
    preview(cloneSt(g.cur));
  };
  const up = () => {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    if (g.drag) { commit(g.cur, 'soft'); return; }
    preview(null);
    const next = cloneSt(st);
    next.v[g.start] = cyc3(st.v[g.start], 1, 2);
    commit(next, next.v[g.start] === BOAT ? 'place' : 'soft');
  };

  const els = [];
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    const L = p.light[i];
    if (L >= 0) {
      const seen = p.cross.get(i)!.flat().filter((j) => st.v[j] === BOAT).length;
      els.push(<rect key={i} x={x + 0.5} y={y + 0.5} width={cell - 1} height={cell - 1} rx={cell * 0.14} fill="var(--lh-rock)" />);
      els.push(<Tower key={`t${i}`} x={x + cell / 2} y={y + cell / 2} s={cell} n={L} state={seen > L ? 'over' : seen === L ? 'done' : 'open'} />);
      if (marks.focus.has(i) || marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.12} fill="none" stroke="var(--accent)" strokeWidth={2.5} />);
      continue;
    }
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    els.push(<rect key={i} x={x + 0.5} y={y + 0.5} width={cell - 1} height={cell - 1} rx={cell * 0.14} fill={v === WATER ? 'var(--lh-water)' : 'var(--lh-sea)'} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.12} fill="var(--accent)" fillOpacity={0.1} stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.12} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    if (v === BOAT) els.push(<Boat key={`b${i}`} x={x + cell / 2} y={y + cell / 2} s={cell} wrong={wrong} />);
    else if (v === WATER) els.push(<path key={`w${i}`} d={`M${x + cell * 0.3} ${y + cell * 0.52}q${cell * 0.1} -${cell * 0.1} ${cell * 0.2} 0t${cell * 0.2} 0`} fill="none" stroke={wrong ? 'var(--error)' : 'var(--lh-wave)'} strokeWidth={Math.max(1.4, cell * 0.05)} strokeLinecap="round" pointerEvents="none" />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { gesture.current = null; preview(null); }} role="group" aria-label={`${C} by ${R} lighthouses puzzle`} style={{ touchAction: 'none' }}>
        <rect x={pad - 3} y={pad - 3} width={C * cell + 6} height={R * cell + 6} rx={cell * 0.22} fill="var(--lh-bed)" />
        {els}
      </svg>
    </div>
  );
}

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="1" y="1" width="28" height="28" rx="6" fill="var(--lh-rock)" /><Tower x={15} y={16} s={28} n={2} state="open" /></svg></span>Each lighthouse counts the boats in its whole row and column together.</li>
        <li><span className="ic"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="1" y="1" width="28" height="28" rx="6" fill="var(--lh-sea)" /><Boat x={15} y={15} s={28} /></svg></span>Boats take one cell. They never touch each other or a lighthouse, not even at a corner.</li>
        <li><span className="ic"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="1" y="1" width="28" height="28" rx="6" fill="var(--lh-water)" /><path d="M8 16q3.5 -3.5 7 0t7 0" fill="none" stroke="var(--lh-wave)" strokeWidth="2" strokeLinecap="round" /></svg></span>Every boat is in the row or column of at least one lighthouse. Every puzzle has one answer, and none needs guessing.</li>
      </ul>
      <h3>Controls</h3>
      <p>Tap a cell for a boat, again to mark open water, and once more to clear it. Drag across cells to mark water on several at once, or start on water to clear it.</p>
      <p>A lighthouse’s lamp turns gold when it sees all its boats, and red if it sees too many.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Lighthouses comes from the world of puzzle contests, where it grew out of the many variations on placing a fleet in a grid. It strips that idea right down: every boat is a single cell, and the only clues are the lighthouses watching the sea.</p>
      <p>Because a lighthouse sees its whole row and column at once, the clues overlap in interesting ways. Start where a 0 clears whole lines, or where a lighthouse needs every free cell it has.</p>
    </>
  );
}

function Art() {
  const s = 46, ox = -6, oy = -2;
  const grid = [
    '.b..2..b',
    '...b...0',
    '1......b',
    '..b..3..',
    '......b.',
  ];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--lighthouses-sky)" />
      {grid.map((row, r) => [...row].map((ch, c) => {
        const x = ox + c * s, y = oy + r * s;
        const lh = /\d/.test(ch);
        return (
          <g key={`${r}${c}`}>
            <rect x={x + 2} y={y + 2} width={s - 4} height={s - 4} rx="9" fill={lh ? 'var(--lh-rock)' : 'var(--lh-sea)'} />
            {lh && <Tower x={x + s / 2} y={y + s / 2} s={s} n={Number(ch)} state="open" />}
            {ch === 'b' && <Boat x={x + s / 2} y={y + s / 2} s={s} />}
          </g>
        );
      }))}
    </svg>
  );
}

export const lighthouses: PuzzleDef<LHData, LH> = {
  id: 'lighthouses',
  name: 'Lighthouses',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (_p, st) => `${st.v.filter((x) => x === BOAT).length} boats placed`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x === BOAT && !sol[i]) || (x === WATER && sol[i])) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === BOAT) === (sol[i] === 1)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x ? BOAT : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--lighthouses)', tint: 'var(--lighthouses-tint)', ink: 'var(--lighthouses-ink)', sky: 'var(--lighthouses-sky)', fade: 'var(--lighthouses-fade)' },
  kicker: 'Puzzle contests · 2000s',
  intro: 'Moor single-cell boats so each lighthouse sees its number across its row and column. Boats never touch.',
  howTo: 'Tap for a boat, again for water. Drag to mark water.',
};
