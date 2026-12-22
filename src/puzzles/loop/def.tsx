import { useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { drawRef } from '../fx';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { deductions, isSolved, load, Loop, LoopData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { bend, roundedSteps } from '../shapes';

const pack = lazyPack<LoopData>('loop', () => import('../../packs/loop.json'));

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Loop>) {
  const { rows: R, cols: C } = p;
  const pad = 14;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, Hh = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const H = (R + 1) * C;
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
    next.v[edge] = st.v[edge] === 1 ? 0 : 1;
    commit(next, next.v[edge] === 1 ? 'place' : 'soft');
  };

  const els = [];
  els.push(<rect key="board" x={0} y={0} width={W} height={Hh} rx={10} fill="var(--loop-board)" />);
  const grid: React.ReactNode[] = [];
  for (let e = 0; e < p.nE; e++) {
    const [a, b] = p.edgeVerts[e];
    grid.push(<line key={e} x1={vx(a)} y1={vy(a)} x2={vx(b)} y2={vy(b)} />);
  }
  els.push(<g key="grid" stroke="var(--loop-guide)" strokeWidth={1}>{grid}</g>);
  // Hint focus: tint the cells involved.
  const focusCells = new Set<number>();
  marks.focus.forEach((e) => p.edgeCells[e].forEach((c) => c >= 0 && focusCells.add(c)));
  focusCells.forEach((c) => els.push(<rect key={`f${c}`} x={pad + (c % C) * cell} y={pad + Math.floor(c / C) * cell} width={cell} height={cell} fill="var(--accent)" opacity={0.08} />));
  const tiles: React.ReactNode[] = [], nums: React.ReactNode[] = [];
  for (let k = 0; k < R * C; k++) {
    const clue = p.clues[k];
    if (clue < 0) continue;
    const on = p.cellEdges[k].filter((e) => st.v[e] === 1).length;
    const done = on === clue && (clue > 0 || isSolved(p, st.v));
    const state = on > clue ? '-over' : done ? '-done' : '', t = cell * 0.1;
    tiles.push(<rect key={`t${k}`} x={pad + (k % C) * cell + t} y={pad + Math.floor(k / C) * cell + t} width={cell - 2 * t} height={cell - 2 * t} rx={cell * 0.16} fill={`var(--loop-tile${state})`} style={{ transition: 'fill 220ms' }} />);
    nums.push(<text key={`c${k}`} x={pad + ((k % C) + 0.5) * cell} y={pad + (Math.floor(k / C) + 0.5) * cell + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5} fontWeight={650} fill={`var(--loop-num${state})`} style={{ transition: 'fill 220ms' }} className="num">{clue}</text>);
  }
  // Inside the finished loop, cells fill with a soft wash: the shape you drew.
  const done = isSolved(p, st.v);
  const fill: React.ReactNode[] = [];
  if (done) {
    for (let c = 0; c < C; c++) {
      let inside = false;
      for (let r = 0; r < R; r++) {
        if (st.v[p.cellEdges[r * C + c][0]] === 1) inside = !inside;
        if (inside) { fill.push(<rect key={`in${r}-${c}`} x={pad + c * cell - 0.5} y={pad + r * cell - 0.5} width={cell + 1} height={cell + 1} fill="var(--loop-fill)" />); }
      }
    }
  }
  if (fill.length) els.splice(1, 0, <g key="fill" className="loop-inside">{fill}</g>);
  els.push(<g key="clues" pointerEvents="none">{tiles}{nums}</g>);
  const lw = Math.max(3.5, cell * 0.13);
  for (let e = 0; e < p.nE; e++) {
    const [a, b] = p.edgeVerts[e];
    const x1 = vx(a), y1 = vy(a), x2 = vx(b), y2 = vy(b);
    if (marks.hl.has(e)) els.push(<line key={`h${e}`} className="hl" x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeOpacity={0.45} strokeWidth={cell * 0.32} strokeLinecap="round" />);
    // A wrongly empty edge after Check: a faint red dash.
    if (st.v[e] !== 1 && marks.wrong.has(e)) els.push(<line key={e} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--error)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="3 4" />);
  }
  const run = roundedSteps(p.edgeVerts, p.vertEdges, (e) => st.v[e] === 1, (v) => [vx(v), vy(v)], cell * 0.17);
  const ink = (...es: number[]) => (es.some((e) => marks.wrong.has(e)) ? 'var(--error)' : 'var(--loop-line)');
  els.push(
    <g key="ln" fill="none" strokeWidth={lw} strokeLinecap="round">
      {run.steps.map((s) => <line key={s.e} ref={drawRef} pathLength={1} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={ink(s.e)} />)}
      {run.bends.map((b) => <path key={`b${b.v}`} d={b.d} stroke={ink(b.e1, b.e2)} />)}
    </g>,
  );
  const lit = run.degree;
  // A ring marks each loose end, so it is easy to see where the line still has to go.
  lit.forEach((n, v) => { if (n === 1) els.push(<circle key={`e${v}`} cx={vx(v)} cy={vy(v)} r={lw * 0.98} fill="var(--loop-board)" stroke={ink(...p.vertEdges[v].filter((e) => st.v[e] === 1))} strokeWidth={lw * 0.52} pointerEvents="none" />); });
  for (let v = 0; v < (R + 1) * (C + 1); v++) {
    if (lit.has(v)) continue;
    els.push(<circle key={`v${v}`} cx={vx(v)} cy={vy(v)} r={Math.max(2, cell * 0.05)} fill="var(--loop-dot)" />);
  }

  return (
    <div className="pz-board" style={{ width: W }}>
      <svg ref={svg} className="pz-svg" width={W} height={Hh} viewBox={`0 0 ${W} ${Hh}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { gesture.current = null; preview(null); }}
        role="group" aria-label={`${C} by ${R} loop puzzle, ${H} across edges`}>
        {els}
      </svg>
    </div>
  );
}

function Rules() {
  // Dots on every corner; the line runs between them. Drawn as on the board.
  const dots = (R: number, C: number) => (_k: number, s: number) => (
    <g>
      <path d={Array.from({ length: R + 1 }, (_, r) => `M0 ${r * s}H${C * s}`).join('') + Array.from({ length: C + 1 }, (_, c) => `M${c * s} 0V${R * s}`).join('')} stroke="var(--loop-guide)" />
      {Array.from({ length: (R + 1) * (C + 1) }, (_, i) => <circle key={i} cx={(i % (C + 1)) * s} cy={Math.floor(i / (C + 1)) * s} r={2.4} fill="var(--loop-dot)" />)}
    </g>
  );
  const line = (pts: [number, number][], s: number, close = false, bad?: boolean) =>
    <path d={bend(pts.map(([r, c]) => [c * s, r * s]), s * 0.17, close)} fill="none" stroke={bad ? 'var(--error)' : 'var(--loop-line)'} strokeWidth={s * 0.13} strokeLinecap="round" />;
  const draw = (ch: string, s: number) => (ch >= '0' && ch <= '9' ? (
    <>
      <rect x={s * 0.1} y={s * 0.1} width={s * 0.8} height={s * 0.8} rx={s * 0.16} fill="var(--loop-tile)" />
      <text x={s / 2} y={s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.5} fontWeight={650} fill="var(--loop-num)" className="num">{ch}</text>
    </>
  ) : null);
  const ring: [number, number][] = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0], [0, 0]];
  return (
    <HowTo
      goal="Draw one closed line along the grid so every number has exactly that many sides drawn."
      rules={[
        { show: <Scene bare bed="var(--loop-board)" draw={draw} cell={40} frames={['221/..1/110', '221/..1/110', '221/..1/110', '221/..1/110', '221/..1/110']} under={dots(3, 3)} over={(k, s) => line(ring.slice(0, 1 + 2 * k), s)} />, text: 'Draw one closed line from dot to dot along the grid.' },
        { show: <Pair good={<Scene bare bed="var(--loop-board)" draw={draw} cell={36} frames={['3.']} under={dots(1, 2)} over={(_k, s) => line([[0, 0], [0, 2], [1, 2], [1, 0]], s, true)} />} bad={<Scene bare bed="var(--loop-board)" draw={draw} cell={36} frames={[{ g: '3.', m: 'r.' }]} under={dots(1, 2)} over={(_k, s) => line([[0, 0], [0, 1], [1, 1], [1, 0]], s, true, true)} />} />, text: 'A number counts the sides of its cell that the line runs along. Empty cells can have any number.' },
        { show: <Pair good={<Scene bare bed="var(--loop-board)" cell={30} frames={['...']} under={dots(1, 3)} over={(_k, s) => line([[0, 0], [0, 3], [1, 3], [1, 0]], s, true)} />} bad={<Scene bare bed="var(--loop-board)" cell={30} frames={['...']} under={dots(1, 3)} over={(_k, s) => <g>{line([[0, 0], [0, 1], [1, 1], [1, 0]], s, true, true)}{line([[0, 2], [0, 3], [1, 3], [1, 2]], s, true, true)}</g>} />} />, text: 'Just one line: it never crosses itself, branches or splits in two.' },
      ]}
      controls={[['line', 'Tap between two dots for a line; tap it again to clear'], ['drag', 'Drag from dot to dot for a longer line. Start on a line to rub it out.']]}
      notes={['A number fades when it has all its sides, and turns red if it has too many. A ring marks each loose end of your line.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Loop puzzles first appeared in a Japanese puzzle magazine in 1989 and have been redesigned by readers ever since. It travels under several names; the rules are always one loop and some numbers.</p>
      <p>The numbers only talk about their own cell, yet the loop has to be a single piece. That tension gives it a very particular feel: you work locally, then suddenly see the whole shape.</p>
      <p>Look for 0s first, then 3s next to each other or in corners.</p>
    </>
  );
}

function Art() {
  const s = 40, ox = 63, oy = 30;
  const dots = [];
  for (let r = 0; r <= 4; r++) for (let c = 0; c <= 6; c++) dots.push(<circle key={`${r}-${c}`} cx={ox + c * s} cy={oy + r * s} r="3" fill="var(--loop)" opacity="0.35" />);
  const path = `M${ox + s} ${oy}H${ox + 4 * s}V${oy + s}H${ox + 6 * s}V${oy + 3 * s}H${ox + 3 * s}V${oy + 2 * s}H${ox + s}Z`;
  const nums: [number, number, number][] = [[1, 0, 3], [3, 0, 2], [0, 1, 1], [5, 1, 2], [2, 1, 0], [5, 2, 3], [3, 2, 1]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--loop-sky)" />
      {dots}
      <path d={path} fill="var(--loop)" fillOpacity="0.08" stroke="var(--loop)" strokeWidth="4.5" strokeLinejoin="round" />
      {nums.map(([c, r, n]) => <text key={`${c}-${r}`} x={ox + (c + 0.5) * s} y={oy + (r + 0.5) * s + 1} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight="600" fill="var(--ink)" style={{ fontFamily: 'var(--font)' }}>{n}</text>)}
    </svg>
  );
}

export const loop: PuzzleDef<LoopData, Loop> = {
  id: 'loop',
  name: 'Loop',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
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
  theme: { accent: 'var(--loop)', tint: 'var(--loop-tint)', ink: 'var(--loop-ink)', sky: 'var(--loop-sky)', fade: 'var(--loop-fade)' },
  kicker: 'Japan · 1989',
  intro: 'One closed loop, drawn between the dots. Each number counts the sides of its cell that the loop runs along.',
};
