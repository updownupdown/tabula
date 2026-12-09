import { useRef } from 'react';
import { BoardProps, cloneSt, holdMs, press, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene } from '../../app/HowTo';
import { haptic } from '../../app/sound';
import { deductions, DOT, load, Triangles, TrianglesData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<TrianglesData>('triangles', () => import('../../packs/triangles.json'));

/** The three corners of a triangle with its square corner at v (1 TL, 2 TR, 3 BR, 4 BL). */
function corners(x: number, y: number, s: number, v: number): string {
  const p = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
  const k = v - 1;
  return [p[k], p[(k + 1) % 4], p[(k + 3) % 4]].map(([a, b]) => `${a},${b}`).join(' ');
}

/**
 * White areas, at quarter-cell detail (each cell cut along both diagonals into
 * N, E, S, W quarters). An area counts as finished once every cell in it is
 * decided; it then takes one of the glass colours.
 */
const BLACK_Q: Record<number, number[]> = { 1: [0, 3], 2: [0, 1], 3: [1, 2], 4: [2, 3] };
function areas(p: Triangles, v: ArrayLike<number>) {
  const R = p.rows, C = p.cols, par = Array.from({ length: R * C * 4 }, (_, k) => k);
  const find = (a: number): number => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  const join = (a: number, b: number) => { par[find(a)] = find(b); };
  const white = (i: number, q: number) => !p.black[i] && !(v[i] >= 1 && v[i] <= 4 && BLACK_Q[v[i]].includes(q));
  for (let i = 0; i < R * C; i++) {
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]]) if (white(i, a) && white(i, b)) join(i * 4 + a, i * 4 + b);
    const r = Math.floor(i / C), c = i % C;
    if (c + 1 < C && white(i, 1) && white(i + 1, 3)) join(i * 4 + 1, (i + 1) * 4 + 3);
    if (r + 1 < R && white(i, 2) && white(i + C, 0)) join(i * 4 + 2, (i + C) * 4);
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < R * C; i++) for (let q = 0; q < 4; q++) if (white(i, q)) {
    const k = find(i * 4 + q);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(i * 4 + q);
  }
  return [...groups.values()].filter((g) => g.every((k) => v[k >> 2]));
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Triangles>) {
  const R = p.rows, C = p.cols;
  const pad = 6;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ i: number; v: number; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);

  const spot = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    if (c < 0 || rr < 0 || c >= C || rr >= R) return { i: -1, v: 0 };
    // The corner nearest the touch is where the triangle's square corner goes.
    const fx = x / cell - c, fy = y / cell - rr;
    return { i: rr * C + c, v: fy < 0.5 ? (fx < 0.5 ? 1 : 2) : fx < 0.5 ? 4 : 3 };
  };
  const set = (i: number, val: number) => {
    if (st.v[i] === val) return;
    const next = cloneSt(st);
    next.v[i] = val;
    commit(next, val >= 1 && val <= 4 ? 'place' : 'soft');
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const s = spot(e);
    if (s.i < 0 || p.black[s.i]) return;
    const cur = { ...s, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    cur.timer = setTimeout(() => {
      if (g.current !== cur) return;
      cur.long = true;
      if (!press.alt) haptic(15);
      set(s.i, st.v[s.i] === DOT ? 0 : DOT);
    }, holdMs(400));
    g.current = cur;
  };
  const up = (e: React.PointerEvent) => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long || spot(e).i !== cur.i) return;
    set(cur.i, st.v[cur.i] === cur.v ? 0 : cur.v);
  };

  const glass = areas(p, st.v);
  const fills: React.ReactNode[] = [];
  glass.forEach((grp, n) => {
    const tone = (Math.min(...grp) * 7 + n) % 6;
    for (const k of grp) {
      const i = k >> 2, q = k & 3, x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell, cx = x + cell / 2, cy = y + cell / 2;
      const e = [[x, y, x + cell, y], [x + cell, y, x + cell, y + cell], [x + cell, y + cell, x, y + cell], [x, y + cell, x, y]][q];
      fills.push(<polygon key={`q${k}`} points={`${cx},${cy} ${e[0]},${e[1]} ${e[2]},${e[3]}`} fill={`var(--tg-g${tone})`} stroke={`var(--tg-g${tone})`} strokeWidth={0.6} />);
    }
  });

  const grid: React.ReactNode[] = [];
  for (let k = 1; k < C; k++) grid.push(<path key={`v${k}`} d={`M${pad + k * cell} ${pad}V${pad + R * cell}`} stroke="var(--tg-grid)" strokeWidth={1} />);
  for (let k = 1; k < R; k++) grid.push(<path key={`h${k}`} d={`M${pad} ${pad + k * cell}H${pad + C * cell}`} stroke="var(--tg-grid)" strokeWidth={1} />);

  const els: React.ReactNode[] = [];
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell, v = st.v[i];
    if (p.black[i]) {
      els.push(<rect key={`b${i}`} x={x} y={y} width={cell} height={cell} fill="var(--tg-black)" />);
      const n = p.nums[i];
      if (n >= 0) {
        const got = p.nbrs[i].filter((j) => st.v[j] >= 1 && st.v[j] <= 4).length;
        const open = p.nbrs[i].some((j) => !p.black[j] && !st.v[j]);
        const col = got > n ? 'var(--tg-num-over)' : got === n && !open ? 'var(--tg-num-done)' : 'var(--tg-num)';
        els.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5} fontWeight={650} fill={col} className="num" pointerEvents="none" style={{ transition: 'fill 250ms ease' }}>{n}</text>);
      }
      continue;
    }
    const wrong = marks.wrong.has(i);
    if (v >= 1 && v <= 4) els.push(<polygon key={`t${i}-${v}`} className="ink-drop" points={corners(x, y, cell, v)} fill={wrong ? 'var(--error)' : 'var(--tg-tri)'} />);
    else if (v === DOT) els.push(<circle key={`d${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2.2, cell * 0.07)} fill={wrong ? 'var(--error)' : 'var(--tg-dot)'} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={5} fill="none" stroke="var(--accent)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={5} fill="none" stroke="var(--accent)" strokeWidth={3} />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" data-grid={`${pad},${pad},${cell},${C},${R}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`}
        onPointerDown={down} onPointerUp={up} onPointerCancel={() => { g.current = null; }} role="group" aria-label={`${R} by ${C} triangles puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={H} rx={10} fill="var(--tg-frame)" />
        <rect x={pad} y={pad} width={C * cell} height={R * cell} fill="var(--tg-white)" />
        {grid}
        {fills}
        {els}
        <rect x={pad} y={pad} width={C * cell} height={R * cell} fill="none" stroke="var(--tg-frame)" strokeWidth={2} />
      </svg>
    </div>
  );
}

/** Scenes: "w" white, "#" black, "0"–"4" a numbered black cell, "a"–"d" a triangle (TL, TR, BR, BL), "+" a dot. */
function Rules() {
  const draw = (ch: string, s: number) => {
    const dark = ch === '#' || (ch >= '0' && ch <= '4');
    return (
      <>
        <rect width={s} height={s} fill={dark ? 'var(--tg-black)' : 'var(--tg-white)'} stroke="var(--tg-grid)" strokeWidth={dark ? 0 : 1} />
        {ch >= '0' && ch <= '4' && <text x={s / 2} y={s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.5} fontWeight={650} fill="var(--tg-num)" className="num">{ch}</text>}
        {ch >= 'a' && ch <= 'd' && <polygon points={corners(0, 0, s, ch.charCodeAt(0) - 96)} fill="var(--tg-tri)" />}
        {ch === '+' && <circle cx={s / 2} cy={s / 2} r={s * 0.07} fill="var(--tg-dot)" />}
      </>
    );
  };
  return (
    <HowTo
      goal="Place dark triangles so every white area left is a rectangle and every number counts its triangles."
      rules={[
        { show: <Scene bare draw={draw} cell={38} gap={0} frames={['wwww/wwww/wwww/wwww', 'awww/wwww/wwww/wwww', 'abww/wwww/wwww/wwww', 'abww/dcww/wwww/wwww']} />, text: 'Put dark triangles in some white cells. Each fills half a cell, with its square corner in one corner of the cell.' },
        { show: <Scene bare draw={draw} cell={38} gap={0} frames={['www/www/+++', 'aww/www/+++', 'abw/www/+++', 'ab#/dc#/+++']} />, text: 'Every white area left must be a rectangle. It can stand upright, or be tilted 45° like the diamond made by these four triangles.' },
        { show: <Scene bare draw={draw} cell={38} gap={0} frames={['www/w2w/www', 'www/w2w/waw', 'www/c2w/waw']} />, text: 'A number counts the triangles in the cells next to it, above, below and to the sides.' },
      ]}
      controls={[['tap', 'Tap near a corner of a cell to put a triangle’s square corner there; tap it again to clear'], ['hold', 'Mark a cell that stays white']]}
      notes={['A finished white area takes a colour of its own. A number turns red if it has too many triangles.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This shading puzzle was invented in Japan in the 2000s and appeared in puzzle magazines under the name Shakashaka. Its rule is unusual: instead of shading whole cells, you shade half-cells, and what you are really drawing is the white space.</p>
      <p>Most of the logic happens round the corners of cells. A white area can only turn by a right angle, so a corner with three settled cells often fixes the fourth.</p>
    </>
  );
}

export const triangles: PuzzleDef<TrianglesData, Triangles> = {
  id: 'triangles',
  name: 'Triangles',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  count: (p, st) => { const n = areas(p, st.v).length; return `${n} white ${n === 1 ? 'area' : 'areas'} finished`; },
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (p, st, sol) => p.whites.filter((i) => st.v[i] && (st.v[i] === DOT ? sol[i] !== 0 : st.v[i] !== sol[i])),
  solved: (p, st, sol) => p.whites.every((i) => (sol[i] ? st.v[i] === sol[i] : st.v[i] === 0 || st.v[i] === DOT)),
  finish: (p, st, sol) => { const next = cloneSt(st); for (const i of p.whites) if (!sol[i]) next.v[i] = DOT; return next; },
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--triangles)', tint: 'var(--triangles-tint)', ink: 'var(--triangles-ink)', sky: 'var(--triangles-sky)', fade: 'var(--triangles-fade)' },
  kicker: 'Japan · 2000s',
  intro: 'Fill half-cells with dark triangles so every white space left over is a rectangle, upright or tilted. Numbers count the triangles beside them.',
  howTo: 'Tap near a corner to place a triangle there. Hold to mark a cell white.',
};
