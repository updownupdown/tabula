import { useMemo, useRef } from 'react';
import { haptic } from '../../app/sound';
import { BoardProps, cloneSt, PuzzleDef, holdMs } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std, Walls } from '../../app/HowTo';
import { deductions, load, Rooms, RoomsData, SHADED, TECHNIQUES, WHITE } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<RoomsData>('rooms', () => import('../../packs/rooms.json'));

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Rooms>) {
  const R = p.rows, C = p.cols;
  const pad = 8;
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

  const els: React.ReactNode[] = [], props: React.ReactNode[] = [], lines: React.ReactNode[] = [], nums: React.ReactNode[] = [];
  const u = cell / 54, wt = Math.max(3, cell * 0.09);
  let nPl = 0;
  const KINDS = ['wood', 'tile', 'wood', 'carpet', 'tile', 'wood', 'carpet', 'tile'];
  for (let i = 0; i < R * C; i++) {
    const c = i % C, r = Math.floor(i / C);
    const x = pad + c * cell, y = pad + r * cell, cx = x + cell / 2, cy = y + cell / 2;
    const v = st.v[i], k = p.room[i];
    const wrong = marks.wrong.has(i);
    // Each room has its own floor: boards, tiles or carpet.
    const kind = KINDS[k % 8];
    els.push(<rect key={`b${i}`} x={x - 0.5} y={y - 0.5} width={cell + 1} height={cell + 1} fill={`var(--rm-f${k % 8})`} />);
    if (kind === 'wood') for (let q = 1; q < 5; q++) els.push(<path key={`w${i}-${q}`} d={`M${x} ${y + (q * cell) / 5}H${x + cell}`} stroke="var(--rm-pattern)" strokeWidth={1} />);
    if (kind === 'tile') els.push(<path key={`t${i}`} d={`M${x + cell / 2} ${y}V${y + cell}M${x} ${y + cell / 2}H${x + cell}`} stroke="var(--rm-pattern)" strokeWidth={1} />);
    if (wrong) els.push(<rect key={`x${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="var(--error)" fillOpacity={0.25} stroke="var(--error)" strokeWidth={2} />);
    if (v === SHADED) {
      const kindP = nPl++ % 4, g1 = 'var(--rm-leaf)', g2 = 'var(--rm-leaf2)', Y = cy - 2 * u;
      const pl: React.ReactNode[] = [<ellipse key="sh" cx={cx} cy={Y + 21 * u} rx={12 * u} ry={2.5 * u} fill="#000" opacity={0.15} />];
      if (kindP === 0) pl.push(<circle key="a" cx={cx} cy={Y - 6 * u} r={12 * u} fill={g1} />, <circle key="b" cx={cx - 6 * u} cy={Y - 2 * u} r={7 * u} fill={g2} />, <circle key="c" cx={cx + 6 * u} cy={Y - 9 * u} r={7 * u} fill={g2} />);
      else if (kindP === 1) ([[-6, 20, g1], [0, 26, g2], [6, 18, g1], [-2, 16, g2]] as [number, number, string][]).forEach(([dx, h, col], q) => pl.push(<path key={q} d={`M${cx + (dx - 3) * u} ${Y + 5 * u}Q${cx + dx * u} ${Y + (5 - h) * u} ${cx + (dx + 1) * u} ${Y + (5 - h) * u}Q${cx + (dx + 3) * u} ${Y + (5 - h / 2) * u} ${cx + (dx + 3) * u} ${Y + 5 * u}Z`} fill={col} />));
      else if (kindP === 2) pl.push(<rect key="a" x={cx - 5 * u} y={Y - 18 * u} width={10 * u} height={25 * u} rx={5 * u} fill={g1} />,
        <path key="b" d={`M${cx - 5 * u} ${Y - 4 * u}h${-5 * u}a${3 * u} ${3 * u} 0 0 1 ${-3 * u} ${-3 * u}v${-6 * u}M${cx + 5 * u} ${Y - 8 * u}h${4 * u}a${3 * u} ${3 * u} 0 0 0 ${3 * u} ${-3 * u}v${-5 * u}`} stroke={g1} strokeWidth={5 * u} fill="none" strokeLinecap="round" />,
        <line key="c" x1={cx} y1={Y - 15 * u} x2={cx} y2={Y + 4 * u} stroke={g2} strokeWidth={1.4 * u} />);
      else [-50, 0, 50].forEach((a, q) => pl.push(<g key={q} transform={`rotate(${a} ${cx} ${Y + 4 * u})`}><ellipse cx={cx} cy={Y - 9 * u} rx={7 * u} ry={11 * u} fill={q === 1 ? g2 : g1} /><path d={`M${cx} ${Y - 19 * u}V${Y + 2 * u}`} stroke="rgba(0,0,0,.2)" strokeWidth={1} /></g>));
      pl.push(<path key="pot" d={`M${cx - 9 * u} ${Y + 6 * u}L${cx + 9 * u} ${Y + 6 * u}L${cx + 7 * u} ${Y + 20 * u}L${cx - 7 * u} ${Y + 20 * u}Z`} fill="var(--rm-pot)" />,
        <rect key="rim" x={cx - 10.5 * u} y={Y + 4 * u} width={21 * u} height={4 * u} rx={1.5 * u} fill="color-mix(in srgb, var(--rm-pot) 85%, #000)" />);
      props.push(<g key={`s${i}`} className="shade-in">{pl}</g>);
    }
    if (v === WHITE) props.push(<g key={`k${i}`} className="th-pop th-piece"><circle cx={cx} cy={cy} r={8 * u} fill="var(--rm-mat)" opacity={0.9} /><circle cx={cx} cy={cy} r={5 * u} fill="none" stroke="var(--rm-mat-ring)" strokeWidth={1.3} /></g>);
    if (marks.focus.has(i) && !marks.hl.has(i)) props.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={6} fill="var(--accent)" fillOpacity={0.14} />);
    if (marks.hl.has(i)) props.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={6} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    // Beams between rooms. Square ends reach just to the middle of the beam they meet, never past it.
    if (c + 1 < C) {
      if (p.room[i] !== p.room[i + 1]) lines.push(<path key={`v${i}`} d={`M${x + cell} ${y}V${y + cell}`} stroke="var(--rm-beam)" strokeWidth={wt} strokeLinecap="square" />);
      else els.push(<path key={`sv${i}`} d={`M${x + cell} ${y}V${y + cell}`} stroke="var(--rm-seam)" strokeWidth={1} />);
    }
    if (r + 1 < R) {
      if (p.room[i] !== p.room[i + C]) lines.push(<path key={`h${i}`} d={`M${x} ${y + cell}H${x + cell}`} stroke="var(--rm-beam)" strokeWidth={wt} strokeLinecap="square" />);
      else els.push(<path key={`sh${i}`} d={`M${x} ${y + cell}H${x + cell}`} stroke="var(--rm-seam)" strokeWidth={1} />);
    }
    // Each room's number sits in its top-left corner.
    if (p.cells[k][0] === i && p.clues[k] >= 0) {
      const have = p.cells[k].filter((j) => st.v[j] === SHADED).length, done = !over[k] && have === p.clues[k];
      nums.push(<text key={`n${i}`} x={x + cell * 0.24} y={y + cell * 0.27} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.42} fontWeight={700}
        fill={over[k] ? 'var(--rm-over)' : 'var(--rm-ink2)'} opacity={done ? 0.4 : 1} stroke={`var(--rm-f${k % 8})`} strokeWidth={3} paintOrder="stroke" strokeLinejoin="round"
        className="num" pointerEvents="none" style={{ transition: 'opacity 250ms ease' }}>{p.clues[k]}</text>);
    }
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--rm-beam)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerUp={up}
        onPointerCancel={() => { if (g.current) clearTimeout(g.current.timer); g.current = null; }} role="group" aria-label={`${R} by ${C} rooms puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={H} rx={cell * 0.2} fill="var(--rm-beam)" />
        <defs><clipPath id="rm-clip"><rect x={pad} y={pad} width={C * cell} height={R * cell} rx={cell * 0.06} /></clipPath></defs>
        <g clipPath="url(#rm-clip)">{els}{props}{lines}{nums}</g>
      </svg>
    </div>
  );
}

function Rules() {
  const { draw, fill } = std({ shade: 'var(--rm-shade)' });
  const walls = (map: string) => (_: number, s: number) => <Walls map={map} s={s} color="var(--rm-wall)" />;
  const sc = (g: string, map: string, m?: string, cell = 30) => <Scene draw={draw} fill={fill} cell={cell} over={walls(map)} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Place potted plants so every room has its number, no plants touch, and the open floor stays in one piece."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={36} over={walls('aab/aab/ccc')} frames={['2../.../...', '2#./.../...', '2#./#../...']} />, text: 'Place potted plants in some cells. A number in a room says how many plants it holds.' },
        { show: <Pair good={sc('#.#/.#.', 'aaa/aaa')} bad={sc('##./...', 'aaa/aaa', 'rr./...')} />, text: 'Plants never touch side by side. Corners are fine.' },
        { show: <Pair good={sc('#../..#', 'aaa/aaa')} bad={sc('.#./#..', 'aaa/aaa', 'r../...')} />, text: 'All the open floor stays joined in one piece.' },
        { show: <Pair good={sc('..#.', 'abbc')} bad={sc('....', 'abbc', 'rrrr')} />, text: 'A straight run of open floor never crosses two walls.' },
      ]}
      controls={[['tap', 'A plant, then a mat (open floor), then clear'], ['hold', 'A mat straight away']]}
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
  count: (p, st) => { const ks = p.clues.map((k, g) => [k, g]).filter(([k]) => k > 0); return `${ks.filter(([k, g]) => p.cells[g].filter((i) => st.v[i] === SHADED).length === k).length} of ${ks.length} numbered rooms done`; },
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
  howTo: 'Tap to shade, again to dot as white. Hold to dot straight away.',
};
