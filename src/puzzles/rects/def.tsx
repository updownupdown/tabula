import { useId, useRef, useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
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

// Crops seen from above: rows across, rows down, scattered leaves, or round heads.
const KINDS = ['across', 'down', 'leaf', 'across', 'heads', 'down', 'across', 'leaf', 'heads'] as const;

function Field({ k, x, y, w, h, rr, delay }: { k: number; x: number; y: number; w: number; h: number; rr: number; delay: number }) {
  const kind = KINDS[k % KINDS.length], id = `rf${k}${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  let seed = k * 7919 + 17;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ink = `color-mix(in srgb, var(--rf-c${k % 9}) 76%, #000)`;
  const marks: React.ReactNode[] = [];
  if (kind === 'across') for (let yy = y + 4; yy < y + h; yy += 5) marks.push(<path key={yy} d={`M${x} ${yy}H${x + w}`} strokeWidth={1.4} />);
  else if (kind === 'down') for (let xx = x + 4; xx < x + w; xx += 6) marks.push(<path key={xx} d={`M${xx} ${y}V${y + h}`} strokeWidth={2} />);
  else if (kind === 'heads') { for (let yy = y + 8; yy < y + h; yy += 11) for (let xx = x + 8; xx < x + w; xx += 11) marks.push(<circle key={`${xx}-${yy}`} cx={xx} cy={yy} r={3.8} style={{ fill: ink }} stroke="none" />); }
  else { const n = Math.floor((w * h) / 18); for (let j = 0; j < n; j++) marks.push(<circle key={j} cx={x + rnd() * w} cy={y + rnd() * h} r={1.2} style={{ fill: ink }} stroke="none" />); }
  return (
    <g className="rc-in">
      <clipPath id={id}><rect x={x} y={y} width={w} height={h} rx={rr} /></clipPath>
      <rect x={x} y={y + 2} width={w} height={h} rx={rr} fill="var(--rf-shadow)" />
      <rect x={x} y={y} width={w} height={h} rx={rr} fill={`var(--rf-c${k % 9})`} />
      <g clipPath={`url(#${id})`}>
        <g className="rf-grow" style={{ animationDelay: `${delay}s`, stroke: ink }} fill="none">{marks}</g>
        <rect x={x} y={y} width={w} height={h} fill="var(--rf-shine)" fillOpacity={0.08} />
      </g>
      {/* A hedgerow: a row of round bushes over a thin line. */}
      <rect x={x} y={y} width={w} height={h} rx={rr} fill="none" stroke="var(--rf-hedge)" strokeWidth={3.2} strokeDasharray="0.1 4.4" strokeLinecap="round" />
      <rect x={x} y={y} width={w} height={h} rx={rr} fill="none" stroke="var(--rf-hedge)" strokeOpacity={0.55} strokeWidth={1.1} />
    </g>
  );
}

/** A number sign: pale while its field is open, green once the field round it is the right size, red when it is too big. */
function Sign({ cx, cy, cell, n, state }: { cx: number; cy: number; cell: number; n: number; state: 'open' | 'done' | 'over' }) {
  const sw = cell * 0.66, sh = cell * 0.54;
  return (
    <g pointerEvents="none">
      <rect x={cx - sw / 2} y={cy - sh / 2} width={sw} height={sh} rx={cell * 0.14} fill={state === 'open' ? 'var(--rf-sign)' : state === 'done' ? 'var(--rf-done)' : 'var(--rf-over)'}
        stroke={state === 'open' ? 'var(--rf-sign-edge)' : 'none'} strokeWidth={1.2} style={{ transition: 'fill 250ms ease' }} />
      <text x={cx} y={cy + cell * 0.02} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.4} fontWeight={700}
        fill={state === 'open' ? 'var(--rf-ink)' : '#fff'} className="num">{n}</text>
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
    const odd = (Math.floor(i / C) + (i % C)) % 2 === 1;
    els.push(<rect key={`e${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.14} fill={odd ? 'var(--rf-soil)' : 'var(--rf-soil-2)'} />);
    els.push(<path key={`u${i}`} d={[1, 2, 3].map((k) => `M${x + 6} ${y + (k * cell) / 4}H${x + cell - 6}`).join('')} stroke="var(--rf-furrow)" strokeWidth={0.9} />);
  }
  {
    // Hedge bushes along the edge of the board, placed the same way every time.
    let h = R * 131 + C * 17;
    const rnd = () => { h = (h * 1103515245 + 12345) & 0x7fffffff; return h / 0x7fffffff; };
    for (let k = 0; k < (R + C) * 6; k++) {
      const t = rnd(), side = Math.floor(rnd() * 4), o = rnd() * 3.5;
      const x = side < 2 ? 2 + t * (W - 4) : side === 2 ? 1.5 + o : W - 1.5 - o;
      const y = side >= 2 ? 2 + t * (H - 4) : side === 0 ? 1.5 + o : H - 1.5 - o;
      els.push(<circle key={`b${k}`} cx={x} cy={y} r={1.6 + rnd() * 1.4} fill="var(--rf-hedge)" fillOpacity={0.35 + rnd() * 0.25} />);
    }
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
    els.push(<Sign key={`q${k}`} cx={cx} cy={cy} cell={cell} n={q.n} state={state} />);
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
        onPointerCancel={() => setDrag(null)} role="group" aria-label={`${R} by ${C} fields puzzle`} style={{ touchAction: 'none' }}>{els}</svg>
    </div>
  );
}

function Rules() {
  // Digits are number signs; a capital letter is the same sign once its field is right (A = 1, B = 2 …), a lower-case one when its field is too big.
  const draw = (ch: string, s: number) => {
    const state = ch >= 'A' && ch <= 'I' ? 'done' : ch >= 'a' && ch <= 'i' ? 'over' : 'open';
    const n = state === 'done' ? ch.charCodeAt(0) - 64 : state === 'over' ? ch.charCodeAt(0) - 96 : +ch;
    return <Sign cx={s / 2} cy={s / 2} cell={s} n={n} state={state} />;
  };
  const fill = (_ch: string, i: number) => (i % 2 ? 'var(--rf-soil)' : 'var(--rf-soil-2)');
  const field = (r: number, c: number, h: number, w: number, s: number, k: number) => (
    <Field key={`${r}${c}${h}${w}`} k={k} x={c * s + 1.5} y={r * s + 1.5} w={w * s - 3} h={h * s - 3} rr={s * 0.16} delay={0} />
  );
  const plot = (r: number, c: number, h: number, w: number, s: number) => (
    <g key="plot"><rect x={c * s + 1.5} y={r * s + 1.5} width={w * s - 3} height={h * s - 3} rx={s * 0.16} fill="var(--rf-plot)" />
      <rect x={c * s + 2.5} y={r * s + 2.5} width={w * s - 5} height={h * s - 5} rx={s * 0.16 - 1} fill="none" stroke="var(--rf-fence)" strokeWidth={2} strokeDasharray="5 4" /></g>
  );
  const all: [number, number, number, number][] = [[0, 0, 2, 2], [0, 2, 3, 1], [2, 0, 1, 2]];
  const frames = ['4../..3/.2.', 'D../..3/.2.', 'D../..C/.2.', 'D../..C/.B.'];
  return (
    <HowTo
      goal="Split the whole grid into rectangular fields, each holding one number that equals its area."
      rules={[
        { show: <Scene bed="var(--rf-bg)" fill={fill} draw={draw} cell={42} frames={frames} under={(k, s) => <g>{all.slice(0, k).map(([r, c, h, w], j) => field(r, c, h, w, s, j))}</g>} />, text: 'Split the whole grid into rectangular fields, each holding exactly one number.' },
        { show: <Pair good={<Scene bed="var(--rf-bg)" fill={fill} draw={draw} cell={34} frames={['.B.']} under={(_k, s) => field(0, 0, 1, 2, s, 2)} />} bad={<Scene bed="var(--rf-bg)" fill={fill} draw={draw} cell={34} frames={['.b.']} under={(_k, s) => plot(0, 0, 1, 3, s)} />} />, text: 'The number is the field’s area: a 6 could be 1×6, 2×3, 3×2 or 6×1.' },
      ]}
      controls={[['drag', 'Drag from corner to corner to draw a box'], ['tap', 'Tap a box to remove it']]}
      notes={['A sign turns green when its field is the right size, and red if the box drawn round it is bigger than it.']}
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
  name: 'Fields',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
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
  intro: 'Divide the grid into rectangular fields, each holding one number equal to its area.',
};
