import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, through } from '../../app/HowTo';
import { deductions, Detour, DetourData, DOT, load, seen, SHADE, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<DetourData>('detour', () => import('../../packs/detour.json'));

function edgeOf(p: Detour, a: number, b: number) {
  return p.around[a].find((k) => p.edge[k][0] === b || p.edge[k][1] === b) ?? -1;
}

/** Draw loop from a to b; a cell that already has two ends gives up its older one. */
function step(p: Detour, v: Uint8Array, a: number, b: number, keep: number) {
  const k = edgeOf(p, a, b);
  if (k < 0 || v[k] || p.clues[a] || p.clues[b]) return;
  v[k] = 1;
  const E = p.edge.length;
  if (v[E + a] === SHADE) v[E + a] = 0;
  if (v[E + b] === SHADE) v[E + b] = 0;
  for (const [cell, spare] of [[b, k], [a, keep]] as const) {
    let on = p.around[cell].filter((x) => v[x]).length;
    for (const x of p.around[cell]) {
      if (on <= 2) break;
      if (v[x] && x !== k && x !== spare) { v[x] = 0; on--; }
    }
  }
}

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

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Detour>) {
  const N = p.size, E = p.edge.length;
  const pad = 5;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / N);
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
    if (i < 0 || p.clues[i]) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    g.current = { trail: [i], next: cloneSt(st), moved: false };
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur) return;
    const i = cellAt(e);
    if (i < 0) return;
    let last = cur.trail[cur.trail.length - 1];
    for (let guard = 0; i !== last && guard < 2 * N; guard++) {
      const lr = Math.floor(last / N), lc = last % N, r = Math.floor(i / N), c = i % N;
      const b = r !== lr && Math.abs(r - lr) >= Math.abs(c - lc) ? last + Math.sign(r - lr) * N : last + Math.sign(c - lc);
      if (p.clues[b]) break;
      const prev = cur.trail[cur.trail.length - 2];
      const k = edgeOf(p, last, b);
      if (b === prev && k >= 0 && cur.next.v[k]) { cur.next.v[k] = 0; cur.trail.pop(); }
      else { step(p, cur.next.v, last, b, prev !== undefined ? edgeOf(p, prev, last) : -1); cur.trail.push(b); }
      cur.moved = true;
      last = cur.trail[cur.trail.length - 1];
    }
    preview(cloneSt(cur.next));
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    if (cur.moved) return commit(cur.next, 'place');
    // A tap clears the loop through a cell, or cycles shaded → dot → blank.
    const i = cur.trail[0];
    const mine = p.around[i].filter((k) => st.v[k]);
    if (mine.length) { for (const k of mine) cur.next.v[k] = 0; return commit(cur.next, 'soft'); }
    const x = st.v[E + i];
    cur.next.v[E + i] = cyc3(x, SHADE, DOT); // a right-click dots straight away
    commit(cur.next, x === 0 ? 'place' : 'soft');
  };

  const centre = (i: number) => ({ x: pad + (i % N) * cell + cell / 2, y: pad + Math.floor(i / N) * cell + cell / 2 });
  const tiles: ReactElement[] = [], banks: ReactElement[] = [], lines: ReactElement[] = [], houses: ReactElement[] = [], over: ReactElement[] = [], clues: ReactElement[] = [];
  const u = cell / 54;
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell, c = centre(i);
    const v = st.v[E + i], cl = p.clues[i], wrong = marks.wrong.has(E + i);
    const hasLine = p.around[i].some((k) => st.v[k]);
    const shaded = v === SHADE && !hasLine && !cl;
    tiles.push(<rect key={`b${i}`} x={x + 1} y={y + 1} width={cell - 2} height={cell - 2} rx={cell * 0.08} fill={wrong ? 'color-mix(in srgb, var(--error) 30%, var(--de-cell))' : 'var(--de-cell)'} />);
    if (shaded) {
      // A cottage stands where the stream can't go.
      houses.push(<g key={`s${i}`} className="shade-in"><House X={c.x} Y={c.y} u={u} k={Math.floor(i / N) + (i % N) * 3} /></g>);
    }
    if (cl) {
      const k = seen(p, st.v, i);
      clues.push(<Clue key={`c${i}`} cx={c.x} cy={c.y} s={cell} dir={cl[0]} n={cl[1]} faded={k === cl[1]} over={k > cl[1]} />);
    } else if (v === DOT && !hasLine) {
      tiles.push(<circle key={`d${i}`} cx={c.x} cy={c.y} r={Math.max(2, cell * 0.07)} fill={wrong ? 'var(--error)' : 'var(--de-dot)'} />);
    }
    if (marks.hl.has(E + i)) over.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    else if (marks.focus.has(E + i)) over.push(<rect key={`f${i}`} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="4 4" />);
  }
  p.edge.forEach(([a, b], k) => {
    const A = centre(a), B = centre(b);
    // The stream: a grassy bank under running water.
    if (st.v[k]) {
      banks.push(<line key={`k${k}`} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--de-bank)" strokeWidth={cell * 0.56} strokeLinecap="round" />);
      lines.push(<line key={`l${k}`} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={marks.wrong.has(k) ? 'var(--error)' : 'var(--de-water)'} strokeWidth={cell * 0.41} strokeLinecap="round" />);
    }
    if (marks.hl.has(k)) over.push(<line key={`h${k}`} className="hl" x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--accent)" strokeWidth={cell * 0.14} strokeLinecap="round" strokeDasharray={`${cell * 0.1} ${cell * 0.16}`} />);
  });

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--de-grass)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} detour puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={W} rx={cell * 0.24} fill="var(--de-grass)" />
        {tiles}{banks}{lines}{houses}<g pointerEvents="none">{over}{clues}</g>
      </svg>
    </div>
  );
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
  const stream = (cells: [number, number][], s: number) => (
    <g>
      <path d={through(cells, s)} fill="none" stroke="var(--de-bank)" strokeWidth={s * 0.56} strokeLinecap="round" strokeLinejoin="round" />
      <path d={through(cells, s)} fill="none" stroke="var(--de-water)" strokeWidth={s * 0.41} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
  const sc = (g: string, m?: string) => <Scene draw={draw} fill={fill} cell={30} frames={[{ g, m }]} />;
  const G = 'S..#/..../....';
  return (
    <HowTo
      goal="Lay one stream that loops back to where it started, flowing past houses so that every signpost sees the right number of them."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={40} frames={['R.../..../....', G, G, G, G, G, G]} over={(k, s) => (k > 0 ? stream(loop.slice(0, Math.min(loop.length, 2 * k)), s) : null)} />, text: 'The stream is one closed loop, running from cell centre to cell centre, across or down. It flows through every cell that isn’t a house or a signpost.' },
        { show: <Scene draw={draw} fill={fill} cell={40} frames={['R...', 'S..#']} />, text: 'A signpost counts the houses in its arrow’s direction, all the way to the edge.' },
        { show: <Pair good={sc('#.#/...')} bad={sc('##./...', 'rr./...')} />, text: 'Houses never touch side by side. Corners are fine.' },
      ]}
      controls={[['drag', 'Draw the stream. Go back to rub it out.'], ['tap', 'A house, then a dot (the stream goes here), then clear']]}
      notes={['A signpost turns green once it sees exactly enough houses, and red if it sees too many.']}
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
  count: (p, st) => {
    const on = new Set<number>();
    p.edge.forEach(([a, b], k) => { if (st.v[k]) { on.add(a); on.add(b); } });
    return `${on.size} of ${p.size * p.size - p.shaded - p.sight.size} loop cells`;
  },
  empty: (p) => ({ v: new Uint8Array(p.edge.length + p.size * p.size) }),
  wrong: (p, st, sol) => {
    const E = p.edge.length, w: number[] = [];
    st.v.forEach((x, k) => {
      if (k < E) { if (x && !sol[k]) w.push(k); }
      else if (x === SHADE && sol[k] !== SHADE && !p.around[k - E].some((e) => st.v[e])) w.push(k);
      else if (x === DOT && sol[k] === SHADE) w.push(k);
    });
    return w;
  },
  solved: (p, st, sol) => p.edge.every((_, k) => !!st.v[k] === !!sol[k]),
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
  howTo: 'Drag to draw the loop. Tap to shade, again for a dot.',
};
