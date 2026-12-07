import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std, Walls, SHADE_CONTROLS } from '../../app/HowTo';
import { deductions, Doubles, DoublesData, EMPTY, load, SHADED, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { blobCell } from '../theme';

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
  const pad = 6;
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
    cur.timer = holdMark(() => g.current === cur && !cur.painting, () => { cur.long = true; const nx = cloneSt(st); nx.v[i] = st.v[i] === EMPTY ? 0 : EMPTY; commit(nx, 'soft'); });
    g.current = cur;
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.long) return;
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
    if (cur.long) return;
    if (!cur.painting) cur.next.v[cur.start] = cur.val;
    commit(cur.next, cur.val === SHADED ? 'place' : 'soft');
  };

  // Regions with more than two shaded cells, and shaded cells touching two others, show red.
  const over = new Set<number>();
  for (const cells of p.regions) if (cells.filter((i) => st.v[i] === SHADED).length > 2) for (const i of cells) if (st.v[i] === SHADED) over.add(i);
  for (let i = 0; i < N * N; i++) if (st.v[i] === SHADED && p.nb[i].filter((j) => st.v[j] === SHADED).length > 1) over.add(i);

  const tiles: ReactElement[] = [], hedges: ReactElement[][] = [[], [], [], []], top: ReactElement[] = [];
  const reg = (r: number, c: number) => (r < 0 || c < 0 || r >= N || c >= N ? -1 : p.region[r * N + c]);
  const sh = (r: number, c: number) => r >= 0 && c >= 0 && r < N && c < N && st.v[r * N + c] === SHADED;
  const u = cell / 54;
  for (let i = 0; i < N * N; i++) {
    const c = i % N, r = Math.floor(i / N);
    const x = pad + c * cell, y = pad + r * cell, v = st.v[i];
    const wrong = marks.wrong.has(i);
    // Stone beds: a fine path shows only where two regions meet.
    const k = p.region[i], e = 1.5;
    const l = reg(r, c - 1) !== k ? e : -0.5, rt = reg(r, c + 1) !== k ? e : -0.5, t = reg(r - 1, c) !== k ? e : -0.5, bt = reg(r + 1, c) !== k ? e : -0.5;
    tiles.push(<rect key={`g${i}`} x={x + l} y={y + t} width={cell - l - rt} height={cell - t - bt} fill={`var(--db-bed${k % 7})`} />);
    if (v === SHADED) {
      // A clipped hedge; joined cells grow into one. Hedges that touch too many die back to brown.
      const dead = over.has(i), tone = wrong ? null : dead ? 'dead' : 'h';
      const j = { l: sh(r, c - 1), r: sh(r, c + 1), t: sh(r - 1, c), b: sh(r + 1, c) };
      const d = blobCell(x, y, cell, j, { tl: sh(r - 1, c - 1), tr: sh(r - 1, c + 1), br: sh(r + 1, c + 1), bl: sh(r + 1, c - 1) }, cell * 0.13, cell * 0.18);
      const d2 = blobCell(x, y, cell, j, { tl: sh(r - 1, c - 1), tr: sh(r - 1, c + 1), br: sh(r + 1, c + 1), bl: sh(r + 1, c - 1) }, cell * 0.13 + 2, cell * 0.16);
      let seed = i * 9301 + 49297;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const leaves = Array.from({ length: 9 }, (_, q) => <circle key={q} cx={x + cell * (0.2 + rnd() * 0.6)} cy={y + cell * (0.18 + rnd() * 0.55)} r={(2.5 + rnd() * 2) * u} />);
      const fl = (part: string) => (tone ? `var(--db-${tone}-${part})` : 'var(--error)');
      hedges[0].push(<path key={i} className="shade-in" d={d} fill="#000" opacity={0.2} transform={`translate(0 ${4 * u})`} />);
      hedges[1].push(<path key={i} className="shade-in" d={d} fill={fl('dark')} style={{ transition: 'fill 250ms ease' }} />);
      hedges[2].push(<path key={i} className="shade-in" d={d2} fill={fl('mid')} transform={`translate(0 ${-1.5 * u})`} style={{ transition: 'fill 250ms ease' }} />);
      if (tone) hedges[3].push(<g key={i} className="shade-in"><clipPath id={`dbc${i}`}><path d={d2} /></clipPath>
        <g clipPath={`url(#dbc${i})`} fill={fl('leaf')} opacity={0.85}>{leaves}</g></g>);
    } else if (v === EMPTY) {
      const q = Math.max(3.5, 5.5 * u);
      tiles.push(<path key={`d${i}`} d={`M${x + cell / 2 - q} ${y + cell / 2 - q}l${2 * q} ${2 * q}M${x + cell / 2 + q} ${y + cell / 2 - q}l${-2 * q} ${2 * q}`} stroke={wrong ? 'var(--error)' : 'var(--db-x)'} strokeWidth={2.2} strokeLinecap="round" />);
    }
    if (marks.hl.has(i)) top.push(<rect key={`h${i}`} className="hl" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    else if (marks.focus.has(i)) top.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="var(--accent)" fillOpacity={0.14} />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--db-board)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} doubles puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={W} rx={cell * 0.24} fill="var(--db-board)" />
        <rect x={pad} y={pad} width={N * cell} height={N * cell} rx={cell * 0.08} fill="var(--db-path)" />
        {tiles}{hedges}<g pointerEvents="none">{top}</g>
      </svg>
    </div>
  );
}

function Rules() {
  const { draw, fill } = std({ shade: 'var(--db-shade)' });
  const walls = (map: string) => (_: number, s: number) => <Walls map={map} s={s} color="var(--db-wall)" />;
  return (
    <HowTo
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={32} over={walls('aabb/aabb/ccdd/ccdd')} frames={['..../..../..../....', '#.../#.../..../....', '#.##/#.../..../....', '#.##/#.../...#/##.#']} />, text: 'Shade exactly two cells in every outlined region.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={30} frames={['##../...#/...#']} />} bad={<Scene draw={draw} fill={fill} cell={30} frames={[{ g: '##../.#../....', m: 'rr../.r../....' }]} />} />, text: 'Shaded cells come in pairs (dominoes), and dominoes never touch side by side. Corners are fine.' },
      ]}
      controls={SHADE_CONTROLS('shade', 'a dot')}
      notes={['A domino may cross from one region into the next, counting one cell in each.']}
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
  count: (p, st) => `${st.v.filter((x) => x === SHADED).length} of ${p.regions.length * 2} cells shaded`,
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
  intro: 'Shade two cells in every region. Shaded cells pair up into dominoes that never touch each other.',
  howTo: 'Tap to shade, again for a dot. Hold for a dot, drag to paint.',
};
