import { useId, useMemo, useRef } from 'react';
import { haptic } from '../../app/sound';
import { BoardProps, cloneSt, PuzzleDef, holdMs } from '../kit';
import { cutOff } from '../joined';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std, Walls } from '../../app/HowTo';
import { deductions, load, Rooms, RoomsData, SHADED, TECHNIQUES, WHITE } from './engine';
import { useBig } from '../../app/layout';
import { outline, regionColours } from '../shapes';
import { HintRing } from '../theme';

const pack = lazyPack<RoomsData>('rooms', () => import('../../packs/rooms.json'));

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Rooms>) {
  const R = p.rows, C = p.cols;
  const pad = 6;
  const id = useId().replace(/:/g, '');
  const cell = Math.min(54 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ i: number; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
  // A room's number turns red once it has more shaded cells than it says.
  const over = useMemo(() => p.cells.map((cs, k) => p.clues[k] >= 0 && cs.filter((x) => st.v[x] === SHADED).length > p.clues[k]), [p, st]);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= C || rr >= R ? -1 : rr * C + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    const cur = { i, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    // Holding marks a cell as white (or clears that mark).
    cur.timer = setTimeout(() => {
      if (g.current !== cur) return;
      cur.long = true;
      const next = cloneSt(st);
      next.v[i] = st.v[i] === WHITE ? 0 : WHITE;
      haptic(15);
      commit(next, 'soft');
    }, holdMs(420));
    g.current = cur;
  };
  const up = (e: React.PointerEvent) => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long || cellAt(e) !== cur.i) return;
    const next = cloneSt(st);
    next.v[cur.i] = st.v[cur.i] === 0 ? SHADED : st.v[cur.i] === SHADED ? WHITE : 0;
    commit(next, next.v[cur.i] === SHADED ? 'place' : 'soft');
  };

  const els: React.ReactNode[] = [], props: React.ReactNode[] = [], nums: React.ReactNode[] = [];
  const u = cell / 49, wt = Math.max(2.6, cell * 0.085), all = Array.from({ length: R * C }, (_, i) => i);
  const at = (i: number) => ({ x: pad + (i % C) * cell, y: pad + Math.floor(i / C) * cell });
  // Each room has a floor of its own: boards, tiles, carpet or terracotta, never the same as next door.
  const floor = useMemo(() => regionColours(p.room, C, p.cells.length), [p, C]);
  p.cells.forEach((cs, k) => {
    const a = at(Math.min(...cs)), b = at(Math.max(...cs));
    const x0 = Math.min(...cs.map((i) => at(i).x)), y0 = a.y, w = Math.max(...cs.map((i) => at(i).x)) + cell - x0, h = b.y + cell - y0;
    const kind = floor[k], d = outline(cs, C, cell, pad, pad, 0, 0), step = kind === 1 ? cell / 4 : cell / 6;
    let l = '';
    if (kind === 1) for (let q = step; q < Math.max(w, h); q += step) l += `M${x0 + q} ${y0}v${h}M${x0} ${y0 + q}h${w}`;
    if (kind === 0 || kind === 3) for (let r = 0; r * step < h; r++) {
      l += `M${x0} ${y0 + r * step}h${w}`;
      for (let q = (r % 3) * 13 * u; q < w; q += 40 * u) l += `M${x0 + q} ${y0 + r * step}v${step}`;
    }
    els.push(
      <g key={`f${k}`}>
        <clipPath id={`${id}r${k}`}><path d={d} /></clipPath>
        <path d={d} fill={`var(--rm-f${kind})`} />
        {kind === 2 ? <path d={outline(cs, C, cell, pad, pad, cell * 0.11, 3)} fill="none" stroke="var(--rm-l2)" strokeWidth={1.6} /> : <path d={l} clipPath={`url(#${id}r${k})`} stroke={`var(--rm-l${kind})`} strokeWidth={1} />}
      </g>,
    );
  });
  let walls = '';
  for (const i of all) {
    const c = i % C, r = Math.floor(i / C), { x, y } = at(i), cx = x + cell / 2, cy = y + cell / 2;
    const v = st.v[i], k = p.room[i], numbered = p.cells[k][0] === i && p.clues[k] >= 0;
    if (c + 1 < C && k !== p.room[i + 1]) walls += `M${x + cell} ${y}v${cell}`;
    if (r + 1 < R && k !== p.room[i + C]) walls += `M${x} ${y + cell}h${cell}`;
    if (marks.wrong.has(i)) els.push(<rect key={`x${i}`} x={x + 4} y={y + 4} width={cell - 8} height={cell - 8} rx={cell * 0.14} fill="var(--error)" fillOpacity={0.3} stroke="var(--error)" strokeWidth={2.4} />);
    // The look comes from the cell's own spot, so it never changes when another plant does.
    // Diagonal neighbours (the closest plants can be) always get different kinds.
    if (v === SHADED) {
      // A plant sharing its cell with the room's number stands a little aside, so the number stays clear.
      const aside = numbered ? 6 * u : 0;
      props.push(<g key={`s${i}`} className="shade-in"><Plant x={cx + aside} y={cy + aside} k={u * (numbered ? 0.78 : 1)} kind={(r + 2 * c) % 4} turn={(i * 37) % 60} /></g>);
    }
    if (v === WHITE) props.push(<circle key={`k${i}`} className="mark-in" cx={cx} cy={cy} r={4.8 * u} fill="var(--rm-mat)" stroke="var(--rm-mat-ring)" strokeWidth={1.6} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) props.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={6} fill="var(--accent)" fillOpacity={0.24} />);
    if (marks.hl.has(i)) props.push(<HintRing key={`h${i}`} x={x} y={y} s={cell} />);
    // Each room's number sits in its top-left corner.
    if (numbered) {
      const cs = p.cells[k], done = cs.every((j) => st.v[j]) && cs.filter((j) => st.v[j] === SHADED).length === p.clues[k];
      nums.push(<text key={`n${i}`} x={x + cell * 0.25} y={y + cell * 0.31} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.44} fontWeight={800}
        fill={over[k] ? 'var(--rm-over)' : 'var(--rm-ink2)'} opacity={done ? 0.45 : 1} stroke="var(--rm-halo)" strokeWidth={4 * u} paintOrder="stroke" strokeLinejoin="round"
        className="num" pointerEvents="none" style={{ transition: 'opacity 250ms ease' }}>{p.clues[k]}</text>);
    }
  }

  // Open cells walled off from the rest break the "joins up" rule, so they show red as soon as they are cut off.
  for (const i of cutOff(R, C, (i) => st.v[i] === 1, (i) => st.v[i] === 2)) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    props.push(<rect key={`cut${i}`} className="th-pop th-piece" pointerEvents="none" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--error)" fillOpacity={0.18} stroke="var(--error)" strokeWidth={2.5} />);
  }
  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--rm-beam)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerUp={up}
        onPointerCancel={() => { if (g.current) clearTimeout(g.current.timer); g.current = null; }} role="group" aria-label={`${R} by ${C} rooms puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={H} rx={cell * 0.14} fill="var(--rm-beam)" />
        <defs><clipPath id={`${id}clip`}><rect x={pad} y={pad} width={C * cell} height={R * cell} rx={cell * 0.06} /></clipPath></defs>
        <g clipPath={`url(#${id}clip)`}>
          {els}
          <path d={walls} transform={`translate(${1.5 * u} ${3 * u})`} stroke="var(--rm-shadow)" strokeWidth={wt} pointerEvents="none" />
          {props}
          <path d={walls} stroke="var(--rm-beam)" strokeWidth={wt} strokeLinecap="square" pointerEvents="none" />
          {nums}
        </g>
      </svg>
    </div>
  );
}

/** The four plants: how many leaves, how long, how wide. */
const LEAVES = [[7, 19, 6], [9, 18, 3.4], [6, 20, 7.5], [8, 17, 4.6]];

/** A potted plant seen from above, about 40 across at k = 1. */
function Plant({ x, y, k, kind, turn }: { x: number; y: number; k: number; kind: number; turn: number }) {
  const [n, len, w] = LEAVES[kind], a = `var(--rm-g${kind * 2})`, b = `var(--rm-g${kind * 2 + 1})`;
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <circle cx={1.5} cy={3} r={15} fill="var(--rm-plant-shadow)" />
      <circle r={12} fill="var(--rm-pot)" />
      <circle r={9.4} fill="var(--rm-soil)" />
      {Array.from({ length: n }, (_, j) => (
        <g key={j} transform={`rotate(${((j / n) * 360 + turn).toFixed(1)})`}>
          <path d={`M0 0Q${w} ${-len * 0.55} 0 ${-len}Q${-w} ${-len * 0.55} 0 0Z`} fill={j % 2 ? b : a} />
          <path d={`M0 -3V${5 - len}`} stroke={j % 2 ? a : b} strokeWidth={0.9} strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
}

function Rules() {
  const { draw, fill } = std({ shade: 'var(--rm-g1)' });
  const walls = (map: string) => (_: number, s: number) => <Walls map={map} s={s} color="var(--rm-wall)" />;
  const sc = (g: string, map: string, m?: string, cell = 30) => <Scene draw={draw} fill={fill} cell={cell} over={walls(map)} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Place potted plants so every room has its number, no plants touch, the open floor stays in one piece and no straight run of floor crosses two walls."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={36} over={walls('aab/aab/ccc')} frames={['2../.../...', '2#./.../...', '2#./#../...']} />, text: 'Place potted plants in some cells. A number in a room says how many plants it holds.' },
        { show: <Pair good={sc('#.#/.#.', 'aaa/aaa')} bad={sc('##./...', 'aaa/aaa', 'rr./...')} />, text: 'Plants never touch side by side. Corners are fine.' },
        { show: <Pair good={sc('#../..#', 'aaa/aaa')} bad={sc('.#./#..', 'aaa/aaa', 'r../...')} />, text: 'All the open floor stays joined in one piece.' },
        { show: <Pair good={sc('..#.', 'abbc')} bad={sc('....', 'abbc', 'rrrr')} />, text: 'A straight run of open floor never passes through three rooms: it can cross one wall, never two.' },
      ]}
      controls={[['tap', 'A plant, then a white dot (open floor), then clear'], ['hold', 'A white dot straight away']]}
      notes={['A room’s number fades once the room is finished, and turns red if it holds too many plants.', 'Open floor walled off from the rest shows red.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This shading puzzle was first published in Japan in the early 1990s, under a name that simply means “room division”.</p>
      <p>Its two-wall rule is what makes it unusual: long white corridors are forbidden, so shaded cells are forced in where three rooms line up, often far from any number.</p>
    </>
  );
}

function Art() {
  const s = 40, ox = 43, oy = 14;
  // A 7×6 scene: rooms as rectangles, a few shaded cells and numbers.
  const rects: [number, number, number, number][] = [[0, 0, 2, 3], [0, 3, 2, 2], [0, 5, 3, 2], [2, 0, 2, 2], [2, 2, 2, 3], [3, 5, 3, 2], [4, 0, 2, 3], [4, 3, 2, 2]];
  const shaded = ['0,1', '1,4', '2,6', '3,2', '5,0', '5,3', '4,6', '3,4'];
  const nums: [number, number, number][] = [[0, 0, 1], [0, 3, 1], [2, 2, 2], [4, 0, 1]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--rm-sky)" />
      {rects.map(([r, c, h, w], k) => (
        <rect key={k} x={ox + c * s + 3} y={oy + r * s + 3} width={w * s - 6} height={h * s - 6} rx="10" fill="var(--rm-tile)" stroke="var(--rm-wall)" strokeWidth="2.4" />
      ))}
      {shaded.map((key) => { const [r, c] = key.split(',').map(Number); return <rect key={key} x={ox + c * s + 8} y={oy + r * s + 8} width={s - 16} height={s - 16} rx="6" fill="var(--rm-shade)" />; })}
      {nums.map(([r, c, n]) => <text key={`${r},${c}`} x={ox + c * s + 13} y={oy + r * s + 16} textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="700" fill="var(--rooms-ink)" style={{ fontFamily: 'var(--font)' }}>{n}</text>)}
    </svg>
  );
}

export const rooms: PuzzleDef<RoomsData, Rooms> = {
  id: 'rooms',
  name: 'Rooms',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x === SHADED && sol[i] !== SHADED) || (x === WHITE && sol[i] === SHADED)) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === SHADED) === (sol[i] === SHADED)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === SHADED ? SHADED : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 6,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--rooms)', tint: 'var(--rooms-tint)', ink: 'var(--rooms-ink)', sky: 'var(--rm-sky)', fade: 'var(--rooms-fade)' },
  kicker: 'Japan · 1990s',
  intro: 'Shade cells room by room. No white line may run through three rooms.',
};
