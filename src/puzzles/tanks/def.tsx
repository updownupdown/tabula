import { useId, useMemo, useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std, Walls } from '../../app/HowTo';
import { deductions, DRY, load, Tanks, TanksData, TECHNIQUES, WATER } from './engine';
import { useBig } from '../../app/layout';
import { outline } from '../shapes';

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
    cur.timer = holdMark(() => g.current === cur && !cur.painting, () => { cur.long = true; cur.painting = true; cur.val = st.v[i] === DRY ? 0 : DRY; cur.next.v[i] = cur.val; preview(cloneSt(cur.next)); });
    g.current = cur;
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur) return;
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
  const id = `tk${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const shapes = useMemo(() => p.cells.map((cs) => outline(cs, C, cell, ox, oy, cell * 0.066, cell * 0.2)), [p, C, cell, ox, oy]);
  const water: React.ReactNode[][] = p.cells.map(() => []);
  const els: React.ReactNode[] = [], lines: React.ReactNode[] = [], clues: React.ReactNode[] = [];
  for (let i = 0; i < R * C; i++) {
    const c = i % C, r = Math.floor(i / C);
    const x = ox + c * cell, y = oy + r * cell;
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    const g = p.region[i];
    if (v === WATER) {
      // The surface ripples where the cell above is dry; the wave runs on from cell to cell.
      const surface = r === 0 || p.region[i - C] !== g || st.v[i - C] !== WATER;
      const roof = r === 0 || p.region[i - C] !== g;
      const top = y + (surface ? cell * (roof ? 0.25 : 0.16) : -0.3), q = cell / 8;
      const wave = `M${x - 0.3} ${top}q${q} ${-q * 0.68} ${2 * q} 0t${2 * q} 0t${2 * q} 0t${2 * q + 0.6} 0`;
      water[g].push(
        <g key={`w${i}`} className={fresh.current.has(i) ? 'tk-fill' : undefined}>
          {surface ? <path d={`${wave}V${y + cell + 0.3}H${x - 0.3}Z`} fill={wrong ? 'var(--error)' : `url(#${id}w)`} /> : <rect x={x - 0.3} y={top} width={cell + 0.6} height={cell + 0.6} fill={wrong ? 'var(--error)' : `url(#${id}w)`} />}
          {surface && !wrong && <path d={wave} fill="none" stroke="var(--wt-surface)" strokeWidth={Math.max(1.8, cell * 0.054)} />}
          {!wrong && (r * 3 + c * 5) % 4 === 1 && <>
            <circle cx={x + cell * 0.34} cy={y + cell * 0.68} r={cell * 0.058} fill="none" stroke="var(--wt-bubble)" strokeWidth={1.3} className={solved ? 'tk-bubble' : undefined} style={solved ? { animationDelay: `${(r + c) * 70}ms` } : undefined} />
            <circle cx={x + cell * 0.47} cy={y + cell * 0.52} r={cell * 0.036} fill="none" stroke="var(--wt-bubble)" strokeWidth={1.1} className={solved ? 'tk-bubble' : undefined} style={solved ? { animationDelay: `${(r + c) * 70 + 150}ms` } : undefined} />
          </>}
        </g>,
      );
    }
    if (v === DRY) { const q = Math.max(3, cell * 0.09), cx = x + cell / 2, cy = y + cell / 2; els.push(<path key={`d${i}`} className="mark-in" d={`M${cx - q} ${cy - q}l${2 * q} ${2 * q}M${cx + q} ${cy - q}l${-2 * q} ${2 * q}`} stroke={wrong ? 'var(--error)' : 'var(--wt-dot)'} strokeWidth={2} strokeLinecap="round" />); }
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={6} fill="var(--accent)" fillOpacity={0.14} />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={6} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    // Faint ticks between the cells of one tank, so an empty tank can still be counted.
    if (c + 1 < C && p.region[i + 1] === g) lines.push(<path key={`v${i}`} d={`M${x + cell} ${y + cell * 0.2}v${cell * 0.6}`} stroke="var(--wt-grid)" strokeWidth={1.2} strokeLinecap="round" />);
    if (r + 1 < R && p.region[i + C] === g) lines.push(<path key={`h-${i}`} d={`M${x + cell * 0.2} ${y + cell}h${cell * 0.6}`} stroke="var(--wt-grid)" strokeWidth={1.2} strokeLinecap="round" />);
  }
  // Counts: red once a line holds more water than it says.
  const count = (cells: number[]) => cells.filter((i) => st.v[i] === WATER).length;
  for (let r = 0; r < R; r++) {
    const k = p.rowClues[r];
    if (k < 0) continue;
    const n = count(Array.from({ length: C }, (_, c) => r * C + c));
    clues.push(<text key={`r${r}`} x={pad + lw / 2} y={oy + r * cell + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.48} fontWeight={700} fill={n > k ? 'var(--error)' : n === k ? 'var(--wt-done)' : 'var(--wt-clue)'} className="num">{k}</text>);
  }
  for (let c = 0; c < C; c++) {
    const k = p.colClues[c];
    if (k < 0) continue;
    const n = count(Array.from({ length: R }, (_, r) => r * C + c));
    clues.push(<text key={`c${c}`} x={ox + c * cell + cell / 2} y={pad + th / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.48} fontWeight={700} fill={n > k ? 'var(--error)' : n === k ? 'var(--wt-done)' : 'var(--wt-clue)'} className="num">{k}</text>);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${R} by ${C} water tanks puzzle`} style={{ touchAction: 'none' }}>
        <defs>
          <linearGradient id={`${id}w`} gradientUnits="userSpaceOnUse" x1={0} y1={oy} x2={0} y2={oy + R * cell}><stop offset="0" stopColor="var(--wt-shallow)" /><stop offset="1" stopColor="var(--wt-deep)" /></linearGradient>
          {shapes.map((d, k) => <clipPath key={k} id={`${id}c${k}`}><path d={d} /></clipPath>)}
        </defs>
        <rect width={W} height={H} rx={12} fill="var(--wt-board)" />
        {clues}
        {shapes.map((d, k) => <path key={`g${k}`} d={d} fill="var(--wt-cell)" />)}
        {lines}
        {water.map((ws, k) => <g key={`w${k}`} clipPath={`url(#${id}c${k})`}>{ws}</g>)}
        {shapes.map((d, k) => <path key={`o${k}`} d={d} fill="none" stroke="var(--wt-wall)" strokeWidth={Math.max(1.8, cell * 0.058)} strokeLinejoin="round" pointerEvents="none" />)}
        {els}
      </svg>
    </div>
  );
}

function Rules() {
  const { draw, fill } = std({ shade: 'var(--wt-water)' });
  const walls = (map: string) => (_: number, s: number) => <Walls map={map} s={s} color="var(--wt-wall)" />;
  return (
    <HowTo
      goal="Fill the tanks with water so every row and column has its count of water cells."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={34} over={walls('aa/aa/aa')} step={900} frames={['../../..', '../../##', '../##/##']} />, text: 'Water fills a tank from the bottom up and settles flat. A tank can be empty, full, or anything in between.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={30} over={walls('aa/aa')} frames={['../##']} />} bad={<Scene draw={draw} fill={fill} cell={30} over={walls('aa/aa')} frames={[{ g: '##/.#', m: 'rr/r.' }]} />} />, text: 'In each tank, a row is either all water or all dry.' },
        { show: <Scene draw={draw} fill={fill} cell={34} over={walls('aab/aab')} top={[1, 1, 2]} left={[1, 3]} frames={['.../...', '.../##.', '..#/##.', '..#/###']} />, text: 'The numbers along the top and left count the water cells in that column or row. A row or column with no number can hold any amount.' },
      ]}
      controls={[['tap', 'Water, then a cross (dry), then clear'], ['hold', 'A cross straight away'], ['drag', 'Paint the same along the way']]}
    />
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
};
