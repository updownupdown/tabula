import { useRef, type ReactElement } from 'react';
import { BoardProps, PuzzleDef } from '../kit';
import { isolated, Net, other, TRACK, WALL } from '../gates';
import { Doorways, useGates } from '../gateBoard';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, through } from '../../app/HowTo';
import { deductions, Detour, DetourData, DOT, load, seen, SHADE, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<DetourData>('detour', () => import('../../packs/detour.json'));

const ARROW = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** A clue: its count, with a small arrow beside it pointing the way it looks. */
/** A signpost: number and arrow on a board. Green once it sees exactly its number, red if it sees too many. */
function Clue({ cx, cy, s, dir, n, faded, over }: { cx: number; cy: number; s: number; dir: number; n: number; faded: boolean; over: boolean }) {
  const [dx, dy] = ARROW[dir];
  const u = s / 54, st = over ? 'over' : faded ? 'done' : '';
  const face = `var(--de-sign${st ? '-' + st : ''})`, post = `var(--de-post${st ? '-' + st : ''})`, ink = st ? '#fff' : 'var(--de-sign-ink)';
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    <g style={{ transition: 'opacity .25s' }}>
      <rect x={cx - 2 * u} y={cy + 6 * u} width={4 * u} height={15 * u} fill={post} />
      <rect x={cx - 22 * u} y={cy - 17 * u} width={44 * u} height={28 * u} rx={6 * u} fill={face} stroke={post} strokeWidth={1.4} style={{ transition: 'fill .25s' }} />
      <text x={cx - 7 * u} y={cy - 3 * u + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={20 * u} fontWeight={700} fill={ink} className="num">{n}</text>
      <path d={`M${-7 * u} 0H${5 * u}M${1 * u} ${-4.5 * u}L${6 * u} 0L${1 * u} ${4.5 * u}`} transform={`translate(${cx + 11 * u} ${cy - 3 * u}) rotate(${ang})`} stroke={ink} strokeWidth={2.4 * u} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** A cottage, centred on (X, Y); u is a 54th of a cell. Roofs take turns through four colours, fixed by the house's cell. */
function House({ X, Y, u, k }: { X: number; Y: number; u: number; k: number }) {
  const roof = `var(--de-r${k % 4})`;
  return (
    <>
      <ellipse cx={X} cy={Y + 17 * u} rx={17 * u} ry={3.5 * u} fill="#000" opacity={0.15} />
      <rect x={X - 13 * u} y={Y - 3 * u} width={26 * u} height={19 * u} rx={2 * u} fill="var(--de-wall)" />
      <path d={`M${X - 17 * u} ${Y - u}L${X} ${Y - 17 * u}L${X + 17 * u} ${Y - u}Z`} fill={roof} stroke={`color-mix(in srgb, ${roof} 75%, #000)`} strokeWidth={1.5} strokeLinejoin="round" />
      <rect x={X - 9 * u} y={Y + 3 * u} width={6 * u} height={6 * u} rx={u} fill="var(--de-win)" />
      <rect x={X + 3 * u} y={Y + 3 * u} width={6 * u} height={6 * u} rx={u} fill="var(--de-win)" />
    </>
  );
}

const DIRV = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** Which side of cell i its neighbour j is on (0 up, 1 right, 2 down, 3 left). */
const dirTo = (N: number, i: number, j: number) => (j === i - N ? 0 : j === i + 1 ? 1 : j === i + N ? 2 : 3);
/** The road through one cell: straight across, a quarter bend round the shared corner, or half a straight to a dead end. */
function roadPath(cx: number, cy: number, s: number, ends: number[]) {
  const mid = (d: number) => [cx + (DIRV[d][0] * s) / 2, cy + (DIRV[d][1] * s) / 2];
  const [x1, y1] = mid(ends[0]);
  if (ends.length === 1) return { d: `M${x1} ${y1}L${cx} ${cy}`, len: s / 2 };
  const [x2, y2] = mid(ends[1]);
  if ((ends[0] + 2) % 4 === ends[1]) return { d: `M${x1} ${y1}L${x2} ${y2}`, len: s };
  const kx = cx + ((DIRV[ends[0]][0] + DIRV[ends[1]][0]) * s) / 2, ky = cy + ((DIRV[ends[0]][1] + DIRV[ends[1]][1]) * s) / 2;
  const sweep = (x1 - kx) * (y2 - ky) - (y1 - ky) * (x2 - kx) > 0 ? 1 : 0;
  return { d: `M${x1} ${y1}A${s / 2} ${s / 2} 0 0 ${sweep} ${x2} ${y2}`, len: (Math.PI * s) / 4 };
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Detour>) {
  const N = p.size, E = p.edge.length;
  const pad = 5;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const net = netOf(p);
  // Houses play the part of crosses (no road here), and dots say the road goes here. Every drag draws road.
  const door = (k: number) => !p.clues[p.edge[k][0]] && !p.clues[p.edge[k][1]];
  const gesture = useGates(svg, { net, N, cell, ox: pad, oy: pad, W, H: W, cross: SHADE, mark: DOT, fixed: (i) => !!p.clues[i], door, dragDraws: true }, st, commit, preview, readOnly);

  const centre = (i: number) => ({ x: pad + (i % N) * cell + cell / 2, y: pad + Math.floor(i / N) * cell + cell / 2 });
  const marksEls: ReactElement[] = [], banks: ReactElement[] = [], lines: ReactElement[] = [], paint: ReactElement[] = [], houses: ReactElement[] = [], over: ReactElement[] = [], clues: ReactElement[] = [];
  const u = cell / 54;
  const iso = isolated(net, st.v);
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell, c = centre(i);
    const v = st.v[E + i], cl = p.clues[i], wrong = marks.wrong.has(E + i);
    const hasLine = p.around[i].some((k) => st.v[k] === TRACK);
    const shaded = v === SHADE && !hasLine && !cl;
    if (shaded) {
      // A cottage stands where the road can't go.
      houses.push(<g key={`s${i}`} className="shade-in"><House X={c.x} Y={c.y} u={u} k={Math.floor(i / N) + (i % N) * 3} /></g>);
    }
    if (cl) {
      const k = seen(p, st.v, i);
      clues.push(<Clue key={`c${i}`} cx={c.x} cy={c.y} s={cell} dir={cl[0]} n={cl[1]} faded={k === cl[1]} over={k > cl[1]} />);
    } else if (v === DOT && !hasLine) {
      marksEls.push(<circle key={`d${i}`} cx={c.x} cy={c.y} r={Math.max(2, cell * 0.07)} fill={wrong ? 'var(--error)' : 'var(--de-dot)'} />);
    }
    if (marks.hl.has(E + i)) over.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    else if (marks.focus.has(E + i)) over.push(<rect key={`f${i}`} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="4 4" />);
  }
  // The road, cell by cell so bends are round: a kerb, tarmac and a faint broken centre line.
  // A stretch not joined to the rest is paler.
  for (let i = 0; i < N * N; i++) {
    const ks = p.around[i].filter((k) => st.v[k] === TRACK);
    if (!ks.length) continue;
    const c = centre(i), dirs = ks.map((k) => dirTo(N, i, other(net, k, i))).slice(0, 2).sort();
    const { d, len } = roadPath(c.x, c.y, cell, dirs);
    const alone = ks.some((k) => iso.has(k)), wrong = ks.some((k) => marks.wrong.has(k)), cap = dirs.length === 1 ? 'round' : 'butt';
    banks.push(<path key={`k${i}`} d={d} fill="none" stroke={alone ? 'var(--de-kerb-iso)' : 'var(--de-kerb)'} strokeWidth={cell * 0.54} strokeLinecap={cap} />);
    lines.push(<path key={`l${i}`} d={d} fill="none" stroke={wrong ? 'var(--error)' : alone ? 'var(--de-road-iso)' : 'var(--de-road)'} strokeWidth={cell * 0.44} strokeLinecap={cap} />);
    paint.push(<path key={`m${i}`} d={d} fill="none" stroke="var(--de-paint)" strokeOpacity={alone ? 0.4 : 0.85} strokeWidth={Math.max(1.4, cell * 0.035)} strokeDasharray={`0 ${len * 0.1} ${len * 0.3} ${len * 0.2} ${len * 0.3} ${len * 0.1}`} />);
  }
  p.edge.forEach(([a, b], k) => {
    if (!marks.hl.has(k)) return;
    const A = centre(a), B = centre(b);
    over.push(<line key={`h${k}`} className="hl" x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--accent)" strokeWidth={cell * 0.14} strokeLinecap="round" strokeDasharray={`${cell * 0.1} ${cell * 0.16}`} />);
  });
  // Once the road closes into one loop, any cell it skips (no house, no road) is shown, since the road must pass every such cell.
  const skipped = new Set<number>();
  {
    let closed = iso.size === 0, any = false;
    for (let i = 0; i < N * N && closed; i++) {
      const d = p.around[i].filter((k) => st.v[k] === TRACK).length;
      if (d) any = true;
      if (d && d !== 2) closed = false;
    }
    if (closed && any) for (let i = 0; i < N * N; i++) {
      if (p.clues[i] || st.v[E + i] === SHADE) continue;
      if (!p.around[i].some((k) => st.v[k] === TRACK)) skipped.add(i);
    }
  }
  const tile = (i: number) => (marks.wrong.has(E + i) || skipped.has(i) ? 'color-mix(in srgb, var(--error) 30%, var(--de-cell))' : 'var(--de-cell)');

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--de-grass)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} {...gesture} role="group" aria-label={`${N} by ${N} detour puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={W} rx={cell * 0.24} fill="var(--de-grass)" />
        <Doorways net={net} N={N} cell={cell} ox={pad} oy={pad} v={st.v} tile={tile} door={door} wall="var(--de-hedge)" />
        <g pointerEvents="none">{marksEls}{banks}{lines}{paint}{houses}{over}{clues}</g>
      </svg>
    </div>
  );
}

/** The grid as the shared doorway controls see it: signposts are closed to the road. */
const nets = new WeakMap<Detour, Net>();
function netOf(p: Detour): Net {
  let n = nets.get(p);
  if (!n) {
    n = { E: p.edge.length, edge: p.edge, around: p.around, stubs: () => 0, locked: () => false, blocked: (i) => !!p.clues[i] };
    nets.set(p, n);
  }
  return n;
}

function Rules() {
  // "R" a signpost: 1 house to its right ("S" once it sees it, "O" when it sees too many). "#" a house, "+" a dot.
  const draw = (ch: string, s: number, i: number) => {
    const u = s / 54;
    if (ch === '#') return <House X={s / 2} Y={s / 2} u={u} k={i} />;
    if (ch === 'R' || ch === 'S' || ch === 'O') return <Clue cx={s / 2} cy={s / 2} s={s} dir={1} n={1} faded={ch === 'S'} over={ch === 'O'} />;
    if (ch === '+') return <circle cx={s / 2} cy={s / 2} r={Math.max(2, s * 0.07)} fill="var(--de-dot)" />;
    return null;
  };
  const fill = () => 'var(--de-cell)';
  const loop: [number, number][] = [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [2, 2], [2, 1], [2, 0], [1, 0], [1, 1], [0, 1]];
  const road = (cells: [number, number][], s: number) => (
    <g>
      <path d={through(cells, s)} fill="none" stroke="var(--de-kerb)" strokeWidth={s * 0.54} strokeLinecap="round" strokeLinejoin="round" />
      <path d={through(cells, s)} fill="none" stroke="var(--de-road)" strokeWidth={s * 0.44} strokeLinecap="round" strokeLinejoin="round" />
      <path d={through(cells, s)} fill="none" stroke="var(--de-paint)" strokeOpacity={0.85} strokeWidth={Math.max(1.2, s * 0.035)} strokeDasharray={`${s * 0.14} ${s * 0.11}`} />
    </g>
  );
  const sc = (g: string, m?: string) => <Scene draw={draw} fill={fill} cell={30} frames={[{ g, m }]} />;
  const G = 'S..#/..../....';
  return (
    <HowTo
      goal="Lay one road that loops back to where it started, running past houses so that every signpost sees the right number of them."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={40} frames={['R.../..../....', G, G, G, G, G, G]} over={(k, s) => (k > 0 ? road(loop.slice(0, Math.min(loop.length, 2 * k)), s) : null)} />, text: 'The road is one closed loop, running from cell centre to cell centre, across or down. It passes through every cell that isn’t a house or a signpost.' },
        { show: <Scene draw={draw} fill={fill} cell={40} frames={['R...', 'S..#']} />, text: 'A signpost counts the houses in its arrow’s direction, all the way to the edge.' },
        { show: <Pair good={sc('#.#/...')} bad={sc('##./...', 'rr./...')} />, text: 'Houses never touch side by side. Corners are fine.' },
      ]}
      controls={[['drag', 'Draw the road, cell to cell. Go back to undo.'], ['tap', 'A doorway between cells: run the road through it, or take it away. The middle of a cell: a house, then the road, then clear (or take its road away).'], ['hold', 'A doorway: close it with a hedge. The middle of a cell: a house.']]}
      notes={['A signpost turns green once it sees exactly enough houses, and red if it sees too many.', 'When the loop closes, any cell it skips turns red: it needs the road or a house.', 'The road never branches, and a stretch not joined to the rest is paler.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This loop-and-shading puzzle comes from Japanese puzzle magazines of the 1990s. It mixes two classic ideas: shading cells by counting, and drawing a loop through everything that's left.</p>
      <p>Cells in a corner or between shaded cells have few ways in and out. A cell with only one open side can't be on the loop, so it must be shaded, and its neighbours are then on the loop.</p>
    </>
  );
}

function Art() {
  // A solved 6×6 board from the pack.
  const s = 40, N = 6, ox = (366 - N * s) / 2, oy = 10;
  const p = load({ size: N, shaded: 0, clues: Array.from({ length: N * N }, () => null) });
  const cl: Record<number, [number, number]> = { 1: [2, 2], 10: [3, 1], 14: [1, 1], 15: [1, 1], 19: [2, 1], 29: [2, 1], 30: [1, 2] };
  const sh = new Set([0, 9, 13, 16, 20, 31, 35]);
  const on = [2, 3, 4, 5, 6, 18, 19, 20, 21, 23, 27, 28, 32, 35, 36, 41, 42, 47, 48, 51, 56, 58];
  const c = (i: number) => [ox + (i % N) * s + s / 2, oy + Math.floor(i / N) * s + s / 2];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--detour-sky)" />
      {Array.from({ length: N * N }, (_, i) => (
        <rect key={i} x={ox + (i % N) * s + 1.5} y={oy + Math.floor(i / N) * s + 1.5} width={s - 3} height={s - 3} rx="7" fill={cl[i] ? 'var(--de-clue)' : sh.has(i) ? 'var(--de-shade)' : 'var(--de-tile)'} />
      ))}
      {on.map((k) => { const [a, b] = p.edge[k], [x1, y1] = c(a), [x2, y2] = c(b); return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--detour)" strokeWidth="6.5" strokeLinecap="round" />; })}
      {Object.entries(cl).map(([i, [d, n]]) => { const [x, y] = c(+i); return <Clue key={i} cx={x} cy={y} s={s} dir={d} n={n} faded={false} over={false} />; })}
    </svg>
  );
}

export const detour: PuzzleDef<DetourData, Detour> = {
  id: 'detour',
  name: 'Detour',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  empty: (p) => ({ v: new Uint8Array(p.edge.length + p.size * p.size) }),
  wrong: (p, st, sol) => {
    const E = p.edge.length, w: number[] = [];
    st.v.forEach((x, k) => {
      if (k < E) { if ((x === TRACK && !sol[k]) || (x === WALL && sol[k])) w.push(k); }
      else if (x === SHADE && sol[k] !== SHADE && !p.around[k - E].some((e) => st.v[e] === TRACK)) w.push(k);
      else if (x === DOT && sol[k] === SHADE) w.push(k);
    });
    return w;
  },
  solved: (p, st, sol) => p.edge.every((_, k) => (st.v[k] === TRACK) === !!sol[k]),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--detour)', tint: 'var(--detour-tint)', ink: 'var(--detour-ink)', sky: 'var(--detour-sky)', fade: 'var(--detour-fade)' },
  kicker: 'Japanese puzzle magazines · 1990s',
  intro: 'Shade some cells and draw one loop through all the rest. Arrow clues count the shaded cells in their direction.',
};
