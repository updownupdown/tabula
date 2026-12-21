import { useMemo, useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { contour, outline } from '../shapes';
import { lazyPack } from '../lazyPack';
import { HowTo, Pair, Scene, through } from '../../app/HowTo';
import { CountryRoad, CountryRoadData, deductions, isSolved, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<CountryRoadData>('countryroad', () => import('../../packs/countryroad.json'));

const visitedCells = (p: CountryRoad, v: ArrayLike<number>) => p.region.map((_, i) => p.vertEdges[i].some((e) => v[e] === 1));

function Marker({ x, y, r, n, state }: { x: number; y: number; r: number; n: number; state: 'over' | 'done' | 'todo' }) {
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={y} r={r} fill={state === 'over' ? 'var(--error)' : state === 'done' ? 'var(--cr-sign-done)' : 'var(--cr-sign)'} stroke="var(--cr-sign-rim)" strokeWidth={r * 0.15} style={{ transition: 'fill 250ms ease' }} />
      <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={r * 1.42} fontWeight={750} className="num" fill="#fff">{n}</text>
    </g>
  );
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<CountryRoad>) {
  const { R, C } = p;
  // The map runs right to the edge of the card.
  const pad = 0;
  const cell = Math.min(52 * useBig(), width / C);
  const W = C * cell + pad * 2, Hh = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const vx = (v: number) => pad + (v % C) * cell + cell / 2, vy = (v: number) => pad + Math.floor(v / C) * cell + cell / 2;
  const gesture = useRef<{ x: number; y: number; drag: boolean; at: number; mode: 1 | 0; base: St; cur: St } | null>(null);

  const local = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * Hh) / r.height };
  };
  const nearestEdge = (x: number, y: number) => {
    let best = -1, bd = Infinity;
    for (let e = 0; e < p.nE; e++) {
      const [a, b] = p.edgeVerts[e];
      const d = Math.hypot((vx(a) + vx(b)) / 2 - x, (vy(a) + vy(b)) / 2 - y);
      if (d < bd) { bd = d; best = e; }
    }
    return bd < cell * 0.6 ? best : -1;
  };
  const nearestVert = (x: number, y: number, within: number) => {
    const c = Math.round((x - pad - cell / 2) / cell), r = Math.round((y - pad - cell / 2) / cell);
    if (r < 0 || c < 0 || r >= R || c >= C) return -1;
    const v = r * C + c;
    return Math.hypot(vx(v) - x, vy(v) - y) < cell * within ? v : -1;
  };
  const edgeBetween = (a: number, b: number) => p.vertEdges[a].find((e) => p.edgeVerts[e].includes(b));

  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const { x, y } = local(e);
    gesture.current = { x, y, drag: false, at: nearestVert(x, y, 0.75), mode: 1, base: st, cur: cloneSt(st) };
  };
  const move = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const { x, y } = local(e);
    if (!g.drag && Math.hypot(x - g.x, y - g.y) < cell * 0.45) return;
    if (g.at < 0) { g.at = nearestVert(x, y, 0.4); return; }
    const v = nearestVert(x, y, 0.38);
    if (v < 0 || v === g.at) return;
    const edge = edgeBetween(g.at, v);
    if (edge === undefined) { g.at = v; return; }
    if (!g.drag) { g.drag = true; g.mode = g.base.v[edge] === 1 ? 0 : 1; }
    if (g.mode === 1 && g.cur.v[edge] !== 1) g.cur.v[edge] = 1;
    else if (g.mode === 0 && g.cur.v[edge] === 1) g.cur.v[edge] = 0;
    g.at = v;
    preview(cloneSt(g.cur));
  };
  const up = (e: React.PointerEvent) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    if (g.drag) { commit(g.cur, g.mode ? 'place' : 'soft'); return; }
    preview(null);
    const { x, y } = local(e);
    const edge = nearestEdge(x, y);
    if (edge < 0) return;
    const next = cloneSt(st);
    next.v[edge] = cyc3(st.v[edge], 1, 2);
    commit(next, next.v[edge] === 1 ? 'place' : 'soft');
  };

  const N = R * C;
  const vis = visitedCells(p, st.v);
  const regionCount = p.regions.map((cells) => cells.filter((i) => vis[i]).length);
  const deg = p.region.map((_, i) => p.vertEdges[i].filter((e) => st.v[e] === 1).length);
  // A field is finished once the road runs through it in one stretch, with no loose end, for as many cells as its number.
  const crossed = p.border.map((es) => es.filter((e) => st.v[e] === 1).length);
  const fieldDone = p.regions.map((cs, k) => crossed[k] === 2 && cs.every((i) => deg[i] !== 1) && (p.nums[k] < 0 || p.nums[k] === regionCount[k]));
  const shapes = useMemo(() => p.regions.map((cs) => outline(cs, C, cell, 0, 0, 0, 0)), [p, C, cell]);
  const hills = useMemo(() => [[0.71, 0.27, 1], [0.23, 0.77, 1.15]].flatMap(([u, v, b]) => Array.from({ length: 6 }, (_, k) => contour(u * W, v * Hh, (k + 1) * W * 0.067 * b, b * 2 + k * 0.12))), [W, Hh]);
  const els: React.ReactNode[] = shapes.map((d, k) => <path key={`r${k}`} d={d} fill={fieldDone[k] ? 'var(--cr-field-done)' : 'var(--cr-field)'} style={{ transition: 'fill 350ms ease' }} />);
  els.push(<path key="hills" d={hills.join('')} fill="none" stroke="var(--cr-contour)" strokeWidth={1} pointerEvents="none" />);
  const focusDots = new Set<number>();
  marks.focus.forEach((e) => p.edgeVerts[e].forEach((v) => focusDots.add(v)));
  focusDots.forEach((v) => els.push(<rect key={`f${v}`} x={vx(v) - cell / 2 + 2} y={vy(v) - cell / 2 + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="var(--accent)" opacity={0.16} />));
  const ew = Math.max(2, cell * 0.047);
  for (let i = 0; i < N; i++) {
    const r = Math.floor(i / C), c = i % C, x = pad + c * cell, y = pad + r * cell;
    if (c + 1 < C && p.region[i] !== p.region[i + 1]) els.push(<path key={`er${i}`} d={`M${x + cell} ${y}v${cell}`} stroke="var(--cr-hedge)" strokeWidth={ew} strokeLinecap="round" />);
    if (r + 1 < R && p.region[i] !== p.region[i + C]) els.push(<path key={`eb${i}`} d={`M${x} ${y + cell}h${cell}`} stroke="var(--cr-hedge)" strokeWidth={ew} strokeLinecap="round" />);
  }
  // A small post in every cell the road hasn't reached.
  for (let v = 0; v < N; v++) if (!vis[v] && !p.vertEdges[v].every((e) => st.v[e] === 2)) els.push(<circle key={`p${v}`} cx={vx(v)} cy={vy(v)} r={Math.max(1.8, cell * 0.047)} fill="var(--cr-post)" />);
  const done = isSolved(p, st.v);
  const lw = cell * 0.29, lin = cell * 0.21;
  for (let e = 0; e < p.nE; e++) {
    const [a, b] = p.edgeVerts[e];
    const x1 = vx(a), y1 = vy(a), x2 = vx(b), y2 = vy(b);
    if (marks.hl.has(e)) els.push(<line key={`h${e}`} className="hl" x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeOpacity={0.45} strokeWidth={cell * 0.42} strokeLinecap="round" />);
    if (st.v[e] === 2) {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, s = Math.max(2.5, cell * 0.07);
      els.push(<path key={e} className="mark-in" d={`M${mx - s} ${my - s}L${mx + s} ${my + s}M${mx + s} ${my - s}L${mx - s} ${my + s}`} stroke={marks.wrong.has(e) ? 'var(--error)' : 'var(--cr-cross)'} strokeWidth={1.8} strokeLinecap="round" />);
    }
  }
  // The road, cell by cell: each piece runs from side to side through its cell, bending where it turns.
  const pieces: string[] = [];
  for (let v = 0; v < N; v++) {
    const x = vx(v), y = vy(v);
    const to = p.vertEdges[v].filter((e) => st.v[e] === 1).map((e) => { const [a, b] = p.edgeVerts[e], o = a === v ? b : a; return { mx: (x + vx(o)) / 2, my: (y + vy(o)) / 2, dx: Math.sign(vx(o) - x), dy: Math.sign(vy(o) - y) }; });
    const k = cell * 0.16;
    pieces[v] = to.length === 2 && to[0].dx * to[1].dx + to[0].dy * to[1].dy === 0
      ? `M${to[0].mx} ${to[0].my}L${x + to[0].dx * k} ${y + to[0].dy * k}Q${x} ${y} ${x + to[1].dx * k} ${y + to[1].dy * k}L${to[1].mx} ${to[1].my}`
      : to.map((t) => `M${t.mx} ${t.my}L${x} ${y}`).join('');
  }
  const road = (stroke: string, w: number) => pieces.map((d, v) => d && <path key={v} className="note-in" d={d} fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'stroke 300ms ease' }} />);
  els.push(<g key="road-edge">{road('var(--cr-lane-edge)', lw)}</g>, <g key="road">{road(done ? 'var(--cr-lane-done)' : 'var(--cr-lane)', lin)}</g>);
  marks.wrong.forEach((e) => { if (st.v[e] === 1) { const [a, b] = p.edgeVerts[e]; els.push(<line key={`w${e}`} x1={vx(a)} y1={vy(a)} x2={vx(b)} y2={vy(b)} stroke="var(--error)" strokeWidth={lin} strokeLinecap="round" />); } });
  // White ends show where the road is still open.
  for (let v = 0; v < N; v++) if (deg[v] === 1) els.push(<circle key={`e${v}`} className="note-in" cx={vx(v)} cy={vy(v)} r={cell * 0.165} fill="var(--cr-end)" stroke="var(--cr-lane-edge)" strokeWidth={cell * 0.055} />);
  for (let v = 0; v < N; v++) if (!vis[v] && p.vertEdges[v].every((e) => st.v[e] === 2)) els.push(<circle key={`d${v}`} cx={vx(v)} cy={vy(v)} r={cell * 0.09} fill="none" stroke="var(--cr-cross)" strokeWidth={1.8} />);
  // Each number is a round map marker in its field's first cell.
  p.nums.forEach((n, k) => {
    if (n < 0) return;
    const i = p.regions[k][0], r = Math.max(9.5, cell * 0.235);
    const x = pad + (i % C) * cell + r + cell * 0.045, y = pad + Math.floor(i / C) * cell + r + cell * 0.045;
    els.push(<Marker key={`n${k}`} x={x} y={y} r={r} n={n} state={regionCount[k] > n ? 'over' : fieldDone[k] ? 'done' : 'todo'} />);
  });

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={Hh} viewBox={`0 0 ${W} ${Hh}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { gesture.current = null; preview(null); }}
        role="group" aria-label={`${R} by ${C} country road puzzle`} style={{ touchAction: 'none', borderRadius: 12 }}>
        <rect width={W} height={Hh} rx={12} fill="var(--cr-field)" />
        {els}
      </svg>
    </div>
  );
}

/** Scenes: letters name regions; the loop is drawn under the cells. */
function Rules() {
  const tone: Record<string, string> = { a: 'var(--cr-field)', b: 'var(--cr-field-alt)' };
  const draw = (ch: string, s: number) => <rect width={s} height={s} fill={tone[ch] ?? 'var(--cr-field)'} stroke="var(--cr-grid)" strokeWidth={1} />;
  const lane = (cells: [number, number][], close: boolean, bad?: boolean) => (_k: number, s: number) => (
    <>
      <path d={through(cells, s, close)} fill="none" stroke={bad ? 'var(--error)' : 'var(--cr-lane-edge)'} strokeWidth={s * 0.22} strokeLinecap="round" strokeLinejoin="round" />
      <path d={through(cells, s, close)} fill="none" stroke={bad ? 'var(--error)' : 'var(--cr-lane)'} strokeWidth={s * 0.13} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
  // A good lane: it leaves (1,1) and (2,3) empty, and each has a lane cell next to it across the hedge.
  const ring: [number, number][] = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0], [0, 0]];
  // A bad one: it leaves (1,1) and (1,2) empty, side by side across the hedge.
  const hollow: [number, number][] = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [2, 2], [2, 1], [2, 0], [1, 0], [0, 0]];
  const fields = 'aabb/aabb/aabb';
  return (
    <HowTo
      goal="Draw one closed lane that passes through every field once, matches every field’s number, and never leaves two cells side by side across a hedge both empty."
      rules={[
        { show: <Scene bare draw={draw} cell={36} gap={0} frames={[fields]} over={lane(ring, true)} />, text: 'Draw one closed lane from cell to cell, across or down. It passes through each field (ringed by hedges) once: in, along, and out again.' },
        { show: <Scene bare draw={draw} cell={36} gap={0} frames={[fields]} over={lane([[0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [1, 2], [1, 1], [2, 1], [2, 2], [2, 3]], false, true)} />, text: 'Going in and out of a field twice isn’t allowed. Each field gets exactly one stretch of lane.' },
        { show: <Scene bare draw={draw} cell={36} gap={0} frames={[fields]} over={(k, s) => (
          <>
            {lane(ring, true)(k, s)}
            <Marker x={s * 0.28} y={s * 0.28} r={s * 0.235} n={5} state="todo" />
          </>
        )} />, text: 'A number counts how many cells of its field the lane visits.' },
        { show: <Pair good={<Scene bare draw={draw} cell={26} gap={0} frames={[fields]} over={lane(ring, true)} />} bad={<Scene bare draw={draw} cell={26} gap={0} frames={[{ g: fields, m: '..../.rr./....' }]} over={lane(hollow, true)} />} />,
          text: 'Two cells side by side across a hedge can’t both be left empty. Skip a cell, and its neighbours across the hedge must be on the lane.' },
      ]}
      controls={[['line', 'Tap between two cells: a line, then a cross, then clear'], ['drag', 'Drag from cell to cell for several lines. Start on a line to rub out.']]}
      notes={['A field turns green once the road runs through it with nothing left open, for as many cells as its number.', 'A number turns red when its field has too many cells on the lane.']}
    />
  );
}

function About() {
  return (
    <>
      <p>A loop puzzle from Japanese puzzle magazines of the 1990s. The regions are fields, and the loop is a country road that passes through each one exactly once.</p>
      <p>The “no two empty neighbours” rule is what makes it tick: every cell you leave out pushes the road into the fields next door.</p>
    </>
  );
}

export const countryroad: PuzzleDef<CountryRoadData, CountryRoad> = {
  id: 'countryroad',
  name: 'Country Road',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.R}×${p.C}`,
  empty: (p) => ({ v: new Uint8Array(p.nE) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, e) => { if ((x === 1 && sol[e] !== 1) || (x === 2 && sol[e] === 1)) w.push(e); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, e) => (x === 1) === (sol[e] === 1)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === 1 ? 1 : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--countryroad)', tint: 'var(--countryroad-tint)', ink: 'var(--countryroad-ink)', sky: 'var(--countryroad-sky)', fade: 'var(--countryroad-fade)' },
  kicker: 'Japan · 1990s',
  intro: 'Drive one loop through every field exactly once. Numbers say how many of a field’s cells the road uses, and no two empty cells may sit side by side across a hedge.',
};
