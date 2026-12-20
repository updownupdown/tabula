import { useMemo, useRef } from 'react';
import { haptic } from '../../app/sound';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3, holdMs, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std, Walls, SHADE_CONTROLS } from '../../app/HowTo';
import { deductions, load, pieceIn, SHADED, Tetro, TetroData, TECHNIQUES, WHITE } from './engine';
import { useBig } from '../../app/layout';
import { blobCell } from '../theme';

const pack = lazyPack<TetroData>('tetro', () => import('../../packs/tetro.json'));

const SHAPE_FILL = ['var(--tt-l)', 'var(--tt-i)', 'var(--tt-t)', 'var(--tt-s)'];

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Tetro>) {
  const R = p.rows, C = p.cols;
  const pad = 8;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ start: number; val: number; painting: boolean; long: boolean; timer?: ReturnType<typeof setTimeout>; next: St } | null>(null);

  // Finished pieces take their shape's colour. A region with too many shaded cells shows red, and so do
  // two finished pieces of the same shape that touch across a border. A fully shaded 2×2 gets a red ring.
  const { shapeOf, over, pools } = useMemo(() => {
    const shapeOf = new Int8Array(R * C).fill(-1);
    const over = new Set<number>();
    p.cells.forEach((cs, k) => {
      const f = pieceIn(p, st.v, k);
      if (f) for (const x of f.cells) shapeOf[x] = f.shape;
      const sh = cs.filter((x) => st.v[x] === SHADED);
      if (sh.length > 4) for (const x of sh) over.add(x);
    });
    for (let i = 0; i < R * C; i++) for (const j of p.nb[i]) {
      if (p.region[i] === p.region[j] || shapeOf[i] < 0 || shapeOf[i] !== shapeOf[j]) continue;
      for (const k of [p.region[i], p.region[j]]) p.cells[k].forEach((x) => { if (shapeOf[x] >= 0) over.add(x); });
    }
    const pools: number[] = [];
    for (let r = 0; r + 1 < R; r++) for (let c = 0; c + 1 < C; c++) {
      const i = r * C + c;
      if ([i, i + 1, i + C, i + C + 1].every((x) => st.v[x] === SHADED)) pools.push(i);
    }
    return { shapeOf, over, pools };
  }, [p, st, R, C]);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= C || rr >= R ? -1 : rr * C + c;
  };
  const cycle = (v: number) => cyc3(v, SHADED, WHITE);
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const cur = { start: i, val: cycle(st.v[i]), painting: false, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined, next: cloneSt(st) };
    // Holding dots a cell as white (or clears that dot). A right-click already does (see cyc3), and can then drag.
    if (!press.alt) cur.timer = setTimeout(() => {
      if (g.current !== cur || cur.painting) return;
      cur.long = true;
      const next = cloneSt(st);
      next.v[i] = st.v[i] === WHITE ? 0 : WHITE;
      haptic(15);
      commit(next, 'soft');
    }, holdMs(420));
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

  const els = [], blocks = [], lines = [];
  // Shaded cells in one region join into one painted wooden block.
  const sh = (i: number, r: number, c: number) => r >= 0 && c >= 0 && r < R && c < C && st.v[r * C + c] === SHADED && p.region[r * C + c] === p.region[i];
  const gi = Math.max(2, cell * 0.06), rad = cell * 0.17;
  for (let i = 0; i < R * C; i++) {
    const c = i % C, r = Math.floor(i / C);
    const x = pad + c * cell, y = pad + r * cell;
    const v = st.v[i];
    els.push(<rect key={`t${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.12} fill="var(--tt-cell)" />);
    if (v === SHADED) {
      const wrong = marks.wrong.has(i) || over.has(i);
      const fill = wrong ? 'var(--error)' : shapeOf[i] >= 0 ? SHAPE_FILL[shapeOf[i]] : 'var(--tt-shade)';
      const d = blobCell(x, y, cell, { l: sh(i, r, c - 1), r: sh(i, r, c + 1), t: sh(i, r - 1, c), b: sh(i, r + 1, c) },
        { tl: sh(i, r - 1, c - 1), tr: sh(i, r - 1, c + 1), br: sh(i, r + 1, c + 1), bl: sh(i, r + 1, c - 1) }, gi, rad);
      blocks.push(
        <g key={`s${i}`} className="shade-in">
          <path d={d} fill="rgba(40,25,10,0.22)" transform={`translate(0 ${Math.max(1.5, cell * 0.045)})`} />
          <path d={d} fill={fill} style={{ transition: 'fill 250ms ease' }} />
          <clipPath id={`ttc${i}`}><path d={d} /></clipPath>
          <g clipPath={`url(#ttc${i})`} stroke="var(--tt-grain)" strokeWidth={1} fill="none">
            {[0.2, 0.42, 0.63, 0.84].map((f, k) => <path key={k} d={`M${x - 1} ${y + cell * f}q${cell * 0.25} ${(((r * 7 + k * 3) % 5) - 2) * 0.6} ${cell * 0.5} 0t${cell * 0.5 + 2} 0`} />)}
          </g>
        </g>,
      );
    }
    if (v === WHITE) { const k = Math.max(3.5, cell * 0.08); els.push(<path key={`d${i}`} d={`M${x + cell / 2 - k} ${y + cell / 2 - k}l${2 * k} ${2 * k}M${x + cell / 2 + k} ${y + cell / 2 - k}l${-2 * k} ${2 * k}`} stroke={marks.wrong.has(i) ? 'var(--error)' : 'var(--tt-x)'} strokeWidth={2} strokeLinecap="round" />); }
    if (marks.focus.has(i) && !marks.hl.has(i)) blocks.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={6} fill="var(--accent)" fillOpacity={0.14} />);
    if (marks.hl.has(i)) blocks.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={6} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    if (c + 1 < C && p.region[i] !== p.region[i + 1]) lines.push(<path key={`v${i}`} d={`M${x + cell} ${y}V${y + cell}`} stroke="var(--tt-wall)" strokeWidth={3} strokeLinecap="round" />);
    if (r + 1 < R && p.region[i] !== p.region[i + C]) lines.push(<path key={`h${i}`} d={`M${x} ${y + cell}H${x + cell}`} stroke="var(--tt-wall)" strokeWidth={3} strokeLinecap="round" />);
  }
  for (const i of pools) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    blocks.push(<rect key={`q${i}`} className="th-pop th-piece" pointerEvents="none" x={x + 2} y={y + 2} width={cell * 2 - 4} height={cell * 2 - 4} rx={cell * 0.2} fill="var(--error)" fillOpacity={0.18} stroke="var(--error)" strokeWidth={3} />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--tt-board)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { if (g.current) clearTimeout(g.current.timer); g.current = null; preview(null); }} role="group" aria-label={`${R} by ${C} tetromino puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={H} rx={cell * 0.3} fill="var(--tt-board)" />
        {els}{lines}{blocks}
        <rect x={pad} y={pad} width={C * cell} height={R * cell} rx={cell * 0.12} fill="none" stroke="var(--tt-wall)" strokeWidth={3} />
      </svg>
    </div>
  );
}

function Rules() {
  const { draw, fill } = std({ shade: 'var(--tetro)' });
  const walls = (map: string) => (_: number, s: number) => <Walls map={map} s={s} color="var(--tt-wall)" />;
  return (
    <HowTo
      goal="Shade one four-cell shape in every region so all the shapes join up, no two alike touch and no 2×2 block is shaded."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={32} over={walls('aaab/aabb/aabb')} frames={['..../..../....', '#.../#.../....', '#.../#.../##..', '#..#/#.##/###.']} />, text: 'In every outlined region, shade four cells that join up into one shape: an L, I, T or S.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={26} over={walls('aabb/aabb/aabb')} frames={['#..#/#.##/##.#']} />} bad={<Scene draw={draw} fill={fill} cell={26} over={walls('aabb/aabb/aabb')} frames={[{ g: '#..#/#..#/####', m: 'r..r/r..r/rrrr' }]} />} />, text: 'Two of the same shape never touch across a border. Turned or mirrored shapes count as the same.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={28} frames={['##./.#./.##']} />} bad={<Scene draw={draw} fill={fill} cell={28} frames={[{ g: '##../..../..##', m: 'rr../..../..rr' }]} />} />, text: 'All the shaded cells join into one piece, across region borders too.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={28} frames={['##./.##']} />} bad={<Scene draw={draw} fill={fill} cell={28} frames={[{ g: '##./##.', m: 'rr./rr.' }]} />} />, text: 'No 2×2 block is ever fully shaded.' },
      ]}
      controls={SHADE_CONTROLS('shade', 'a cross')}
      notes={['A fully shaded 2×2 gets a red ring, and two matching shapes that touch turn red.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This shading puzzle was first published in Japan in the mid-2000s. Its usual name is made from the letters of the four shapes it uses, the same pieces as the falling-block video games.</p>
      <p>The shapes are what make it tick: knowing an S can’t sit beside another S, or that a piece would have to fill a 2×2 block, rules out whole placements at once.</p>
    </>
  );
}

function Art() {
  const s = 40, ox = 43, oy = 14;
  // A 7×6 scene: regions and their pieces.
  const shaded: [number, number, number][] = [
    [0, 0, 1], [1, 0, 1], [2, 0, 1], [3, 0, 1],
    [1, 1, 0], [1, 2, 0], [1, 3, 0], [2, 3, 0],
    [3, 1, 2], [3, 2, 2], [3, 3, 2], [4, 2, 2],
    [2, 4, 3], [2, 5, 3], [3, 5, 3], [3, 6, 3],
    [0, 3, 1], [0, 4, 1], [0, 5, 1], [0, 6, 1],
  ];
  const on = new Map(shaded.map(([r, c, k]) => [`${r},${c}`, k]));
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--tt-sky)" />
      <rect x={ox - 6} y={oy - 6} width={7 * s + 12} height={6 * s + 12} rx="16" fill="var(--tt-board)" />
      {Array.from({ length: 42 }, (_, k) => {
        const r = Math.floor(k / 7), c = k % 7, key = `${r},${c}`, sh = on.get(key);
        return <rect key={key} x={ox + c * s + 2} y={oy + r * s + 2} width={s - 4} height={s - 4} rx="8" fill={sh === undefined ? 'var(--tt-tile)' : SHAPE_FILL[sh]} />;
      })}
    </svg>
  );
}

export const tetro: PuzzleDef<TetroData, Tetro> = {
  id: 'tetro',
  name: 'Tetrominoes',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x === SHADED && sol[i] !== SHADED) || (x === WHITE && sol[i] === SHADED)) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === SHADED) === (sol[i] === SHADED)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === SHADED ? SHADED : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--tetro)', tint: 'var(--tetro-tint)', ink: 'var(--tetro-ink)', sky: 'var(--tt-sky)', fade: 'var(--tetro-fade)' },
  kicker: 'Japan · 2000s',
  intro: 'Shade one tetromino in every region. Same shapes never touch, and all the shading joins up.',
};

