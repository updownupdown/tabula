import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, through } from '../../app/HowTo';
import { colours, deductions, Links, LinksData, linked, load, need, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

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
    const tint = col[i] ? `color-mix(in srgb, ${hue(col[i])} 16%, var(--lk-tile))` : 'var(--lk-tile)';
    tiles.push(<rect key={`b${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill={tint} style={{ transition: 'fill .2s' }} />);
    if (marks.focus.has(E + i)) over.push(<rect key={`f${i}`} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="4 4" />);
    const k = p.ends[i];
    if (k) {
      const { x: cx, y: cy } = centre(i);
      dots.push(<g key={`e${i}`}>
        {/* A ball of yarn: the end of each thread, with a few loose strands wound round it. */}
        <circle cx={cx} cy={cy + cell * 0.04} r={cell * 0.34} fill="var(--lk-shadow)" />
        <circle cx={cx} cy={cy} r={cell * 0.34} fill={hue(k)} />
        <path d={`M${cx - cell * 0.3} ${cy - cell * 0.1}Q${cx} ${cy - cell * 0.36} ${cx + cell * 0.3} ${cy - cell * 0.12}M${cx - cell * 0.32} ${cy + cell * 0.08}Q${cx} ${cy + cell * 0.36} ${cx + cell * 0.31} ${cy + cell * 0.1}M${cx - cell * 0.12} ${cy - cell * 0.31}Q${cx - cell * 0.36} ${cy} ${cx - cell * 0.1} ${cy + cell * 0.32}`} fill="none" stroke="var(--lk-strand)" strokeWidth={Math.max(1, cell * 0.03)} strokeLinecap="round" />
        <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.36} fontWeight={700} fill="var(--lk-on)" className="num">{k}</text>
      </g>);
    } else if (opts?.labels && col[i]) {
      // Colour-blind help: each joined tile also carries its line's number.
      const { x: cx, y: cy } = centre(i);
      dots.push(<g key={`n${i}`}>
        <circle cx={cx} cy={cy} r={cell * 0.17} fill={hue(col[i])} />
        <text x={cx} y={cy + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.2} fontWeight={700} fill="var(--lk-on)" className="num">{col[i]}</text>
      </g>);
    }
  }
  const twist: ReactElement[] = [];
  p.edge.forEach(([a, b], k) => {
    const A = centre(a), B = centre(b);
    if (st.v[k]) {
      const c = col[a] || col[b];
      lines.push(<line key={`l${k}`} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={marks.wrong.has(k) ? 'var(--error)' : c ? hue(c) : 'var(--lk-loose)'} strokeWidth={cell * 0.22} strokeLinecap="round" />);
      // The twist of the yarn: short slanted strokes along the thread.
      twist.push(<line key={`t${k}`} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="url(#lk-twist)" strokeWidth={cell * 0.22} strokeLinecap="round" />);
    }
    if (marks.hl.has(k)) over.push(<line key={`h${k}`} className="hl" x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--accent)" strokeWidth={cell * 0.12} strokeLinecap="round" strokeDasharray={`${cell * 0.12} ${cell * 0.18}`} />);
  });

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} links puzzle`} style={{ touchAction: 'none' }}>
        <defs><pattern id="lk-twist" width={cell * 0.11} height={cell * 0.11} patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width={cell * 0.035} height={cell * 0.11} fill="var(--lk-strand)" /></pattern></defs>
        {tiles}{lines}<g pointerEvents="none">{twist}</g><g pointerEvents="none">{dots}{over}</g>
      </svg>
    </div>
  );
}

function Rules() {
  const A = 'var(--accent)', B = 'var(--ok)';
  // Numbers sit on coloured badges, as on the board.
  const draw = (ch: string, s: number) => (
    <g>
      <circle cx={s / 2} cy={s / 2} r={s * 0.32} fill={ch === '1' ? A : B} />
      <text x={s / 2} y={s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.4} fontWeight={700} fill="#fff" className="num">{ch}</text>
    </g>
  );
  const line = (cells: [number, number][], s: number, col: string) => <path d={through(cells, s)} fill="none" stroke={col} strokeOpacity={0.55} strokeWidth={s * 0.3} strokeLinecap="round" strokeLinejoin="round" />;
  const one: [number, number][] = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]];
  const two: [number, number][] = [[0, 1], [0, 2], [1, 2], [1, 1]];
  const G = '12./.2./..1';
  return (
    <HowTo
      rules={[
        { show: <Scene draw={draw} cell={42} frames={[G, G, G, G, G, G, G, G]} under={(k, s) => <g>{line(one.slice(0, Math.min(5, k + 1)), s, A)}{k >= 5 && line(two.slice(0, k - 3), s, B)}</g>} />, text: 'Join each pair of matching numbers with a line, moving from cell to cell, side to side.' },
        { show: <Pair good={<Scene draw={draw} cell={30} frames={['1.1/2.2/...']} under={(_k, s) => <g>{line([[0, 0], [0, 1], [0, 2]], s, A)}{line([[1, 0], [2, 0], [2, 1], [2, 2], [1, 2]], s, B)}</g>} />} bad={<Scene draw={draw} cell={30} frames={[{ g: '.1./2.2/.1.', m: '.../.r./...' }]} under={(_k, s) => <g>{line([[0, 1], [1, 1], [2, 1]], s, A)}{line([[1, 0], [1, 1], [1, 2]], s, B)}</g>} />} />, text: 'Lines never cross, branch or share a cell.' },
        { show: <Pair good={<Scene draw={draw} cell={30} frames={[G]} under={(_k, s) => <g>{line(one, s, A)}{line(two, s, B)}</g>} />} bad={<Scene draw={draw} cell={30} frames={[{ g: G, m: '..r/..r/...' }]} under={(_k, s) => <g>{line(one, s, A)}{line([[0, 1], [1, 1]], s, B)}</g>} />} />, text: 'Together the lines fill every cell.' },
      ]}
      controls={[['drag', 'Drag from cell to cell to draw. Go back to rub out.'], ['tap', 'Tap a cell to clear the lines through it']]}
      notes={['Cells take on a pair’s colour once a line joins them to its number.']}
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

function Art() {
  const s = 40, N = 5, ox = (366 - N * s) / 2, oy = 14;
  const paths: [number, number][][] = [
    [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 4], [2, 4]],
    [[1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2]],
    [[1, 1], [1, 2], [1, 3], [2, 3], [3, 3], [3, 4], [4, 4], [4, 3]],
    [[2, 1], [2, 2], [3, 2], [3, 1]],
  ];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--links-sky)" />
      {Array.from({ length: N * N }, (_, i) => <rect key={i} x={ox + (i % N) * s + 2} y={oy + Math.floor(i / N) * s + 2} width={s - 4} height={s - 4} rx="9" fill="var(--lk-tile)" />)}
      {paths.map((pa, k) => <polyline key={k} points={pa.map(([r, c]) => `${ox + c * s + s / 2},${oy + r * s + s / 2}`).join(' ')} fill="none" stroke={hue(k + 1)} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />)}
      {paths.flatMap((pa, k) => [pa[0], pa[pa.length - 1]].map(([r, c], j) => (
        <g key={`${k}-${j}`}>
          <circle cx={ox + c * s + s / 2} cy={oy + r * s + s / 2} r="13" fill={hue(k + 1)} />
          <text x={ox + c * s + s / 2} y={oy + r * s + s / 2 + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--lk-on)" style={{ fontFamily: 'var(--font)' }}>{k + 1}</text>
        </g>
      )))}
    </svg>
  );
}

export const links: PuzzleDef<LinksData, Links> = {
  id: 'links',
  name: 'Links',
  options: [{ key: 'labels', label: 'Number the lines', sub: 'Every joined square shows its line\u2019s number, so lines never rely on colour alone.', def: false }],
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${linked(p, st.v)} of ${p.pairs} pairs linked`,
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
  Art,
  theme: { accent: 'var(--links)', tint: 'var(--links-tint)', ink: 'var(--links-ink)', sky: 'var(--links-sky)', fade: 'var(--links-fade)' },
  kicker: 'Newspapers · 1900s',
  intro: 'Join each pair of matching numbers with a line. Lines never cross, and together they fill every cell.',
  howTo: 'Drag from cell to cell to draw. Go back to rub out.',
};
