import { useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, cyc3 } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, DOT, LAMP, Lights, LightsData, litMap, load, TECHNIQUES, WHITE } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<LightsData>('lights', () => import('../../packs/lights.json'));

const Lamp = ({ x, y, s, wrong }: { x: number; y: number; s: number; wrong?: boolean }) => (
  <g pointerEvents="none">
    <circle cx={x} cy={y} r={s * 0.36} fill="var(--lights-halo)" />
    <circle cx={x} cy={y - s * 0.03} r={s * 0.2} fill={wrong ? 'var(--error)' : 'var(--lights-bulb)'} stroke={wrong ? 'var(--error)' : 'var(--lights-bulb-edge)'} strokeWidth={1.2} />
    <rect x={x - s * 0.09} y={y + s * 0.15} width={s * 0.18} height={s * 0.1} rx={s * 0.03} fill="var(--lights-base)" />
    <circle cx={x - s * 0.07} cy={y - s * 0.1} r={s * 0.055} fill="#fff" opacity={0.8} />
  </g>
);

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<Lights>) {
  const { rows: R, cols: C } = p;
  const pad = 8;
  const cell = Math.min(52 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const gesture = useRef<{ start: number; drag: boolean; mode: 0 | 2; cur: typeof st } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    if (c < 0 || rr < 0 || c >= C || rr >= R) return -1;
    const i = rr * C + c;
    return p.w[i] === WHITE ? i : -1;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    gesture.current = { start: i, drag: false, mode: st.v[i] === DOT ? 0 : 2, cur: cloneSt(st) };
  };
  const move = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const i = cellAt(e);
    if (i < 0 || (i === g.start && !g.drag)) return;
    // Dragging paints "no lamp" marks (or clears them if the drag started on one).
    if (!g.drag) { g.drag = true; paint(g, g.start); }
    paint(g, i);
    preview(cloneSt(g.cur));
  };
  const paint = (g: NonNullable<typeof gesture.current>, i: number) => {
    if (g.mode === 2 && g.cur.v[i] === 0) g.cur.v[i] = DOT;
    else if (g.mode === 0 && g.cur.v[i] === DOT) g.cur.v[i] = 0;
  };
  const up = () => {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    if (g.drag) { commit(g.cur, 'soft'); return; }
    preview(null);
    const next = cloneSt(st);
    next.v[g.start] = cyc3(st.v[g.start], 1, 2);
    commit(next, next.v[g.start] === LAMP ? 'place' : 'soft');
  };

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
  const els = [];
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    const w = p.w[i];
    if (w !== WHITE) {
      els.push(<rect key={i} x={x + 0.5} y={y + 0.5} width={cell - 1} height={cell - 1} rx={cell * 0.12} fill="var(--lights-wall)" />);
      els.push(<path key={`b${i}`} d={`M${x + cell * 0.16} ${y + 2}H${x + cell * 0.84}`} stroke="var(--lights-wall-hi)" strokeWidth={Math.max(1.2, cell * 0.035)} strokeLinecap="round" />);
      if (w <= 4) {
        const lamps = p.adj[i].filter((j) => st.v[j] === LAMP).length;
        const col = lamps > w ? 'var(--error)' : lamps === w ? 'var(--lights-num-done)' : 'var(--lights-num)';
        els.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.48} fontWeight={600} fill={col} className="num">{w}</text>);
      }
      if (marks.focus.has(i) || marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.1} fill="none" stroke="var(--accent)" strokeWidth={2.5} />);
      continue;
    }
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    els.push(<rect key={i} x={x + 0.5} y={y + 0.5} width={cell - 1} height={cell - 1} rx={cell * 0.12} fill="var(--lights-dusk)" />);
    if (lit[i]) {
      const d = spread.current.get(i);
      els.push(<rect key={`lit${i}-${d ?? ''}`} x={x + 0.5} y={y + 0.5} width={cell - 1} height={cell - 1} rx={cell * 0.12} fill="url(#lt-glow)" className={d !== undefined ? 'lt-on' : undefined} style={d !== undefined ? { animationDelay: `${d}ms` } : undefined} />);
    }
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.1} fill="var(--accent)" fillOpacity={0.08} stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.1} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    if (v === LAMP) {
      const fresh = on.current.has(i);
      els.push(<g key={`l${i}${fresh ? 'n' : ''}${solved ? 's' : ''}`} className={`th-piece${solved ? ' lt-glow' : fresh ? ' th-pop' : ''}`} style={solved ? { animationDelay: `${(Math.floor(i / C) + (i % C)) * 70}ms` } : undefined}><Lamp x={x + cell / 2} y={y + cell / 2} s={cell} wrong={wrong} /></g>);
    }
    else if (v === DOT) els.push(<circle key={`d${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2, cell * 0.07)} fill={wrong ? 'var(--error)' : 'var(--muted)'} pointerEvents="none" />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { gesture.current = null; preview(null); }} role="group" aria-label={`${C} by ${R} lights puzzle`} style={{ touchAction: 'none' }}>
        <defs><radialGradient id="lt-glow" cx="50%" cy="40%" r="75%"><stop offset="0" stopColor="var(--lights-lit-hi)" /><stop offset="1" stopColor="var(--lights-lit)" /></radialGradient></defs>
        {els}
      </svg>
    </div>
  );
}

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="1" y="9" width="28" height="12" rx="3" fill="var(--lights-lit)" /><Lamp x={8} y={15} s={18} /></svg></span>Place lamps in the white cells. A lamp lights its row and column until a wall gets in the way. Light every white cell.</li>
        <li><span className="ic"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><Lamp x={7} y={15} s={14} /><Lamp x={23} y={15} s={14} /><path d="M12 15H18" stroke="var(--error)" strokeWidth="2" strokeLinecap="round" /></svg></span>No lamp may shine on another lamp.</li>
        <li><span className="ic"><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="2" y="2" width="22" height="22" rx="4" fill="var(--lights-wall)" /><text x="13" y="14" textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="600" fill="var(--lights-num)">2</text></svg></span>A number on a wall says how many lamps sit right next to it (above, below, left and right). Every puzzle has one answer.</li>
      </ul>
      <h3>Controls</h3>
      <p>Tap a cell for a lamp, again for a dot that means “no lamp here”, and once more to clear it. Drag across cells to dot several at once, or start on a dot to rub them out.</p>
      <p>A number fades when it has all its lamps, and turns red if it has too many.</p>
    </div>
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
  count: (p, st) => (() => { const lit = litMap(p, st.v); return `${p.whites.filter((i) => lit[i] || st.v[i] === LAMP).length} of ${p.whites.length} cells lit`; })(),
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
  howTo: 'Tap for a lamp, again for a “no lamp” dot. Drag to dot several.',
};
