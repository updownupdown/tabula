import { useId, useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std } from '../../app/HowTo';
import { BOAT, deductions, LH, LHData, load, TECHNIQUES, WATER } from './engine';
import { useBig, useViewport, WIDE } from '../../app/layout';

const pack = lazyPack<LHData>('lighthouses', () => import('../../packs/lighthouses.json'));

export const Boat = ({ x, y, s, wrong }: { x: number; y: number; s: number; wrong?: boolean }) => (
  <g pointerEvents="none">
    <path d={`M${x - s * 0.26} ${y + s * 0.3}q${s * 0.13} -${s * 0.05} ${s * 0.26} 0t${s * 0.26} 0`} fill="none" stroke="var(--lh-wake)" strokeWidth={Math.max(1.2, s * 0.035)} strokeLinecap="round" />
    <path d={`M${x - s * 0.3} ${y + s * 0.06}H${x + s * 0.3}L${x + s * 0.2} ${y + s * 0.24}H${x - s * 0.2}Z`} fill={wrong ? 'var(--error)' : 'var(--lh-hull)'} />
    <path d={`M${x - s * 0.27} ${y + s * 0.1}H${x + s * 0.27}`} stroke={wrong ? 'var(--error)' : 'var(--lh-deck)'} strokeWidth={Math.max(1, s * 0.03)} />
    <path d={`M${x + s * 0.02} ${y - s * 0.3}V${y + s * 0.02}H${x - s * 0.22}Z`} fill={wrong ? 'var(--error)' : 'var(--lh-sail)'} />
    <path d={`M${x + s * 0.06} ${y - s * 0.22}V${y + s * 0.02}H${x + s * 0.2}Z`} fill={wrong ? 'var(--error)' : 'var(--lh-sail-2)'} />
  </g>
);

type Lamp = 'open' | 'done' | 'over';

/** A lighthouse seen from above: the lamp, with its number, inside the gallery and its railing. */
export const Tower = ({ x, y, s, n, state }: { x: number; y: number; s: number; n: number; state: Lamp }) => (
  <g pointerEvents="none">
    <circle cx={x} cy={y} r={s * 0.46} fill="var(--lh-gallery)" />
    {state !== 'open' && <circle cx={x} cy={y} r={s * 0.46} fill="none" stroke={state === 'over' ? 'var(--lh-lamp-over)' : 'var(--lh-rail)'} strokeWidth={Math.max(1, s * 0.03)} strokeDasharray={`${s * 0.045} ${s * 0.062}`} />}
    <circle cx={x} cy={y} r={s * 0.365} fill={state === 'over' ? 'var(--lh-lamp-over)' : state === 'done' ? 'var(--lh-lamp-lit)' : 'var(--lh-lamp)'} style={{ transition: 'fill .3s' }} />
    <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.46} fontWeight={700} fill={state === 'over' ? 'var(--lh-num-over)' : state === 'done' ? 'var(--lh-num-lit)' : 'var(--lh-num)'} className="num">{n}</text>
  </g>
);

/** A lit lighthouse: a soft halo, and beams along its row and column. */
const Glow = ({ x, y, s, id, W, H, pad }: { x: number; y: number; s: number; id: string; W: number; H: number; pad: number }) => (
  <g className="lh-glow" pointerEvents="none" style={{ transformOrigin: `${x}px ${y}px` }}>
    <rect x={pad} y={y - s * 0.24} width={W - pad * 2} height={s * 0.48} fill={`url(#${id}h)`} opacity={0.45} />
    <rect x={x - s * 0.24} y={pad} width={s * 0.48} height={H - pad * 2} fill={`url(#${id}v)`} opacity={0.45} />
    <circle cx={x} cy={y} r={s * 0.75} fill={`url(#${id}g)`} />
  </g>
);

/** Gradients for the glow, keyed so a board and the rules demo can share a page. */
const GlowDefs = ({ id }: { id: string }) => (
  <defs>
    <radialGradient id={`${id}g`}>
      <stop offset="0" stopColor="var(--lh-glow)" stopOpacity="0.75" />
      <stop offset="0.6" stopColor="var(--lh-glow)" stopOpacity="0.18" />
      <stop offset="1" stopColor="var(--lh-glow)" stopOpacity="0" />
    </radialGradient>
    <linearGradient id={`${id}h`} x1="0" x2="1"><stop offset="0" stopColor="var(--lh-glow)" stopOpacity="0" /><stop offset="0.5" stopColor="var(--lh-glow)" stopOpacity="0.55" /><stop offset="1" stopColor="var(--lh-glow)" stopOpacity="0" /></linearGradient>
    <linearGradient id={`${id}v`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--lh-glow)" stopOpacity="0" /><stop offset="0.5" stopColor="var(--lh-glow)" stopOpacity="0.55" /><stop offset="1" stopColor="var(--lh-glow)" stopOpacity="0" /></linearGradient>
  </defs>
);

/** A few tufts of grass on an island cell, placed the same way every time. */
function Tufts({ x, y, s, i }: { x: number; y: number; s: number; i: number }) {
  const h = (k: number) => { const t = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return t - Math.floor(t); };
  const spots = [[[0.5, 0.56]], [[0.34, 0.42], [0.66, 0.66]], [[0.66, 0.4], [0.36, 0.66]]][i % 3];
  const w = Math.max(1.2, s * 0.032);
  return (
    <g pointerEvents="none" fill="none" stroke="var(--lh-blade)" strokeWidth={w} strokeLinecap="round">
      {spots.map(([px, py], k) => {
        const cx = x + s * (px + (h(k + 5) - 0.5) * 0.14), cy = y + s * (py + (h(k + 9) - 0.5) * 0.14), t = s * (0.08 + h(k) * 0.03);
        return <path key={k} d={`M${cx - t * 0.7} ${cy}q${t * 0.1} ${-t * 0.6} ${-t * 0.25} ${-t * 1.1}M${cx} ${cy}v${-t * 1.4}M${cx + t * 0.7} ${cy}q${-t * 0.1} ${-t * 0.6} ${t * 0.25} ${-t * 1.1}`} />;
      })}
    </g>
  );
}

/** Islands: each lighthouse and the rocks around it, drawn as one shape. */
function Islands({ p, cell, pad, grow, fill }: { p: LH; cell: number; pad: number; grow: number; fill: string }) {
  const { rows: R, cols: C } = p;
  const land = (r: number, c: number) => r >= 0 && c >= 0 && r < R && c < C && (p.light[r * C + c] >= 0 || p.shore[r * C + c]);
  const out = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    if (!land(r, c)) continue;
    const x = pad + c * cell, y = pad + r * cell;
    out.push(<rect key={`c${r}-${c}`} x={x - grow} y={y - grow} width={cell + grow * 2} height={cell + grow * 2} rx={cell * 0.3 + grow} fill={fill} />);
    if (land(r, c + 1)) out.push(<rect key={`h${r}-${c}`} x={x + cell / 2} y={y - grow} width={cell} height={cell + grow * 2} fill={fill} />);
    if (land(r + 1, c)) out.push(<rect key={`v${r}-${c}`} x={x - grow} y={y + cell / 2} width={cell + grow * 2} height={cell} fill={fill} />);
    if (land(r, c + 1) && land(r + 1, c) && land(r + 1, c + 1)) out.push(<rect key={`q${r}-${c}`} x={x + cell / 2} y={y + cell / 2} width={cell} height={cell} fill={fill} />);
  }
  return <g pointerEvents="none">{out}</g>;
}

/** Rocks along the shore: a few stones on each island side that meets the sea. */
function Rocks({ p, cell, pad }: { p: LH; cell: number; pad: number }) {
  const { rows: R, cols: C } = p;
  const land = (r: number, c: number) => r >= 0 && c >= 0 && r < R && c < C && (p.light[r * C + c] >= 0 || p.shore[r * C + c]);
  const out: React.ReactElement[] = [];
  const h = (k: number) => { const t = Math.sin(k * 12.9898) * 43758.5453; return t - Math.floor(t); };
  const at = cell * 0.13;
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    if (!land(r, c)) continue;
    const x = pad + c * cell, y = pad + r * cell, i = r * C + c;
    // Sides: up, right, down, left. Each open side gets stones at a third and two thirds.
    const sides: [boolean, (t: number) => [number, number]][] = [
      [!land(r - 1, c), (t) => [x + t * cell, y + at]],
      [!land(r, c + 1), (t) => [x + cell - at, y + t * cell]],
      [!land(r + 1, c), (t) => [x + t * cell, y + cell - at]],
      [!land(r, c - 1), (t) => [x + at, y + t * cell]],
    ];
    sides.forEach(([open, pt], k) => {
      if (!open) return;
      [0.3, 0.7].forEach((t, j) => {
        const n = i * 8 + k * 2 + j, [cx, cy] = pt(t + (h(n) - 0.5) * 0.12), rr = cell * (0.045 + h(n + 99) * 0.025);
        out.push(<ellipse key={n} cx={cx} cy={cy} rx={rr * 1.25} ry={rr} fill="var(--lh-stone)" />);
      });
    });
  }
  return <g pointerEvents="none">{out}</g>;
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<LH>) {
  const { rows: R, cols: C } = p;
  const pad = 8;
  const vp = useViewport();
  // Small boards grow to fill the screen, as far as the height allows.
  const tall = Math.floor((vp.h - (vp.w >= WIDE ? 250 : 330)) / (R + 0.7));
  const cell = Math.max(22, Math.min(64 * useBig(), (width - pad * 2) / C, tall));
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const gid = `lh${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const gesture = useRef<{ start: number; drag: boolean; mode: 0 | 2; cur: typeof st; long?: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);

  // Rock cells can't take a boat; they only answer a tap if an old save left one there.
  const playable = (i: number) => p.light[i] < 0 && (!p.shore[i] || st.v[i] === BOAT);
  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    if (c < 0 || rr < 0 || c >= C || rr >= R) return -1;
    const i = rr * C + c;
    return playable(i) ? i : -1;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const g: NonNullable<typeof gesture.current> = { start: i, drag: false, mode: st.v[i] === WATER ? 0 : 2, cur: cloneSt(st) };
    // Holding marks water (or clears it), like Tents.
    g.timer = holdMark(() => gesture.current === g && !g.drag, () => {
      g.long = true;
      const next = cloneSt(st);
      next.v[i] = p.shore[i] || st.v[i] === WATER ? 0 : WATER;
      commit(next, 'soft');
    });
    gesture.current = g;
  };
  const paint = (g: NonNullable<typeof gesture.current>, i: number) => {
    if (p.shore[i]) return;
    if (g.mode === 2 && g.cur.v[i] === 0) g.cur.v[i] = WATER;
    else if (g.mode === 0 && g.cur.v[i] === WATER) g.cur.v[i] = 0;
  };
  const move = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || g.long) return;
    const i = cellAt(e);
    if (i < 0 || (i === g.start && !g.drag)) return;
    // Dragging marks water (or clears it if the drag started on water).
    if (!g.drag) { g.drag = true; clearTimeout(g.timer); paint(g, g.start); }
    paint(g, i);
    preview(cloneSt(g.cur));
  };
  const up = () => {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    clearTimeout(g.timer);
    if (g.long) return;
    if (g.drag) { commit(g.cur, 'soft'); return; }
    preview(null);
    const next = cloneSt(st);
    next.v[g.start] = p.shore[g.start] ? 0 : cyc3(st.v[g.start], 1, 2);
    commit(next, next.v[g.start] === BOAT ? 'place' : 'soft');
  };

  const sea = [], land = [], glow = [], top = [];
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    const L = p.light[i];
    const ring = (k: string, fill = false) => <rect key={k} className={fill ? 'hl' : undefined} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={fill ? 3 : 2.5} />;
    if (L >= 0) {
      const seen = p.cross.get(i)!.flat().filter((j) => st.v[j] === BOAT).length;
      const state: Lamp = seen > L ? 'over' : seen === L ? 'done' : 'open';
      if (state === 'done') glow.push(<Glow key={`g${i}`} x={x + cell / 2} y={y + cell / 2} s={cell} id={gid} W={W} H={H} pad={pad} />);
      top.push(<Tower key={`t${i}`} x={x + cell / 2} y={y + cell / 2} s={cell} n={L} state={state} />);
      if (marks.focus.has(i) || marks.hl.has(i)) top.push(ring(`f${i}`));
      continue;
    }
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    if (p.shore[i]) {
      land.push(<Tufts key={`p${i}`} x={x} y={y} s={cell} i={i} />);
      if (v === BOAT) top.push(<Boat key={`b${i}`} x={x + cell / 2} y={y + cell / 2} s={cell} wrong />);
      if (marks.focus.has(i) || marks.hl.has(i)) top.push(ring(`f${i}`));
      continue;
    }
    sea.push(<rect key={i} x={x + cell * 0.04} y={y + cell * 0.04} width={cell * 0.92} height={cell * 0.92} rx={cell * 0.18} fill={v === WATER ? 'var(--lh-water)' : 'var(--lh-sea)'} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) sea.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.14} fill="var(--accent)" fillOpacity={0.1} stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) top.push(ring(`h${i}`, true));
    if (v === BOAT) sea.push(<Boat key={`b${i}`} x={x + cell / 2} y={y + cell / 2} s={cell} wrong={wrong} />);
    else if (v === WATER) {
      const sw = Math.max(1.4, cell * 0.05), stroke = wrong ? 'var(--error)' : 'var(--lh-wave)';
      sea.push(
        <g key={`w${i}`} fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" pointerEvents="none">
          <path d={`M${x + cell * 0.16} ${y + cell * 0.36}q${cell * 0.065} -${cell * 0.08} ${cell * 0.13} 0t${cell * 0.13} 0t${cell * 0.13} 0`} />
          <path d={`M${x + cell * 0.45} ${y + cell * 0.68}q${cell * 0.065} -${cell * 0.08} ${cell * 0.13} 0t${cell * 0.13} 0`} opacity={0.6} />
        </g>,
      );
    }
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0, overflow: 'hidden', background: 'var(--lh-bed)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { gesture.current = null; preview(null); }} role="group" aria-label={`${C} by ${R} lighthouses puzzle`} style={{ touchAction: 'none', display: 'block' }}>
        <GlowDefs id={gid} />
        <rect width={W} height={H} fill="var(--lh-bed)" />
        <g>
          {sea}
          {/* A rocky shore, then grass, both still in the dark. */}
          <Islands p={p} cell={cell} pad={pad} grow={-cell * 0.04} fill="var(--lh-rock-dark)" />
          <Islands p={p} cell={cell} pad={pad} grow={-cell * 0.09} fill="var(--lh-shore)" />
          <Islands p={p} cell={cell} pad={pad} grow={-cell * 0.2} fill="var(--lh-grass)" />
          <Rocks p={p} cell={cell} pad={pad} />
          {land}
          {glow}
        </g>
        {top}
      </svg>
    </div>
  );
}

function Rules() {
  // "2" a lighthouse that sees two boats, "b" a boat, "r" rock round a lighthouse, "~" open water.
  const art = (ch: string, s: number) => {
    if (ch >= '0' && ch <= '9') return <g><circle cx={s / 2} cy={s / 2} r={s * 0.32} fill="var(--lh-lamp)" stroke="var(--lh-tower)" strokeWidth={1.6} /><text x={s / 2} y={s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.36} fontWeight={700} fill="var(--lh-num)" className="num">{ch}</text></g>;
    if (ch === 'b') return <path d={`M${s * 0.2} ${s * 0.52}h${s * 0.6}l${-s * 0.1} ${s * 0.16}h${-s * 0.4}z M${s / 2} ${s * 0.22}v${s * 0.28}l${s * 0.2} 0z`} fill="var(--lh-hull)" />;
    if (ch === 'r' || ch === '~') return null;
    return undefined;
  };
  const { draw, fill } = std({ extra: art, fillExtra: (ch) => (ch === 'r' || (ch >= '0' && ch <= '9') ? 'var(--lh-grass)' : ch === '~' ? 'var(--lh-water)' : 'var(--lh-sea)') });
  const sc = (g: string, m?: string) => <Scene draw={draw} fill={fill} cell={28} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Place boats so every lighthouse sees exactly its number of them along its row and column."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={34} frames={[{ g: '...../.rrr./.r2r./.rrr./.....', m: '..a../..a../aa.aa/..a../..a..' }, '..b../.rrr./.r2r./.rrr./.....', '..b../.rrr./br2r./.rrr./.....']} />, text: 'Each lighthouse counts the boats in its whole row and column together.' },
        { show: <Pair good={sc('b.b/.../b..')} bad={sc('b../.b./...', 'r../.r./...')} />, text: 'Boats take one cell and never touch each other, not even at a corner.' },
        { show: <Scene draw={draw} fill={fill} cell={30} frames={['.../.1./...', 'rrr/r1r/rrr']} />, text: 'Boats never touch a lighthouse either, so the cells around it are rock.' },
      ]}
      controls={[['tap', 'Boat, then water, then clear'], ['hold', 'Water straight away'], ['drag', 'Water on several. Start on water to clear.']]}
      notes={['Every boat is in the row or column of at least one lighthouse.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Lighthouses comes from the world of puzzle contests, where it grew out of the many variations on placing a fleet in a grid. It strips that idea right down: every boat is a single cell, and the only clues are the lighthouses watching the sea.</p>
      <p>Because a lighthouse sees its whole row and column at once, the clues overlap in interesting ways. Start where a 0 clears whole lines, or where a lighthouse needs every free cell it has.</p>
    </>
  );
}

function Art() {
  const s = 46, ox = -6, oy = -2;
  const grid = [
    '.b..2..b',
    '...b...0',
    '1......b',
    '..b..3..',
    '......b.',
  ];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--lighthouses-sky)" />
      {grid.map((row, r) => [...row].map((ch, c) => {
        const x = ox + c * s, y = oy + r * s;
        const lh = /\d/.test(ch);
        return (
          <g key={`${r}${c}`}>
            <rect x={x + 2} y={y + 2} width={s - 4} height={s - 4} rx="9" fill={lh ? 'var(--lh-sand)' : 'var(--lh-sea)'} />
            {lh && <Tower x={x + s / 2} y={y + s / 2} s={s} n={Number(ch)} state="open" />}
            {ch === 'b' && <Boat x={x + s / 2} y={y + s / 2} s={s} />}
          </g>
        );
      }))}
    </svg>
  );
}

export const lighthouses: PuzzleDef<LHData, LH> = {
  id: 'lighthouses',
  name: 'Lighthouses',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (_p, st) => { const n = st.v.filter((x) => x === BOAT).length; return `${n} boat${n === 1 ? '' : 's'} placed`; },
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x === BOAT && !sol[i]) || (x === WATER && sol[i])) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === BOAT) === (sol[i] === 1)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x ? BOAT : 0)) }),
  // Rocks around a lighthouse are settled from the start, so hints never ask for them.
  deductions: (p, st) => deductions(p, Uint8Array.from(st.v, (x, i) => (p.shore[i] && !x ? WATER : x))),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--lighthouses)', tint: 'var(--lighthouses-tint)', ink: 'var(--lighthouses-ink)', sky: 'var(--lighthouses-sky)', fade: 'var(--lighthouses-fade)' },
  kicker: 'Puzzle contests · 2000s',
  intro: 'Moor single-cell boats so each lighthouse sees its number across its row and column. Boats never touch.',
  howTo: 'Tap for a boat, again for water. Hold or drag for water.',
};
