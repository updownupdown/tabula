import { useMemo, useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, DOT, load, STAR, Stars, StarsData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<StarsData>('stars', () => import('../../packs/stars.json'));

/** A five-pointed star centred at (cx, cy). */
export function starPath(cx: number, cy: number, R: number) {
  const r = R * 0.45;
  let d = '';
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rad = k % 2 ? r : R;
    d += `${k ? 'L' : 'M'}${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`;
  }
  return d + 'Z';
}

/** Give neighbouring regions different tints (greedy colouring, 6 tints). */
function tints(p: Stars): number[] {
  const N = p.size;
  const adj: Set<number>[] = Array.from({ length: N }, () => new Set());
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), c = i % N;
    if (c + 1 < N && p.region[i] !== p.region[i + 1]) { adj[p.region[i]].add(p.region[i + 1]); adj[p.region[i + 1]].add(p.region[i]); }
    if (r + 1 < N && p.region[i] !== p.region[i + N]) { adj[p.region[i]].add(p.region[i + N]); adj[p.region[i + N]].add(p.region[i]); }
  }
  const col = new Array(N).fill(-1);
  for (let g = 0; g < N; g++) {
    const used = new Set([...adj[g]].map((h) => col[h]));
    let k = (g * 5) % 6;
    while (used.has(k)) k = (k + 1) % 6;
    col[g] = k;
  }
  return col;
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Stars>) {
  const N = p.size;
  const pad = 8;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ start: number; painting: boolean; next: St } | null>(null);
  const tint = useMemo(() => tints(p), [p]);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * W) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    g.current = { start: i, painting: false, next: cloneSt(st) };
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur) return;
    const i = cellAt(e);
    if (i < 0 || (i === cur.start && !cur.painting)) return;
    // Dragging across cells rules them out.
    if (!cur.painting) { cur.painting = true; if (cur.next.v[cur.start] === 0) cur.next.v[cur.start] = DOT; }
    if (cur.next.v[i] === 0) { cur.next.v[i] = DOT; preview(cloneSt(cur.next)); }
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    if (cur.painting) return commit(cur.next, 'soft');
    const next = cloneSt(st);
    const v = st.v[cur.start];
    next.v[cur.start] = cyc3(v, STAR, DOT); // a right-click dots straight away
    commit(next, next.v[cur.start] === STAR ? 'place' : 'soft');
  };

  const els = [];
  const lines = [];
  for (let i = 0; i < N * N; i++) {
    const c = i % N, r = Math.floor(i / N);
    const x = pad + c * cell, y = pad + r * cell;
    els.push(<rect key={`t${i}`} x={x} y={y} width={cell} height={cell} fill={`var(--stars-r${tint[p.region[i]]})`} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={6} fill="var(--accent)" fillOpacity={0.12} />);
    const v = st.v[i];
    if (v === STAR) els.push(<path key={`s${i}`} d={starPath(x + cell / 2, y + cell / 2 + cell * 0.02, cell * 0.36)} fill={marks.wrong.has(i) ? 'var(--error)' : 'var(--stars-star)'} stroke={marks.wrong.has(i) ? 'var(--error)' : 'var(--stars-star-edge)'} strokeWidth={1.2} strokeLinejoin="round" className="star-pop" />);
    if (v === DOT) els.push(<circle key={`d${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2.4, cell * 0.07)} fill="var(--stars-dot)" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={6} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    // Thin grid lines inside a region, thick ones between regions.
    if (c + 1 < N) {
      const thick = p.region[i] !== p.region[i + 1];
      lines.push(<path key={`v${i}`} d={`M${x + cell} ${y}V${y + cell}`} stroke={thick ? 'var(--stars-wall)' : 'var(--stars-grid)'} strokeWidth={thick ? 2.6 : 1} strokeLinecap="round" />);
    }
    if (r + 1 < N) {
      const thick = p.region[i] !== p.region[i + N];
      lines.push(<path key={`h${i}`} d={`M${x} ${y + cell}H${x + cell}`} stroke={thick ? 'var(--stars-wall)' : 'var(--stars-grid)'} strokeWidth={thick ? 2.6 : 1} strokeLinecap="round" />);
    }
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} star puzzle, ${p.k} per line`} style={{ touchAction: 'none' }}>
        <defs><clipPath id="stars-clip"><rect x={pad} y={pad} width={N * cell} height={N * cell} rx={cell * 0.16} /></clipPath></defs>
        <g clipPath="url(#stars-clip)">{els}{lines}</g>
        <rect x={pad} y={pad} width={N * cell} height={N * cell} rx={cell * 0.16} fill="none" stroke="var(--stars-wall)" strokeWidth={2.6} />
      </svg>
    </div>
  );
}

const Mini = ({ cells, stars, dots, regions }: { cells: number; stars: number[]; dots?: number[]; regions?: number[] }) => {
  const s = 14, n = cells;
  return (
    <svg width={n * s + 4} height={n * s + 4} viewBox={`0 0 ${n * s + 4} ${n * s + 4}`} aria-hidden="true">
      {Array.from({ length: n * n }, (_, i) => <rect key={i} x={2 + (i % n) * s} y={2 + Math.floor(i / n) * s} width={s} height={s} fill={regions ? `var(--stars-r${regions[i]})` : 'var(--card)'} stroke="var(--stars-grid)" strokeWidth={0.8} />)}
      {stars.map((i) => <path key={`s${i}`} d={starPath(2 + (i % n) * s + s / 2, 2 + Math.floor(i / n) * s + s / 2, s * 0.38)} fill="var(--stars-star)" />)}
      {(dots ?? []).map((i) => <circle key={`d${i}`} cx={2 + (i % n) * s + s / 2} cy={2 + Math.floor(i / n) * s + s / 2} r={1.6} fill="var(--stars-dot)" />)}
      <rect x={2} y={2} width={n * s} height={n * s} fill="none" stroke="var(--stars-wall)" strokeWidth={1.6} />
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Mini cells={4} stars={[1, 7, 8, 14]} regions={[0, 0, 1, 1, 0, 2, 2, 1, 3, 2, 2, 1, 3, 3, 3, 3]} /></span>Put stars in the grid so that every row, every column and every outlined region has the same number of stars: one on smaller boards, two on the biggest.</li>
        <li><span className="ic"><Mini cells={3} stars={[4]} dots={[0, 1, 2, 3, 5, 6, 7, 8]} /></span>Stars never touch, not even at a corner.</li>
      </ul>
      <h3>Controls</h3>
      <p>Tap a cell for a star, again to mark it empty, and once more to clear it. Drag across cells to mark them all empty in one go.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>This puzzle was first published in 2003 at the World Puzzle Championship in the Netherlands, and it quickly became a favourite in contests because the rules fit in one sentence.</p>
      <p>Most of the reasoning is about room: which regions are squeezed into which rows, and where a star would leave somebody with nowhere to go.</p>
    </>
  );
}

function Art() {
  const s = 46, ox = 22, oy = 8, n = 7;
  const reg = [
    0, 0, 1, 1, 1, 2, 2,
    0, 3, 3, 1, 2, 2, 4,
    0, 3, 5, 5, 5, 4, 4,
    6, 6, 5, 0, 5, 4, 1,
    6, 2, 2, 0, 3, 3, 1,
    6, 6, 2, 4, 4, 3, 5,
  ];
  const stars = [1, 10, 19, 35, 26];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--stars-sky)" />
      {reg.map((g, i) => <rect key={i} x={ox + (i % n) * s} y={oy + Math.floor(i / n) * s} width={s} height={s} fill={`var(--stars-r${g % 6})`} stroke="var(--stars-grid)" strokeWidth="1" />)}
      {stars.map((i) => <path key={i} d={starPath(ox + (i % n) * s + s / 2, oy + Math.floor(i / n) * s + s / 2 + 1, s * 0.36)} fill="var(--stars-star)" stroke="var(--stars-star-edge)" strokeWidth="1.2" strokeLinejoin="round" />)}
    </svg>
  );
}

export const stars: PuzzleDef<StarsData, Stars> = {
  id: 'stars',
  name: 'Stars',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size} · ${p.k === 1 ? 'one' : 'two'} per line`,
  count: (p, st) => `${st.v.filter((x) => x === STAR).length} of ${p.size * p.k} stars · ${p.k === 1 ? 'one' : 'two'} per line`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === STAR) === (sol[i] === STAR)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === STAR ? STAR : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--stars)', tint: 'var(--stars-tint)', ink: 'var(--stars-ink)', sky: 'var(--stars-sky)', fade: 'var(--stars-fade)' },
  kicker: 'Netherlands · 2003',
  intro: 'One star in every row, column and region (two on the big boards), and no two stars touching. Simple to say, satisfying to crack.',
  howTo: 'Tap for a star, again to rule it out. Drag to rule out several.',
};
