import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std, Walls, SHADE_CONTROLS } from '../../app/HowTo';
import { deductions, Doubles, DoublesData, EMPTY, load, SHADED, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<DoublesData>('doubles', () => import('../../packs/doubles.json'));

/** Region walls: a thick line wherever two neighbouring cells are in different regions. */
function walls(N: number, region: number[], x0: number, y0: number, s: number, w: number) {
  const out: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), c = i % N, x = x0 + c * s, y = y0 + r * s;
    if (c + 1 < N && region[i] !== region[i + 1]) out.push(<path key={`v${i}`} d={`M${x + s} ${y}V${y + s}`} stroke="var(--db-wall)" strokeWidth={w} strokeLinecap="round" />);
    if (r + 1 < N && region[i] !== region[i + N]) out.push(<path key={`h${i}`} d={`M${x} ${y + s}H${x + s}`} stroke="var(--db-wall)" strokeWidth={w} strokeLinecap="round" />);
  }
  out.push(<rect key="frame" x={x0} y={y0} width={N * s} height={N * s} rx={s * 0.14} fill="none" stroke="var(--db-wall)" strokeWidth={w} />);
  return out;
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

  const tiles: ReactElement[] = [], top: ReactElement[] = [];
  const reg = (r: number, c: number) => (r < 0 || c < 0 || r >= N || c >= N ? -1 : p.region[r * N + c]);
  const sh = (r: number, c: number) => r >= 0 && c >= 0 && r < N && c < N && st.v[r * N + c] === SHADED;
  const u = cell / 54;
  const tone = bedTones(p);
  let paths = '';
  for (let i = 0; i < N * N; i++) {
    const c = i % N, r = Math.floor(i / N);
    const x = pad + c * cell, y = pad + r * cell, v = st.v[i];
    const wrong = marks.wrong.has(i);
    // Garden beds fill their cells edge to edge; a gravel path runs only where two beds meet.
    const bed = `var(--db-bed${tone[p.region[i]]})`;
    tiles.push(<rect key={`g${i}`} x={x - 0.5} y={y - 0.5} width={cell + 1} height={cell + 1} style={{ fill: full[p.region[i]] ? 'var(--db-done)' : bed, transition: 'fill 300ms ease' }} />);
    if (c + 1 < N && reg(r, c + 1) !== p.region[i]) paths += `M${x + cell} ${y}V${y + cell}`;
    if (r + 1 < N && reg(r + 1, c) !== p.region[i]) paths += `M${x} ${y + cell}H${x + cell}`;
    if (v === EMPTY) {
      const q = Math.max(3.5, 5.5 * u);
      tiles.push(<path key={`d${i}`} d={`M${x + cell / 2 - q} ${y + cell / 2 - q}l${2 * q} ${2 * q}M${x + cell / 2 + q} ${y + cell / 2 - q}l${-2 * q} ${2 * q}`} stroke={wrong ? 'var(--error)' : 'var(--db-x)'} strokeWidth={2.2} strokeLinecap="round" />);
    }
    if (marks.hl.has(i)) top.push(<rect key={`h${i}`} className="hl" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    else if (marks.focus.has(i)) top.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="var(--accent)" fillOpacity={0.14} />);
  }

  // Hedges: each shaded cell is a clump of round leafy tufts, and joined cells grow into one bush.
  const shadow: ReactElement[] = [], dark: ReactElement[] = [], mid: ReactElement[] = [], leaf: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    if (st.v[i] !== SHADED) continue;
    const c = i % N, r = Math.floor(i / N);
    const x = pad + c * cell, y = pad + r * cell;
    const wrong = marks.wrong.has(i), dead = over.has(i);
    const t = wrong ? null : dead ? 'dead' : 'h';
    const fl = (part: string) => (t ? `var(--db-${t}-${part})` : 'var(--error)');
    const blobs = tufts(x, y, cell, i, sh(r, c + 1), sh(r + 1, c));
    const tr = { transition: 'fill 250ms ease' };
    shadow.push(<g key={i} className="shade-in">{blobs.map(([cx, cy, rr], k) => <circle key={k} cx={cx} cy={cy} r={rr} />)}</g>);
    dark.push(<g key={i} className="shade-in" fill={fl('dark')} style={tr}>{blobs.map(([cx, cy, rr], k) => <circle key={k} cx={cx} cy={cy} r={rr} />)}</g>);
    mid.push(<g key={i} className="shade-in" fill={fl('mid')} style={tr}>{blobs.map(([cx, cy, rr], k) => <circle key={k} cx={cx - rr * 0.08} cy={cy - rr * 0.16} r={rr * 0.8} />)}</g>);
    if (t) leaf.push(<g key={i} className="shade-in" fill={fl('leaf')}>{blobs.map(([cx, cy, rr], k) => (k % 2 ? null : <circle key={k} cx={cx - rr * 0.3} cy={cy - rr * 0.4} r={rr * 0.26} />))}</g>);
  }

  const R = 12;
  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--db-path)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} doubles puzzle`} style={{ touchAction: 'none' }}>
        <clipPath id="db-clip"><rect width={W} height={W} rx={R} /></clipPath>
        <g clipPath="url(#db-clip)">
          {tiles}
          <path d={paths} fill="none" stroke="var(--db-path)" strokeWidth={Math.max(2.5, 3.2 * u)} strokeLinecap="round" strokeLinejoin="round" />
          <g fill="#000" opacity={0.18} transform={`translate(0 ${3.5 * u})`}>{shadow}</g>{dark}{mid}<g opacity={0.75}>{leaf}</g>
        </g>
        <g pointerEvents="none">{top}</g>
      </svg>
    </div>
  );
}

/** Bed colours: neighbouring regions never share one. */
const toneCache = new WeakMap<Doubles, number[]>();
function bedTones(p: Doubles) {
  let t = toneCache.get(p);
  if (t) return t;
  const N = p.size, R = p.regions.length, adj = Array.from({ length: R }, () => new Set<number>());
  p.region.forEach((g, i) => { for (const j of p.nb[i]) if (p.region[j] !== g) adj[g].add(p.region[j]); });
  void N;
  t = [];
  for (let g = 0; g < R; g++) {
    const used = new Set([...adj[g]].filter((h) => h < g).map((h) => t![h]));
    // Start each region at a different tone so the board doesn't lean on the first few.
    let k = (g * 3) % 7;
    while (used.has(k)) k = (k + 1) % 7;
    t.push(k);
  }
  toneCache.set(p, t);
  return t;
}

/** Leafy tufts for one hedge cell: a ring round the middle, plus tufts bridging to a shaded cell right or below. */
function tufts(x: number, y: number, s: number, i: number, right: boolean, down: boolean): [number, number, number][] {
  let seed = i * 9301 + 49297;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cx = x + s / 2, cy = y + s / 2, out: [number, number, number][] = [[cx, cy, s * 0.27]];
  const a0 = rnd() * Math.PI;
  for (let k = 0; k < 6; k++) {
    const a = a0 + (k / 6) * Math.PI * 2 + (rnd() - 0.5) * 0.3;
    out.push([cx + Math.cos(a) * s * 0.2, cy + Math.sin(a) * s * 0.2, s * (0.17 + rnd() * 0.025)]);
  }
  // The bridge to a neighbour is as full as the cells, so a domino reads as one hedge.
  for (const t of [0.3, 0.5, 0.7]) {
    if (right) for (const f of [-0.2, 0.2]) out.push([cx + t * s, cy + f * s, s * 0.18]);
    if (down) for (const f of [-0.2, 0.2]) out.push([cx + f * s, cy + t * s, s * 0.18]);
  }
  if (right) out.push([cx + s / 2, cy, s * 0.24]);
  if (down) out.push([cx, cy + s / 2, s * 0.24]);
  return out;
}

function Rules() {
  const { draw, fill } = std({ shade: 'var(--db-shade)' });
  const walls = (map: string) => (_: number, s: number) => <Walls map={map} s={s} color="var(--db-wall)" />;
  return (
    <HowTo
      goal="Grow exactly two hedge cells in every bed. Hedges are two cells long and never touch each other."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={32} over={walls('aabb/aabb/ccdd/ccdd')} frames={['..../..../..../....', '#.../#.../..../....', '#.##/#.../..../....', '#.##/#.../...#/##.#']} />, text: 'Every outlined bed holds exactly two hedge cells: no more, no fewer.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={30} frames={['##../...#/...#']} />} bad={<Scene draw={draw} fill={fill} cell={30} frames={[{ g: '##../.#../....', m: 'rr../.r../....' }]} />} />, text: 'Each hedge is two cells long. Two hedges never touch side by side. Corners are fine.' },
        { show: <Scene draw={draw} fill={fill} cell={32} over={walls('aabb/aabb')} frames={['..../....', { g: '.##./....', m: '.gg./....' }]} />, text: 'A hedge may cross from one bed into the next. Then it counts one cell in each bed, and each of those beds needs just one more hedge cell.' },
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
  const region = ART.region, sh = new Set(ART.shaded);
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--doubles-sky)" />
      {region.map((_, i) => <rect key={i} x={ox + (i % N) * s} y={oy + Math.floor(i / N) * s} width={s} height={s} fill="var(--db-tile)" stroke="var(--db-grid)" strokeWidth={1} />)}
      {region.map((_, i) => {
        if (!sh.has(i)) return null;
        const x = ox + (i % N) * s, y = oy + Math.floor(i / N) * s, partner = [i + 1, i + N].find((j) => sh.has(j) && (j !== i + 1 || i % N < N - 1));
        return (
          <g key={`s${i}`}>
            <rect x={x + 4} y={y + 4} width={s - 8} height={s - 8} rx="6" fill="var(--db-shade)" />
            {partner === i + 1 && <rect x={x + s / 2} y={y + 4} width={s} height={s - 8} fill="var(--db-shade)" />}
            {partner === i + N && <rect x={x + 4} y={y + s / 2} width={s - 8} height={s} fill="var(--db-shade)" />}
          </g>
        );
      })}
      {walls(N, region, ox, oy, s, 3)}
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
