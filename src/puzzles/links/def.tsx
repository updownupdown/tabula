import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { drawRef } from '../fx';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { colours, deductions, Links, LinksData, load, need, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { bend, roundedSteps } from '../shapes';

const pack = lazyPack<LinksData>('links', () => import('../../packs/links.json'));
const HUES = 12;
const hue = (k: number) => `var(--lk-${((k - 1) % HUES) + 1})`;

/** The edge between two neighbouring cells, or -1. */
function edgeOf(p: Links, a: number, b: number) {
  return p.around[a].find((k) => p.edge[k][0] === b || p.edge[k][1] === b) ?? -1;
}

/** Draw a step from a to b, freeing room in either cell if it is already full. */
function step(p: Links, v: Uint8Array, a: number, b: number, keep: number) {
  const k = edgeOf(p, a, b);
  if (k < 0 || v[k]) return;
  v[k] = 1;
  for (const [cell, spare] of [[b, k], [a, keep]] as const) {
    let on = p.around[cell].filter((x) => v[x]).length;
    // Drawing through a full cell reroutes it: older lines there give way.
    for (const x of p.around[cell]) {
      if (on <= need(p, cell)) break;
      if (v[x] && x !== k && x !== spare) { v[x] = 0; on--; }
    }
  }
}

/** The darker rim of a cable or socket. */
const rim = (c: string) => `color-mix(in srgb, ${c} 66%, #000)`;

/** A numbered socket that a cable plugs into. */
const Socket = ({ x, y, s, k }: { x: number; y: number; s: number; k: number }) => (
  <>
    <circle cx={x} cy={y + s * 0.03} r={s * 0.35} fill="var(--lk-shadow)" />
    <circle cx={x} cy={y} r={s * 0.34} fill={rim(hue(k))} />
    <circle cx={x} cy={y} r={s * 0.295} fill={hue(k)} />
    <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.42} fontWeight={700} fill="var(--lk-on)" className="num">{k}</text>
  </>
);

function Board({ p, st, commit, preview, marks, width, readOnly, opts }: BoardProps<Links>) {
  const N = p.size, E = p.edge.length;
  const pad = 5;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ trail: number[]; next: St; moved: boolean } | null>(null);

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
    g.current = { trail: [i], next: cloneSt(st), moved: false };
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur) return;
    let i = cellAt(e);
    if (i < 0) return;
    let last = cur.trail[cur.trail.length - 1];
    // A fast finger can skip cells: walk there one side-step at a time.
    for (let guard = 0; i !== last && guard < 2 * N; guard++) {
      const lr = Math.floor(last / N), lc = last % N, r = Math.floor(i / N), c = i % N;
      const b = r !== lr && Math.abs(r - lr) >= Math.abs(c - lc) ? last + Math.sign(r - lr) * N : last + Math.sign(c - lc);
      const prev = cur.trail[cur.trail.length - 2];
      const k = edgeOf(p, last, b);
      if (b === prev && k >= 0 && cur.next.v[k]) {
        // Going back the way we came rubs the line out.
        cur.next.v[k] = 0;
        cur.trail.pop();
      } else {
        const keep = prev !== undefined ? edgeOf(p, prev, last) : -1;
        step(p, cur.next.v, last, b, keep);
        cur.trail.push(b);
      }
      cur.moved = true;
      last = cur.trail[cur.trail.length - 1];
      i = cellAt(e);
    }
    preview(cloneSt(cur.next));
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    if (!cur.moved) {
      // A tap clears the lines through that cell.
      const i = cur.trail[0];
      if (!p.around[i].some((k) => st.v[k])) return preview(null);
      for (const k of p.around[i]) cur.next.v[k] = 0;
      return commit(cur.next, 'soft');
    }
    commit(cur.next, 'place');
  };

  const col = colours(p, st.v);
  const centre = (i: number) => ({ x: pad + (i % N) * cell + cell / 2, y: pad + Math.floor(i / N) * cell + cell / 2 });
  const tiles: ReactElement[] = [], lines: ReactElement[] = [], over: ReactElement[] = [], dots: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    tiles.push(<rect key={`b${i}`} x={x + 1.4} y={y + 1.4} width={cell - 2.8} height={cell - 2.8} rx={cell * 0.14} fill="var(--lk-tile)" />);
    if (!p.ends[i]) tiles.push(<circle key={`s${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2, cell * 0.052)} fill="var(--lk-speck)" />);
    if (marks.focus.has(E + i)) over.push(<rect key={`f${i}`} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--lk-on)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="4 4" />);
    const k = p.ends[i];
    if (k) {
      const { x: cx, y: cy } = centre(i);
      dots.push(<Socket key={`e${i}`} x={cx} y={cy} s={cell} k={k} />);
    } else if (opts?.labels && col[i]) {
      // Colour-blind help: each joined cell also carries its cable's number.
      const { x: cx, y: cy } = centre(i);
      dots.push(<g key={`n${i}`}>
        <circle cx={cx} cy={cy} r={cell * 0.19} fill={hue(col[i])} stroke={rim(hue(col[i]))} strokeWidth={cell * 0.03} />
        <text x={cx} y={cy + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.24} fontWeight={700} fill="var(--lk-on)" className="num">{col[i]}</text>
      </g>);
    }
  }
  p.edge.forEach(([a, b], k) => {
    const A = centre(a), B = centre(b);
    // Red is also a pair's colour, so a wrong step after Check carries white dashes as well.
    if (st.v[k] && marks.wrong.has(k)) over.push(<line key={`w${k}`} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--lk-on)" strokeWidth={cell * 0.06} strokeDasharray={`${cell * 0.1} ${cell * 0.1}`} />);
    if (marks.hl.has(k)) over.push(<line key={`h${k}`} className="hl" x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--lk-on)" strokeWidth={cell * 0.12} strokeLinecap="round" strokeDasharray={`${cell * 0.12} ${cell * 0.18}`} />);
  });
  // Each cable is a dark rim under a brighter core, lifted off the board by one soft shadow.
  const run = roundedSteps(p.edge, p.around, (k) => !!st.v[k], (i) => [centre(i).x, centre(i).y], cell * 0.28);
  const paint = (...ks: number[]) => {
    const c = col[p.edge[ks[0]][0]] || col[p.edge[ks[0]][1]];
    return ks.some((k) => marks.wrong.has(k)) ? 'var(--error)' : c ? hue(c) : 'var(--lk-loose)';
  };
  const layer = (key: string, w: number, tone: (c: string) => string) => (
    <g key={key} fill="none" strokeWidth={w} strokeLinecap="round">
      {run.steps.map((s) => <line key={s.e} ref={drawRef} className="draw-quick" pathLength={1} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={tone(paint(s.e))} />)}
      {run.bends.map((b) => <path key={`b${b.v}`} d={b.d} stroke={tone(paint(b.e1, b.e2))} />)}
    </g>
  );
  lines.push(
    <path key="sh" d={run.all} transform={`translate(0 ${cell * 0.05})`} fill="none" stroke="var(--lk-shadow)" strokeWidth={cell * 0.25} strokeLinecap="round" />,
    layer('rim', cell * 0.25, rim), layer('core', cell * 0.18, (c) => c),
  );

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} links puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={W} rx={12} fill="var(--lk-board)" />
        {tiles}{lines}<g pointerEvents="none">{dots}{over}</g>
      </svg>
    </div>
  );
}

function Rules() {
  const A = 1, B = 2;
  // Sockets and cables, as on the board.
  const draw = (ch: string, s: number) => (
    <g>
      <rect x={1} y={1} width={s - 2} height={s - 2} rx={s * 0.14} fill="var(--lk-tile)" />
      {ch === '.' && <circle cx={s / 2} cy={s / 2} r={2} fill="var(--lk-speck)" />}
    </g>
  );
  const over = (g: string, cables: (k: number, s: number) => ReactElement) => (k: number, s: number) => (
    <g>
      {cables(k, s)}
      {g.split('/').flatMap((row, r) => [...row].map((ch, c) => (ch === '.' ? null : <Socket key={`${r}${c}`} x={(c + 0.5) * s} y={(r + 0.5) * s} s={s} k={+ch} />)))}
    </g>
  );
  const line = (cells: [number, number][], s: number, k: number) => {
    const d = bend(cells.map(([r, c]) => [(c + 0.5) * s, (r + 0.5) * s]), s * 0.28);
    return <g fill="none" strokeLinecap="round"><path d={d} stroke={rim(hue(k))} strokeWidth={s * 0.25} /><path d={d} stroke={hue(k)} strokeWidth={s * 0.18} /></g>;
  };
  const one: [number, number][] = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]];
  const two: [number, number][] = [[0, 1], [0, 2], [1, 2], [1, 1]];
  const G = '12./.2./..1';
  return (
    <HowTo
      goal="Join every pair of matching numbers with cables that, together, fill the whole grid."
      rules={[
        { show: <Scene bare bed="var(--lk-board)" draw={draw} cell={42} frames={[G, G, G, G, G, G, G, G]} over={over(G, (k, s) => <g>{line(one.slice(0, Math.min(5, k + 1)), s, A)}{k >= 5 && line(two.slice(0, k - 3), s, B)}</g>)} />, text: 'Join each pair of matching numbers with a cable, moving from cell to cell, side to side.' },
        { show: <Pair good={<Scene bare bed="var(--lk-board)" draw={draw} cell={30} frames={['1.1/2.2/...']} over={over('1.1/2.2/...', (_k, s) => <g>{line([[0, 0], [0, 1], [0, 2]], s, A)}{line([[1, 0], [2, 0], [2, 1], [2, 2], [1, 2]], s, B)}</g>)} />} bad={<Scene bare bed="var(--lk-board)" draw={draw} cell={30} frames={[{ g: '.1./2.2/.1.', m: '.../.r./...' }]} over={over('.1./2.2/.1.', (_k, s) => <g>{line([[0, 1], [1, 1], [2, 1]], s, A)}{line([[1, 0], [1, 1], [1, 2]], s, B)}</g>)} />} />, text: 'Cables never cross, branch or share a cell.' },
        { show: <Pair good={<Scene bare bed="var(--lk-board)" draw={draw} cell={30} frames={[G]} over={over(G, (_k, s) => <g>{line(one, s, A)}{line(two, s, B)}</g>)} />} bad={<Scene bare bed="var(--lk-board)" draw={draw} cell={30} frames={[{ g: G, m: '..r/..r/...' }]} over={over(G, (_k, s) => <g>{line(one, s, A)}{line([[0, 1], [1, 1]], s, B)}</g>)} />} />, text: 'Together the cables fill every cell.' },
      ]}
      controls={[['drag', 'Drag from cell to cell to draw. Go back to rub out.'], ['tap', 'Tap a cell to clear the cables through it']]}
      notes={['A cable is grey until it reaches a number, then takes that pair’s colour.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Joining pairs of numbers with lines is an old pencil puzzle, printed in newspapers in the early 1900s and later a favourite of Japanese puzzle magazines. Phone games that ask you to fill every cell made it famous again.</p>
      <p>Corners and edges are the best place to start: a cell with only two open sides has to use both. Long, winding lines are often forced to hug the walls.</p>
    </>
  );
}

export const links: PuzzleDef<LinksData, Links> = {
  id: 'links',
  name: 'Links',
  options: [{ key: 'labels', label: 'Number the cables', sub: 'Every joined square shows its cable\u2019s number, so cables never rely on colour alone.', def: false }],
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  empty: (p) => ({ v: new Uint8Array(p.edge.length) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, k) => { if (x && !sol[k]) w.push(k); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, k) => !!x === !!sol[k]),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--links)', tint: 'var(--links-tint)', ink: 'var(--links-ink)', sky: 'var(--links-sky)', fade: 'var(--links-fade)' },
  kicker: 'Newspapers · 1900s',
  intro: 'Join each pair of matching numbers with a cable. Cables never cross, and together they fill every cell.',
};
