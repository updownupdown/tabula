import { useId, useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, SHADE_CONTROLS } from '../../app/HowTo';
import { deductions, Doubles, DoublesData, EMPTY, load, SHADED, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { outline, regionColours, scatter } from '../shapes';
import { HintRing } from '../theme';

const pack = lazyPack<DoublesData>('doubles', () => import('../../packs/doubles.json'));

/** Gravel paths: along every side where two cells belong to different beds. */
function pathsOf(region: ArrayLike<number>, cols: number, x0: number, y0: number, s: number) {
  let d = '';
  for (let i = 0; i < region.length; i++) {
    const c = i % cols, x = x0 + c * s, y = y0 + Math.floor(i / cols) * s;
    if (c + 1 < cols && region[i] !== region[i + 1]) d += `M${x + s} ${y}v${s}`;
    if (i + cols < region.length && region[i] !== region[i + cols]) d += `M${x} ${y + s}h${s}`;
  }
  return d;
}

/** The garden itself: beds edge to edge in soft colours (a finished one is lawn), with gravel paths between them. */
function Beds({ region, cols, full, ox, oy, s }: { region: number[]; cols: number; full: boolean[]; ox: number; oy: number; s: number }) {
  const tone = tonesOf(region, cols, full.length), rows = region.length / cols, d = pathsOf(region, cols, ox, oy, s);
  const lines = Array.from({ length: cols - 1 }, (_, c) => `M${ox + (c + 1) * s} ${oy}v${rows * s}`).join('') + Array.from({ length: rows - 1 }, (_, r) => `M${ox} ${oy + (r + 1) * s}h${cols * s}`).join('');
  return (
    <g>
      {region.map((b, i) => <rect key={i} x={ox + (i % cols) * s - 0.5} y={oy + Math.floor(i / cols) * s - 0.5} width={s + 1} height={s + 1} style={{ fill: full[b] ? 'var(--db-done)' : `var(--db-bed${tone[b]})`, transition: 'fill 300ms ease' }} />)}
      <path d={lines} stroke="var(--db-line)" strokeWidth={1} fill="none" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={d} stroke="var(--db-path-edge)" strokeWidth={s * 0.14} />
        <path d={d} stroke="var(--db-path)" strokeWidth={s * 0.1} />
      </g>
    </g>
  );
}

/** Clipped hedges: each joined group of cells is one box hedge with a flat top, a shaded side and a shadow on the ground. */
function Hedges({ cells, cols, ox, oy, s, dead, wrong }: { cells: number[]; cols: number; ox: number; oy: number; s: number; dead?: Set<number>; wrong?: Set<number> }) {
  const id = useId();
  const left = new Set(cells), groups: number[][] = [];
  for (const a of cells) {
    if (!left.delete(a)) continue;
    const q = [a];
    for (const i of q) for (const j of [i % cols ? i - 1 : -1, (i + 1) % cols ? i + 1 : -1, i - cols, i + cols]) if (left.delete(j)) q.push(j);
    groups.push(q);
  }
  const body = (q: number[], kind: string) => {
    const d = outline(q, cols, s, ox, oy, s * 0.15, s * 0.12), top = kind === 'wrong' ? 'var(--error)' : `var(--db-${kind}-mid)`;
    return (
      <>
        <path d={d} transform={`translate(0 ${s * 0.065})`} fill={kind === 'wrong' ? 'var(--error)' : `var(--db-${kind}-dark)`} />
        <path d={d} transform={`translate(0 ${s * -0.035})`} fill={top} />
        {kind !== 'wrong' && <path d={outline(q, cols, s, ox, oy, s * 0.21, s * 0.08)} transform={`translate(0 ${s * -0.035})`} fill={`var(--db-${kind}-top)`} />}
        {kind !== 'wrong' && q.map((i) => {
          const rnd = scatter(i * 7919 + 13), leaves = ['', ''], has = (j: number, side: boolean) => side && q.includes(j);
          // Leaves run right up to a side the hedge carries on through.
          const x0 = has(i - 1, i % cols > 0) ? 0.04 : 0.27, x1 = has(i + 1, (i + 1) % cols > 0) ? 0.96 : 0.73, y0 = has(i - cols, true) ? 0.04 : 0.23, y1 = has(i + cols, true) ? 0.92 : 0.69;
          for (let k = 0; k < 18; k++) leaves[k % 2] += `M${(ox + (i % cols) * s + s * (x0 + rnd() * (x1 - x0))).toFixed(1)} ${(oy + Math.floor(i / cols) * s + s * (y0 + rnd() * (y1 - y0))).toFixed(1)}h0`;
          return leaves.map((l, k) => <path key={`${i}-${k}`} d={l} stroke={`var(--db-${kind}-${k ? 'mid' : 'leaf'})`} strokeWidth={s * 0.05} strokeLinecap="round" />);
        })}
      </>
    );
  };
  // Cells that break a rule, or that Check found wrong, show it on their own part of the hedge only.
  const part = (q: number[], set: Set<number> | undefined, kind: string) => {
    const bad = q.filter((i) => set?.has(i));
    if (!bad.length) return null;
    const clip = `${id}${kind}${q[0]}`;
    return (
      <>
        <clipPath id={clip}>{bad.map((i) => <rect key={i} x={ox + (i % cols) * s} y={oy + Math.floor(i / cols) * s} width={s} height={s} />)}</clipPath>
        <g clipPath={`url(#${clip})`}>{body(q, kind)}</g>
      </>
    );
  };
  return (
    <g>
      {groups.map((q) => <path key={q[0]} className="shade-in" d={outline(q, cols, s, ox, oy, s * 0.15, s * 0.12)} transform={`translate(${s * 0.07} ${s * 0.13})`} fill="var(--db-shadow)" />)}
      {groups.map((q) => <g key={q[0]} className="shade-in">{body(q, 'h')}{part(q, dead, 'dead')}{part(q, wrong, 'wrong')}</g>)}
    </g>
  );
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Doubles>) {
  const N = p.size;
  const pad = 0;
  const cell = Math.min(52 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ start: number; val: number; painting: boolean; long: boolean; timer?: ReturnType<typeof setTimeout>; next: St } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * W) / r.height - pad;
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
    // Keep pressing and swipe on to draw crosses along the way, as one step.
    cur.timer = holdMark(() => g.current === cur && !cur.painting, () => { cur.long = true; cur.painting = true; cur.val = st.v[i] === EMPTY ? 0 : EMPTY; cur.next.v[i] = cur.val; preview(cloneSt(cur.next)); });
    g.current = cur;
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur) return;
    const i = cellAt(e);
    if (i < 0 || (i === cur.start && !cur.painting)) return;
    if (!cur.painting) { cur.painting = true; clearTimeout(cur.timer); cur.next.v[cur.start] = cur.val; }
    if (cur.next.v[i] !== cur.val) { cur.next.v[i] = cur.val; preview(cloneSt(cur.next)); }
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (!cur.painting) cur.next.v[cur.start] = cur.val;
    commit(cur.next, cur.val === SHADED ? 'place' : 'soft');
  };

  // Regions with more than two shaded cells, and shaded cells touching two others, show red.
  const over = new Set<number>();
  for (const cells of p.regions) if (cells.filter((i) => st.v[i] === SHADED).length > 2) for (const i of cells) if (st.v[i] === SHADED) over.add(i);
  for (let i = 0; i < N * N; i++) if (st.v[i] === SHADED && p.nb[i].filter((j) => st.v[j] === SHADED).length > 1) over.add(i);

  // A bed holding exactly two hedge cells turns lawn green, so the beds still to do stand out.
  // Unfinished beds are warm soil and flower tones, never green, so a finished one is plain to see.
  const full = p.regions.map((cells) => cells.filter((i) => st.v[i] === SHADED).length === 2);

  const xs: ReactElement[] = [], top: ReactElement[] = [], hedge: number[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    if (st.v[i] === SHADED) hedge.push(i);
    if (st.v[i] === EMPTY) {
      const q = Math.max(3.8, cell * 0.11), cx = x + cell / 2, cy = y + cell / 2;
      xs.push(<path key={`d${i}`} d={`M${cx - q} ${cy - q}l${2 * q} ${2 * q}M${cx + q} ${cy - q}l${-2 * q} ${2 * q}`} style={{ stroke: marks.wrong.has(i) ? 'var(--error)' : full[p.region[i]] ? 'var(--db-x-done)' : 'var(--db-x)', transition: 'stroke 300ms ease' }} strokeWidth={Math.max(2, cell * 0.042)} strokeLinecap="round" />);
    }
    if (marks.hl.has(i)) top.push(<HintRing key={`h${i}`} x={x} y={y} s={cell} />);
    else if (marks.focus.has(i)) top.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="var(--accent)" fillOpacity={0.14} />);
  }

  const R = 12;
  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--db-path)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} doubles puzzle`} style={{ touchAction: 'none' }}>
        <clipPath id="db-clip"><rect width={W} height={W} rx={R} /></clipPath>
        <g clipPath="url(#db-clip)">
          <Beds region={p.region} cols={N} full={full} ox={pad} oy={pad} s={cell} />
          {xs}
          <Hedges cells={hedge} cols={N} ox={pad} oy={pad} s={cell} dead={over} wrong={marks.wrong} />
        </g>
        <g pointerEvents="none">{top}</g>
      </svg>
    </div>
  );
}

/** Bed colours: neighbouring beds never share one. None is green, so a finished bed is plain to see. */
const toneCache = new WeakMap<number[], number[]>();
function tonesOf(region: number[], cols: number, count: number) {
  let t = toneCache.get(region);
  if (!t) toneCache.set(region, (t = regionColours(region, cols, count)));
  return t;
}

function Rules() {
  // One board from the rules on its beds (a letter for each), drawn as the real board draws them.
  const show = (cell: number, frames: (string | { g: string; m?: string })[], map?: string) => {
    const rows = (f: (typeof frames)[number]) => (typeof f === 'string' ? f : f.g).split('/');
    const cols = rows(frames[0])[0].length;
    const region = map ? [...map.replaceAll('/', '')].map((ch) => ch.charCodeAt(0) - 97) : Array<number>(rows(frames[0]).length * cols).fill(0);
    return (
      <Scene fill={() => 'transparent'} cell={cell} bed="var(--db-path)" frames={frames} under={(k, s) => {
        const cells = [...rows(frames[k]).join('')].flatMap((ch, i) => (ch === '#' ? [i] : []));
        const full = Array.from({ length: Math.max(...region) + 1 }, (_, b) => !!map && cells.filter((i) => region[i] === b).length === 2);
        return <><Beds region={region} cols={cols} full={full} ox={0} oy={0} s={s} /><Hedges cells={cells} cols={cols} ox={0} oy={0} s={s} /></>;
      }} />
    );
  };
  return (
    <HowTo
      goal="Grow exactly two hedge cells in every bed. Hedges are two cells long and never touch each other."
      rules={[
        { show: show(32, ['..../..../..../....', '#.../#.../..../....', '#.##/#.../..../....', '#.##/#.../...#/##.#'], 'aabb/aabb/ccdd/ccdd'), text: 'Every outlined bed holds exactly two hedge cells: no more, no fewer.' },
        { show: <Pair good={show(30, ['##../...#/...#'])} bad={show(30, [{ g: '##../.#../....', m: 'rr../.r../....' }])} />, text: 'Each hedge is two cells long. Two hedges never touch side by side. Corners are fine.' },
        { show: show(32, ['..../....', '.##./....'], 'aabb/aabb'), text: 'A hedge may cross from one bed into the next. Then it counts one cell in each bed, and each of those beds needs just one more hedge cell.' },
      ]}
      controls={SHADE_CONTROLS('hedge', 'a cross')}
      notes={['A bed turns green once it holds two hedge cells.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This region-shading puzzle was first published in a Japanese puzzle magazine in the 2000s. With only two rules it is quick to learn, and it rewards spotting where a pair simply can't fit.</p>
      <p>Small regions are the place to start: a two-cell region is one domino. Then look at cells squeezed between shaded ones; a cell touching two shaded cells is always empty.</p>
    </>
  );
}

function Art() {
  const s = 40, N = 6, ox = (366 - N * s) / 2, oy = 10;
  // A solved 6×6 board from the pack.
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--doubles-sky)" />
      <Beds region={ART.region} cols={N} full={Array(7).fill(true)} ox={ox} oy={oy} s={s} />
      <Hedges cells={ART.shaded} cols={N} ox={ox} oy={oy} s={s} />
    </svg>
  );
}
const ART = { region: [0, 2, 2, 3, 3, 4, 0, 0, 0, 0, 3, 4, 1, 0, 0, 0, 3, 4, 1, 1, 1, 1, 3, 1, 5, 1, 1, 6, 6, 1, 5, 1, 1, 1, 1, 1], shaded: [1, 2, 4, 5, 6, 12, 14, 16, 17, 20, 24, 27, 28, 30] };

export const doubles: PuzzleDef<DoublesData, Doubles> = {
  id: 'doubles',
  name: 'Doubles',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === SHADED) === (sol[i] === SHADED)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--doubles)', tint: 'var(--doubles-tint)', ink: 'var(--doubles-ink)', sky: 'var(--doubles-sky)', fade: 'var(--doubles-fade)' },
  kicker: 'Japanese puzzle magazines · 2000s',
  intro: 'Grow two hedge cells in every bed. Hedges are two cells long, never touch each other, and may cross from one bed into the next.',
};
