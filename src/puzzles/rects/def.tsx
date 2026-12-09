import { useRef, useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std } from '../../app/HowTo';
import { deductions, load, Rects, RectsData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<RectsData>('rects', () => import('../../packs/rects.json'));

/** The box each number owns in a state, as row/column bounds. */
function boxes(p: Rects, v: ArrayLike<number>) {
  const out = p.clues.map(() => ({ r0: 99, c0: 99, r1: -1, c1: -1, n: 0 }));
  for (let i = 0; i < v.length; i++) {
    const k = v[i] - 1;
    if (k < 0) continue;
    const b = out[k], r = Math.floor(i / p.cols), c = i % p.cols;
    b.r0 = Math.min(b.r0, r); b.c0 = Math.min(b.c0, c); b.r1 = Math.max(b.r1, r); b.c1 = Math.max(b.c1, c); b.n++;
  }
  return out;
}

/** Give cells r0..r1 × c0..c1 to clue k, removing any box they cut into. */
function assign(p: Rects, st: St, k: number, r0: number, c0: number, r1: number, c1: number): St {
  const next = cloneSt(st);
  const hit = new Set<number>([k + 1]);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const x = st.v[r * p.cols + c]; if (x) hit.add(x); }
  for (let i = 0; i < next.v.length; i++) if (hit.has(next.v[i])) next.v[i] = 0;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) next.v[r * p.cols + c] = k + 1;
  return next;
}

const KINDS = ['wheat', 'rows', 'lav', 'rows', 'grass', 'wheat', 'rows', 'plough', 'rows'];

/** A finished field: a crop in its own colour, with a gust that runs through it once as it fills. */
function Field({ k, x, y, w, h, rr, delay }: { k: number; x: number; y: number; w: number; h: number; rr: number; delay: number }) {
  const kind = KINDS[k % KINDS.length], id = `rf${k}`;
  let seed = k * 7919 + 17;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const marks: React.ReactNode[] = [];
  if (kind === 'rows' || kind === 'plough' || kind === 'lav') {
    const sw = kind === 'lav' ? 3.4 : 2, dash = kind === 'lav' ? '3 3' : undefined;
    if (w >= h) for (let yy = y + 5; yy < y + h; yy += 8) marks.push(<path key={yy} d={`M${x} ${yy}q${w / 4} -2 ${w / 2} 0t${w / 2} 0`} strokeWidth={sw} strokeDasharray={dash} />);
    else for (let xx = x + 5; xx < x + w; xx += 8) marks.push(<path key={xx} d={`M${xx} ${y}q-2 ${h / 4} 0 ${h / 2}t0 ${h / 2}`} strokeWidth={sw} strokeDasharray={dash} />);
  } else {
    const n = Math.floor((w * h) / (kind === 'wheat' ? 55 : 70));
    for (let j = 0; j < n; j++) {
      const px = x + rnd() * w, py = y + rnd() * h;
      marks.push(<path key={j} d={kind === 'wheat' ? `M${px} ${py}q1 -3 3 -5` : `M${px} ${py}l1.2 -4M${px + 2} ${py}l-.6 -3.4`} strokeWidth={kind === 'wheat' ? 1.2 : 1.1} />);
    }
  }
  const streaks = [0.3, 0.62, 0.85].map((f, j) => <path key={j} d={`M${x + w * (0.1 + 0.25 * j)} ${y + h * f}q${w * 0.18} -6 ${w * 0.36} 0q6 4 2 7`} />);
  return (
    <g className="rc-in">
      <clipPath id={id}><rect x={x} y={y} width={w} height={h} rx={rr} /></clipPath>
      <rect x={x} y={y} width={w} height={h} rx={rr} fill={`var(--rf-c${k % 9})`} />
      <g clipPath={`url(#${id})`}>
        <g className="rf-sway" style={{ animationDelay: `${delay}s` }} fill="none" stroke="var(--rf-furrow)" strokeLinecap="round">{marks}</g>
        <g className="rf-gust" style={{ animationDelay: `${delay}s` }} fill="none" stroke="var(--rf-wind)" strokeWidth={1.6} strokeLinecap="round">{streaks}</g>
      </g>
    </g>
  );
}

function Board({ p, st, commit, marks, width, readOnly, solved }: BoardProps<Rects>) {
  const R = p.rows, C = p.cols;
  const pad = 6;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.min(C - 1, Math.max(0, Math.floor(x / cell))), rr = Math.min(R - 1, Math.max(0, Math.floor(y / cell)));
    return rr * C + c;
  };
  const span = (a: number, b: number) => ({
    r0: Math.min(Math.floor(a / C), Math.floor(b / C)), r1: Math.max(Math.floor(a / C), Math.floor(b / C)),
    c0: Math.min(a % C, b % C), c1: Math.max(a % C, b % C),
  });
  const cluesIn = (s: ReturnType<typeof span>) => p.clues.map((q, k) => ({ q, k })).filter(({ q }) => {
    const r = Math.floor(q.i / C), c = q.i % C;
    return r >= s.r0 && r <= s.r1 && c >= s.c0 && c <= s.c1;
  });
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const i = cellAt(e);
    setDrag({ a: i, b: i });
  };
  const move = (e: React.PointerEvent) => {
    if (!drag) return;
    const i = cellAt(e);
    if (i !== drag.b) setDrag({ ...drag, b: i });
  };
  const up = () => {
    const d = drag;
    setDrag(null);
    if (!d) return;
    const s = span(d.a, d.b);
    const inside = cluesIn(s);
    if (d.a === d.b && st.v[d.a] && !(inside.length === 1 && inside[0].q.n === 1 && st.v[d.a] !== inside[0].k + 1)) {
      // A tap on a box clears it.
      const next = cloneSt(st), x = st.v[d.a];
      for (let i = 0; i < next.v.length; i++) if (next.v[i] === x) next.v[i] = 0;
      commit(next, 'soft');
      return;
    }
    if (inside.length !== 1) return;
    commit(assign(p, st, inside[0].k, s.r0, s.c0, s.r1, s.c1), 'place');
  };

  const bx = boxes(p, st.v);
  const els: React.ReactNode[] = [], fields: React.ReactNode[] = [], over: React.ReactNode[] = [];
  els.push(<rect key="bg" width={W} height={H} rx={cell * 0.24} fill="var(--rf-bg)" />);
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    els.push(<rect key={`e${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.14} fill="var(--rf-soil)" />);
  }
  bx.forEach((b, k) => {
    if (!b.n) return;
    const g = 1.5, x = pad + b.c0 * cell + g, y = pad + b.r0 * cell + g, w = (b.c1 - b.c0 + 1) * cell - 2 * g, h = (b.r1 - b.r0 + 1) * cell - 2 * g;
    const rr = cell * 0.16;
    if (b.n !== p.clues[k].n) {
      fields.push(<g key={`p${k}-${b.n}`} className="rc-in"><rect x={x} y={y} width={w} height={h} rx={rr} fill="var(--rf-plot)" />
        <rect x={x + 1} y={y + 1} width={w - 2} height={h - 2} rx={rr - 1} fill="none" stroke="var(--rf-fence)" strokeWidth={2} strokeDasharray="5 4" /></g>);
      return;
    }
    fields.push(<Field key={`c${k}-${b.r0}-${b.c0}-${b.r1}-${b.c1}${solved ? 's' : ''}`} k={k} x={x} y={y} w={w} h={h} rr={rr} delay={solved ? (b.c0 + b.r0) * 0.12 : 0} />);
  });
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    const wrong = marks.wrong.has(i);
    if (wrong) over.push(<rect key={`w${i}`} x={x + 4} y={y + 4} width={cell - 8} height={cell - 8} rx={cell * 0.15} fill="none" stroke="var(--error)" strokeWidth={2.2} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) over.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--accent)" fillOpacity={0.14} />);
    if (marks.hl.has(i)) over.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} />);
  }
  els.push(...fields, ...over);
  p.clues.forEach((q, k) => {
    const cx = pad + (q.i % C) * cell + cell / 2, cy = pad + Math.floor(q.i / C) * cell + cell / 2;
    const n = bx[k].n, state = n > q.n ? 'over' : n === q.n ? 'done' : 'open';
    const sw = cell * 0.66, sh = cell * 0.54;
    els.push(<g key={`q${k}`} pointerEvents="none">
      <rect x={cx - sw / 2} y={cy - sh / 2} width={sw} height={sh} rx={cell * 0.14} fill={state === 'open' ? 'var(--rf-sign)' : state === 'done' ? 'var(--rf-done)' : 'var(--rf-over)'}
        stroke={state === 'open' ? 'var(--rf-sign-edge)' : 'none'} strokeWidth={1.2} style={{ transition: 'fill 250ms ease' }} />
      <text x={cx} y={cy + cell * 0.02} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.4} fontWeight={700}
        fill={state === 'open' ? 'var(--rf-ink)' : '#fff'} className="num">{q.n}</text></g>);
  });
  if (drag) {
    const s = span(drag.a, drag.b);
    const n = (s.r1 - s.r0 + 1) * (s.c1 - s.c0 + 1);
    const inside = cluesIn(s);
    const ok = inside.length === 1;
    const x = pad + s.c0 * cell, y = pad + s.r0 * cell, w = (s.c1 - s.c0 + 1) * cell, h = (s.r1 - s.r0 + 1) * cell;
    els.push(<rect key="drag" x={x + 1} y={y + 1} width={w - 2} height={h - 2} rx={cell * 0.2} fill="var(--accent)" fillOpacity={ok ? 0.16 : 0.06}
      stroke="var(--accent)" strokeWidth={2.4} strokeDasharray={ok ? undefined : '5 5'} />);
    if (n > 1) {
      const tx = x + w - 4, ty = y + h - 6;
      els.push(<g key="area" pointerEvents="none"><rect x={tx - 26} y={ty - 16} width={26} height={18} rx={9} fill="var(--accent)" />
        <text x={tx - 13} y={ty - 6.5} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={650} fill="#fff" className="num">{n}</text></g>);
    }
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--rf-bg)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => setDrag(null)} role="group" aria-label={`${R} by ${C} rectangles puzzle`} style={{ touchAction: 'none' }}>{els}</svg>
    </div>
  );
}

function Rules() {
  const { draw } = std();
  const box = (r: number, c: number, h: number, w: number, s: number, bad?: boolean) => (
    <rect key={`${r}${c}${h}${w}`} className="ht-pop" x={c * s + 3} y={r * s + 3} width={w * s - 6} height={h * s - 6} rx={s * 0.2} fill={bad ? 'var(--error)' : 'var(--accent)'} fillOpacity={0.14} stroke={bad ? 'var(--error)' : 'var(--rects-ink)'} strokeWidth={2.4} />
  );
  const G = '4../..3/.2.';
  const all: [number, number, number, number][] = [[0, 0, 2, 2], [0, 2, 3, 1], [2, 0, 1, 2]];
  return (
    <HowTo
      goal="Split the whole grid into rectangles, each holding one number that equals its area."
      rules={[
        { show: <Scene draw={draw} cell={42} frames={[G, G, G, G]} under={(k, s) => <g>{all.slice(0, k).map(([r, c, h, w]) => box(r, c, h, w, s))}</g>} />, text: 'Split the whole grid into rectangles, each holding exactly one number.' },
        { show: <Pair good={<Scene draw={draw} cell={34} frames={['.2.']} under={(_k, s) => box(0, 0, 1, 2, s)} />} bad={<Scene draw={draw} cell={34} frames={['.2.']} under={(_k, s) => box(0, 0, 1, 3, s, true)} />} />, text: 'The number is the rectangle’s area: a 6 could be 1×6, 2×3, 3×2 or 6×1.' },
      ]}
      controls={[['drag', 'Drag from corner to corner to draw a box'], ['tap', 'Tap a box to remove it']]}
      notes={['A number turns red if the box drawn round it is bigger than it.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This area-splitting puzzle first appeared in Japan in the late 1980s and is known there by a trademarked name. It is one of the gentlest ways into logic puzzles, yet larger grids hide some lovely squeezes.</p>
      <p>The trick is to start with the numbers that have only one way to fit, then let each settled box crowd out its neighbours.</p>
    </>
  );
}

function Art() {
  const s = 44, ox = 29, oy = 12;
  const boxes: [number, number, number, number, number, number][] = [
    // r, c, h, w, tint, clue
    [0, 0, 2, 2, 1, 4], [0, 2, 1, 3, 2, 3], [1, 2, 2, 1, 3, 2], [1, 3, 2, 2, 4, 4], [0, 5, 3, 2, 5, 6],
    [2, 0, 3, 1, 6, 3], [2, 1, 2, 1, 2, 2], [3, 2, 2, 3, 1, 6], [3, 5, 2, 2, 3, 4], [4, 1, 1, 1, 4, 1],
  ];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--rects-sky)" />
      <rect x={ox - 3} y={oy - 3} width={7 * s + 6} height={5 * s + 6} rx="16" fill="var(--rc-wall)" />
      {boxes.map(([r, c, h, w, t, n], k) => (
        <g key={k}>
          <rect x={ox + c * s + 2} y={oy + r * s + 2} width={w * s - 4} height={h * s - 4} rx={9} fill={`var(--rc-${t})`} stroke={`var(--rc-${t}-edge)`} strokeWidth={1.4} />
          <text x={ox + c * s + s / 2} y={oy + r * s + s / 2 + 2} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight="650" fill="var(--rects-ink)" style={{ fontFamily: 'var(--font)' }}>{n}</text>
        </g>
      ))}
    </svg>
  );
}

export const rects: PuzzleDef<RectsData, Rects> = {
  id: 'rects',
  name: 'Rectangles',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (p, st) => `${st.v.filter((x) => x > 0).length} of ${p.rows * p.cols} cells covered`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  applyHint: (_p, st, d) => {
    const next: St = cloneSt(st);
    for (const s of d.set) next.v[s.i] = s.v;
    return next;
  },
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--rects)', tint: 'var(--rects-tint)', ink: 'var(--rects-ink)', sky: 'var(--rects-sky)', fade: 'var(--rects-fade)' },
  kicker: 'Japan · 1980s',
  intro: 'Divide the grid into rectangles, each holding one number equal to its area.',
  howTo: 'Drag from corner to corner to draw a box. Tap a box to remove it.',
};
