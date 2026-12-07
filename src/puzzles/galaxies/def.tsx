import { ReactElement, useMemo, useRef, useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, Galaxies, GalaxiesData, load, startState, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<GalaxiesData>('galaxies', () => import('../../packs/galaxies.json'));
const TINTS = 6;

/** Give each dot one of six tints, so nearby dots differ. It uses only the dots, never the answer. */
function tints(p: Galaxies) {
  const out: number[] = [];
  p.dots.forEach(([Y, X], d) => {
    const used = new Set<number>();
    for (let e = 0; e < d; e++) if (Math.abs(p.dots[e][0] - Y) <= 5 && Math.abs(p.dots[e][1] - X) <= 5) used.add(out[e]);
    let k = 0;
    while (used.has(k) && k < TINTS - 1) k++;
    out.push(k);
  });
  return out;
}

/** Put cell i, and the cell opposite it across dot d, into galaxy d. */
function paint(p: Galaxies, v: Uint8Array, i: number, d: number) {
  const t = p.twin[d][i];
  if (t < 0) return false;
  for (const x of [i, t]) if (p.owner[x] >= 0 && p.owner[x] !== d) return false;
  if (v[i] === d + 1 && v[t] === d + 1) return false;
  for (const x of [i, t]) {
    if (!v[x] || v[x] === d + 1) continue;
    // Keep the old galaxy symmetric: its twin of x leaves too.
    const e = v[x] - 1, tx = p.twin[e][x];
    v[x] = 0;
    if (tx >= 0 && p.owner[tx] < 0 && v[tx] === e + 1) v[tx] = 0;
  }
  v[i] = d + 1;
  v[t] = d + 1;
  return true;
}

function erase(p: Galaxies, v: Uint8Array, i: number) {
  if (!v[i] || p.owner[i] >= 0) return false;
  const d = v[i] - 1, t = p.twin[d][i];
  v[i] = 0;
  if (t >= 0 && p.owner[t] < 0 && v[t] === d + 1) v[t] = 0;
  return true;
}

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<Galaxies>) {
  const N = p.size;
  const pad = 6;
  const cell = Math.min(52 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const [sel, setSel] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ base: St; d: number; erase: boolean; cells: number[] } | null>(null);
  const tint = useMemo(() => tints(p), [p]);

  const where = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * W) / r.height - pad;
    // A dot near the pointer wins over the cell under it.
    const Y = Math.round((2 * y) / cell), X = Math.round((2 * x) / cell);
    const dot = p.dots.findIndex(([dy, dx]) => dy === Y && dx === X);
    const near = dot >= 0 && Math.hypot(x - (X * cell) / 2, y - (Y * cell) / 2) < cell * 0.3;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return { dot: near ? dot : -1, cell: c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c };
  };
  const run = (g: NonNullable<typeof drag.current>) => {
    const next = cloneSt(g.base);
    let changed = false;
    for (const i of g.cells) changed = (g.erase ? erase(p, next.v, i) : paint(p, next.v, i, g.d)) || changed;
    return changed ? next : null;
  };
  const onDown = (e: React.PointerEvent) => {
    if (readOnly) return;
    const h = where(e);
    if (h.dot >= 0) { setSel((s) => (s === h.dot ? null : h.dot)); return; }
    const i = h.cell;
    if (i < 0) return;
    if (p.owner[i] >= 0) { setSel(p.owner[i]); return; }
    if (sel === null) { if (st.v[i]) setSel(st.v[i] - 1); return; }
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { base: st, d: sel, erase: st.v[i] === sel + 1, cells: [i] };
    preview(run(drag.current));
  };
  const onMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g) return;
    const i = where(e).cell;
    if (i < 0 || g.cells.includes(i)) return;
    g.cells.push(i);
    preview(run(g));
  };
  const onUp = () => {
    const g = drag.current;
    drag.current = null;
    if (!g) return;
    const next = run(g);
    preview(null);
    if (next) commit(next, g.erase ? 'soft' : 'place');
  };

  const els: ReactElement[] = [], lines: ReactElement[] = [], walls: ReactElement[] = [], over: ReactElement[] = [];
  const reach = sel !== null && !readOnly ? p.twin[sel] : null;
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell, v = st.v[i];
    let fill = v ? `var(--gx-${tint[v - 1] + 1})` : 'var(--gx-cell)';
    if (marks.wrong.has(i)) fill = 'color-mix(in srgb, var(--error) 22%, var(--gx-cell))';
    els.push(<rect key={`c${i}`} x={x} y={y} width={cell} height={cell} fill={fill} style={{ transition: 'fill .15s' }} />);
    // Cells the chosen dot cannot reach (no room opposite) are dimmed.
    if (reach && !v && reach[i] < 0) els.push(<rect key={`n${i}`} x={x} y={y} width={cell} height={cell} fill="var(--gx-shade)" />);
    if (marks.hl.has(i)) over.push(<rect key={`h${i}`} className="hl" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    else if (marks.focus.has(i)) over.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />);
  }
  // Grid lines, with walls where two galaxies meet.
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const i = r * N + c, x = pad + c * cell, y = pad + r * cell;
    for (const [j, x1, y1, x2, y2] of [[c < N - 1 ? i + 1 : -1, x + cell, y, x + cell, y + cell], [r < N - 1 ? i + N : -1, x, y + cell, x + cell, y + cell]]) {
      if (j < 0) continue;
      const a = st.v[i], b = st.v[j];
      if (a && b && a !== b) walls.push(<line key={`w${i}-${j}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--gx-wall)" strokeWidth={Math.max(2.5, cell * 0.07)} strokeLinecap="round" />);
      else if (!(a && a === b)) lines.push(<line key={`l${i}-${j}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--gx-grid)" strokeWidth={1} />);
    }
  }
  // Faint background stars, the same every time for a given board.
  const stars: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const h = (i * 2654435761) >>> 0;
    if (h % 3 === 0) continue;
    const x = pad + (i % N) * cell + ((h >>> 4) % 80 + 10) / 100 * cell, y = pad + Math.floor(i / N) * cell + ((h >>> 11) % 80 + 10) / 100 * cell;
    stars.push(<circle key={`s${i}`} cx={x} cy={y} r={Math.max(0.6, cell * (0.012 + ((h >>> 17) % 3) * 0.008))} fill="var(--gx-star)" className={solved && h % 5 === 0 ? 'gx-twinkle' : undefined} style={solved ? { animationDelay: `${(h >>> 7) % 900}ms` } : undefined} />);
  }
  const dots = p.dots.map(([Y, X], d) => {
    const on = sel === d && !readOnly;
    const cx = pad + (X * cell) / 2, cy = pad + (Y * cell) / 2;
    return (
      <g key={`d${d}${solved ? 's' : ''}`} className={`th-piece${solved ? ' gx-flare' : ''}`} style={solved ? { animationDelay: `${(X + Y) * 40}ms` } : undefined}>
        <circle cx={cx} cy={cy} r={cell * (on ? 0.42 : 0.32)} fill="url(#gx-glow)" style={{ transition: 'r .15s' }} />
        <path d={`M${cx - cell * 0.2} ${cy}H${cx + cell * 0.2}M${cx} ${cy - cell * 0.2}V${cy + cell * 0.2}`} stroke="var(--gx-dot)" strokeOpacity={0.55} strokeWidth={Math.max(1, cell * 0.025)} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={cell * (on ? 0.15 : 0.11)} fill={on ? 'var(--gx-dot-on)' : 'var(--gx-dot)'} style={{ transition: 'r .15s' }} />
      </g>
    );
  });

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
        onPointerCancel={() => { drag.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} galaxies puzzle`} style={{ touchAction: 'none' }}>
        <defs><radialGradient id="gx-glow"><stop offset="0" stopColor="var(--gx-dot)" stopOpacity={0.75} /><stop offset="0.45" stopColor="var(--gx-halo)" stopOpacity={0.35} /><stop offset="1" stopColor="var(--gx-halo)" stopOpacity={0} /></radialGradient></defs>
        {els}
        <g pointerEvents="none">{stars}</g>
        {lines}{walls}
        <rect x={pad} y={pad} width={N * cell} height={N * cell} rx={3} fill="none" stroke="var(--gx-wall)" strokeWidth={Math.max(2.5, cell * 0.07)} />
        {over}
        <g pointerEvents="none">{dots}</g>
      </svg>
    </div>
  );
}

function Mini({ cells, dot, size = 26 }: { cells: string[]; dot: [number, number]; size?: number }) {
  const R = cells.length, C = cells[0].length, s = size / Math.max(R, C);
  return (
    <svg width={C * s} height={R * s} viewBox={`0 0 ${C * s} ${R * s}`} aria-hidden="true">
      {cells.flatMap((row, r) => [...row].map((ch, c) => (
        <rect key={`${r}${c}`} x={c * s + 0.5} y={r * s + 0.5} width={s - 1} height={s - 1} rx="1.5" fill={ch === '#' ? 'var(--gx-1)' : 'var(--gx-cell)'} stroke="var(--line)" strokeWidth="0.6" />
      )))}
      <circle cx={(dot[1] * s) / 2} cy={(dot[0] * s) / 2} r={s * 0.22} fill="var(--gx-dot)" stroke="var(--gx-wall)" strokeWidth="1.2" />
    </svg>
  );
}

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Mini cells={['##.', '.#.', '.##']} dot={[3, 3]} /></span>Split the grid into galaxies, one around each dot. Every cell belongs to exactly one.</li>
        <li><span className="ic"><Mini cells={['#..', '###', '..#']} dot={[3, 3]} /></span>Turned half way round its dot, a galaxy looks exactly the same. The dot can sit in a cell, on an edge or on a corner.</li>
        <li><span className="ic"><Mini cells={['##', '##']} dot={[2, 2]} size={20} /></span>Each galaxy is one piece, joined side to side.</li>
      </ul>
      <h3>Good to know</h3>
      <p>The cells touching a dot start in its galaxy. Every puzzle has one answer, reached by logic alone.</p>
      <h3>Controls</h3>
      <p>Tap a dot to choose it, then tap or drag across cells to add them. The cell opposite, across the dot, joins at the same time. Tap a cell of the chosen galaxy to take it out again. Cells the chosen dot can't reach are shaded.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>This puzzle comes from Japanese puzzle magazines, where its name likens the dots to stars and the shapes to the galaxies around them. Finished grids often hide a picture in their outlines.</p>
      <p>Start at the edges. A cell near a wall can only join a dot whose opposite cell is still on the board, which rules out more than you might think.</p>
    </>
  );
}

function Art() {
  const s = 31, N = 6, ox = (366 - N * s) / 2, oy = 12;
  // A finished 6×6 grid (puzzle No. 66): letters are galaxies, dots sit on the doubled grid.
  const g = ['dddiif', 'dddgff', 'hjjgfb', 'hccggb', 'aaccgb', 'aaeegb'];
  const dots: [number, number][] = [[10, 2], [8, 11], [8, 5], [2, 3], [11, 6], [3, 10], [7, 8], [6, 1], [1, 8], [5, 4]];
  const col: Record<string, number> = { a: 3, b: 3, c: 2, d: 2, e: 4, f: 2, g: 1, h: 1, i: 3, j: 3 };
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--galaxies-sky)" />
      {g.flatMap((row, r) => [...row].map((ch, c) => <rect key={`${r}${c}`} x={ox + c * s} y={oy + r * s} width={s} height={s} fill={`var(--gx-${col[ch]})`} />))}
      {g.flatMap((row, r) => [...row].map((ch, c) => (
        <g key={`w${r}${c}`}>
          {c < N - 1 && row[c + 1] !== ch && <line x1={ox + (c + 1) * s} y1={oy + r * s} x2={ox + (c + 1) * s} y2={oy + (r + 1) * s} stroke="var(--gx-wall)" strokeWidth="3" strokeLinecap="round" />}
          {r < N - 1 && g[r + 1][c] !== ch && <line x1={ox + c * s} y1={oy + (r + 1) * s} x2={ox + (c + 1) * s} y2={oy + (r + 1) * s} stroke="var(--gx-wall)" strokeWidth="3" strokeLinecap="round" />}
        </g>
      )))}
      <rect x={ox} y={oy} width={N * s} height={N * s} rx="6" fill="none" stroke="var(--gx-wall)" strokeWidth="3" />
      {dots.map(([Y, X], k) => <circle key={k} cx={ox + (X * s) / 2} cy={oy + (Y * s) / 2} r="6" fill="var(--gx-dot)" stroke="var(--gx-wall)" strokeWidth="2" />)}
    </svg>
  );
}

export const galaxies: PuzzleDef<GalaxiesData, Galaxies> = {
  id: 'galaxies',
  name: 'Galaxies',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${st.v.filter((x) => x).length} of ${p.size * p.size} cells placed`,
  empty: (p) => ({ v: startState(p) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && p.owner[i] < 0 && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--galaxies)', tint: 'var(--galaxies-tint)', ink: 'var(--galaxies-ink)', sky: 'var(--galaxies-sky)', fade: 'var(--galaxies-fade)' },
  kicker: 'Japan · 2000s',
  intro: 'Split the grid into galaxies, one around each dot. Each galaxy is one piece and looks the same turned half way round its dot.',
  howTo: 'Tap a dot, then tap or drag cells to add them.',
};
