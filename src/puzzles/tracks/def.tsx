import { useEffect, useRef, type ReactElement } from 'react';
import { BoardProps, PuzzleDef } from '../kit';
import { isolated, Net, on, TRACK, WALL } from '../gates';
import { Doorways, useGates } from '../gateBoard';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { deductions, givenEdge, load, NOTRACK, stubs, Tracks, TracksData, trackCells, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { scatter } from '../shapes';

const pack = lazyPack<TracksData>('tracks', () => import('../../packs/tracks.json'));

/** Cells marked as surely having track, before its direction is known. */
const HAS = 1;

/** Railway track: a gravel bed with a darker edge, sleepers, then two steel rails. Layers are drawn board-wide in turn so joins between cells are seamless. */
type Layer = 0 | 1 | 2 | 3 | 4;
const LAYERS: Layer[] = [0, 1, 2, 3, 4];
type Kind = 'laid' | 'given' | 'loose' | 'wrong';

/**
 * One layer of a run of track, given a function that draws the centre line moved sideways by o.
 * n is how many sleepers it carries, evenly spaced with half a gap at each end, so they carry on evenly into the next cell.
 */
function layerOf(at: (o: number) => string, s: number, layer: Layer, n: number, kind: Kind, round?: boolean) {
  const v = (part: string) => (kind === 'wrong' && part !== 'gravel' ? 'var(--error)' : `var(--tr-${part}${kind === 'laid' ? '' : `-${kind}`})`);
  const cap = round ? 'round' : 'butt', g = s * 0.136;
  if (layer === 0) return <path d={at(0)} stroke={v('verge')} strokeWidth={s * 0.62} strokeLinecap={cap} fill="none" />;
  if (layer === 1) return <path d={at(0)} stroke={v('gravel')} strokeWidth={s * 0.55} strokeLinecap={cap} fill="none" />;
  if (layer === 2) return <path d={at(0)} stroke={v('sleeper')} strokeWidth={s * 0.46} pathLength={n} strokeDasharray="0.5 0.5" strokeDashoffset={-0.25} fill="none" />;
  if (layer === 3) return <path d={at(g) + at(-g)} stroke={v('rail')} strokeWidth={s * 0.08} fill="none" />;
  return <path d={at(g) + at(-g)} stroke={v('shine')} strokeWidth={s * 0.034} fill="none" />;
}

/** A straight run of track from (x1, y1) to (x2, y2). */
function Rail({ x1, y1, x2, y2, s, kind = 'given', layer }: { x1: number; y1: number; x2: number; y2: number; s: number; kind?: Kind; layer?: Layer }) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  const at = (o: number) => `M${x1 + nx * o} ${y1 + ny * o}L${x2 + nx * o} ${y2 + ny * o}`;
  return <>{(layer === undefined ? LAYERS : [layer]).map((l) => <g key={l}>{layerOf(at, s, l, Math.max(1, Math.round((len / s) * 6)), kind)}</g>)}</>;
}

/** A small platform with a red roof, marking where the line comes in and goes out. Centred on (x, y); turned for the exit. */
const Platform = ({ x, y, s, turn }: { x: number; y: number; s: number; turn?: boolean }) => (
  <g transform={`translate(${x} ${y})${turn ? ' rotate(-90)' : ''} scale(${s / 50})`}>
    <rect x={turn ? -9 : -13} y={3} width={turn ? 18 : 26} height={4} rx={1} fill="var(--tr-kerb)" />
    <rect x={turn ? -8 : -12} y={-6} width={turn ? 16 : 24} height={9} rx={1.5} fill="var(--tr-roof)" />
    <rect x={turn ? -8 : -12} y={-1.5} width={turn ? 16 : 24} height={4.5} rx={1} fill="var(--tr-roof-lit)" />
  </g>
);

/** Bushes over a cell the line can't use. */
function Bushes({ x, y, s, i }: { x: number; y: number; s: number; i: number }) {
  const rnd = scatter(i * 7919 + 13), u = s / 50;
  const at = [0, 1, 2].map((k) => `M${(x + (11 + k * 14 + (rnd() - 0.5) * 5) * u).toFixed(1)} ${(y + (13 + ((k * 17 + i * 7 + rnd() * 6) % 25)) * u).toFixed(1)}h0`).join('');
  return (
    <g className="shade-in" strokeLinecap="round" fill="none">
      <path d={at} transform={`translate(${1.2 * u} ${2 * u})`} stroke="var(--tr-bush-shade)" strokeWidth={13.2 * u} />
      <path d={at} stroke="var(--tr-bush)" strokeWidth={12.6 * u} />
      <path d={at} transform={`translate(${-1.6 * u} ${-1.9 * u})`} stroke="var(--tr-bush-lit)" strokeWidth={6.4 * u} />
    </g>
  );
}

const DIRV = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/**
 * The track inside one cell, from the middle of one side to another: straight
 * across, or a quarter curve round the corner between them. One end only draws
 * half a straight, up to the centre, with a rounded end.
 */
function Piece({ cx, cy, s, ends, kind = 'laid', layer }: { cx: number; cy: number; s: number; ends: number[]; kind?: Kind; layer?: Layer }) {
  const mid = (d: number) => [cx + (DIRV[d][0] * s) / 2, cy + (DIRV[d][1] * s) / 2];
  let at: (o: number) => string, round = false, n = 6;
  if (ends.length === 1 || (ends.length === 2 && (ends[0] + 2) % 4 === ends[1])) {
    const [x1, y1] = mid(ends[0]), [x2, y2] = ends.length === 2 ? mid(ends[1]) : [cx, cy];
    const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
    at = (o) => `M${x1 + nx * o} ${y1 + ny * o}L${x2 + nx * o} ${y2 + ny * o}`;
    round = ends.length === 1;
    if (round) n = 3;
  } else {
    // A curve: quarter circles centred on the corner shared by the two sides.
    n = 5;
    const [d1, d2] = ends, kx = cx + ((DIRV[d1][0] + DIRV[d2][0]) * s) / 2, ky = cy + ((DIRV[d1][1] + DIRV[d2][1]) * s) / 2;
    const [m1x, m1y] = mid(d1), [m2x, m2y] = mid(d2);
    const sweep = (m1x - kx) * (m2y - ky) - (m1y - ky) * (m2x - kx) > 0 ? 1 : 0, R = s / 2;
    at = (o) => {
      const r = R + o, f = r / R;
      return `M${kx + (m1x - kx) * f} ${ky + (m1y - ky) * f}A${r} ${r} 0 0 ${sweep} ${kx + (m2x - kx) * f} ${ky + (m2y - ky) * f}`;
    };
  }
  return <>{(layer === undefined ? LAYERS : [layer]).map((l) => <g key={l}>{layerOf(at, s, l, n, kind, round)}</g>)}</>;
}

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
      <rect x={-s * 0.22} y={-s * 0.16} width={s * 0.44} height={s * 0.32} rx={s * 0.1} fill={engine ? 'var(--tr-engine)' : 'var(--tr-car)'} stroke="var(--tr-train-edge)" strokeWidth={1} />
      {engine
        ? <><rect x={-s * 0.2} y={-s * 0.13} width={s * 0.16} height={s * 0.26} rx={s * 0.05} fill="var(--tr-cab)" /><circle cx={s * 0.11} cy={0} r={s * 0.07} fill="var(--tr-window)" /></>
        : <circle cx={0} cy={0} r={s * 0.07} fill="var(--tr-window)" />}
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
  const net = netOf(p);
  const fixedCell = (i: number) => !!p.given[i] || i === p.start || i === p.end;
  // A given piece only has doorways where its track runs.
  const door = (k: number) => { const [a, b] = p.edge[k]; return net.locked(k) || (!p.given[a] && !p.given[b]); };
  const gesture = useGates(svg, { net, N, cell, ox, oy, W, H, cross: NOTRACK, mark: HAS, fixed: fixedCell, door }, st, commit, preview, readOnly);

  const cells = trackCells(p, st.v);
  for (let i = 0; i < N * N; i++) if (st.v[E + i] === HAS) cells[i] = 1;
  const centre = (i: number) => ({ x: ox + (i % N) * cell + cell / 2, y: oy + Math.floor(i / N) * cell + cell / 2 });
  const iso = isolated(net, st.v, [p.start, p.end]);
  const bushy = (i: number) => st.v[E + i] === NOTRACK && !cells[i];
  const xs: ReactElement[] = [], over: ReactElement[] = [], clues: ReactElement[] = [];
  const layers: ReactElement[][] = LAYERS.map(() => []);
  for (let i = 0; i < N * N; i++) {
    const x = ox + (i % N) * cell, y = oy + Math.floor(i / N) * cell;
    const c = centre(i), bad = marks.wrong.has(E + i);
    if (bushy(i)) {
      xs.push(<Bushes key={`x${i}`} x={x} y={y} s={cell} i={i} />);
      if (bad) over.push(<rect key={`w${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="none" stroke="var(--error)" strokeWidth={3} />);
    }
    if (st.v[E + i] === HAS && !p.around[i].some((k) => on(net, st.v, k)) && i !== p.start && i !== p.end) {
      // Track goes here, but which way isn't known yet: a patch of gravel with three sleepers, waiting for rails.
      const h = cell * 0.25;
      xs.push(<g key={`m${i}`} className="shade-in">
        <rect x={c.x - h} y={c.y - h} width={2 * h} height={2 * h} rx={h * 0.35} fill={bad ? 'var(--error)' : 'var(--tr-gravel)'} stroke="var(--tr-verge)" strokeWidth={cell * 0.035} />
        <path d={[-1, 0, 1].map((k) => `M${c.x - h * 0.62} ${c.y + k * h * 0.55}h${h * 1.24}`).join('')} stroke="var(--tr-sleeper)" strokeWidth={cell * 0.07} />
      </g>);
    }
    if (marks.focus.has(E + i)) over.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="4 4" />);
  }
  // Each cell draws its own piece, a layer at a time, so curves join cleanly.
  for (let i = 0; i < N * N; i++) {
    const ends: number[] = [];
    let wrong = false, alone = false;
    for (let d = 0; d < 4; d++) {
      const k = p.dirs[i][d];
      const stub = (i === p.start && d === 3) || (i === p.end && d === 2);
      if (stub || (k >= 0 && on(net, st.v, k))) ends.push(d);
      if (k >= 0 && st.v[k] === TRACK && marks.wrong.has(k)) wrong = true;
      if (k >= 0 && iso.has(k)) alone = true;
    }
    if (!ends.length) continue;
    const c = centre(i), kind: Kind = wrong ? 'wrong' : fixedCell(i) ? 'given' : alone ? 'loose' : 'laid';
    // Older saves may hold a cell with three ends: show each pair, so nothing laid disappears.
    const pairs = ends.length > 2 ? ends.slice(1).map((d) => [ends[0], d]) : [ends];
    pairs.forEach((e, n) => LAYERS.forEach((l) => layers[l].push(<Piece key={`p${i}-${n}`} layer={l} cx={c.x} cy={c.y} s={cell} ends={e} kind={kind} />)));
  }
  // The line comes in from the left past one small platform and runs off the bottom past another.
  const S = centre(p.start), X = centre(p.end), bottom = oy + N * cell;
  LAYERS.forEach((l) => {
    layers[l].unshift(<Rail key="in" layer={l} x1={ox - edge * 0.3} y1={S.y} x2={ox} y2={S.y} s={cell} />);
    layers[l].unshift(<Rail key="out" layer={l} x1={X.x} y1={bottom} x2={X.x} y2={H} s={cell} />);
  });
  p.edge.forEach(([a, b], k) => {
    if (!marks.hl.has(k)) return;
    const A = centre(a), B = centre(b);
    over.push(<line key={`u${k}`} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#fff" strokeOpacity={0.8} strokeWidth={cell * 0.22} strokeLinecap="round" />);
    over.push(<line key={`h${k}`} className="hl" x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--accent)" strokeWidth={cell * 0.14} strokeLinecap="round" strokeDasharray={`${cell * 0.1} ${cell * 0.16}`} />);
  });
  for (let k = 0; k < N; k++) {
    let r = 0, c = 0;
    for (let j = 0; j < N; j++) { r += cells[k * N + j]; c += cells[j * N + k]; }
    const clue = (key: string, x: number, y: number, have: number, want: number) => clues.push(
      <g key={key}>
        {have > want && <rect x={x - cell * 0.28} y={y - cell * 0.28} width={cell * 0.56} height={cell * 0.56} rx={cell * 0.16} fill="var(--tr-over)" />}
        <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.46} fontWeight={700} className="num" style={{ fill: have === want ? 'var(--tr-done)' : 'var(--tr-clue)', transition: 'fill .25s' }}>{want}</text>
      </g>,
    );
    clue(`c${k}`, ox + k * cell + cell / 2, pad + edge / 2, c, p.cols[k]);
    clue(`r${k}`, pad + edge * 0.34, oy + k * cell + cell / 2, r, p.rows[k]);
  }
  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} {...gesture} role="group" aria-label={`${N} by ${N} tracks puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={H} rx={12} fill="var(--tr-board)" />
        <rect x={ox} y={oy} width={N * cell} height={N * cell} rx={cell * 0.16} fill="var(--tr-field)" />
        <Doorways net={net} N={N} cell={cell} ox={ox} oy={oy} v={st.v} tile={(i) => (fixedCell(i) ? 'var(--tr-yard)' : bushy(i) ? 'var(--tr-field)' : 'var(--tr-tile)')} door={(k) => door(k) && (st.v[k] === WALL || !p.edge[k].some(bushy))} wall="var(--tr-wall)" />
        <g pointerEvents="none">{xs}{layers}</g>
        <g pointerEvents="none"><Platform x={ox - cell * 0.28} y={S.y - cell * 0.46} s={cell} /><Platform x={X.x - cell * 0.46} y={bottom + (H - bottom) / 2} s={cell} turn />{over}{clues}</g>
        {solved && (() => { const d = routePath(p, st.v, centre, cell, ox - edge * 0.2 - cell, H + cell); return d ? <Train path={d} s={cell} cells={cells.reduce((a, x) => a + x, 0)} /> : null; })()}
      </svg>
    </div>
  );
}

/** The grid as the shared doorway controls see it. */
const nets = new WeakMap<Tracks, Net>();
function netOf(p: Tracks): Net {
  let n = nets.get(p);
  if (!n) {
    n = { E: p.edge.length, edge: p.edge, around: p.around, stubs: (i) => stubs(p, i), locked: (k) => givenEdge(p, k), blocked: () => false };
    nets.set(p, n);
  }
  return n;
}

/** Ends of the line in each direction at cell i (N, E, S, W): placed or given track, or a border stub. */
function endsAt(p: Tracks, v: ArrayLike<number>, i: number) {
  return [0, 1, 2, 3].filter((d) => {
    const k = p.dirs[i][d];
    return (i === p.start && d === 3) || (i === p.end && d === 2) || (k >= 0 && (v[k] === TRACK || givenEdge(p, k)));
  });
}

function Rules() {
  // Track pieces by the ends they join (0 up, 1 right, 2 down, 3 left); capitals are given, on paving.
  const ENDS: Record<string, number[]> = { h: [1, 3], v: [0, 2], j: [3, 2], l: [0, 1], r: [1, 2], k: [3, 0] };
  const draw = (ch: string, s: number) => {
    const e = ENDS[ch.toLowerCase()];
    if (!e) return null;
    return <Piece cx={s / 2} cy={s / 2} s={s} ends={e} kind={ch !== ch.toLowerCase() ? 'given' : 'laid'} />;
  };
  const fill = (ch: string) => (ch !== '.' && ch === ch.toUpperCase() ? 'var(--tr-yard)' : 'var(--tr-tile)');
  const ok = { top: [1, 2, 2], left: [2, 2, 1] };
  return (
    <HowTo
      goal="Lay one railway from the entrance to the exit so every row and column has its count of track."
      rules={[
        {
          show: <Scene bed="var(--tr-field)" fill={fill} draw={draw} cell={42} {...ok} frames={['H../.../...', 'Hj./.../...', 'Hj./.l./...', 'Hj./.lj/...', 'Hj./.lj/..V']} />,
          text: 'Lay one railway from the entrance on the left to the exit at the bottom. It runs side to side, never branching or crossing.',
        },
        {
          show: <Pair good={<Scene bed="var(--tr-field)" fill={fill} draw={draw} cell={32} {...ok} frames={['Hj./.lj/..V']} />} bad={<Scene bed="var(--tr-field)" fill={fill} draw={draw} cell={32} top={[1, 2, 2]} left={[2, 2, 1]} clue={(side, i) => (side === 'l' && i === 0 ? 'var(--error)' : undefined)} frames={[{ g: 'Hhj/..v/..V', m: 'rrr/.../...' }]} />} />,
          text: 'A number outside the grid counts the cells in its row or column that the track runs through.',
        },
      ]}
      controls={[['tap', 'A doorway between cells: lay track through it, or take it away. The middle of a cell: bushes for no track, then track, then clear (or take its track away).'], ['hold', 'A doorway: close it. The middle of a cell: bushes.'], ['drag', 'From track: lay it on, cell to cell. From anywhere else: bushes.']]}
      notes={['Track on grey paving is given, and so are the entrance and exit.', 'Bushes mark a cell the track doesn’t run through.', 'Track never branches: laying a piece that would split it takes away the piece that leaves the line most joined up.', 'Track not yet joined to the entrance or exit is paler.', 'A number fades when its row or column has exactly enough track, and turns red when it has too much.']}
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
      <rect x={ox - 24} y={oy - 14} width={N * s + 38} height={300} rx="12" fill="var(--tr-board)" />
      <rect x={ox} y={oy} width={N * s} height={N * s} rx="7" fill="var(--tr-field)" />
      {Array.from({ length: N * N }, (_, i) => (path.some(([r, c]) => r * N + c === i)
        ? <rect key={i} x={ox + (i % N) * s + 1.5} y={oy + Math.floor(i / N) * s + 1.5} width={s - 3} height={s - 3} rx="6" fill="var(--tr-tile)" />
        : <Bushes key={i} x={ox + (i % N) * s} y={oy + Math.floor(i / N) * s} s={s} i={i} />))}
      {LAYERS.map((l) => (
        <g key={l}>
          <Rail layer={l} kind="laid" x1={ox - 24} y1={oy + 1.5 * s} x2={ox} y2={oy + 1.5 * s} s={s} />
          <Rail layer={l} kind="laid" x1={ox + 2.5 * s} y1={oy + N * s} x2={ox + 2.5 * s} y2={300} s={s} />
          {path.map((c, k) => (
            <Piece key={k} layer={l} cx={ox + c[1] * s + s / 2} cy={oy + c[0] * s + s / 2} s={s}
              ends={[k ? dir(c, path[k - 1]) : 3, k < path.length - 1 ? dir(c, path[k + 1]) : 2]} />
          ))}
        </g>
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
    p.edge.forEach((_, k) => { if ((st.v[k] === TRACK && !sol[k]) || (st.v[k] === WALL && sol[k])) w.push(k); });
    // Cell marks count too: "track here" where the line doesn't go, or a cross where it does.
    for (let i = 0; i < p.size * p.size; i++) if ((st.v[E + i] === HAS && !on[i]) || (st.v[E + i] === NOTRACK && on[i])) w.push(E + i);
    return w;
  },
  solved: (p, st, sol) => p.edge.every((_, k) => (st.v[k] === TRACK || givenEdge(p, k)) === !!sol[k]),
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
};
