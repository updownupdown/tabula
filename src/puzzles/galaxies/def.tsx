import { ReactElement, useId, useMemo, useRef, useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { deductions, Galaxies, GalaxiesData, load, startState, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<GalaxiesData>('galaxies', () => import('../../packs/galaxies.json'));
const TINTS = 8;

/** Give each dot one of six tints, so nearby dots differ. It uses only the dots, never the answer. */
/** A four-point star: curved sides pinched to the centre. */
function sparkle(x: number, y: number, R: number) {
  const k = R * 0.22;
  return `M${x} ${y - R}Q${x + k} ${y - k} ${x + R} ${y}Q${x + k} ${y + k} ${x} ${y + R}Q${x - k} ${y + k} ${x - R} ${y}Q${x - k} ${y - k} ${x} ${y - R}Z`;
}

function tints(p: Galaxies) {
  const out: number[] = [], count = new Array(TINTS).fill(0);
  p.dots.forEach(([Y, X], d) => {
    const used = new Set<number>();
    for (let e = 0; e < d; e++) if (Math.abs(p.dots[e][0] - Y) <= 5 && Math.abs(p.dots[e][1] - X) <= 5) used.add(out[e]);
    // Of the colours no nearby galaxy has, take the one used least so far, so all eight get used.
    let k = -1;
    for (let t = 0; t < TINTS; t++) if (!used.has(t) && (k < 0 || count[t] < count[k])) k = t;
    if (k < 0) k = 0;
    count[k]++;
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
  const uid = `gx${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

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
    // The chosen galaxy lifts out of the night: its cells brighten so it is plain which one you are drawing.
    if (v && sel === v - 1 && !readOnly) fill = `color-mix(in srgb, var(--gx-${tint[v - 1] + 1}) 66%, var(--gx-lift))`;
    if (marks.wrong.has(i)) fill = 'color-mix(in srgb, var(--error) 22%, var(--gx-cell))';
    els.push(<rect key={`c${i}`} x={x} y={y} width={cell} height={cell} fill={fill} style={{ transition: 'fill .15s' }} />);
    // Each galaxy glows brightest at its own core, like a nebula.
    if (v && !marks.wrong.has(i)) els.push(<rect key={`g${i}`} x={x} y={y} width={cell} height={cell} fill={`url(#${uid}n${v - 1})`} pointerEvents="none" />);
    // Cells the chosen dot cannot reach (no room opposite) are dimmed.
    if (!v) els.push(<circle key={`o${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(1, cell * 0.028)} fill="var(--gx-open)" pointerEvents="none" />);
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
      if (a && b && a !== b) walls.push(<line key={`w${i}-${j}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--gx-wall)" strokeOpacity={0.62} strokeWidth={Math.max(1.4, cell * 0.034)} strokeLinecap="round" />);
      else if (!(a && a === b)) lines.push(<line key={`l${i}-${j}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--gx-grid)" strokeWidth={1} />);
    }
  }
  // A galaxy must be one joined piece: cells of it that have come apart from its dot show red.
  if (!solved) {
    const seen = new Uint8Array(N * N);
    p.dots.forEach(([Y, X], d) => {
      const core: number[] = [];
      for (let i = 0; i < N * N; i++) if (st.v[i] === d + 1 && Math.abs(2 * Math.floor(i / N) + 1 - Y) <= 1 && Math.abs(2 * (i % N) + 1 - X) <= 1) core.push(i);
      const joined = new Set(core);
      for (let q = [...core]; q.length; ) {
        const k = q.pop()!, r = Math.floor(k / N), c = k % N;
        for (const n of [r > 0 ? k - N : -1, r < N - 1 ? k + N : -1, c > 0 ? k - 1 : -1, c < N - 1 ? k + 1 : -1]) if (n >= 0 && st.v[n] === d + 1 && !joined.has(n)) { joined.add(n); q.push(n); }
      }
      for (let i = 0; i < N * N; i++) {
        if (st.v[i] !== d + 1 || joined.has(i) || seen[i]) continue;
        seen[i] = 1;
        const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
        over.push(<rect key={`apart${i}`} className="th-pop th-piece" pointerEvents="none" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--error)" fillOpacity={0.2} stroke="var(--error)" strokeWidth={2.5} />);
      }
    });
  }
  // Faint background stars, the same every time for a given board.
  const stars: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const h = (i * 2654435761) >>> 0;
    if (h % 3 === 0) continue;
    const x = pad + (i % N) * cell + ((h >>> 4) % 80 + 10) / 100 * cell, y = pad + Math.floor(i / N) * cell + ((h >>> 11) % 80 + 10) / 100 * cell;
    stars.push(<circle key={`s${i}`} cx={x} cy={y} r={Math.max(0.6, cell * (0.012 + ((h >>> 17) % 3) * 0.004))} fill="var(--gx-star)" opacity={[0.12, 0.18, 0.25][(h >>> 21) % 3]} className={solved && h % 5 === 0 ? 'gx-twinkle' : undefined} style={solved ? { animationDelay: `${(h >>> 7) % 900}ms` } : undefined} />);
  }
  const dots = p.dots.map(([Y, X], d) => {
    const on = sel === d && !readOnly;
    const cx = pad + (X * cell) / 2, cy = pad + (Y * cell) / 2;
    return (
      <g key={`d${d}${solved ? 's' : ''}`} className={`th-piece${solved ? ' gx-flare' : ''}`} style={solved ? { animationDelay: `${(X + Y) * 40}ms` } : undefined}>
        <circle cx={cx} cy={cy} r={cell * (on ? 0.62 : 0.26)} fill={on ? 'url(#gx-glow-on)' : 'url(#gx-glow)'} style={{ transition: 'r .15s' }} />
        {/* A four-point star that twinkles slowly, each at its own pace. */}
        <path className={on ? undefined : 'gx-tw'} style={{ animationDelay: `${(d * 330) % 3400}ms` }} d={sparkle(cx, cy, cell * (on ? 0.3 : 0.18))} fill={on ? 'var(--gx-dot-on)' : 'var(--gx-dot)'} />
        <circle cx={cx} cy={cy} r={cell * 0.035} fill="#fff" />
      </g>
    );
  });

  return (
    <div className="pz-board" style={{ width: W, padding: 0, overflow: 'hidden', background: 'var(--gx-bed)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
        onPointerCancel={() => { drag.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} galaxies puzzle`} style={{ touchAction: 'none' }}>
        <defs>
          {p.dots.map(([Y, X], d) => (
            <radialGradient key={d} id={`${uid}n${d}`} gradientUnits="userSpaceOnUse" cx={pad + (X * cell) / 2} cy={pad + (Y * cell) / 2} r={cell * 2.2}>
              <stop offset="0" stopColor="var(--gx-core)" stopOpacity={0.3} /><stop offset="0.5" stopColor="var(--gx-core)" stopOpacity={0.1} /><stop offset="1" stopColor="var(--gx-core)" stopOpacity={0} />
            </radialGradient>
          ))}
          <radialGradient id="gx-glow"><stop offset="0" stopColor="var(--gx-halo)" stopOpacity={0.3} /><stop offset="1" stopColor="var(--gx-halo)" stopOpacity={0} /></radialGradient>
          <radialGradient id="gx-glow-on"><stop offset="0" stopColor="var(--gx-dot-on)" stopOpacity={0.75} /><stop offset="0.45" stopColor="var(--gx-dot-on)" stopOpacity={0.22} /><stop offset="1" stopColor="var(--gx-dot-on)" stopOpacity={0} /></radialGradient>
        </defs>
        <rect width={W} height={W} fill="var(--gx-bed)" />
        {els}
        <g pointerEvents="none">{stars}</g>
        {lines}{walls}
        {over}
        <g pointerEvents="none">{dots}</g>
      </svg>
    </div>
  );
}

function Rules() {
  // "A" and "B" cells belong to two galaxies; drawn as on the board, on the night sky.
  const glow = useId().replace(/:/g, '');
  const draw = (ch: string, s: number) => (ch === 'A' || ch === 'B' ? <rect width={s} height={s} fill={`var(--gx-${ch === 'A' ? 1 : 2})`} style={{ transition: 'fill .15s' }} /> : null);
  const dot = (x: number, y: number, s: number) => (
    <g key={`${x}${y}`}>
      <circle cx={x} cy={y} r={s * 0.34} fill={`url(#${glow})`} />
      <path d={sparkle(x, y, s * 0.18)} fill="var(--gx-dot)" />
      <circle cx={x} cy={y} r={s * 0.035} fill="#fff" />
    </g>
  );
  const dots = (pts: [number, number][]) => (_k: number, s: number) => <g>
    <defs><radialGradient id={glow}><stop offset="0" stopColor="var(--gx-halo)" stopOpacity={0.55} /><stop offset="1" stopColor="var(--gx-halo)" stopOpacity={0} /></radialGradient></defs>
    {pts.map(([r, c]) => dot(c * s, r * s, s))}
  </g>;
  const sky = { bare: true, bed: 'var(--gx-cell)', edge: 'var(--gx-wall)', lines: 'var(--gx-grid)', draw } as const;
  return (
    <HowTo
      goal="Split the whole grid into galaxies, one around each dot, each one joined piece that looks the same turned half way round."
      rules={[
        { show: <Scene {...sky} cell={42} frames={['.../.../...', '.../A../...', 'A../A../A..', 'A../ABB/A..', 'ABB/ABB/ABB']} over={dots([[1.5, 0.5], [1.5, 2]])} />, text: 'Split the grid into galaxies, one around each dot. Every cell belongs to exactly one.' },
        { show: <Pair good={<Scene {...sky} cell={34} frames={['AA/AA']} over={dots([[1, 1]])} />} bad={<Scene {...sky} cell={34} frames={[{ g: 'AA/A.', m: 'rr/r.' }]} over={dots([[1, 1]])} />} />, text: 'Turned half way round its dot, a galaxy looks exactly the same. A dot can sit in a cell, on an edge or on a corner.' },
        { show: <Pair good={<Scene {...sky} cell={30} frames={['.A./.A./.A.']} over={dots([[1.5, 1.5]])} />} bad={<Scene {...sky} cell={30} frames={[{ g: 'A../.A./..A', m: 'r../.../..r' }]} over={dots([[1.5, 1.5]])} />} />, text: 'Each galaxy is one joined piece: its cells link up side by side, not only at corners.' },
      ]}
      controls={[['tap', 'Tap a dot to choose its galaxy'], ['drag', 'Tap or drag across cells to add them. The cell opposite joins too.'], ['erase', 'Tap a cell of the chosen galaxy to take it out']]}
      notes={['The cells touching a dot start in its galaxy.', 'Cells of a galaxy that have come apart from its dot show red.']}
    />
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
};
