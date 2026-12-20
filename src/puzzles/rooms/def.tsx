import { useId, useMemo, useRef } from 'react';
import { haptic } from '../../app/sound';
import { BoardProps, cloneSt, PuzzleDef, holdMs } from '../kit';
import { cutOff } from '../joined';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std, Walls } from '../../app/HowTo';
import { deductions, load, Rooms, RoomsData, SHADED, TECHNIQUES, WHITE } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<RoomsData>('rooms', () => import('../../packs/rooms.json'));

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Rooms>) {
  const R = p.rows, C = p.cols;
  const pad = 5;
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

  const els: React.ReactNode[] = [], props: React.ReactNode[] = [], lines: React.ReactNode[] = [], nums: React.ReactNode[] = [];
  const u = cell / 54, wt = Math.max(2, cell * 0.05);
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
      // The look comes from the cell's own spot, so it never changes when another plant does.
      // Diagonal neighbours (the closest plants can be) always get different kinds.
      const kindP = (r + 2 * c) % 4, flip = (Math.imul(i + 7, 0x9e3779b1) >>> 15) & 1;
      props.push(<g key={`s${i}`} className="shade-in"><g transform={`translate(${cx} ${cy}) scale(${flip ? -u : u} ${u})`}><Plant kind={kindP} id={id} /></g></g>);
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
        <defs><PlantDefs id={id} /><clipPath id="rm-clip"><rect x={pad} y={pad} width={C * cell} height={R * cell} rx={cell * 0.06} /></clipPath></defs>
        <g clipPath="url(#rm-clip)">{els}{props}{lines}{nums}</g>
      </svg>
    </div>
  );
}

/** Gradients shared by every plant on the board. */
function PlantDefs({ id }: { id: string }) {
  const st = (o: string, c: string) => <stop offset={o} style={{ stopColor: c }} />;
  return (
    <>
      <linearGradient id={`${id}lf`} x1="0" y1="0" x2="1" y2="1">{st('0', 'var(--rm-leaf-hi)')}{st('0.55', 'var(--rm-leaf)')}{st('1', 'var(--rm-leaf-dk)')}</linearGradient>
      <radialGradient id={`${id}bu`} cx="0.35" cy="0.3" r="0.75">{st('0', 'var(--rm-leaf-hi)')}{st('0.6', 'var(--rm-leaf)')}{st('1', 'var(--rm-leaf-dk)')}</radialGradient>
      <linearGradient id={`${id}cc`} x1="0" y1="0" x2="1" y2="0">{st('0', 'var(--rm-leaf-hi)')}{st('0.45', 'var(--rm-leaf2)')}{st('1', 'var(--rm-leaf-dk)')}</linearGradient>
      <linearGradient id={`${id}pt`} x1="0" y1="0" x2="1" y2="0">{st('0', 'var(--rm-pot-hi)')}{st('0.4', 'var(--rm-pot)')}{st('1', 'var(--rm-pot-dk)')}</linearGradient>
    </>
  );
}

const LEAF = 'M0 0C7 -3 8.5 -13 0 -19C-8.5 -13 -7 -3 0 0Z';

/** A potted plant drawn in a 54-unit cell, centred on 0,0. */
function Plant({ kind, id }: { kind: number; id: string }) {
  const lf = `url(#${id}lf)`, dk = 'var(--rm-leaf-dk)', vein = 'var(--rm-vein)';
  let fol: React.ReactNode;
  if (kind === 0) {
    // A round, leafy shrub.
    const balls: [number, number, number][] = [[-7, -5, 7.5], [7, -6, 7.5], [-4, -13, 8], [5, -15, 7.5], [0, -6, 8.5]];
    fol = (
      <>
        {balls.map(([x, y, r], q) => <circle key={q} cx={x} cy={y} r={r} fill={`url(#${id}bu)`} stroke={dk} strokeWidth={0.7} strokeOpacity={0.6} />)}
        {[[-8, -8], [3, -18], [-5, -16], [4, -9], [9, -9]].map(([x, y], q) => <ellipse key={`l${q}`} cx={x} cy={y} rx={1.8} ry={1} transform={`rotate(-30 ${x} ${y})`} fill="var(--rm-leaf-hi)" opacity={0.55} />)}
      </>
    );
  } else if (kind === 1) {
    // Snake plant: tall sword leaves with pale edges.
    const ls: [number, number, number, number][] = [[-4, -11, -20, 3.4], [4, 10, -19, 3.4], [-1, -4, -26, 3.8], [2, 4, -23, 3.6]];
    fol = ls.map(([bx, tx, ty, w], q) => {
      const my = ty * 0.45;
      const d = (k: number) => `M${bx - w * k} 3Q${bx - w * 1.3 * k + (tx - bx) * 0.3} ${my} ${tx} ${ty}Q${bx + w * 1.3 * k + (tx - bx) * 0.3} ${my} ${bx + w * k} 3Z`;
      return (
        <g key={q}>
          <path d={d(1)} fill="var(--rm-leaf-edge)" />
          <path d={d(0.62)} fill={lf} />
          {[0.3, 0.5, 0.7].map((t) => <path key={t} d={`M${bx + (tx - bx) * t * 0.6 - w * 0.5} ${3 + ty * t}l${w} -1.2`} stroke={dk} strokeWidth={0.8} opacity={0.35} />)}
        </g>
      );
    });
  } else if (kind === 2) {
    // A ribbed cactus with a small flower.
    const arm = `url(#${id}cc)`;
    fol = (
      <>
        <path d="M-5 -3H-9.5a3 3 0 0 1 -3 -3V-11" fill="none" stroke={`url(#${id}cc)`} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5 -8H9a3 3 0 0 0 3 -3V-15" fill="none" stroke={arm} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        <rect x={-6} y={-20} width={12} height={24} rx={6} fill={`url(#${id}cc)`} />
        {[-2.6, 0, 2.6].map((x) => <path key={x} d={`M${x} -17.5V2`} stroke={dk} strokeWidth={0.8} opacity={0.45} />)}
        {[[-4, -12], [3.8, -7], [-3.8, -3], [4, -15], [-13, -9], [11.5, -12]].map(([x, y], q) => <circle key={q} cx={x} cy={y} r={0.6} fill="var(--rm-spine)" />)}
        {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={0} cy={-22.3} rx={1.6} ry={2.6} fill="var(--rm-flower)" transform={`rotate(${a} 0 -20.5)`} />)}
        <circle cx={0} cy={-20.5} r={1.2} fill="#f6d66b" />
      </>
    );
  } else {
    // Broad leaves on stems, each with a midrib and veins.
    const ls: [number, number, number, number][] = [[-9, -7, -50, 0.85], [9, -8, 48, 0.85], [0, -11, 0, 1]];
    fol = (
      <>
        {ls.map(([x, y], q) => <path key={`s${q}`} d={`M0 3Q${x * 0.3} ${y * 0.5} ${x} ${y}`} fill="none" stroke={dk} strokeWidth={1.3} strokeLinecap="round" />)}
        {ls.map(([x, y, a, sc], q) => (
          <g key={q} transform={`translate(${x} ${y}) rotate(${a}) scale(${sc})`}>
            <path d={LEAF} fill={lf} stroke={dk} strokeWidth={0.6} strokeOpacity={0.5} />
            <path d="M0 -1V-17" stroke={vein} strokeWidth={0.9} strokeLinecap="round" />
            {[-5, -9, -13].map((vy) => <path key={vy} d={`M0 ${vy}l-4 -2.6M0 ${vy}l4 -2.6`} stroke={vein} strokeWidth={0.7} strokeLinecap="round" opacity={0.8} />)}
          </g>
        ))}
      </>
    );
  }
  return (
    <>
      <ellipse cx={0} cy={21.5} rx={12} ry={2.4} fill="#000" opacity={0.16} />
      <path d="M-9 5.5H9L7.3 19.6Q7.1 21 5.7 21H-5.7Q-7.1 21 -7.3 19.6Z" fill={`url(#${id}pt)`} />
      <path d="M-6 8.5L-5 18.5" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" opacity={0.18} />
      <rect x={-10.5} y={1.6} width={21} height={4.8} rx={1.6} fill={`url(#${id}pt)`} />
      <path d="M-9.2 2.6H9.2" stroke="#fff" strokeWidth={0.8} strokeLinecap="round" opacity={0.25} />
      <ellipse cx={0} cy={2.2} rx={8.6} ry={1.3} fill="var(--rm-soil)" />
      {fol}
    </>
  );
}

function Rules() {
  const { draw, fill } = std({ shade: 'var(--rm-shade)' });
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
      controls={[['tap', 'A plant, then a mat (open floor), then clear'], ['hold', 'A mat straight away']]}
      notes={['Open floor walled off from the rest shows red.']}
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
