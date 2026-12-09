import { useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, std, SHADE_CONTROLS } from '../../app/HowTo';
import { deductions, EMPTY, lines, lineSum, load, SHADED, TECHNIQUES, Weights, WeightsData } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<WeightsData>('weights', () => import('../../packs/weights.json'));

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Weights>) {
  const N = p.size;
  const pad = 6;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / (N + 1.4));
  const lab = cell * 0.62, tot = cell * 0.78;
  const ox = pad + lab, oy = pad + lab;
  const W = ox + N * cell + tot + pad, H = oy + N * cell + tot + pad;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ start: number; val: number; painting: boolean; long: boolean; timer?: ReturnType<typeof setTimeout>; next: St } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - ox, y = ((e.clientY - r.top) * H) / r.height - oy;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const cycle = (v: number) => cyc3(v, SHADED, EMPTY);
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const cur = { start: i, val: cycle(st.v[i]), painting: false, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined, next: cloneSt(st) };
    // Holding puts the second mark at once (or clears it), like Tents.
    cur.timer = holdMark(() => g.current === cur && !cur.painting, () => { cur.long = true; const nx = cloneSt(st); nx.v[i] = st.v[i] === EMPTY ? 0 : EMPTY; commit(nx, 'soft'); });
    g.current = cur;
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.long) return;
    const i = cellAt(e);
    if (i < 0 || (i === cur.start && !cur.painting)) return;
    // Dragging paints every cell crossed the way the first one went.
    if (!cur.painting) { cur.painting = true; clearTimeout(cur.timer); cur.next.v[cur.start] = cur.val; }
    if (cur.next.v[i] !== cur.val) { cur.next.v[i] = cur.val; preview(cloneSt(cur.next)); }
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long) return;
    if (cur.painting) return commit(cur.next, cur.val === SHADED ? 'place' : 'soft');
    const next = cloneSt(st);
    next.v[cur.start] = cur.val;
    commit(next, cur.val === SHADED ? 'place' : 'soft');
  };

  const els: React.ReactNode[] = [];
  for (let i = 0; i < N * N; i++) {
    const c = i % N, r = Math.floor(i / N);
    const x = ox + c * cell, y = oy + r * cell, cx = x + cell / 2, cy = y + cell / 2;
    const v = st.v[i], wrong = marks.wrong.has(i);
    els.push(<rect key={`b${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--wg-cell)" />);
    if (v === SHADED) {
      // A weighted cube, rose to aubergine as its column's worth goes up.
      const n = c + 1, col = wrong ? 'var(--error)' : `var(--wg-${Math.min(n, 8)})`, z = cell * 0.76, rr = cell * 0.18;
      els.push(<g key={`s${i}`} className="shade-in">
        <rect x={cx - z / 2} y={cy - z / 2 + cell * 0.055} width={z} height={z} rx={rr} fill={`color-mix(in srgb, ${col} 72%, #000)`} />
        <rect x={cx - z / 2} y={cy - z / 2} width={z} height={z} rx={rr} fill={col} />
        <rect x={cx - z / 2 + cell * 0.055} y={cy - z / 2 + cell * 0.055} width={z - cell * 0.11} height={z - cell * 0.15} rx={rr * 0.8} fill={`color-mix(in srgb, ${col} 86%, #fff)`} />
        <text x={cx} y={cy - 0.5} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.39} fontWeight={700} fill={n >= 5 || wrong ? '#fff' : '#2a1a2c'} className="num">{n}</text>
      </g>);
    }
    if (v === EMPTY) { const q = Math.max(3.5, cell * 0.075); els.push(<path key={`d${i}`} d={`M${cx - q} ${cy - q}l${2 * q} ${2 * q}M${cx + q} ${cy - q}l${-2 * q} ${2 * q}`} stroke={wrong ? 'var(--error)' : 'var(--wg-x)'} strokeWidth={2} strokeLinecap="round" />); }
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={6} fill="var(--accent)" fillOpacity={0.16} />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={6} fill="none" stroke="var(--accent)" strokeWidth={3} />);
  }
  const labels = [];
  const fs = cell * 0.34;
  for (let k = 0; k < N; k++) {
    // Each cell's worth: its column number to the row, its row number to the column.
    labels.push(<text key={`tw${k}`} x={ox + k * cell + cell / 2} y={pad + lab / 2} textAnchor="middle" dominantBaseline="central" fontSize={fs * 0.9} fontWeight={600} fill="var(--wg-label)" className="num">{k + 1}</text>);
    labels.push(<text key={`lw${k}`} x={pad + lab / 2} y={oy + k * cell + cell / 2} textAnchor="middle" dominantBaseline="central" fontSize={fs * 0.9} fontWeight={600} fill="var(--wg-label)" className="num">{k + 1}</text>);
  }
  lines(p).forEach((ln, k) => {
    const { have, open } = lineSum(ln.cells, ln.w, st.v);
    const over = have > ln.total, done = !over && have === ln.total && open === 0;
    const row = k < N, j = row ? k : k - N;
    const x = row ? ox + N * cell + tot / 2 : ox + j * cell + cell / 2, y = row ? oy + j * cell + cell / 2 : oy + N * cell + tot / 2;
    labels.push(<text key={`t${k}`} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.4} fontWeight={700} opacity={done ? 0.32 : 1} fill={over ? 'var(--error)' : 'var(--wg-ink2)'} className="num" style={{ transition: 'opacity 250ms ease' }}>{ln.total}</text>);
  });

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--wg-board)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} weights puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={H} rx={cell * 0.24} fill="var(--wg-board)" />
        {els}{labels}
      </svg>
    </div>
  );
}

function Rules() {
  const { draw, fill } = std({ shade: 'var(--wg-shade)' });
  return (
    <HowTo
      goal="Place weights so that every row and every column adds up to its bold number."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={36} top={[1, 2, 3, 4]} right={[5]} clue={(side, _k, f) => (side === 'r' && f === 2 ? 'var(--done)' : side === 't' ? 'var(--muted)' : undefined)} frames={['....', '#...', '#..#']} />, text: 'Each cell is worth the small number above it. Place weights so the row adds up to the bold number: 1 + 4 = 5.' },
        { show: <Scene draw={draw} fill={fill} cell={36} left={[1, 2, 3]} bottom={[4]} clue={(side, _k, f) => (side === 'b' && f === 2 ? 'var(--done)' : side === 'l' ? 'var(--muted)' : undefined)} frames={['./././', '#/./.', '#/./#']} />, text: 'Columns work the same way, with each cell worth the small number beside its row: 1 + 3 = 4.' },
      ]}
      controls={SHADE_CONTROLS('a weight', 'a cross')}
    />
  );
}

function About() {
  return (
    <>
      <p>This adding-up puzzle comes from Japan, where it appeared in puzzle magazines and later spread through apps under several names. Each cell is worth a different amount depending on which way you read it.</p>
      <p>That double reading is the trick: a cell worth 1 to its row might be worth 6 to its column, so a single total often pins down a cell far away.</p>
    </>
  );
}

function Art() {
  const s = 40, ox = 63, oy = 30, N = 6;
  const shade = ['0,1', '0,4', '1,0', '1,2', '1,5', '2,3', '3,1', '3,4', '3,5', '4,0', '4,2', '5,3'];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--wg-sky)" />
      {Array.from({ length: N }, (_, k) => (
        <g key={k}>
          <text x={ox + k * s + s / 2} y={oy - 10} textAnchor="middle" fontSize="12" fill="var(--muted)" style={{ fontFamily: 'var(--font)' }}>{k + 1}</text>
          <text x={ox - 12} y={oy + k * s + s / 2 + 4} textAnchor="middle" fontSize="12" fill="var(--muted)" style={{ fontFamily: 'var(--font)' }}>{k + 1}</text>
        </g>
      ))}
      {Array.from({ length: N * N }, (_, i) => {
        const r = Math.floor(i / N), c = i % N, on = shade.includes(`${r},${c}`);
        return <rect key={i} x={ox + c * s + 2} y={oy + r * s + 2} width={s - 4} height={s - 4} rx="7" fill={on ? 'var(--wg-shade)' : 'var(--card)'} />;
      })}
      {Array.from({ length: N }, (_, r) => {
        const t = shade.filter((x) => +x.split(',')[0] === r).reduce((a, x) => a + +x.split(',')[1] + 1, 0);
        return <text key={`r${r}`} x={ox + N * s + 18} y={oy + r * s + s / 2 + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--weights-ink)" style={{ fontFamily: 'var(--font)' }}>{t}</text>;
      })}
    </svg>
  );
}

export const weights: PuzzleDef<WeightsData, Weights> = {
  id: 'weights',
  name: 'Weights',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${lines(p).filter((ln) => lineSum(ln.cells, ln.w, st.v).have === ln.total).length} of ${2 * p.size} totals reached`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x === SHADED && sol[i] !== SHADED) || (x === EMPTY && sol[i] === SHADED)) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === SHADED) === (sol[i] === SHADED)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === SHADED ? SHADED : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--weights)', tint: 'var(--weights-tint)', ink: 'var(--weights-ink)', sky: 'var(--wg-sky)', fade: 'var(--weights-fade)' },
  kicker: 'Japan · modern',
  intro: 'Shade cells so every row and column adds up. Each cell is worth its column number to its row, and its row number to its column.',
  howTo: 'Tap to shade, again to dot as empty. Hold to dot, drag to paint.',
};
