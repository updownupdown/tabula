import { useEffect, useId, useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, holdMs, PuzzleDef, St } from '../kit';
import { haptic } from '../../app/sound';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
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

/** Cells marked as surely having track, before its direction is known. */
const HAS = 1;

/** Sleepers every third of a cell, measured from (ax, ay) along to (bx, by). */
function sleepersOn(ax: number, ay: number, bx: number, by: number, s: number) {
  const len = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / len, uy = (by - ay) / len, h = s * 0.21;
  const out: string[] = [];
  for (let d = s / 6; d <= len + 0.01; d += s / 3) {
    const px = ax + ux * d, py = ay + uy * d;
    out.push(`M${px - uy * h} ${py + ux * h}L${px + uy * h} ${py - ux * h}`);
  }
  return out.join('');
}

/**
 * A stretch of straight track: sleepers under two rails. Sleepers are spaced
 * from the anchor end (a cell's side), so every piece lines up with the next.
 */
function Rail({ x1, y1, x2, y2, s, given, wrong, anchorEnd, buffer }: { x1: number; y1: number; x2: number; y2: number; s: number; given?: boolean; wrong?: boolean; anchorEnd?: boolean; buffer?: boolean }) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len, o = s * 0.12;
  const rail = wrong ? 'var(--error)' : given ? 'var(--tr-rail-given)' : 'var(--tr-rail)';
  const sl = anchorEnd ? sleepersOn(x2, y2, x1, y1, s) : sleepersOn(x1, y1, x2, y2, s);
  return (
    <g>
      <path d={sl} stroke="var(--tr-sleeper)" strokeWidth={s * 0.085} strokeLinecap="round" />
      {[o, -o].map((d) => <line key={d} x1={x1 + nx * d} y1={y1 + ny * d} x2={x2 + nx * d} y2={y2 + ny * d} stroke={rail} strokeWidth={Math.max(2, s * 0.06)} strokeLinecap="round" />)}
      {/* The end of a line so far: a small buffer stop across the rails. */}
      {buffer && <line x1={x2 + nx * o * 1.6} y1={y2 + ny * o * 1.6} x2={x2 - nx * o * 1.6} y2={y2 - ny * o * 1.6} stroke={rail} strokeWidth={Math.max(2.5, s * 0.075)} strokeLinecap="round" />}
    </g>
  );
}

const DIRV = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/**
 * The track inside one cell, from the middle of one side to another: straight
 * across, or a quarter curve round the corner between them. One end only draws
 * half a straight, up to the centre, with a buffer stop.
 */
function Piece({ cx, cy, s, ends, given, wrong, open }: { cx: number; cy: number; s: number; ends: number[]; given?: boolean; wrong?: boolean; open?: boolean }) {
  const rail = wrong ? 'var(--error)' : given ? 'var(--tr-rail-given)' : 'var(--tr-rail)';
  const o = s * 0.12, rw = Math.max(2, s * 0.06);
  const mid = (d: number) => [cx + (DIRV[d][0] * s) / 2, cy + (DIRV[d][1] * s) / 2];
  if (ends.length === 1 || (ends.length === 2 && (ends[0] + 2) % 4 === ends[1])) {
    const [x1, y1] = mid(ends[0]), [x2, y2] = ends.length === 2 ? mid(ends[1]) : [cx, cy];
    return <Rail x1={x1} y1={y1} x2={x2} y2={y2} s={s} given={given} wrong={wrong} buffer={ends.length === 1 && !open} />;
  }
  // A curve: centred on the corner shared by the two sides.
  const [d1, d2] = ends, kx = cx + ((DIRV[d1][0] + DIRV[d2][0]) * s) / 2, ky = cy + ((DIRV[d1][1] + DIRV[d2][1]) * s) / 2;
  const [m1x, m1y] = mid(d1), [m2x, m2y] = mid(d2);
  const a1 = Math.atan2(m1y - ky, m1x - kx), a2raw = Math.atan2(m2y - ky, m2x - kx);
  let da = a2raw - a1;
  while (da > Math.PI) da -= 2 * Math.PI;
  while (da < -Math.PI) da += 2 * Math.PI;
  const at = (R: number, a: number) => [kx + Math.cos(a) * R, ky + Math.sin(a) * R];
  const arc = (R: number) => {
    const [ax, ay] = at(R, a1), [bx, by] = at(R, a1 + da);
    return `M${ax} ${ay}A${R} ${R} 0 0 ${da > 0 ? 1 : 0} ${bx} ${by}`;
  };
  const R = s / 2, h = s * 0.21;
  const sl = [1 / 6, 1 / 2, 5 / 6].map((t) => {
    const a = a1 + da * t, [px, py] = at(R - h, a), [qx, qy] = at(R + h, a);
    return `M${px} ${py}L${qx} ${qy}`;
  }).join('');
  return (
    <g>
      <path d={sl} stroke="var(--tr-sleeper)" strokeWidth={s * 0.085} strokeLinecap="round" />
      <path d={arc(R - o)} stroke={rail} strokeWidth={rw} fill="none" strokeLinecap="round" />
      <path d={arc(R + o)} stroke={rail} strokeWidth={rw} fill="none" strokeLinecap="round" />
    </g>
  );
}

/** Gravel for open ground and stone blocks for fixed cells, as SVG patterns. */
function Ground({ id, s }: { id: string; s: number }) {
  const g = s / 2, b = s / 2;
  const dots: [number, number, number, number][] = [[0.12, 0.2, 0.05, 0.5], [0.42, 0.1, 0.035, 0.35], [0.72, 0.3, 0.045, 0.45], [0.25, 0.55, 0.03, 0.3], [0.58, 0.62, 0.05, 0.4], [0.88, 0.78, 0.035, 0.35], [0.15, 0.85, 0.04, 0.45], [0.45, 0.9, 0.03, 0.3]];
  return (
    <defs>
      <pattern id={`${id}g`} width={g} height={g} patternUnits="userSpaceOnUse">
        {dots.map(([x, y, r, op], k) => <circle key={k} cx={x * g} cy={y * g} r={r * g} fill="var(--tr-gravel)" opacity={op} />)}
      </pattern>
      <pattern id={`${id}s`} width={b} height={b / 2} patternUnits="userSpaceOnUse">
        <path d={`M0 0.5H${b}M0 ${b / 4 + 0.5}H${b}M${b / 2} 0.5V${b / 4 + 0.5}M0 ${b / 4 + 0.5}V${b / 2}M${b} ${b / 4 + 0.5}V${b / 2}`} stroke="var(--tr-mortar)" strokeWidth={1} fill="none" />
      </pattern>
    </defs>
  );
}

/** The route from the entrance to the exit as an SVG path through cell centres, for the train. */
function routePath(p: Tracks, v: ArrayLike<number>, centre: (i: number) => { x: number; y: number }, cell: number, inX: number, outY: number) {
  const D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const S = centre(p.start);
  let d = `M${inX} ${S.y}L${S.x - cell / 2} ${S.y}`;
  let i = p.start, from = 3;
  for (let guard = 0; guard < p.size * p.size + 2; guard++) {
    const ends = endsAt(p, v, i);
    const out = ends.find((e) => e !== from);
    if (out === undefined) return null;
    const c = centre(i);
    d += `Q${c.x} ${c.y} ${c.x + (D[out][0] * cell) / 2} ${c.y + (D[out][1] * cell) / 2}`;
    if (i === p.end && out === 2) return `${d}L${c.x} ${outY}`;
    const k = p.dirs[i][out];
    if (k < 0) return null;
    const [a, b] = p.edge[k];
    i = a === i ? b : a;
    from = (out + 2) % 4;
  }
  return null;
}

/** A little steam engine and two carriages that run the finished line once. */
function Train({ path, s, cells }: { path: string; s: number; cells: number }) {
  const line = useRef<SVGPathElement>(null);
  const cars = useRef<(SVGGElement | null)[]>([]);
  useEffect(() => {
    const el = line.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const L = el.getTotalLength(), dur = Math.max(2400, cells * 220), gap = s * 0.46;
    const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    let raf = 0, t0 = 0;
    const frame = (now: number) => {
      if (!t0) t0 = now + 450;
      const t = Math.min(1, Math.max(0, (now - t0) / dur));
      cars.current.forEach((g, k) => {
        if (!g) return;
        const at = Math.max(0, Math.min(L, ease(t) * (L + gap * 2) - gap * k));
        const p = el.getPointAtLength(at), q = el.getPointAtLength(Math.min(L, at + 1)), o = el.getPointAtLength(Math.max(0, at - 1));
        const ang = (Math.atan2(q.y - o.y, q.x - o.x) * 180) / Math.PI;
        g.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${ang})`);
        g.style.opacity = t > 0 && at > 0 && at < L ? '1' : '0';
      });
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [path, s, cells]);
  const car = (k: number, engine: boolean) => (
    <g key={k} ref={(g) => { cars.current[k] = g; }} style={{ opacity: 0 }}>
      <rect x={-s * 0.2} y={-s * 0.13} width={s * 0.4} height={s * 0.26} rx={s * 0.06} fill={engine ? 'var(--tr-engine)' : 'var(--tr-car)'} stroke="var(--tr-train-edge)" strokeWidth={1} />
      {engine
        ? <><rect x={-s * 0.2} y={-s * 0.11} width={s * 0.14} height={s * 0.22} rx={s * 0.03} fill="var(--tr-cab)" /><circle cx={s * 0.1} cy={0} r={s * 0.055} fill="var(--tr-train-edge)" /></>
        : <rect x={-s * 0.13} y={-s * 0.06} width={s * 0.26} height={s * 0.12} rx={s * 0.03} fill="var(--tr-window)" />}
    </g>
  );
  return <g pointerEvents="none"><path ref={line} d={path} fill="none" stroke="none" />{car(2, false)}{car(1, false)}{car(0, true)}</g>;
}

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<Tracks>) {
  const N = p.size, E = p.edge.length;
  const pad = 4;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / (N + 0.8));
  const edge = cell * 0.8;
  const ox = pad + edge, oy = pad + edge;
  const W = N * cell + edge + pad * 2, H = N * cell + edge * 1.5 + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/:/g, '');
  const g = useRef<{ trail: number[]; next: St; moved: boolean; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - ox, y = ((e.clientY - r.top) * H) / r.height - oy;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const fixedCell = (i: number) => !!p.given[i] || i === p.start || i === p.end;
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const cur: NonNullable<typeof g.current> = { trail: [i], next: cloneSt(st), moved: false, long: false };
    // Long press (or right-click): mark the cell as having no track, or clear that mark.
    if (!p.given[i]) cur.timer = setTimeout(() => {
      if (g.current !== cur || cur.moved) return;
      cur.long = true;
      const next = cloneSt(st);
      const was = st.v[E + i] === NOTRACK;
      for (const k of p.around[i]) if (!givenEdge(p, k)) next.v[k] = 0;
      next.v[E + i] = was ? 0 : NOTRACK;
      haptic(15);
      commit(next, 'soft');
    }, holdMs(420));
    g.current = cur;
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.long) return;
    const i = cellAt(e);
    if (i < 0) return;
    let last = cur.trail[cur.trail.length - 1];
    if (i !== last && !cur.moved) clearTimeout(cur.timer);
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
    clearTimeout(cur.timer);
    if (cur.long) return;
    if (cur.moved) {
      for (const i of cur.trail) if (cur.next.v[E + i] === HAS) cur.next.v[E + i] = 0;
      return commit(cur.next, 'place');
    }
    const i = cur.trail[0];
    if (p.given[i]) return preview(null);
    commit(tapCell(p, st, i), 'place');
  };

  const cells = trackCells(p, st.v);
  for (let i = 0; i < N * N; i++) if (st.v[E + i] === HAS) cells[i] = 1;
  const centre = (i: number) => ({ x: ox + (i % N) * cell + cell / 2, y: oy + Math.floor(i / N) * cell + cell / 2 });
  const tiles: ReactElement[] = [], rails: ReactElement[] = [], over: ReactElement[] = [], clues: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = ox + (i % N) * cell, y = oy + Math.floor(i / N) * cell, fx = fixedCell(i);
    // Open ground is gravel on rounded tiles; given pieces, the entrance and the exit sit on square stone.
    const props = { x: x + 1.5, y: y + 1.5, width: cell - 3, height: cell - 3, rx: fx ? cell * 0.04 : cell * 0.16 };
    tiles.push(<rect key={`b${i}`} {...props} fill={fx ? 'var(--tr-stone)' : 'var(--tr-tile)'} />);
    tiles.push(<rect key={`t${i}`} {...props} fill={`url(#${uid}${fx ? 's' : 'g'})`} />);
    if (st.v[E + i] === NOTRACK && !cells[i]) {
      const c = centre(i), d = cell * 0.12;
      tiles.push(<path key={`x${i}`} d={`M${c.x - d} ${c.y - d}L${c.x + d} ${c.y + d}M${c.x + d} ${c.y - d}L${c.x - d} ${c.y + d}`} stroke={marks.wrong.has(E + i) ? 'var(--error)' : 'var(--muted)'} strokeWidth={2.2} strokeLinecap="round" />);
    }
    if (st.v[E + i] === HAS && !p.around[i].some((k) => st.v[k] || givenEdge(p, k)) && i !== p.start && i !== p.end) {
      // Track here, direction not known yet: a patch of ballast with a sleeper.
      const c = centre(i);
      tiles.push(<g key={`m${i}`} className="shade-in">
        <circle cx={c.x} cy={c.y} r={cell * 0.24} fill={marks.wrong.has(E + i) ? 'var(--error)' : 'var(--tr-sleeper)'} opacity={0.35} />
        <rect x={c.x - cell * 0.2} y={c.y - cell * 0.05} width={cell * 0.4} height={cell * 0.1} rx={cell * 0.04} fill={marks.wrong.has(E + i) ? 'var(--error)' : 'var(--tr-sleeper)'} />
      </g>);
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
    rails.push(<Piece key={`p${i}`} cx={c.x} cy={c.y} s={cell} ends={ends} given={!!p.given[i]} wrong={wrong} open={i === p.start || i === p.end} />);
  }
  p.edge.forEach(([a, b], k) => {
    if (!marks.hl.has(k)) return;
    const A = centre(a), B = centre(b);
    over.push(<line key={`h${k}`} className="hl" x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--accent)" strokeWidth={cell * 0.14} strokeLinecap="round" strokeDasharray={`${cell * 0.1} ${cell * 0.16}`} />);
  });
  // Border stubs outside the grid at the entrance (left) and exit (bottom).
  const S = centre(p.start), X = centre(p.end);
  rails.push(<Rail key="in" x1={ox - edge * 0.2} y1={S.y} x2={ox} y2={S.y} s={cell} given anchorEnd />);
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
        onPointerCancel={() => { if (g.current) clearTimeout(g.current.timer); g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} tracks puzzle`} style={{ touchAction: 'none' }}>
        <Ground id={uid} s={cell} />
        {tiles}{rails}<g pointerEvents="none">{over}{clues}</g>
        {solved && (() => { const d = routePath(p, st.v, centre, cell, ox - edge * 0.2 - cell, H + cell); return d ? <Train path={d} s={cell} cells={cells.reduce((a, x) => a + x, 0)} /> : null; })()}
      </svg>
    </div>
  );
}

/** Ends of the line in each direction at cell i (N, E, S, W): placed or given track, or a border stub. */
function endsAt(p: Tracks, v: ArrayLike<number>, i: number) {
  return [0, 1, 2, 3].filter((d) => {
    const k = p.dirs[i][d];
    return (i === p.start && d === 3) || (i === p.end && d === 2) || (k >= 0 && (v[k] || givenEdge(p, k)));
  });
}

/**
 * A tap on a cell. It lays track that joins the track already around it: the
 * first tap joins its neighbours, and when it could join them more than one
 * way, each tap turns it to the next way, then clears it. With nothing to join,
 * a tap marks the cell as having track, direction unknown.
 */
function tapCell(p: Tracks, st: St, i: number): St {
  const E = p.edge.length, v = st.v;
  const next = cloneSt(st);
  const clear = () => { for (const k of p.around[i]) if (!givenEdge(p, k)) next.v[k] = 0; next.v[E + i] = 0; };
  if (v[E + i] === NOTRACK) { next.v[E + i] = 0; return next; }
  // Directions this cell can join: a neighbour with track that still has a free end (or already joins us).
  const join: number[] = [];
  for (let d = 0; d < 4; d++) {
    const k = p.dirs[i][d];
    if ((i === p.start && d === 3) || (i === p.end && d === 2)) { join.push(d); continue; }
    if (k < 0) continue;
    const j = p.edge[k][0] === i ? p.edge[k][1] : p.edge[k][0];
    if (v[E + j] === NOTRACK) continue;
    const there = endsAt(p, v, j);
    const hasTrack = there.length > 0 || v[E + j] === HAS || !!p.given[j];
    if (!hasTrack) continue;
    const back = (d + 2) % 4;
    if (there.includes(back) || there.length < 2) join.push(d);
  }
  // The ways to lay it. The entrance and exit already have their border end, so they only choose the other.
  const fixed = [0, 1, 2, 3].filter((d) => (i === p.start && d === 3) || (i === p.end && d === 2));
  const free = join.filter((d) => !fixed.includes(d));
  const opts: number[][] = [];
  if (fixed.length) free.forEach((d) => opts.push([d]));
  else if (free.length >= 2) { for (let a = 0; a < free.length; a++) for (let b = a + 1; b < free.length; b++) opts.push([free[a], free[b]]); }
  else if (free.length === 1) opts.push(free);
  const mine = [0, 1, 2, 3].filter((d) => { const k = p.dirs[i][d]; return k >= 0 && v[k] && !givenEdge(p, k); });
  const lay = (o: number[]) => { for (const d of o) { const k = p.dirs[i][d]; if (k >= 0) next.v[k] = 1; } };
  const had = v[E + i] === HAS;
  clear();
  if (!mine.length) {
    if (opts.length) lay(opts[0]);
    else if (!had) next.v[E + i] = HAS;
    return next;
  }
  const at = opts.findIndex((o) => o.join() === mine.join());
  if (at >= 0 && at + 1 < opts.length) lay(opts[at + 1]);
  return next;
}

function Rules() {
  // Track pieces by the ends they join (0 up, 1 right, 2 down, 3 left); capitals are given, on stone.
  const ENDS: Record<string, number[]> = { h: [1, 3], v: [0, 2], j: [3, 2], l: [0, 1], r: [1, 2], k: [3, 0] };
  const draw = (ch: string, s: number) => {
    const e = ENDS[ch.toLowerCase()];
    if (!e) return null;
    return <Piece cx={s / 2} cy={s / 2} s={s} ends={e} given={ch !== ch.toLowerCase()} open />;
  };
  const fill = (ch: string) => (ch !== '.' && ch === ch.toUpperCase() ? 'var(--tr-stone)' : 'var(--tr-tile)');
  const ok = { top: [1, 2, 2], left: [2, 2, 1] };
  return (
    <HowTo
      rules={[
        {
          show: <Scene fill={fill} draw={draw} cell={42} {...ok} frames={['H../.../...', 'Hj./.../...', 'Hj./.l./...', 'Hj./.lj/...', 'Hj./.lj/..V']} />,
          text: 'Lay one railway from the entrance on the left to the exit at the bottom. It runs side to side, never branching or crossing.',
        },
        {
          show: <Pair good={<Scene fill={fill} draw={draw} cell={32} {...ok} frames={['Hj./.lj/..V']} />} bad={<Scene fill={fill} draw={draw} cell={32} top={[1, 2, 2]} left={[2, 2, 1]} clue={(side, i) => (side === 'l' && i === 0 ? 'var(--error)' : undefined)} frames={[{ g: 'Hhj/..v/..V', m: 'rrr/.../...' }]} />} />,
          text: 'A number outside the grid counts the cells in its row or column that the track runs through.',
        },
      ]}
      controls={[['tap', 'Lay track. Tap again to turn it.'], ['drag', 'Lay track along the way'], ['hold', 'A cross: no track here']]}
      notes={['Pieces on stone are given, and so are the entrance and exit.', 'A number fades when its row or column has exactly enough track.']}
    />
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
  count: (p, st) => `${trackCells(p, st.v).reduce((a, b, i) => a + (b || st.v[p.edge.length + i] === HAS ? 1 : 0), 0)} of ${p.rows.reduce((a, b) => a + b, 0)} track cells laid`,
  empty: (p) => ({ v: new Uint8Array(p.edge.length + p.size * p.size) }),
  wrong: (p, st, sol) => {
    const w: number[] = [], E = p.edge.length, on = trackCells(p, sol);
    p.edge.forEach((_, k) => { if (st.v[k] && !sol[k]) w.push(k); });
    // Cell marks count too: "track here" where the line doesn't go, or a cross where it does.
    for (let i = 0; i < p.size * p.size; i++) if ((st.v[E + i] === HAS && !on[i]) || (st.v[E + i] === NOTRACK && on[i])) w.push(E + i);
    return w;
  },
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
  howTo: 'Tap or drag to lay track; tap again to turn it. Hold for a cross.',
};
