import { useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, through } from '../../app/HowTo';
import { BLACK, deductions, isSolved, load, Pearls, PearlsData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<PearlsData>('pearls', () => import('../../packs/pearls.json'));

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Pearls>) {
  const { rows: R, cols: C } = p;
  const cell = Math.min(50 * useBig(), (width - 8) / (C + 1));
  const pad = cell / 2 + 4;
  const W = C * cell + pad * 2, Hh = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const vx = (v: number) => pad + (v % (C + 1)) * cell, vy = (v: number) => pad + Math.floor(v / (C + 1)) * cell;
  const gesture = useRef<{ x: number; y: number; drag: boolean; at: number; mode: 1 | 0; base: St; cur: St } | null>(null);

  const local = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * Hh) / r.height };
  };
  const nearestEdge = (x: number, y: number) => {
    let best = -1, bd = Infinity;
    for (let e = 0; e < p.nE; e++) {
      const [a, b] = p.edgeVerts[e];
      const mx = (vx(a) + vx(b)) / 2, my = (vy(a) + vy(b)) / 2;
      const d = Math.hypot(mx - x, my - y);
      if (d < bd) { bd = d; best = e; }
    }
    return bd < cell * 0.6 ? best : -1;
  };
  const nearestVert = (x: number, y: number, within: number) => {
    const c = Math.round((x - pad) / cell), r = Math.round((y - pad) / cell);
    if (r < 0 || c < 0 || r > R || c > C) return -1;
    const v = r * (C + 1) + c;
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

  const els = [];
  // Hint focus: tint the cells involved.
  const focusDots = new Set<number>();
  marks.focus.forEach((e) => p.edgeVerts[e].forEach((v) => focusDots.add(v)));
  focusDots.forEach((v) => els.push(<rect key={`f${v}`} x={vx(v) - cell / 2 + 1.5} y={vy(v) - cell / 2 + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill="var(--accent)" opacity={0.14} />));
  // Soft tiles behind each dot: the loop runs from cell to cell.
  for (let v = 0; v < (R + 1) * (C + 1); v++) els.unshift(<rect key={`t${v}`} x={vx(v) - cell / 2 + 1.5} y={vy(v) - cell / 2 + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill="var(--pe-tile)" />);
  const done = isSolved(p, st.v);
  const lw = Math.max(3.5, cell * 0.13);
  const lines: React.ReactNode[] = [], shadows: React.ReactNode[] = [], links: React.ReactNode[] = [];
  const lit = new Set<number>();
  for (let e = 0; e < p.nE; e++) {
    const [a, b] = p.edgeVerts[e];
    const x1 = vx(a), y1 = vy(a), x2 = vx(b), y2 = vy(b);
    const wrong = marks.wrong.has(e);
    if (marks.hl.has(e)) els.push(<line key={`h${e}`} className="hl" x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeOpacity={0.45} strokeWidth={cell * 0.32} strokeLinecap="round" />);
    if (st.v[e] === 1) {
      lit.add(a); lit.add(b);
      shadows.push(<line key={`s${e}`} x1={x1} y1={y1 + 1.5} x2={x2} y2={y2 + 1.5} stroke="var(--pe-shadow)" strokeWidth={lw} strokeLinecap="round" />);
      lines.push(<line key={e} className="loop-seg" pathLength={1} x1={x1} y1={y1} x2={x2} y2={y2} stroke={wrong ? 'var(--error)' : 'var(--pe-line)'} strokeWidth={lw} strokeLinecap="round" />);
      // Chain links catch the light along the thread.
      if (!wrong) links.push(<line key={`k${e}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--pe-link)" strokeWidth={lw * 0.42} strokeDasharray={`${lw * 0.7} ${lw * 0.55}`} strokeLinecap="round" />);
    } else if (st.v[e] === 2) {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, s = Math.max(2.5, cell * 0.07);
      els.push(<path key={e} d={`M${mx - s} ${my - s}L${mx + s} ${my + s}M${mx + s} ${my - s}L${mx - s} ${my + s}`} stroke={wrong ? 'var(--error)' : 'var(--faint)'} strokeWidth={1.6} strokeLinecap="round" />);
    }
  }
  els.push(<g key="sh">{shadows}</g>, <g key="ln">{lines}</g>, <g key="lk" className="pe-links">{links}</g>);
  for (let v = 0; v < (R + 1) * (C + 1); v++) {
    const t = p.pearls[v];
    if (!t) { if (!lit.has(v)) els.push(<circle key={`v${v}`} cx={vx(v)} cy={vy(v)} r={Math.max(1.6, cell * 0.04)} fill="var(--pe-dot)" />); continue; }
    const r = cell * 0.27;
    els.push(<g key={`p${v}`} className={done ? 'pe-shine' : undefined} style={{ animationDelay: `${(v % (C + 1) + Math.floor(v / (C + 1))) * 35}ms` }}>
      <circle cx={vx(v)} cy={vy(v) + 1.5} r={r} fill="rgba(0,0,0,.16)" />
      <circle cx={vx(v)} cy={vy(v)} r={r} fill={t === BLACK ? 'url(#pe-black)' : 'url(#pe-white)'} stroke={t === BLACK ? 'var(--pe-black-edge)' : 'var(--pe-white-edge)'} strokeWidth={1.2} />
      <ellipse cx={vx(v) - r * 0.32} cy={vy(v) - r * 0.36} rx={r * 0.34} ry={r * 0.22} transform={`rotate(-30 ${vx(v) - r * 0.32} ${vy(v) - r * 0.36})`} fill="#fff" opacity={t === BLACK ? 0.28 : 0.85} />
    </g>);
  }

  return (
    <div className="pz-board" style={{ width: W, background: 'radial-gradient(120% 90% at 30% 20%, var(--pe-velvet-hi), var(--pe-velvet))' }}>
      <svg ref={svg} className="pz-svg" width={W} height={Hh} viewBox={`0 0 ${W} ${Hh}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { gesture.current = null; preview(null); }}
        role="group" aria-label={`${C + 1} by ${R + 1} pearls puzzle`}>
        <defs>
          <radialGradient id="pe-white" cx="38%" cy="34%" r="70%"><stop offset="0" stopColor="#ffffff" /><stop offset="0.55" stopColor="var(--pe-white)" /><stop offset="0.8" stopColor="var(--pe-nacre)" /><stop offset="1" stopColor="var(--pe-white-rim)" /></radialGradient>
          <radialGradient id="pe-black" cx="38%" cy="34%" r="70%"><stop offset="0" stopColor="var(--pe-black-hi)" /><stop offset="0.6" stopColor="var(--pe-black)" /><stop offset="1" stopColor="var(--pe-black-rim)" /></radialGradient>
        </defs>
        {els}
      </svg>
    </div>
  );
}

const Pearl = ({ x, y, black }: { x: number; y: number; black?: boolean }) => (
  <circle cx={x} cy={y} r={5} fill={black ? 'var(--pe-black)' : 'var(--pe-white)'} stroke={black ? 'var(--pe-black-edge)' : 'var(--pe-white-edge)'} strokeWidth={1.4} />
);

function Rules() {
  // Pearls sit on dots (cell centres here); "w" white, "b" black, "-" a plain dot.
  const draw = (ch: string, s: number) => ch === '-' ? <circle cx={s / 2} cy={s / 2} r={2.6} fill="var(--muted)" /> : <g transform={`translate(${s / 2} ${s / 2}) scale(${s / 22})`}><Pearl x={0} y={0} black={ch === 'b'} /></g>;
  const line = (d: string, bad?: boolean) => <path d={d} fill="none" stroke={bad ? 'var(--error)' : 'var(--pearls-ink)'} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />;
  const under = (cells: [number, number][], close: boolean, bad?: boolean) => (_k: number, s: number) => line(through(cells, s, close), bad);
  const ring: [number, number][] = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0], [0, 0]];
  const G = '-w-/---/--b';
  return (
    <HowTo
      rules={[
        { show: <Scene bare draw={draw} cell={42} frames={[G, G, G, G, G]} under={(k, s) => line(through(ring.slice(0, 1 + 2 * k), s))} />, text: 'Draw one closed loop from dot to dot, across or down. It needn’t visit every dot, but it passes through every pearl.' },
        { show: <Pair good={<Scene bare draw={draw} cell={30} frames={['-w-/---/---']} under={under(ring, true)} />} bad={<Scene bare draw={draw} cell={30} frames={[{ g: '-w-/---/---', m: '.r./.../...' }]} under={under([[0, 0], [0, 1], [1, 1], [1, 0]], true, true)} />} />, text: 'On a white pearl the loop goes straight, and turns just before it, just after it, or both.' },
        { show: <Pair good={<Scene bare draw={draw} cell={30} frames={['b--/---/---']} under={under(ring, true)} />} bad={<Scene bare draw={draw} cell={30} frames={[{ g: 'b--/---/---', m: 'r../.../...' }]} under={under([[0, 0], [0, 1], [1, 1], [1, 0]], true, true)} />} />, text: 'On a black pearl the loop turns, then runs straight through the next dot both ways.' },
      ]}
      controls={[['line', 'Tap between two dots: a line, then a cross, then clear'], ['drag', 'Drag from dot to dot for several lines. Start on a line to rub out.']]}
    />
  );
}

function About() {
  return (
    <>
      <p>Pearl puzzles come from Japan: the first appeared in a puzzle magazine in 1999, and the idea of black and white pearls caught on at once. It is known under a few names, one of them a trademark.</p>
      <p>Two tiny rules do a surprising amount of work. A black pearl by the edge of the board can only turn away from it; two white pearls in a row next to the edge force the loop along it. From those footholds the whole necklace follows.</p>
    </>
  );
}

function Art() {
  const s = 44, ox = 30, oy = 22;
  const P = (c: number, r: number) => `${ox + c * s} ${oy + r * s}`;
  const path = `M${P(0, 0)}H${ox + 3 * s}V${oy + 2 * s}H${ox + 5 * s}V${oy}H${ox + 7 * s}V${oy + 4 * s}H${ox + 2 * s}V${oy + 2 * s}H${ox}Z`;
  const pearls: [number, number, boolean][] = [[0, 0, true], [1, 0, false], [3, 2, false], [5, 0, true], [7, 2, false], [4, 4, false], [2, 4, true], [0, 1, false]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--pearls-sky)" />
      {Array.from({ length: 40 }, (_, k) => <circle key={k} cx={ox + (k % 8) * s} cy={oy + Math.floor(k / 8) * s} r="2.6" fill="var(--pearls)" opacity="0.3" />)}
      <path d={path} fill="none" stroke="var(--pearls)" strokeWidth="5" strokeLinejoin="round" />
      {pearls.map(([c, r, b], k) => (
        <g key={k}>
          <circle cx={ox + c * s} cy={oy + r * s} r="12" fill={b ? 'var(--pe-black)' : 'var(--pe-white)'} stroke={b ? 'var(--pe-black-edge)' : 'var(--pe-white-edge)'} strokeWidth="2" />
          <ellipse cx={ox + c * s - 4} cy={oy + r * s - 4.5} rx="4" ry="2.6" fill="#fff" opacity={b ? 0.3 : 0.85} transform={`rotate(-30 ${ox + c * s - 4} ${oy + r * s - 4.5})`} />
        </g>
      ))}
    </svg>
  );
}

export const pearls: PuzzleDef<PearlsData, Pearls> = {
  id: 'pearls',
  name: 'Pearls',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => { const ps = p.pearls.map((k, i) => [k, i]).filter(([k]) => k > 0); return `${ps.filter(([, i]) => p.dir[i].some((e) => e >= 0 && st.v[e] === 1)).length} of ${ps.length} pearls on the loop`; },
  empty: (p) => ({ v: new Uint8Array(p.nE) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, e) => { if ((x === 1 && sol[e] !== 1) || (x === 2 && sol[e] === 1)) w.push(e); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, e) => (x === 1) === (sol[e] === 1)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 4,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--pearls)', tint: 'var(--pearls-tint)', ink: 'var(--pearls-ink)', sky: 'var(--pearls-sky)', fade: 'var(--pearls-fade)' },
  kicker: 'Japan · 1999',
  intro: 'Thread one loop through every pearl. It runs straight through white pearls and turns hard on black ones.',
  howTo: 'Tap between dots for a line, again for a cross. Drag to draw.',
};
