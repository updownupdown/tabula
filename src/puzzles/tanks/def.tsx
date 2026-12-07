import { useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { deductions, DRY, load, Tanks, TanksData, TECHNIQUES, WATER } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<TanksData>('tanks', () => import('../../packs/tanks.json'));

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<Tanks>) {
  const R = p.rows, C = p.cols;
  const pad = 6;
  const cell = Math.min(48 * useBig(), (width - pad * 2) / (C + 0.8));
  const lw = cell * 0.8, th = cell * 0.8;
  const ox = pad + lw, oy = pad + th;
  const W = ox + C * cell + pad, H = oy + R * cell + pad;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ start: number; val: number; painting: boolean; long: boolean; timer?: ReturnType<typeof setTimeout>; next: St } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - ox, y = ((e.clientY - r.top) * H) / r.height - oy;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= C || rr >= R ? -1 : rr * C + c;
  };
  const cycle = (v: number) => cyc3(v, WATER, DRY);
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const cur = { start: i, val: cycle(st.v[i]), painting: false, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined, next: cloneSt(st) };
    // Holding puts the second mark at once (or clears it), like Tents.
    cur.timer = holdMark(() => g.current === cur && !cur.painting, () => { cur.long = true; const nx = cloneSt(st); nx.v[i] = st.v[i] === DRY ? 0 : DRY; commit(nx, 'soft'); });
    g.current = cur;
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.long) return;
    const i = cellAt(e);
    if (i < 0 || (i === cur.start && !cur.painting)) return;
    // Dragging paints every cell crossed the way the first one went.
    if (!cur.painting) { cur.painting = true; clearTimeout(cur.timer); cur.next.v[cur.start] = cur.val; }
    if (cur.next.v[i] !== cur.val) { cur.next.v[i] = cur.val; preview(cloneSt(cur.next)); }
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long) return;
    if (cur.painting) return commit(cur.next, cur.val === WATER ? 'place' : 'soft');
    const next = cloneSt(st);
    next.v[cur.start] = cur.val;
    commit(next, cur.val === WATER ? 'place' : 'soft');
  };

  // Cells that just filled, so only they pour in.
  const prev = useRef<Uint8Array | null>(null);
  const fresh = useRef<Set<number>>(new Set());
  if (prev.current !== st.v) {
    if (prev.current) { const was = prev.current; fresh.current = new Set(); st.v.forEach((v, i) => { if (v === WATER && was[i] !== WATER) fresh.current.add(i); }); }
    prev.current = st.v;
  }
  const firstOf = new Map<number, number>();
  p.region.forEach((g, i) => { if (!firstOf.has(g)) firstOf.set(g, i); });
  const els = [], lines = [], clues = [], glass = [];
  for (let i = 0; i < R * C; i++) {
    const c = i % C, r = Math.floor(i / C);
    const x = ox + c * cell, y = oy + r * cell;
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    els.push(<rect key={`t${i}`} x={x} y={y} width={cell} height={cell} fill="var(--card)" />);
    if (v === WATER) {
      // Water meets the cell above with a soft surface line when the cell above is dry or another tank.
      const surface = r === 0 || p.region[i - C] !== p.region[i] || st.v[i - C] !== WATER;
      const top = surface ? cell * 0.12 : 0;
      els.push(
        <g key={`w${i}`} className={fresh.current.has(i) ? 'tk-fill' : undefined}>
          <rect x={x - 0.3} y={y + top} width={cell + 0.6} height={cell - top + 0.3} fill={wrong ? 'var(--error)' : 'url(#tk-water)'} />
          {surface && !wrong && <path d={`M${x} ${y + cell * 0.14}q${cell / 4} ${-cell * 0.06} ${cell / 2} 0t${cell / 2} 0`} fill="none" stroke="var(--wt-surface)" strokeWidth={Math.max(1.6, cell * 0.04)} />}
          {!wrong && (r * 3 + c * 5) % 4 === 1 && <>
            <circle cx={x + cell * 0.3} cy={y + cell * 0.7} r={cell * 0.045} fill="none" stroke="var(--wt-bubble)" strokeWidth={1.2} className={solved ? 'tk-bubble' : undefined} style={solved ? { animationDelay: `${(r + c) * 70}ms` } : undefined} />
            <circle cx={x + cell * 0.42} cy={y + cell * 0.52} r={cell * 0.03} fill="none" stroke="var(--wt-bubble)" strokeWidth={1} className={solved ? 'tk-bubble' : undefined} style={solved ? { animationDelay: `${(r + c) * 70 + 150}ms` } : undefined} />
          </>}
        </g>,
      );
    }
    if (firstOf.get(p.region[i]) === i) glass.push(<path key={`g${i}`} d={`M${x + cell * 0.18} ${y + cell * 0.5}L${x + cell * 0.5} ${y + cell * 0.18}M${x + cell * 0.2} ${y + cell * 0.72}L${x + cell * 0.72} ${y + cell * 0.2}`} stroke="var(--wt-glare)" strokeWidth={Math.max(2, cell * 0.07)} strokeLinecap="round" pointerEvents="none" />);
    if (v === DRY) els.push(<circle key={`d${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2.4, cell * 0.07)} fill={wrong ? 'var(--error)' : 'var(--wt-dot)'} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={6} fill="var(--accent)" fillOpacity={0.14} />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={6} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    if (c + 1 < C) {
      const thick = p.region[i] !== p.region[i + 1];
      lines.push(<path key={`v${i}`} d={`M${x + cell} ${y}V${y + cell}`} stroke={thick ? 'var(--wt-wall)' : 'var(--wt-grid)'} strokeWidth={thick ? 2.6 : 1} strokeLinecap="round" />);
    }
    if (r + 1 < R) {
      const thick = p.region[i] !== p.region[i + C];
      lines.push(<path key={`h${i}`} d={`M${x} ${y + cell}H${x + cell}`} stroke={thick ? 'var(--wt-wall)' : 'var(--wt-grid)'} strokeWidth={thick ? 2.6 : 1} strokeLinecap="round" />);
    }
  }
  // Counts: red once a line holds more water than it says.
  const count = (cells: number[]) => cells.filter((i) => st.v[i] === WATER).length;
  for (let r = 0; r < R; r++) {
    const k = p.rowClues[r];
    if (k < 0) continue;
    const over = count(Array.from({ length: C }, (_, c) => r * C + c)) > k;
    clues.push(<text key={`r${r}`} x={pad + lw / 2} y={oy + r * cell + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.4} fontWeight={650} fill={over ? 'var(--error)' : 'var(--tanks-ink)'} className="num">{k}</text>);
  }
  for (let c = 0; c < C; c++) {
    const k = p.colClues[c];
    if (k < 0) continue;
    const over = count(Array.from({ length: R }, (_, r) => r * C + c)) > k;
    clues.push(<text key={`c${c}`} x={ox + c * cell + cell / 2} y={pad + th / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.4} fontWeight={650} fill={over ? 'var(--error)' : 'var(--tanks-ink)'} className="num">{k}</text>);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${R} by ${C} water tanks puzzle`} style={{ touchAction: 'none' }}>
        <defs>
          <linearGradient id="tk-water" gradientUnits="userSpaceOnUse" x1="0" y1={oy} x2="0" y2={oy + R * cell}><stop offset="0" stopColor="var(--wt-water-hi)" /><stop offset="1" stopColor="var(--wt-water)" /></linearGradient>
          <clipPath id="tk-clip"><rect x={ox} y={oy} width={C * cell} height={R * cell} rx={cell * 0.16} /></clipPath></defs>
        {clues}
        <g clipPath="url(#tk-clip)">{els}{glass}{lines}</g>
        <rect x={ox} y={oy} width={C * cell} height={R * cell} rx={cell * 0.16} fill="none" stroke="var(--wt-wall)" strokeWidth={2.6} />
      </svg>
    </div>
  );
}

/** A small tank, half full. */
const TankIcon = ({ level = 0.5 }: { level?: number }) => (
  <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
    <rect x="4" y="4" width="22" height="22" rx="4" fill="var(--card)" />
    <rect x="4" y={4 + 22 * (1 - level)} width="22" height={22 * level} fill="var(--wt-water)" />
    <rect x="4" y="4" width="22" height="22" rx="4" fill="none" stroke="var(--wt-wall)" strokeWidth="2" />
  </svg>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><TankIcon /></span>The grid is split into tanks. Fill some cells with water.</li>
        <li><span className="ic"><TankIcon level={0.75} /></span>Water settles flat: in each tank, a row is either all water or all dry, and water always fills a tank from the bottom up. A tank can be empty, full, or anything in between.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--tanks-ink)' }}>3</span>The numbers along the top and left say how many water cells are in that column or row.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A number turns red if its line holds more water than it says. Some harder puzzles leave a number out. Every puzzle has one answer, reached by logic alone.</p>
      <h3>Controls</h3>
      <p>Tap a cell to fill it, again to dot it as dry, once more to clear it. Drag to paint several cells the same way.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>This water-level puzzle is one of the newest here. It spread through puzzle websites and apps rather than newspapers, and its exact origin isn’t well recorded. It mixes the counting of picture puzzles with one physical rule: water finds its level.</p>
      <p>That rule ties cells together across a tank, so a single count can fill a whole tank at once, or drain one completely.</p>
    </>
  );
}

function Art() {
  const s = 40, ox = 43, oy = 14;
  // A 7×6 scene with tanks at different levels.
  const tanks: { cells: [number, number][]; level: number }[] = [
    { cells: [[0, 0], [1, 0], [2, 0], [2, 1]], level: 1 },
    { cells: [[0, 1], [0, 2], [1, 1], [1, 2]], level: 2 },
    { cells: [[0, 3], [1, 3], [2, 3], [2, 2]], level: 2 },
    { cells: [[0, 4], [0, 5], [0, 6], [1, 4], [1, 5], [1, 6]], level: 1 },
    { cells: [[3, 0], [4, 0], [5, 0], [5, 1], [4, 1], [3, 1]], level: 4 },
    { cells: [[2, 4], [2, 5], [2, 6], [3, 6], [4, 6]], level: 3 },
    { cells: [[3, 2], [3, 3], [4, 2], [4, 3], [5, 2], [5, 3]], level: 6 },
    { cells: [[3, 4], [3, 5], [4, 4], [4, 5], [5, 4], [5, 5], [5, 6]], level: 4 },
  ];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--wt-sky)" />
      <rect x={ox - 4} y={oy - 4} width={7 * s + 8} height={6 * s + 8} rx="14" fill="var(--wt-wall)" />
      {tanks.flatMap((t, k) => t.cells.map(([r, c]) => (
        <rect key={`${k}-${r}-${c}`} x={ox + c * s + 1.5} y={oy + r * s + 1.5} width={s - 3} height={s - 3} rx="5" fill={r >= t.level ? 'var(--wt-water)' : 'var(--wt-tile)'} />
      )))}
    </svg>
  );
}

export const tanks: PuzzleDef<TanksData, Tanks> = {
  id: 'tanks',
  name: 'Water Tanks',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (p, st) => { const line = p.rowClues.every((k) => k >= 0) ? p.rowClues : p.colClues.every((k) => k >= 0) ? p.colClues : null; return line ? `${st.v.filter((x) => x === WATER).length} of ${line.reduce((a, x) => a + x, 0)} water cells` : ''; },
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x === WATER && sol[i] !== WATER) || (x === DRY && sol[i] === WATER)) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === WATER) === (sol[i] === WATER)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === WATER ? WATER : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--tanks)', tint: 'var(--tanks-tint)', ink: 'var(--tanks-ink)', sky: 'var(--wt-sky)', fade: 'var(--tanks-fade)' },
  kicker: 'Online · modern',
  intro: 'Fill the tanks with water so every row and column holds the right amount. Water always settles flat.',
  howTo: 'Tap to fill, again to dot as dry. Hold to dot, drag to paint.',
};
