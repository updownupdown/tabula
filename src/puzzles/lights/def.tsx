import { useId, useRef } from 'react';
import { BoardProps, PuzzleDef } from '../kit';
import { useMarkGesture } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { deductions, DOT, LAMP, Lights, LightsData, litMap, load, TECHNIQUES, WHITE } from './engine';
import { useBig } from '../../app/layout';
import { HintRing } from '../theme';
import { outline, scatter } from '../shapes';

const pack = lazyPack<LightsData>('lights', () => import('../../packs/lights.json'));

/** A lantern: a warm glass globe in a dark wooden frame. */
const Lantern = ({ x, y, s, wrong }: { x: number; y: number; s: number; wrong?: boolean }) => (
  <g pointerEvents="none">
    <circle cx={x} cy={y} r={s * 0.28} fill={wrong ? 'var(--error)' : 'var(--lights-lamp)'} />
    <circle cx={x} cy={y} r={s * 0.225} fill="var(--lights-glass)" />
    <circle cx={x} cy={y} r={s * 0.12} fill="var(--lights-bulb)" />
  </g>
);

/** A clump of leaves scattered over one hedge cell. */
function Leaves({ x, y, s, seed }: { x: number; y: number; s: number; seed: number }) {
  const r = scatter(seed * 97 + 41);
  return <>{Array.from({ length: 6 }, (_, k) => <circle key={k} cx={x + s * (0.15 + 0.7 * r())} cy={y + s * (0.15 + 0.7 * r())} r={s * 0.072} fill={k % 2 ? 'var(--lights-leaf)' : 'var(--lights-leaf-lo)'} />)}</>;
}

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<Lights>) {
  const { rows: R, cols: C } = p;
  const pad = 8;
  const cell = Math.min(52 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const id = useId().replace(/:/g, '');

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    if (c < 0 || rr < 0 || c >= C || rr >= R) return -1;
    const i = rr * C + c;
    return p.w[i] === WHITE ? i : -1;
  };
  const gesture = useMarkGesture({ st, commit, preview, readOnly, cellAt, editable: () => true, thing: LAMP, out: DOT });

  const lit = litMap(p, st.v);
  // Light spreads out from a lamp just switched on: newly lit cells fade up in order of distance.
  const prev = useRef<{ v: Uint8Array; lit: ArrayLike<number | boolean> } | null>(null);
  const spread = useRef<Map<number, number>>(new Map());
  const on = useRef<Set<number>>(new Set());
  if (!prev.current || prev.current.v !== st.v) {
    spread.current = new Map(); on.current = new Set();
    if (prev.current) {
      const was = prev.current;
      const newLamps: number[] = [];
      st.v.forEach((v, i) => { if (v === LAMP && was.v[i] !== LAMP) newLamps.push(i); });
      newLamps.forEach((i) => on.current.add(i));
      for (let i = 0; i < R * C; i++) {
        if (!lit[i] || was.lit[i] || p.w[i] !== WHITE) continue;
        const d = Math.min(...newLamps.map((k) => Math.abs((k % C) - (i % C)) + Math.abs(Math.floor(k / C) - Math.floor(i / C))), 6);
        spread.current.set(i, d * 45);
      }
    }
    prev.current = { v: st.v, lit };
  }
  const els = [], lamps = [], floor = [], pools = [], open: number[] = [];
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    const w = p.w[i];
    if (w !== WHITE) {
      els.push(<Leaves key={i} x={x} y={y} s={cell} seed={i + 1} />);
      if (w <= 4) {
        const lamps = p.adj[i].filter((j) => st.v[j] === LAMP).length;
        const col = lamps > w ? 'var(--lights-num-over)' : lamps === w ? 'var(--lights-num-done)' : 'var(--lights-num)';
        els.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.54} fontWeight={700} fill={col} className="num" style={{ transition: 'fill 260ms' }}>{w}</text>);
      }
      if (marks.focus.has(i) || marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.1} fill="none" stroke="var(--lights-num)" strokeOpacity={0.85} strokeWidth={2} strokeDasharray="4 4" />);
      continue;
    }
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    open.push(i);
    if (lit[i]) {
      const d = spread.current.get(i);
      floor.push(<rect key={`lit${i}-${d ?? ''}`} x={x - 0.3} y={y - 0.3} width={cell + 0.6} height={cell + 0.6} fill="var(--lights-lit)" className={d !== undefined ? 'lt-on' : undefined} style={d !== undefined ? { animationDelay: `${d}ms` } : undefined} />);
    }
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.1} fill="var(--lights-num)" fillOpacity={0.1} stroke="var(--lights-num)" strokeOpacity={0.85} strokeWidth={2} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) els.push(<HintRing key={`h${i}`} x={x} y={y} s={cell} />);
    if (v === LAMP) {
      const fresh = on.current.has(i);
      lamps.push(<g key={`l${i}${fresh ? 'n' : ''}${solved ? 's' : ''}`} className={`th-piece${solved ? ' lt-glow' : fresh ? ' th-pop' : ''}`} style={solved ? { animationDelay: `${(Math.floor(i / C) + (i % C)) * 70}ms` } : undefined}><Lantern x={x + cell / 2} y={y + cell / 2} s={cell} wrong={wrong} /></g>);
      pools.push(<circle key={`p${i}`} className={fresh ? 'lt-on' : undefined} cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.92} fill={`url(#${id}g)`} />);
    }
    else if (v === DOT) els.push(<circle key={`d${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2.4, cell * 0.085)} fill={wrong ? 'var(--error)' : lit[i] ? 'var(--lights-dot-lit)' : 'var(--lights-dot)'} pointerEvents="none" />);
  }
  const lawn = outline(open, C, cell, pad, pad, 0, 0);
  const hedges = outline(Array.from({ length: R * C }, (_, i) => i).filter((i) => p.w[i] !== WHITE), C, cell, pad, pad, cell * 0.014, cell * 0.17);
  const joints = Array.from({ length: C - 1 }, (_, k) => `M${pad + (k + 1) * cell} ${pad}v${R * cell}`).join('') + Array.from({ length: R - 1 }, (_, k) => `M${pad} ${pad + (k + 1) * cell}h${C * cell}`).join('');

  return (
    <div className="pz-board" style={{ width: W, padding: 0, boxShadow: '0 0 0 1px var(--lights-ring)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} {...gesture} role="group" aria-label={`${C} by ${R} lights puzzle`} style={{ touchAction: 'none' }}>
        <defs>
          <radialGradient id={`${id}g`}><stop offset="0" stopColor="var(--lights-halo)" stopOpacity={0.95} /><stop offset="1" stopColor="var(--lights-halo)" stopOpacity={0} /></radialGradient>
          <clipPath id={`${id}c`}><path d={lawn} /></clipPath>
        </defs>
        <rect width={W} height={H} rx={12} fill="var(--lights-room)" />
        <g clipPath={`url(#${id}c)`}>
          <rect x={pad} y={pad} width={C * cell} height={R * cell} fill="var(--lights-dusk)" />
          {floor}
          {pools}
          <path d={joints} stroke="var(--lights-joint)" strokeWidth={1} fill="none" />
        </g>
        <path d={hedges} transform={`translate(0 ${Math.max(1.6, cell * 0.06)})`} fill="var(--lights-wall-shade)" />
        <path d={hedges} fill="var(--lights-wall)" />
        {els}
        {lamps}
      </svg>
    </div>
  );
}

function Rules() {
  // "W" a hedge, "0"–"4" a numbered hedge, "L" a lantern, "l" a lit cell, "+" a dot: drawn as on the board.
  const id = useId().replace(/:/g, '');
  const draw = (ch: string, s: number, i: number) => {
    const wall = ch === 'W' || (ch >= '0' && ch <= '4');
    if (wall) return (
      <>
        <rect width={s} height={s} fill="var(--lights-wall)" />
        <Leaves x={0} y={0} s={s} seed={i + 1} />
        {ch !== 'W' && <text x={s / 2} y={s / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.54} fontWeight={700} fill="var(--lights-num)" className="num">{ch}</text>}
      </>
    );
    if (ch === 'l' || ch === 'L') return (
      <>
        <rect width={s} height={s} fill="var(--lights-lit)" />
        {ch === 'L' && <>
          <radialGradient id={id}><stop offset="0" stopColor="var(--lights-halo)" stopOpacity={0.95} /><stop offset="1" stopColor="var(--lights-halo)" stopOpacity={0} /></radialGradient>
          <circle cx={s / 2} cy={s / 2} r={s * 0.5} fill={`url(#${id})`} />
          <Lantern x={s / 2} y={s / 2} s={s} />
        </>}
      </>
    );
    if (ch === '+') return <circle cx={s / 2} cy={s / 2} r={Math.max(2.4, s * 0.085)} fill="var(--lights-dot)" />;
    return null;
  };
  const sc = (g: string, m?: string) => <Scene bare bed="var(--lights-dusk)" lines="var(--lights-joint)" draw={draw} cell={28} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Place lanterns so that the whole lawn is lit, no lantern shines on another, and every numbered hedge is right."
      rules={[
        { show: <Scene bare bed="var(--lights-dusk)" lines="var(--lights-joint)" draw={draw} cell={34} frames={['..W./..../....', '.lW./lLll/.l..']} />, text: 'Place lanterns on the lawn. A lantern lights its row and column until a hedge gets in the way. Light every cell of the lawn.' },
        { show: <Pair good={sc('Ll./.lL')} bad={sc('LlL/...', 'r.r/...')} />, text: 'No lantern may shine on another lantern.' },
        { show: <Scene bare bed="var(--lights-dusk)" lines="var(--lights-joint)" draw={draw} cell={34} frames={['.../.2./...', '.L./.2./...', '.L./L2./...']} />, text: 'A number on a hedge says how many lanterns sit right next to it: above, below, left and right.' },
      ]}
      controls={[['tap', 'Lantern, then dot (no lantern), then clear'], ['hold', 'Dot straight away'], ['drag', 'Dot several. Start on a dot to clear.']]}
    />
  );
}

function About() {
  return (
    <>
      <p>This puzzle was first published in Japan in 2001 and quickly became a favourite: the rules fit in two sentences, and the board lights up as you go.</p>
      <p>Start with the numbers. A 4 takes a lantern on every side; a 0 takes none, so its neighbours are dark spots that something else has to reach. Then look for cells that only one lantern could ever light.</p>
    </>
  );
}

function Art() {
  const s = 42, ox = 15, oy = 12;
  const walls: [number, number, number][] = [[2, 1, 2], [5, 0, -1], [6, 3, 1], [1, 3, -1], [4, 2, 0], [3, 4, 1]];
  const lamps: [number, number][] = [[1, 1], [3, 0], [7, 2], [2, 2], [5, 3]];
  const lit = new Set<string>();
  const wall = (c: number, r: number) => walls.some(([a, b]) => a === c && b === r);
  for (const [c, r] of lamps) {
    lit.add(`${c},${r}`);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let cc = c + dc, rr = r + dr; cc >= 0 && rr >= 0 && cc < 8 && rr < 6 && !wall(cc, rr); cc += dc, rr += dr) lit.add(`${cc},${rr}`);
  }
  const cells = [];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) {
    const w = walls.find(([a, b]) => a === c && b === r);
    cells.push(<rect key={`${c},${r}`} x={ox + c * s + 1} y={oy + r * s + 1} width={s - 2} height={s - 2} rx="7" fill={w ? 'var(--lights-wall)' : lit.has(`${c},${r}`) ? 'var(--lights-lit)' : 'var(--lights-sky-2)'} />);
    if (w && w[2] >= 0) cells.push(<text key={`t${c},${r}`} x={ox + (c + 0.5) * s} y={oy + (r + 0.5) * s + 1} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight="600" fill="var(--lights-num)" style={{ fontFamily: 'var(--font)' }}>{w[2]}</text>);
  }
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--lights-sky)" />
      {cells}
      {lamps.map(([c, r]) => <Lantern key={`${c},${r}`} x={ox + (c + 0.5) * s} y={oy + (r + 0.5) * s} s={s} />)}
    </svg>
  );
}

export const lights: PuzzleDef<LightsData, Lights> = {
  id: 'lights',
  name: 'Lights',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x === LAMP && sol[i] !== LAMP) || (x === DOT && sol[i] === LAMP)) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === LAMP) === (sol[i] === LAMP)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 6,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--lights)', tint: 'var(--lights-tint)', ink: 'var(--lights-ink)', sky: 'var(--lights-sky)', fade: 'var(--lights-fade)' },
  kicker: 'Japan · 2001',
  intro: 'Put lanterns on the lawn until all of it is lit. Lanterns can’t shine on each other, and numbers on the hedges count the lanterns beside them.',
};
