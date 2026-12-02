import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, givenEdge, load, NOTRACK, stubs, Tracks, TracksData, trackCells, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<TracksData>('tracks', () => import('../../packs/tracks.json'));

function edgeOf(p: Tracks, a: number, b: number) {
  return p.around[a].find((k) => p.edge[k][0] === b || p.edge[k][1] === b) ?? -1;
}

/** Lay track from a to b; a cell that already has two ends gives up its older one. */
function step(p: Tracks, v: Uint8Array, a: number, b: number, keep: number) {
  const k = edgeOf(p, a, b);
  if (k < 0 || v[k]) return;
  v[k] = 1;
  const E = p.edge.length;
  v[E + a] = 0;
  v[E + b] = 0;
  for (const [cell, spare] of [[b, k], [a, keep]] as const) {
    let on = stubs(p, cell) + p.around[cell].filter((x) => v[x] || givenEdge(p, x)).length;
    for (const x of p.around[cell]) {
      if (on <= 2) break;
      if (v[x] && x !== k && x !== spare && !givenEdge(p, x)) { v[x] = 0; on--; }
    }
  }
}

/** A stretch of track from (x1, y1) to (x2, y2): sleepers under two rails. */
function Rail({ x1, y1, x2, y2, s, given, wrong }: { x1: number; y1: number; x2: number; y2: number; s: number; given?: boolean; wrong?: boolean }) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len, o = s * 0.12;
  const rail = wrong ? 'var(--error)' : given ? 'var(--tr-rail-given)' : 'var(--tr-rail)';
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--tr-sleeper)" strokeWidth={s * 0.42} strokeDasharray={`${s * 0.08} ${s * 0.12}`} />
      {[o, -o].map((d) => <line key={d} x1={x1 + nx * d} y1={y1 + ny * d} x2={x2 + nx * d} y2={y2 + ny * d} stroke={rail} strokeWidth={Math.max(2, s * 0.06)} strokeLinecap="round" />)}
    </g>
  );
}

const DIRV = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/**
 * The track inside one cell, from the middle of one side to another: straight
 * across, or a quarter curve round the corner between them. One end only draws
 * half a straight, up to the centre.
 */
function Piece({ cx, cy, s, ends, given, wrong }: { cx: number; cy: number; s: number; ends: number[]; given?: boolean; wrong?: boolean }) {
  const rail = wrong ? 'var(--error)' : given ? 'var(--tr-rail-given)' : 'var(--tr-rail)';
  const o = s * 0.12, rw = Math.max(2, s * 0.06);
  const mid = (d: number) => [cx + (DIRV[d][0] * s) / 2, cy + (DIRV[d][1] * s) / 2];
  const sleepers = { stroke: 'var(--tr-sleeper)', strokeWidth: s * 0.42, strokeDasharray: `${s * 0.08} ${s * 0.12}`, fill: 'none' };
  if (ends.length === 1 || (ends.length === 2 && (ends[0] + 2) % 4 === ends[1])) {
    const [x1, y1] = mid(ends[0]), [x2, y2] = ends.length === 2 ? mid(ends[1]) : [cx, cy];
    return <Rail x1={x1} y1={y1} x2={x2} y2={y2} s={s} given={given} wrong={wrong} />;
  }
  // A curve: centred on the corner shared by the two sides.
  const [d1, d2] = ends, kx = cx + ((DIRV[d1][0] + DIRV[d2][0]) * s) / 2, ky = cy + ((DIRV[d1][1] + DIRV[d2][1]) * s) / 2;
  const arc = (R: number) => {
    const [m1x, m1y] = mid(d1), [m2x, m2y] = mid(d2);
    const ax = kx + ((m1x - kx) / (s / 2)) * R, ay = ky + ((m1y - ky) / (s / 2)) * R;
    const bx = kx + ((m2x - kx) / (s / 2)) * R, by = ky + ((m2y - ky) / (s / 2)) * R;
    const sweep = (ax - kx) * (by - ky) - (ay - ky) * (bx - kx) > 0 ? 1 : 0;
    return `M${ax} ${ay}A${R} ${R} 0 0 ${sweep} ${bx} ${by}`;
  };
  return (
    <g>
      <path d={arc(s / 2)} {...sleepers} />
      <path d={arc(s / 2 - o)} stroke={rail} strokeWidth={rw} fill="none" strokeLinecap="round" />
      <path d={arc(s / 2 + o)} stroke={rail} strokeWidth={rw} fill="none" strokeLinecap="round" />
    </g>
  );
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Tracks>) {
  const N = p.size, E = p.edge.length;
  const pad = 4;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / (N + 0.8));
  const edge = cell * 0.8;
  const ox = pad + edge, oy = pad + edge;
  const W = N * cell + edge + pad * 2, H = N * cell + edge * 1.5 + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ trail: number[]; next: St; moved: boolean } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - ox, y = ((e.clientY - r.top) * H) / r.height - oy;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    g.current = { trail: [i], next: cloneSt(st), moved: false };
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur) return;
    const i = cellAt(e);
    if (i < 0) return;
    let last = cur.trail[cur.trail.length - 1];
    for (let guard = 0; i !== last && guard < 2 * N; guard++) {
      const lr = Math.floor(last / N), lc = last % N, r = Math.floor(i / N), c = i % N;
      const b = r !== lr && Math.abs(r - lr) >= Math.abs(c - lc) ? last + Math.sign(r - lr) * N : last + Math.sign(c - lc);
      const prev = cur.trail[cur.trail.length - 2];
      const k = edgeOf(p, last, b);
      if (b === prev && k >= 0 && cur.next.v[k] && !givenEdge(p, k)) { cur.next.v[k] = 0; cur.trail.pop(); }
      else { step(p, cur.next.v, last, b, prev !== undefined ? edgeOf(p, prev, last) : -1); cur.trail.push(b); }
      cur.moved = true;
      last = cur.trail[cur.trail.length - 1];
    }
    preview(cloneSt(cur.next));
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    if (cur.moved) return commit(cur.next, 'place');
    // A tap clears the track through a cell, or marks an empty cell with a cross.
    const i = cur.trail[0];
    if (p.given[i]) return preview(null);
    const mine = p.around[i].filter((k) => st.v[k] && !givenEdge(p, k));
    if (mine.length) for (const k of mine) cur.next.v[k] = 0;
    else cur.next.v[E + i] = st.v[E + i] === NOTRACK ? 0 : NOTRACK;
    commit(cur.next, 'soft');
  };

  const cells = trackCells(p, st.v);
  const centre = (i: number) => ({ x: ox + (i % N) * cell + cell / 2, y: oy + Math.floor(i / N) * cell + cell / 2 });
  const tiles: ReactElement[] = [], rails: ReactElement[] = [], over: ReactElement[] = [], clues: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = ox + (i % N) * cell, y = oy + Math.floor(i / N) * cell;
    tiles.push(<rect key={`b${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.16} fill={p.given[i] ? 'var(--tr-given)' : 'var(--tr-tile)'} />);
    if (st.v[E + i] === NOTRACK && !cells[i]) {
      const c = centre(i), d = cell * 0.12;
      tiles.push(<path key={`x${i}`} d={`M${c.x - d} ${c.y - d}L${c.x + d} ${c.y + d}M${c.x + d} ${c.y - d}L${c.x - d} ${c.y + d}`} stroke="var(--muted)" strokeWidth={2} strokeLinecap="round" opacity={0.7} />);
    }
    if (marks.focus.has(E + i)) over.push(<rect key={`f${i}`} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="4 4" />);
  }
  // Each cell draws its own piece, so curves join cleanly.
  for (let i = 0; i < N * N; i++) {
    const ends: number[] = [];
    let wrong = false;
    for (let d = 0; d < 4; d++) {
      const k = p.dirs[i][d];
      const stub = (i === p.start && d === 3) || (i === p.end && d === 2);
      if (stub || (k >= 0 && (st.v[k] || givenEdge(p, k)))) ends.push(d);
      if (k >= 0 && st.v[k] && marks.wrong.has(k)) wrong = true;
    }
    if (!ends.length) continue;
    if (ends.length > 2) ends.length = 2;
    const c = centre(i);
    rails.push(<Piece key={`p${i}`} cx={c.x} cy={c.y} s={cell} ends={ends} given={!!p.given[i]} wrong={wrong} />);
  }
  p.edge.forEach(([a, b], k) => {
    if (!marks.hl.has(k)) return;
    const A = centre(a), B = centre(b);
    over.push(<line key={`h${k}`} className="hl" x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--accent)" strokeWidth={cell * 0.14} strokeLinecap="round" strokeDasharray={`${cell * 0.1} ${cell * 0.16}`} />);
  });
  // Border stubs outside the grid at the entrance (left) and exit (bottom).
  const S = centre(p.start), X = centre(p.end);
  rails.push(<Rail key="in" x1={ox - edge * 0.2} y1={S.y} x2={ox} y2={S.y} s={cell} given />);
  rails.push(<Rail key="out" x1={X.x} y1={oy + N * cell} x2={X.x} y2={oy + N * cell + edge * 0.6} s={cell} given />);
  for (let k = 0; k < N; k++) {
    let r = 0, c = 0;
    for (let j = 0; j < N; j++) { r += cells[k * N + j]; c += cells[j * N + k]; }
    const style = (have: number, want: number) => ({ fill: have > want ? 'var(--error)' : 'var(--tracks-ink)', opacity: have === want ? 0.35 : 1 });
    clues.push(<text key={`c${k}`} x={ox + k * cell + cell / 2} y={pad + edge / 2} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.4} fontWeight={650} className="num" {...style(c, p.cols[k])} style={{ transition: 'opacity .25s' }}>{p.cols[k]}</text>);
    clues.push(<text key={`r${k}`} x={pad + edge * 0.34} y={oy + k * cell + cell / 2} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.4} fontWeight={650} className="num" {...style(r, p.rows[k])} style={{ transition: 'opacity .25s' }}>{p.rows[k]}</text>);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} tracks puzzle`} style={{ touchAction: 'none' }}>
        {tiles}{rails}<g pointerEvents="none">{over}{clues}</g>
      </svg>
    </div>
  );
}

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><svg width="30" height="22" viewBox="0 0 30 22" aria-hidden="true"><Rail x1={0} y1={11} x2={15} y2={11} s={22} given /><Rail x1={15} y1={11} x2={15} y2={22} s={22} given /></svg></span>Lay one railway line from the entrance on the left edge to the exit at the bottom. It runs side to side through cell centres and never branches or crosses itself.</li>
        <li><span className="ic num" style={{ fontWeight: 650, color: 'var(--tracks-ink)' }}>4</span>A number outside the grid says how many cells in that row or column the line passes through.</li>
      </ul>
      <h3>Good to know</h3>
      <p>Darker pieces are given. A number fades when its row or column has exactly enough track, and turns red if it has too much. Every puzzle has one answer, reached by logic alone.</p>
      <h3>Controls</h3>
      <p>Drag from cell to cell to lay track, and go back the way you came to take it up. Drawing through a cell that already has two ends reroutes it. Tap a cell to clear its track, or tap an empty cell to mark it with a cross.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Railway puzzles with counts along the edges appeared in puzzle magazines and contests in the 2000s, and quickly became a favourite of puzzle collections on computers and phones.</p>
      <p>Start with the numbers that are 0 or as big as the row. Then think about pieces near the given ones: track that leaves a cell has to land somewhere, and a line that turns back on itself would close a loop.</p>
    </>
  );
}

function Art() {
  const s = 40, N = 5, ox = (366 - N * s) / 2, oy = 16;
  // The line's cells in order; it enters from the left and leaves at the bottom.
  const path = [[1, 0], [1, 1], [0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [2, 2], [3, 2], [4, 2]];
  const dir = (a: number[], b: number[]) => (b[0] < a[0] ? 0 : b[1] > a[1] ? 1 : b[0] > a[0] ? 2 : 3);
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--tracks-sky)" />
      {Array.from({ length: N * N }, (_, i) => <rect key={i} x={ox + (i % N) * s + 2} y={oy + Math.floor(i / N) * s + 2} width={s - 4} height={s - 4} rx="8" fill="var(--tr-tile)" />)}
      <Rail x1={ox - 16} y1={oy + 1.5 * s} x2={ox} y2={oy + 1.5 * s} s={s} given />
      {path.map((c, k) => (
        <Piece key={k} cx={ox + c[1] * s + s / 2} cy={oy + c[0] * s + s / 2} s={s} given
          ends={[k ? dir(c, path[k - 1]) : 3, k < path.length - 1 ? dir(c, path[k + 1]) : 2]} />
      ))}
    </svg>
  );
}

export const tracks: PuzzleDef<TracksData, Tracks> = {
  id: 'tracks',
  name: 'Tracks',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${trackCells(p, st.v).reduce((a, b) => a + b, 0)} of ${p.rows.reduce((a, b) => a + b, 0)} track cells laid`,
  empty: (p) => ({ v: new Uint8Array(p.edge.length + p.size * p.size) }),
  wrong: (p, st, sol) => { const w: number[] = []; p.edge.forEach((_, k) => { if (st.v[k] && !sol[k]) w.push(k); }); return w; },
  solved: (p, st, sol) => p.edge.every((_, k) => !!(st.v[k] || givenEdge(p, k)) === !!sol[k]),
  finish: (p, _st, sol) => ({ v: Uint8Array.from({ length: p.edge.length + p.size * p.size }, (_, k) => (k < p.edge.length ? sol[k] : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--tracks)', tint: 'var(--tracks-tint)', ink: 'var(--tracks-ink)', sky: 'var(--tracks-sky)', fade: 'var(--tracks-fade)' },
  kicker: 'Puzzle magazines · 2000s',
  intro: 'Lay one railway line from the entrance to the exit. The numbers say how many cells of each row and column it passes through.',
  howTo: 'Drag to lay track. Tap a cell to clear it or mark a cross.',
};
