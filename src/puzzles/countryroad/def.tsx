import { useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Pair, Scene, through } from '../../app/HowTo';
import { CountryRoad, CountryRoadData, deductions, isSolved, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<CountryRoadData>('countryroad', () => import('../../packs/countryroad.json'));

const visitedCells = (p: CountryRoad, v: ArrayLike<number>) => p.region.map((_, i) => p.vertEdges[i].some((e) => v[e] === 1));

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<CountryRoad>) {
  const { R, C } = p;
  const cell = Math.min(52 * useBig(), (width - 12) / C);
  const pad = 6;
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
  const els: React.ReactNode[] = [];
  for (let i = 0; i < N; i++) els.push(<rect key={`c${i}`} x={pad + (i % C) * cell} y={pad + Math.floor(i / C) * cell} width={cell} height={cell} fill="var(--cr-field)" />);
  for (let k = 1; k < C; k++) els.push(<path key={`gv${k}`} d={`M${pad + k * cell} ${pad}V${pad + R * cell}`} stroke="var(--cr-grid)" strokeWidth={1} />);
  for (let k = 1; k < R; k++) els.push(<path key={`gh${k}`} d={`M${pad} ${pad + k * cell}H${pad + C * cell}`} stroke="var(--cr-grid)" strokeWidth={1} />);
  const focusDots = new Set<number>();
  marks.focus.forEach((e) => p.edgeVerts[e].forEach((v) => focusDots.add(v)));
  focusDots.forEach((v) => els.push(<rect key={`f${v}`} x={vx(v) - cell / 2 + 2} y={vy(v) - cell / 2 + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="var(--accent)" opacity={0.16} />));
  const ew = Math.max(2.5, cell * 0.075);
  for (let i = 0; i < N; i++) {
    const r = Math.floor(i / C), c = i % C, x = pad + c * cell, y = pad + r * cell;
    if (c + 1 < C && p.region[i] !== p.region[i + 1]) els.push(<path key={`er${i}`} d={`M${x + cell} ${y}v${cell}`} stroke="var(--cr-hedge)" strokeWidth={ew} strokeLinecap="round" />);
    if (r + 1 < R && p.region[i] !== p.region[i + C]) els.push(<path key={`eb${i}`} d={`M${x} ${y + cell}h${cell}`} stroke="var(--cr-hedge)" strokeWidth={ew} strokeLinecap="round" />);
  }
  els.push(<rect key="out" x={pad} y={pad} width={C * cell} height={R * cell} fill="none" stroke="var(--cr-hedge)" strokeWidth={ew} />);
  const done = isSolved(p, st.v);
  const lw = Math.max(5, cell * 0.2), lin = Math.max(3, cell * 0.12);
  const edges: React.ReactNode[] = [], fill: React.ReactNode[] = [];
  for (let e = 0; e < p.nE; e++) {
    const [a, b] = p.edgeVerts[e];
    const x1 = vx(a), y1 = vy(a), x2 = vx(b), y2 = vy(b);
    const wrong = marks.wrong.has(e);
    if (marks.hl.has(e)) els.push(<line key={`h${e}`} className="hl" x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeOpacity={0.45} strokeWidth={cell * 0.34} strokeLinecap="round" />);
    if (st.v[e] === 1) {
      edges.push(<line key={e} x1={x1} y1={y1} x2={x2} y2={y2} stroke={wrong ? 'var(--error)' : 'var(--cr-lane-edge)'} strokeWidth={lw} strokeLinecap="round" />);
      fill.push(<line key={e} x1={x1} y1={y1} x2={x2} y2={y2} stroke={wrong ? 'var(--error)' : done ? 'var(--cr-lane-done)' : 'var(--cr-lane)'} strokeWidth={lin} strokeLinecap="round" style={{ transition: 'stroke 300ms ease' }} />);
    } else if (st.v[e] === 2) {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, s = Math.max(2.5, cell * 0.07);
      els.push(<path key={e} d={`M${mx - s} ${my - s}L${mx + s} ${my + s}M${mx + s} ${my - s}L${mx - s} ${my + s}`} stroke={wrong ? 'var(--error)' : 'var(--cr-cross)'} strokeWidth={1.6} strokeLinecap="round" />);
    }
  }
  els.push(<g key="road">{edges}{fill}</g>);
  for (let v = 0; v < N; v++) if (!vis[v] && p.vertEdges[v].every((e) => st.v[e] === 2)) els.push(<circle key={`d${v}`} cx={vx(v)} cy={vy(v)} r={Math.max(2, cell * 0.06)} fill="var(--cr-cross)" />);
  // Numbers on a small signpost in the region's first cell.
  p.nums.forEach((n, k) => {
    if (n < 0) return;
    const i = p.regions[k][0], x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    const s = Math.max(15, cell * 0.4), got = regionCount[k];
    const state = got > n ? 'over' : got === n ? 'done' : 'todo';
    els.push(
      <g key={`n${k}`} pointerEvents="none">
        <rect x={x + 3} y={y + 3} width={s} height={s} rx={s * 0.24} fill={state === 'over' ? 'var(--error)' : 'var(--cr-sign)'} stroke={state === 'over' ? 'var(--error)' : 'var(--cr-hedge)'} strokeWidth={1.2} style={{ transition: 'fill 250ms ease' }} />
        <text x={x + 3 + s / 2} y={y + 3 + s / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.72} fontWeight={700} className="num"
          fill={state === 'over' ? '#fff' : state === 'done' ? 'var(--cr-sign-done)' : 'var(--cr-sign-ink)'}>{n}</text>
      </g>,
    );
  });

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={Hh} viewBox={`0 0 ${W} ${Hh}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { gesture.current = null; preview(null); }}
        role="group" aria-label={`${R} by ${C} country road puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={Hh} rx={10} fill="var(--cr-frame)" />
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
            <rect x={3} y={3} width={s * 0.42} height={s * 0.42} rx={s * 0.1} fill="var(--cr-sign)" stroke="var(--cr-hedge)" strokeWidth={1.2} />
            <text x={3 + s * 0.21} y={3 + s * 0.22} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.3} fontWeight={700} fill="var(--cr-sign-ink)">5</text>
          </>
        )} />, text: 'A number counts how many cells of its field the lane visits.' },
        { show: <Pair good={<Scene bare draw={draw} cell={26} gap={0} frames={[fields]} over={lane(ring, true)} />} bad={<Scene bare draw={draw} cell={26} gap={0} frames={[{ g: fields, m: '..../.rr./....' }]} over={lane(hollow, true)} />} />,
          text: 'Two cells side by side across a hedge can’t both be left empty. Skip a cell, and its neighbours across the hedge must be on the lane.' },
      ]}
      controls={[['line', 'Tap between two cells: a line, then a cross, then clear'], ['drag', 'Drag from cell to cell for several lines. Start on a line to rub out.']]}
      notes={['A number turns red when its field has too many cells on the lane.']}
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
  count: (p, st) => { const vis = visitedCells(p, st.v); return `Regions ${p.regions.filter((cells) => cells.some((i) => vis[i])).length} of ${p.regions.length} on the road`; },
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
  howTo: 'Tap between cells for a road, again for a cross. Drag to draw.',
};
