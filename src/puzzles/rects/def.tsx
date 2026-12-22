import { useId, useRef, useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { deductions, load, Rects, RectsData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { scatter } from '../shapes';
import { HintRing } from '../theme';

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

/** Crops, by number: wheat, orchard, lavender, ploughed earth, vines, canola. */
const CROPS = 6;
/** Every field a number could have on the empty board: right size, inside the grid, with no other number in it. */
function couldBe(p: Rects, k: number) {
  const { i, n } = p.clues[k], r = Math.floor(i / p.cols), c = i % p.cols, out: [number, number, number, number][] = [];
  for (let h = 1; h <= n; h++) {
    if (n % h) continue;
    const w = n / h;
    for (let r0 = Math.max(0, r - h + 1); r0 <= Math.min(r, p.rows - h); r0++) for (let c0 = Math.max(0, c - w + 1); c0 <= Math.min(c, p.cols - w); c0++) {
      const r1 = r0 + h - 1, c1 = c0 + w - 1;
      if (p.clues.every((q, j) => j === k || Math.floor(q.i / p.cols) < r0 || Math.floor(q.i / p.cols) > r1 || q.i % p.cols < c0 || q.i % p.cols > c1)) out.push([r0, c0, r1, c1]);
    }
  }
  return out;
}

/**
 * A crop for each number, fixed for the puzzle so a field never changes colour as others are drawn.
 * It goes by how often two numbers' possible fields would lie side by side, never by the answer:
 * the likelier they are to touch, the harder it tries to give them different crops.
 */
const cropCache = new WeakMap<Rects, number[]>();
function cropsOf(p: Rects) {
  const known = cropCache.get(p);
  if (known) return known;
  const n = p.clues.length, fields = p.clues.map((_, k) => couldBe(p, k)), touch = p.clues.map(() => Array<number>(n).fill(0));
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    let side = 0, apart = 0;
    for (const [ar0, ac0, ar1, ac1] of fields[a]) for (const [br0, bc0, br1, bc1] of fields[b]) {
      const rows = Math.min(ar1, br1) - Math.max(ar0, br0) + 1, cols = Math.min(ac1, bc1) - Math.max(ac0, bc0) + 1;
      if (rows > 0 && cols > 0) continue;
      apart++;
      if ((rows > 0 && cols === 0) || (cols > 0 && rows === 0)) side++;
    }
    touch[a][b] = touch[b][a] = apart ? side / apart : 0;
  }
  // Let each number in turn take the crop its likely neighbours use least, until nothing changes. The best of a few starts wins.
  let out: number[] = [], least = Infinity;
  const rnd = scatter(n * 7919 + 13);
  for (let start = 0; start < 12; start++) {
    const pick = p.clues.map((_, k) => (start ? Math.floor(rnd() * CROPS) : k % CROPS));
    let total = 0;
    for (let round = 0, moved = true; moved && round < 30; round++) {
      moved = false;
      total = 0;
      for (let k = 0; k < n; k++) {
        const cost = Array<number>(CROPS).fill(0);
        pick.forEach((c, j) => { if (j !== k) cost[c] += touch[k][j]; });
        const best = cost.indexOf(Math.min(...cost));
        if (cost[best] < cost[pick[k]] - 1e-9) { pick[k] = best; moved = true; }
        total += cost[pick[k]];
      }
    }
    if (total < least) { least = total; out = pick; }
  }
  cropCache.set(p, out);
  return out;
}

/** A finished field seen from the air: a crop inside a hedge. The crop fades in once as it is sown. u is the size of a cell. */
function Field({ crop, x, y, w, h, u, delay = 0 }: { crop: number; x: number; y: number; w: number; h: number; u: number; delay?: number }) {
  const id = useId(), k = u / 43, e = 2 * k;
  const ix = x + e, iy = y + e, iw = w - 2 * e, ih = h - 2 * e;
  // Rows run the long way, a whole number of them, so every field starts and ends on a full row.
  const rows = (gap: number) => {
    const across = iw >= ih ? ih : iw, n = Math.max(1, Math.round(across / (gap * k)));
    return Array.from({ length: n }, (_, q) => ((q + 0.5) * across) / n).map((o) => (iw >= ih ? `M${ix} ${(iy + o).toFixed(1)}h${iw}` : `M${(ix + o).toFixed(1)} ${iy}v${ih}`)).join('');
  };
  const line = (d: string, col: string, sw: number, dash?: string) => <path d={d} stroke={`var(--rf-${crop}${col})`} strokeWidth={sw * k} strokeDasharray={dash?.split(' ').map((n) => Number(n) * k).join(' ')} strokeLinecap={dash ? 'round' : undefined} />;
  let marks: React.ReactNode;
  if (crop === 0) marks = line(rows(4.4), 'b', 1.3);
  else if (crop === 1) {
    const nx = Math.round(iw / (14 * k)), ny = Math.round(ih / (14 * k));
    const trees = (dx: number, dy: number) => Array.from({ length: nx * ny }, (_, q) => `M${(ix + (((q % nx) + 0.5) * iw) / nx + dx * k).toFixed(1)} ${(iy + ((Math.floor(q / nx) + 0.5) * ih) / ny + dy * k).toFixed(1)}h0`).join('');
    marks = <g strokeLinecap="round">{line(trees(1.2, 1.8), 'c', 9.8)}{line(trees(0, 0), 'b', 9.6)}{line(trees(-1.2, -1.3), 'd', 4.8)}</g>;
  } else if (crop === 2) marks = <>{line(rows(8), 'b', 5)}{line(rows(8), 'c', 2, '0.1 4.4')}</>;
  else if (crop === 3) marks = line(rows(7), 'b', 3);
  else if (crop === 4) marks = <>{line(rows(9), 'b', 5.4)}{line(rows(9), 'c', 1.8, '3 4')}</>;
  else marks = <>{line(rows(13), 'b', 1.8)}{line(rows(3.3), 'c', 0.7)}</>;
  return (
    <g className="rc-in">
      <rect x={x} y={y} width={w} height={h} rx={6.5 * k} fill="var(--rf-hedge)" />
      <clipPath id={id}><rect x={ix} y={iy} width={iw} height={ih} rx={4.8 * k} /></clipPath>
      <rect x={ix} y={iy} width={iw} height={ih} rx={4.8 * k} fill={`var(--rf-${crop}a)`} />
      <g clipPath={`url(#${id})`}><g className="rf-grow" style={{ animationDelay: `${delay}s` }} fill="none">{marks}</g></g>
    </g>
  );
}

/** A number: dark on bare soil, white with a dark rim once it stands in its finished field. */
function Num({ x, y, u, n, crop, over }: { x: number; y: number; u: number; n: number | string; crop?: number; over?: boolean }) {
  const text = { x, y: y + u * 0.02, textAnchor: 'middle', dominantBaseline: 'central', fontSize: u * 0.6, fontWeight: 750, className: 'num' } as const;
  if (crop === undefined) return <text {...text} fill={over ? 'var(--rf-over)' : 'var(--rf-ink)'}>{n}</text>;
  return <text {...text} fill="#fff" stroke={`var(--rf-${crop}n)`} strokeWidth={u * 0.13} strokeLinejoin="round" paintOrder="stroke">{n}</text>;
}

function Board({ p, st, commit, marks, width, readOnly, solved }: BoardProps<Rects>) {
  const R = p.rows, C = p.cols;
  const pad = 8;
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

  const bx = boxes(p, st.v), crops = cropsOf(p);
  const els: React.ReactNode[] = [], fields: React.ReactNode[] = [], over: React.ReactNode[] = [];
  els.push(<rect key="bg" width={W} height={H} rx={12} fill="var(--rf-bg)" />);
  els.push(<rect key="land" x={pad} y={pad} width={C * cell} height={R * cell} rx={cell * 0.14} fill="var(--rf-seam)" />);
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    els.push(<rect key={`e${i}`} x={x + 1.3} y={y + 1.3} width={cell - 2.6} height={cell - 2.6} rx={cell * 0.12} fill="var(--rf-soil)" />);
  }
  bx.forEach((b, k) => {
    if (!b.n) return;
    const x = pad + b.c0 * cell, y = pad + b.r0 * cell, w = (b.c1 - b.c0 + 1) * cell, h = (b.r1 - b.r0 + 1) * cell;
    if (b.n !== p.clues[k].n) {
      // Not the right size yet: staked out with a dashed fence, red once it is too big.
      const big = b.n > p.clues[k].n;
      fields.push(<g key={`p${k}-${b.n}`} className="rc-in"><rect x={x + 1.3} y={y + 1.3} width={w - 2.6} height={h - 2.6} rx={cell * 0.12} fill={big ? 'var(--rf-plot-over)' : 'var(--rf-plot)'} />
        <rect x={x + 3} y={y + 3} width={w - 6} height={h - 6} rx={cell * 0.1} fill="none" stroke={big ? 'var(--rf-over)' : 'var(--rf-fence)'} strokeWidth={2.2} strokeDasharray="6 4" /></g>);
      return;
    }
    fields.push(<Field key={`c${k}-${b.r0}-${b.c0}-${b.r1}-${b.c1}${solved ? 's' : ''}`} crop={crops[k]} x={x - 0.4} y={y - 0.4} w={w + 0.8} h={h + 0.8} u={cell} delay={solved ? (b.c0 + b.r0) * 0.12 : 0} />);
  });
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    const wrong = marks.wrong.has(i);
    if (wrong) over.push(<rect key={`w${i}`} x={x + 4} y={y + 4} width={cell - 8} height={cell - 8} rx={cell * 0.15} fill="none" stroke="var(--error)" strokeWidth={2.2} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) over.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--accent)" fillOpacity={0.14} />);
    if (marks.hl.has(i)) over.push(<HintRing key={`h${i}`} x={x} y={y} s={cell} />);
  }
  els.push(...fields, ...over);
  p.clues.forEach((q, k) => {
    const cx = pad + (q.i % C) * cell + cell / 2, cy = pad + Math.floor(q.i / C) * cell + cell / 2;
    const n = bx[k].n;
    els.push(<g key={`q${k}`} pointerEvents="none"><Num x={cx} y={cy} u={cell} n={q.n} crop={n === q.n ? crops[k] : undefined} over={n > q.n} /></g>);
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
  const draw = (ch: string, s: number) => <Num x={s / 2} y={s / 2} u={s * 0.86} n={ch} />;
  const land = { draw, fill: () => 'var(--rf-soil)', bed: 'var(--rf-seam)' };
  // Fields over the soil: row, column, height, width, the crop and its number, with where the number stands.
  type Plot = { at: [number, number, number, number]; crop: number; n: number; in: [number, number]; bad?: boolean };
  const plots = (list: Plot[], s: number) => list.map(({ at: [r, c, h, w], crop, n, in: [nr, nc], bad }) => (
    <g key={`${r}${c}`} className="ht-pop">
      {bad ? <><rect x={c * s + 1} y={r * s + 1} width={w * s - 2} height={h * s - 2} rx={s * 0.12} fill="var(--rf-plot-over)" /><rect x={c * s + 3} y={r * s + 3} width={w * s - 6} height={h * s - 6} rx={s * 0.1} fill="none" stroke="var(--rf-over)" strokeWidth={2.2} strokeDasharray="6 4" /></>
        : <Field crop={crop} x={c * s} y={r * s} w={w * s} h={h * s} u={s} />}
      <Num x={(nc + 0.5) * s} y={(nr + 0.5) * s} u={s * 0.86} n={n} crop={bad ? undefined : crop} over={bad} />
    </g>
  ));
  const G = '4../..3/.2.';
  const all: Plot[] = [{ at: [0, 0, 2, 2], crop: 1, n: 4, in: [0, 0] }, { at: [0, 2, 3, 1], crop: 0, n: 3, in: [1, 2] }, { at: [2, 0, 1, 2], crop: 2, n: 2, in: [2, 1] }];
  const two: Plot = { at: [0, 0, 1, 2], crop: 4, n: 2, in: [0, 1] };
  return (
    <HowTo
      goal="Split the whole grid into rectangular fields, each holding one number that equals its area."
      rules={[
        { show: <Scene {...land} cell={42} frames={[G, G, G, G]} over={(k, s) => plots(all.slice(0, k), s)} />, text: 'Split the whole grid into rectangular fields, each holding exactly one number.' },
        { show: <Pair good={<Scene {...land} cell={36} frames={['.2.']} over={(_k, s) => plots([two], s)} />} bad={<Scene {...land} cell={36} frames={['.2.']} over={(_k, s) => plots([{ ...two, at: [0, 0, 1, 3], bad: true }], s)} />} />, text: 'The number is the field’s area: a 6 could be 1×6, 2×3, 3×2 or 6×1.' },
      ]}
      controls={[['drag', 'Drag from corner to corner to draw a box'], ['tap', 'Tap a box to remove it']]}
      notes={['A box of the right size grows a crop. Until then it is only fenced off.', 'A number turns red if the box drawn round it is too big.']}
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
    // r, c, h, w, crop, clue
    [0, 0, 2, 2, 1, 4], [0, 2, 1, 3, 0, 3], [1, 2, 2, 1, 3, 2], [1, 3, 2, 2, 2, 4], [0, 5, 3, 2, 4, 6],
    [2, 0, 3, 1, 5, 3], [2, 1, 2, 1, 4, 2], [3, 2, 2, 3, 0, 6], [3, 5, 2, 2, 1, 4], [4, 1, 1, 1, 2, 1],
  ];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--rects-sky)" />
      <rect x={ox - 5} y={oy - 5} width={7 * s + 10} height={5 * s + 10} rx="12" fill="var(--rf-bg)" />
      {boxes.map(([r, c, h, w, crop, n], k) => (
        <g key={k}>
          <Field crop={crop} x={ox + c * s} y={oy + r * s} w={w * s} h={h * s} u={s} />
          <Num x={ox + c * s + s / 2} y={oy + r * s + s / 2} u={s} n={n} crop={crop} />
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
