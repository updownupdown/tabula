import { ReactElement, useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std } from '../../app/HowTo';
import { deductions, DOMINO, Dominoes, DominoesData, load, NONE, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<DominoesData>('dominoes', () => import('../../packs/dominoes.json'));

/** The edge between two neighbouring cells, or -1. */
function edgeOf(p: Dominoes, a: number, b: number) {
  const C = p.cols, R = p.rows;
  const [x, y] = a < b ? [a, b] : [b, a];
  const r = Math.floor(x / C), c = x % C;
  if (y === x + 1 && c + 1 < C) return r * (C - 1) + c;
  if (y === x + C) return R * (C - 1) + r * C + c;
  return -1;
}

const placedCount = (st: St) => st.v.reduce((a, x) => a + (x === DOMINO ? 1 : 0), 0);

/** Pip positions on a 3×3 grid (0..2 each way) for 0 to 9. */
const PIPS: [number, number][][] = [
  [], [[1, 1]], [[0, 0], [2, 2]], [[0, 0], [1, 1], [2, 2]], [[0, 0], [2, 0], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [2, 2]], [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
];
const Pips = ({ x, y, s, n }: { x: number; y: number; s: number; n: number }) => (
  <>{(PIPS[n] ?? []).map(([a, b], k) => <circle key={k} cx={x + s * (0.27 + a * 0.23)} cy={y + s * (0.27 + b * 0.23)} r={s * 0.075} fill="var(--dm-pip)" />)}</>
);

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<Dominoes>) {
  const R = p.rows, C = p.cols;
  const pad = 6;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / C);
  const gw = C * cell, gh = R * cell;
  // The set of dominoes below the grid, found ones faded.
  const nPairs = p.byPair.length;
  const chipH = Math.min(22, cell * 0.5), chipW = chipH * 2, gap = 6;
  const perRow = Math.max(1, Math.floor((gw + gap) / (chipW + gap)));
  const chipRows = Math.ceil(nPairs / perRow);
  const setTop = pad + gh + 18;
  const W = gw + pad * 2, H = setTop + chipRows * (chipH + gap) + pad;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ start: number; x: number; y: number; edge: number; base: St } | null>(null);

  const local = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width - pad, y: ((e.clientY - r.top) * H) / r.height - pad };
  };
  const cellAt = (x: number, y: number) => {
    const c = Math.floor(x / cell), r = Math.floor(y / cell);
    return c < 0 || r < 0 || c >= C || r >= R ? -1 : r * C + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const { x, y } = local(e);
    const i = cellAt(x, y);
    if (i < 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    g.current = { start: i, x, y, edge: -1, base: st };
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur) return;
    const { x, y } = local(e);
    const j = cellAt(x, y);
    const edge = j < 0 || j === cur.start ? -1 : edgeOf(p, cur.start, j);
    if (edge === cur.edge) return;
    cur.edge = edge;
    if (edge < 0) return preview(null);
    const next = cloneSt(cur.base);
    next.v[edge] = cur.base.v[edge] === DOMINO ? 0 : DOMINO;
    preview(next);
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    // The board may be showing the drag preview, so work from the state at the start.
    const st = cur.base;
    const next = cloneSt(st);
    if (cur.edge >= 0) {
      // Dragged from one cell into its neighbour: lay or lift a domino there.
      next.v[cur.edge] = st.v[cur.edge] === DOMINO ? 0 : DOMINO;
      return commit(next, next.v[cur.edge] === DOMINO ? 'place' : 'soft');
    }
    // A tap near a side draws or rubs out a line there; a tap in the middle lifts a domino.
    const r = Math.floor(cur.start / C), c = cur.start % C;
    const fx = cur.x / cell - c, fy = cur.y / cell - r;
    const sides = [
      { d: fx, j: c > 0 ? cur.start - 1 : -1 },
      { d: 1 - fx, j: c + 1 < C ? cur.start + 1 : -1 },
      { d: fy, j: r > 0 ? cur.start - C : -1 },
      { d: 1 - fy, j: r + 1 < R ? cur.start + C : -1 },
    ].filter((s) => s.j >= 0).sort((a, b) => a.d - b.d);
    if (sides.length && sides[0].d < 0.3) {
      const e = edgeOf(p, cur.start, sides[0].j);
      next.v[e] = st.v[e] === NONE ? 0 : st.v[e] === DOMINO ? 0 : NONE;
      return commit(next, 'soft');
    }
    const on = p.around[cur.start].find((e) => st.v[e] === DOMINO);
    if (on !== undefined) { next.v[on] = 0; commit(next, 'soft'); }
  };

  const xy = (i: number) => ({ x: pad + (i % C) * cell, y: pad + Math.floor(i / C) * cell });
  const span = (e: number, inset: number) => {
    const [a, b] = p.ends[e];
    const A = xy(a), B = xy(b);
    return { x: A.x + inset, y: A.y + inset, w: B.x - A.x + cell - inset * 2, h: B.y - A.y + cell - inset * 2 };
  };

  const base: ReactElement[] = [], tiles: ReactElement[] = [], walls: ReactElement[] = [], over: ReactElement[] = [], nums: ReactElement[] = [];
  for (let i = 0; i < R * C; i++) {
    const { x, y } = xy(i);
    base.push(<rect key={`b${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.2} fill="var(--dm-cell)" />);
    // Once a domino covers a cell its number turns into pips, like the real tile.
    const inTile = p.around[i].some((e) => st.v[e] === DOMINO);
    if (!inTile) nums.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.44} fontWeight={550}
      fill="var(--dm-num)" className="num" style={{ pointerEvents: 'none' }}>{p.n[i]}</text>);
  }
  p.ends.forEach(([a, b], e) => {
    const v = st.v[e], wrong = marks.wrong.has(e);
    if (v === DOMINO) {
      const s = span(e, 3);
      const A = xy(a), across = b === a + 1;
      const B = xy(b);
      tiles.push(
        <g key={`t${e}${solved ? 's' : ''}`} className={`th-piece ${solved ? 'th-wave' : 'dm-drop'}`} style={solved ? { animationDelay: `${(Math.floor(a / C) + (a % C)) * 50}ms` } : undefined}>
          <rect x={s.x} y={s.y + cell * 0.06} width={s.w} height={s.h} rx={cell * 0.2} fill="var(--dm-side)" />
          <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={cell * 0.2} fill={wrong ? 'var(--error-tint, var(--dm-tile))' : 'url(#dm-ivory)'} stroke={wrong ? 'var(--error)' : 'var(--dm-rim)'} strokeWidth={wrong ? 2 : 1} />
          {across
            ? <line x1={A.x + cell} y1={s.y + cell * 0.16} x2={A.x + cell} y2={s.y + s.h - cell * 0.16} stroke="var(--dm-pip)" strokeOpacity={0.5} strokeWidth={Math.max(1.2, cell * 0.03)} strokeLinecap="round" />
            : <line x1={s.x + cell * 0.16} y1={A.y + cell} x2={s.x + s.w - cell * 0.16} y2={A.y + cell} stroke="var(--dm-pip)" strokeOpacity={0.5} strokeWidth={Math.max(1.2, cell * 0.03)} strokeLinecap="round" />}
          <circle cx={across ? A.x + cell : A.x + cell / 2} cy={across ? A.y + cell / 2 : A.y + cell} r={cell * 0.05} fill="var(--dm-brass)" />
          <Pips x={A.x} y={A.y} s={cell} n={p.n[a]} />
          <Pips x={B.x} y={B.y} s={cell} n={p.n[b]} />
        </g>,
      );
    }
    if (v === NONE) {
      const A = xy(a), across = b === a + 1, k = cell * 0.26;
      walls.push(across
        ? <line key={`w${e}`} x1={A.x + cell} y1={A.y + k} x2={A.x + cell} y2={A.y + cell - k} stroke={wrong ? 'var(--error)' : 'var(--dm-wall)'} strokeWidth={3} strokeLinecap="round" />
        : <line key={`w${e}`} x1={A.x + k} y1={A.y + cell} x2={A.x + cell - k} y2={A.y + cell} stroke={wrong ? 'var(--error)' : 'var(--dm-wall)'} strokeWidth={3} strokeLinecap="round" />);
    }
    if (marks.focus.has(e) && !marks.hl.has(e)) { const s = span(e, 4); over.push(<rect key={`f${e}`} x={s.x} y={s.y} width={s.w} height={s.h} rx={cell * 0.2} fill="var(--accent)" fillOpacity={0.14} />); }
    if (marks.hl.has(e)) { const s = span(e, 3.5); over.push(<rect key={`h${e}`} className="hl" x={s.x} y={s.y} width={s.w} height={s.h} rx={cell * 0.22} fill="none" stroke="var(--accent)" strokeWidth={3} />); }
  });

  // The domino set: each pair once, faded once it is on the board.
  const found = new Set<number>();
  st.v.forEach((x, e) => { if (x === DOMINO) found.add(p.pairOf[e]); });
  const chips = [];
  const rowW = (n: number) => n * chipW + (n - 1) * gap;
  let k = 0;
  for (let a = 0; a <= p.max; a++) for (let b = a; b <= p.max; b++, k++) {
    const row = Math.floor(k / perRow), col = k % perRow;
    const inRow = Math.min(perRow, nPairs - row * perRow);
    const x = pad + (gw - rowW(inRow)) / 2 + col * (chipW + gap), y = setTop + row * (chipH + gap);
    const done = found.has(k);
    chips.push(
      <g key={`c${k}`} opacity={done ? 0.28 : 1} style={{ transition: 'opacity .25s' }}>
        <rect x={x} y={y + 1.5} width={chipW} height={chipH} rx={chipH * 0.28} fill="var(--dm-side)" />
        <rect x={x} y={y} width={chipW} height={chipH} rx={chipH * 0.28} fill="var(--dm-tile)" stroke="var(--dm-rim)" strokeWidth={1} />
        <line x1={x + chipW / 2} y1={y + 4} x2={x + chipW / 2} y2={y + chipH - 4} stroke="var(--dm-edge)" strokeOpacity={0.5} />
        <text x={x + chipW / 4} y={y + chipH / 2} textAnchor="middle" dominantBaseline="central" fontSize={chipH * 0.58} fill="var(--dm-ink)" className="num">{a}</text>
        <text x={x + (chipW * 3) / 4} y={y + chipH / 2} textAnchor="middle" dominantBaseline="central" fontSize={chipH * 0.58} fill="var(--dm-ink)" className="num">{b}</text>
      </g>,
    );
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${R} by ${C} dominoes puzzle`} style={{ touchAction: 'none' }}>
        <defs><linearGradient id="dm-ivory" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="var(--dm-tile-hi)" /><stop offset="1" stopColor="var(--dm-tile)" /></linearGradient></defs>
        <rect x={pad - 3} y={pad - 3} width={gw + 6} height={gh + 6} rx={cell * 0.26} fill="var(--dm-felt)" />
        {base}{tiles}{walls}{over}{nums}{chips}
      </svg>
    </div>
  );
}

function Rules() {
  const { draw } = std();
  const tile = (r: number, c: number, horiz: boolean, s: number, bad?: boolean) => (
    <rect key={`${r}${c}${horiz}`} className="ht-pop" x={c * s + 3} y={r * s + 3} width={(horiz ? 2 : 1) * s - 6} height={(horiz ? 1 : 2) * s - 6} rx={s * 0.22} fill={bad ? 'var(--error)' : 'var(--accent)'} fillOpacity={0.16} stroke={bad ? 'var(--error)' : 'var(--dm-ink, var(--accent-ink))'} strokeWidth={2.2} />
  );
  const G = '001/011';
  const set: [number, number, boolean][] = [[0, 0, true], [0, 2, false], [1, 0, true]];
  return (
    <HowTo
      rules={[
        { show: <Scene draw={draw} cell={42} frames={[G, G, G, G]} under={(k, s) => <g>{set.slice(0, k).map(([r, c, h]) => tile(r, c, h, s))}</g>} />, text: 'A full set of dominoes covers the grid, but the lines between them are gone. Find where each one lies.' },
        { show: <Pair good={<Scene draw={draw} cell={30} frames={[G]} under={(_k, s) => <g>{set.map(([r, c, h]) => tile(r, c, h, s))}</g>} />} bad={<Scene draw={draw} cell={30} frames={['0101/1100']} under={(_k, s) => <g>{tile(0, 0, true, s, true)}{tile(0, 2, true, s, true)}{tile(1, 0, true, s)}{tile(1, 2, true, s)}</g>} />} />, text: 'Every pair, from 0–0 up to the highest double, appears exactly once.' },
      ]}
      controls={[['drag', 'Drag from a number to its neighbour to lay a domino. Again to lift it.'], ['tap', 'Tap near a side for a line: those two aren’t one domino']]}
      notes={['The set below the grid fades each pair once you’ve placed it.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Dominoes reached Europe from China in the 1700s, and puzzles made from a full set laid face up have been printed for well over a century. This form, with the lines rubbed out and every number showing, was popularised in the 1990s.</p>
      <p>The key is that each pair turns up only once. A rare pair like 6–6 often has a single place it can go, and placing it rules out its neighbours.</p>
    </>
  );
}

const ART = load({ max: 4, n: [4, 4, 2, 3, 3, 3, 0, 1, 2, 1, 0, 4, 4, 0, 0, 3, 4, 1, 1, 2, 2, 3, 4, 1, 3, 2, 0, 0, 1, 2] });
const ART_SOL = [2, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 1, 2, 1, 2, 1, 1, 2, 2, 1, 1, 1, 2, 1, 1, 2, 2, 2, 1, 2, 2, 1, 1, 1, 2, 2, 2, 2, 2, 2];

function Art() {
  const s = 30, ox = (366 - 6 * s) / 2, oy = 12;
  const xy = (i: number) => ({ x: ox + (i % 6) * s, y: oy + Math.floor(i / 6) * s });
  const shown = ART_SOL.map((v, e) => v === DOMINO && e % 3 !== 1);
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--dm-sky)" />
      {ART.n.map((_, i) => { const { x, y } = xy(i); return <rect key={`b${i}`} x={x + 2} y={y + 2} width={s - 4} height={s - 4} rx="6" fill="var(--dm-cell)" />; })}
      {ART.ends.map(([a, b], e) => {
        if (!shown[e]) return null;
        const A = xy(a), B = xy(b);
        return <rect key={`t${e}`} x={A.x + 3} y={A.y + 3} width={B.x - A.x + s - 6} height={B.y - A.y + s - 6} rx="7" fill="var(--dm-tile)" stroke="var(--dm-edge)" strokeWidth="1.6" />;
      })}
      {ART.n.map((v, i) => { const { x, y } = xy(i); return <text key={`n${i}`} x={x + s / 2} y={y + s / 2 + 4.5} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--dm-ink)" style={{ fontFamily: 'var(--font)' }}>{v}</text>; })}
    </svg>
  );
}

export const dominoes: PuzzleDef<DominoesData, Dominoes> = {
  id: 'dominoes',
  name: 'Dominoes',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `0–${p.max}`,
  count: (p, st) => `${placedCount(st)} of ${p.byPair.length} dominoes placed`,
  empty: (p) => ({ v: new Uint8Array(p.ends.length) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x === DOMINO && sol[i] !== DOMINO) || (x === NONE && sol[i] === DOMINO)) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === DOMINO) === (sol[i] === DOMINO)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === DOMINO ? DOMINO : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--dominoes)', tint: 'var(--dominoes-tint)', ink: 'var(--dominoes-ink)', sky: 'var(--dm-sky)', fade: 'var(--dominoes-fade)' },
  kicker: 'Europe · classic',
  intro: 'A full set of dominoes covers the grid, but the lines between them are gone. Every pair appears once: find where each one lies.',
  howTo: 'Drag between two numbers to lay a domino. Tap near a side to draw a line.',
};
