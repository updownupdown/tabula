import { useId, useRef } from 'react';
import { BoardProps, PuzzleDef } from '../kit';
import { useMarkGesture } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { deductions, DOT, LAMP, Lights, LightsData, litMap, load, TECHNIQUES, WHITE } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<LightsData>('lights', () => import('../../packs/lights.json'));

/** A lamp drawn like the symbol on a lighting plan: a ringed cross in a soft pool of warm light. */
const Lamp = ({ x, y, s, wrong }: { x: number; y: number; s: number; wrong?: boolean }) => {
  const id = useId();
  const q = s * 0.2, k = q * 0.7, ink = wrong ? 'var(--error)' : 'var(--lights-lamp)';
  return (
    <g pointerEvents="none">
      <radialGradient id={id}><stop offset="0" stopColor="var(--lights-halo)" stopOpacity={0.55} /><stop offset="1" stopColor="var(--lights-halo)" stopOpacity={0} /></radialGradient>
      <circle className="lt-pool" cx={x} cy={y} r={s * 0.42} fill={`url(#${id})`} />
      <circle cx={x} cy={y} r={q} fill="var(--lights-bulb)" stroke={ink} strokeWidth={1.5} />
      <path d={`M${x - k} ${y - k}L${x + k} ${y + k}M${x + k} ${y - k}L${x - k} ${y + k}`} stroke={ink} strokeWidth={1.5} strokeLinecap="round" />
    </g>
  );
};

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<Lights>) {
  const { rows: R, cols: C } = p;
  const pad = 8;
  const cell = Math.min(52 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const hatch = useId();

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
  const els = [], lamps = [], floor = [];
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    const w = p.w[i];
    if (w !== WHITE) {
      els.push(<rect key={i} x={x} y={y} width={cell} height={cell} fill={`url(#${hatch})`} stroke="var(--lights-wall-edge)" strokeWidth={1.4} />);
      if (w <= 4) {
        const lamps = p.adj[i].filter((j) => st.v[j] === LAMP).length;
        const col = lamps > w ? 'var(--error)' : lamps === w ? 'var(--lights-num-done)' : 'var(--lights-num)';
        els.push(<circle key={`c${i}`} cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.26} fill="var(--lights-num-bg)" stroke={lamps > w ? 'var(--error)' : 'var(--lights-wall-edge)'} strokeWidth={1} />);
        els.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.34} fontWeight={600} fill={col} className="num" style={{ transition: 'fill 260ms' }}>{w}</text>);
      }
      if (marks.focus.has(i) || marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.1} fill="none" stroke="var(--accent)" strokeWidth={2.5} />);
      continue;
    }
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    floor.push(<rect key={i} x={x} y={y} width={cell} height={cell} fill="var(--lights-dusk)" />);
    if (lit[i]) {
      const d = spread.current.get(i);
      floor.push(<rect key={`lit${i}-${d ?? ''}`} x={x} y={y} width={cell} height={cell} fill="var(--lights-lit)" className={d !== undefined ? 'lt-on' : undefined} style={d !== undefined ? { animationDelay: `${d}ms` } : undefined} />);
    }
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.1} fill="var(--accent)" fillOpacity={0.08} stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.1} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    if (v === LAMP) {
      const fresh = on.current.has(i);
      lamps.push(<g key={`l${i}${fresh ? 'n' : ''}${solved ? 's' : ''}`} className={`th-piece${solved ? ' lt-glow' : fresh ? ' th-pop' : ''}`} style={solved ? { animationDelay: `${(Math.floor(i / C) + (i % C)) * 70}ms` } : undefined}><Lamp x={x + cell / 2} y={y + cell / 2} s={cell} wrong={wrong} /></g>);
    }
    else if (v === DOT) els.push(<circle key={`d${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2, cell * 0.07)} fill={wrong ? 'var(--error)' : 'var(--lights-dot)'} pointerEvents="none" />);
  }
  // Fine dashed beams trace how far each lamp reaches, as on a lighting plan.
  const beams: string[] = [];
  for (let i = 0; i < R * C; i++) {
    if (st.v[i] !== LAMP || p.w[i] !== WHITE) continue;
    const r0 = Math.floor(i / C), c0 = i % C;
    for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      let r = r0 + dr, c = c0 + dc, lr = r0, lc = c0;
      while (r >= 0 && c >= 0 && r < R && c < C && p.w[r * C + c] === WHITE) { lr = r; lc = c; r += dr; c += dc; }
      if (lr === r0 && lc === c0) continue;
      const x1 = pad + (c0 + 0.5) * cell + dc * cell * 0.26, y1 = pad + (r0 + 0.5) * cell + dr * cell * 0.26;
      const x2 = pad + (lc + 0.5 + dc * 0.35) * cell, y2 = pad + (lr + 0.5 + dr * 0.35) * cell;
      beams.push(`M${x1} ${y1}L${x2} ${y2}`);
    }
  }
  // Hairline joins between every pair of cells.
  // Between two lit cells the join is a warm line, elsewhere a dusk line.
  const grid: string[] = [], warm: string[] = [];
  const isLit = (i: number) => p.w[i] === WHITE && lit[i];
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    if (i % C < C - 1) (isLit(i) && isLit(i + 1) ? warm : grid).push(`M${x + cell} ${y}v${cell}`);
    if (Math.floor(i / C) < R - 1) (isLit(i) && isLit(i + C) ? warm : grid).push(`M${x} ${y + cell}h${cell}`);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0, boxShadow: '0 0 0 1px var(--lights-ring)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} {...gesture} role="group" aria-label={`${C} by ${R} lights puzzle`} style={{ touchAction: 'none' }}>
        <defs><pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={6} height={6} fill="var(--lights-wall)" /><line x1={0} y1={0} x2={0} y2={6} stroke="var(--lights-hatch)" strokeWidth={1.2} /></pattern></defs>
        <rect width={W} height={H} rx={12} fill="var(--lights-room)" />
        {floor}
        <path d={grid.join('')} stroke="var(--lights-joint)" strokeWidth={1} fill="none" pointerEvents="none" />
        <path d={warm.join('')} stroke="var(--lights-litline)" strokeWidth={1} fill="none" pointerEvents="none" />
        {els}
        <path d={beams.join('')} stroke="var(--lights-beam)" strokeWidth={1} strokeDasharray="3 3" fill="none" pointerEvents="none" />
        {lamps}
      </svg>
    </div>
  );
}

function Rules() {
  // "W" a wall, "0"–"4" a numbered wall, "L" a lamp, "l" a lit cell, "+" a dot: drawn as on the board.
  const hatch = useId().replace(/:/g, '');
  const draw = (ch: string, s: number) => {
    const wall = ch === 'W' || (ch >= '0' && ch <= '4');
    if (wall) return (
      <>
        <defs><pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={6} height={6} fill="var(--lights-wall)" /><line x1={0} y1={0} x2={0} y2={6} stroke="var(--lights-hatch)" strokeWidth={1.2} /></pattern></defs>
        <rect width={s} height={s} fill={`url(#${hatch})`} stroke="var(--lights-wall-edge)" strokeWidth={1.4} />
        {ch !== 'W' && <><circle cx={s / 2} cy={s / 2} r={s * 0.26} fill="var(--lights-num-bg)" stroke="var(--lights-wall-edge)" strokeWidth={1} />
          <text x={s / 2} y={s / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.34} fontWeight={600} fill="var(--lights-num)" className="num">{ch}</text></>}
      </>
    );
    if (ch === 'l' || ch === 'L') return <><rect width={s} height={s} fill="var(--lights-lit)" />{ch === 'L' && <Lamp x={s / 2} y={s / 2} s={s} />}</>;
    if (ch === '+') return <circle cx={s / 2} cy={s / 2} r={Math.max(2, s * 0.07)} fill="var(--lights-dot)" />;
    return null;
  };
  const sc = (g: string, m?: string) => <Scene bare bed="var(--lights-dusk)" lines="var(--lights-joint)" draw={draw} cell={28} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Place lamps so that every white cell is lit, no lamp shines on another, and every numbered wall is right."
      rules={[
        { show: <Scene bare bed="var(--lights-dusk)" lines="var(--lights-joint)" draw={draw} cell={34} frames={['..W./..../....', '.lW./lLll/.l..']} />, text: 'Place lamps in the white cells. A lamp lights its row and column until a wall gets in the way. Light every white cell.' },
        { show: <Pair good={sc('Ll./.lL')} bad={sc('LlL/...', 'r.r/...')} />, text: 'No lamp may shine on another lamp.' },
        { show: <Scene bare bed="var(--lights-dusk)" lines="var(--lights-joint)" draw={draw} cell={34} frames={['.../.2./...', '.L./.2./...', '.L./L2./...']} />, text: 'A number on a wall says how many lamps sit right next to it: above, below, left and right.' },
      ]}
      controls={[['tap', 'Lamp, then dot (no lamp), then clear'], ['hold', 'Dot straight away'], ['drag', 'Dot several. Start on a dot to clear.']]}
    />
  );
}

function About() {
  return (
    <>
      <p>This puzzle was first published in Japan in 2001 and quickly became a favourite: the rules fit in two sentences, and the board lights up as you go.</p>
      <p>Start with the numbers. A 4 takes a lamp on every side; a 0 takes none, so its neighbours are dark spots that something else has to reach. Then look for cells that only one lamp could ever light.</p>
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
      {lamps.map(([c, r]) => <Lamp key={`${c},${r}`} x={ox + (c + 0.5) * s} y={oy + (r + 0.5) * s} s={s} />)}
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
  intro: 'Put lamps in the white cells until the whole board is lit. Lamps can’t shine on each other, and numbers count the lamps beside them.',
};
