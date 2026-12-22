import { useMemo, useRef } from 'react';
import { BoardProps, cloneSt, holdMs, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene } from '../../app/HowTo';
import { haptic } from '../../app/sound';
import { deductions, FourColours, FourColoursData, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { outline } from '../shapes';

const pack = lazyPack<FourColoursData>('fourcolours', () => import('../../packs/fourcolours.json'));
const INK = ['', 'var(--fc-1)', 'var(--fc-2)', 'var(--fc-3)', 'var(--fc-4)'];

/** The screw that holds down a starting piece. */
const Screw = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g pointerEvents="none">
    <circle cx={x} cy={y} r={r} fill="var(--fc-pin)" stroke="var(--fc-pin-edge)" strokeWidth={r * 0.25} />
    <path d={`M${x - r * 0.52} ${y - r * 0.52}l${r * 1.04} ${r * 1.04}`} stroke="var(--fc-pin-edge)" strokeWidth={r * 0.28} strokeLinecap="round" />
  </g>
);

/** The cell nearest each region's middle, for its dot. */
function centres(p: FourColours): number[] {
  return p.cells.map((cs) => {
    const r = cs.reduce((a, i) => a + Math.floor(i / p.cols), 0) / cs.length, c = cs.reduce((a, i) => a + (i % p.cols), 0) / cs.length;
    return cs.reduce((b, i) => ((Math.floor(i / p.cols) - r) ** 2 + ((i % p.cols) - c) ** 2 < (Math.floor(b / p.cols) - r) ** 2 + ((b % p.cols) - c) ** 2 ? i : b), cs[0]);
  });
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<FourColours>) {
  const R = p.rows, C = p.cols;
  const pad = 6;
  const cell = Math.min(56 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ k: number; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const col = (k: number) => p.givens[k] || st.v[k];

  const regionAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= C || rr >= R ? -1 : p.region[rr * C + c];
  };
  const set = (k: number, v: number) => {
    if (st.v[k] === v) return;
    const next = cloneSt(st);
    next.v[k] = v;
    commit(next, v ? 'place' : 'soft');
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const k = regionAt(e);
    if (k < 0 || p.givens[k]) return;
    const cur = { k, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    cur.timer = setTimeout(() => { if (g.current !== cur) return; cur.long = true; haptic(15); set(k, 0); }, holdMs(400));
    g.current = cur;
  };
  const up = (e: React.PointerEvent) => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long || regionAt(e) !== cur.k) return;
    // Each tap moves to the next colour that no neighbour already has, then back to none.
    const used = new Set(p.adj[cur.k].map(col));
    let fits = [1, 2, 3, 4].filter((c) => !used.has(c));
    if (!fits.length) fits = [1, 2, 3, 4];
    set(cur.k, fits.find((c) => c > st.v[cur.k]) ?? 0);
  };

  const mid = centres(p);
  const clash = new Set<number>();
  for (let k = 0; k < p.n; k++) if (col(k)) for (const h of p.adj[k]) if (col(h) === col(k)) clash.add(k);
  const shapes = useMemo(() => p.cells.map((cs) => outline(cs, C, cell, pad, pad, cell * 0.036, cell * 0.15)), [p, C, cell]);
  const rims = useMemo(() => p.cells.map((cs) => outline(cs, C, cell, pad, pad, cell * 0.09, cell * 0.11)), [p, C, cell]);
  // A region just coloured settles in with a small lift.
  const prev = useRef<Uint8Array | null>(null);
  const fresh = new Set<number>();
  if (prev.current && prev.current !== st.v) for (let k = 0; k < p.n; k++) if (st.v[k] && st.v[k] !== prev.current[k]) fresh.add(k);
  prev.current = st.v;
  const els: React.ReactNode[] = [];
  for (let k = 0; k < p.n; k++) {
    const v = col(k), wrong = marks.wrong.has(k);
    // An empty region is a slot in the tray; a coloured one is a piece standing a little proud of it.
    els.push(<path key={`s${k}`} d={shapes[k]} fill="var(--fc-slot)" />);
    if (!v) continue;
    els.push(<g key={`r${k}-${v}`} className={fresh.has(k) ? 'fc-settle' : undefined}>
      <path d={shapes[k]} transform={`translate(0 ${Math.max(1.8, cell * 0.055)})`} fill={`color-mix(in srgb, ${INK[v]} 50%, var(--fc-shadow))`} />
      <path d={shapes[k]} fill={wrong ? 'var(--error)' : INK[v]} style={{ transition: 'fill 200ms ease' }} />
      <path d={rims[k]} fill="none" stroke="var(--fc-edge)" strokeWidth={1.2} />
    </g>);
  }
  for (let k = 0; k < p.n; k++) {
    const i = mid[k], cx = pad + (i % C) * cell + cell / 2, cy = pad + Math.floor(i / C) * cell + cell / 2;
    if (p.givens[k]) els.push(<Screw key={`p${k}`} x={cx} y={cy} r={Math.max(4, cell * 0.12)} />);
    if (clash.has(k) && !p.givens[k]) els.push(<g key={`x${k}`} pointerEvents="none"><circle cx={cx} cy={cy} r={Math.max(4, cell * 0.14)} fill="none" stroke="var(--fc-clash-bg)" strokeWidth={6} /><circle cx={cx} cy={cy} r={Math.max(4, cell * 0.14)} fill="none" stroke="var(--fc-clash)" strokeWidth={2.8} /></g>);
    const focus = marks.focus.has(k), hl = marks.hl.has(k);
    if (focus || hl) els.push(<path key={`f${k}`} className={hl ? 'hl' : undefined} d={shapes[k]} fill="#fff" fillOpacity={hl ? 0.24 : 0.1} stroke="#fff" strokeOpacity={hl ? 1 : 0.6} strokeWidth={hl ? 3 : 2} strokeDasharray={hl ? undefined : "4 4"} strokeLinejoin="round" pointerEvents="none" />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { g.current = null; }}
        role="group" aria-label={`map of ${p.n} regions`} style={{ touchAction: 'none' }}>
        <rect width={W} height={H} rx={10} fill="var(--fc-bg)" />
        {els}
      </svg>
    </div>
  );
}

/** Scenes: "0" blank, "1"–"4" a colour, capitals for a starting colour; each character is a whole region. */
function Rules() {
  // Each character is a whole region, drawn as on the board: a slot, a painted piece, or a piece with a screw.
  const draw = (ch: string, s: number) => {
    const v = ch === '0' ? 0 : '1234'.includes(ch) ? +ch : 'ABCD'.indexOf(ch) + 1;
    const box = (g: number, r: number) => ({ x: g, y: g, width: s - 2 * g, height: s - 2 * g, rx: r });
    return (
      <>
        <rect {...box(s * 0.045, s * 0.15)} fill="var(--fc-slot)" />
        {v > 0 && <>
          <rect {...box(s * 0.045, s * 0.15)} transform={`translate(0 ${Math.max(1.8, s * 0.055)})`} fill={`color-mix(in srgb, ${INK[v]} 50%, var(--fc-shadow))`} />
          <rect {...box(s * 0.045, s * 0.15)} fill={INK[v]} />
          <rect {...box(s * 0.1, s * 0.11)} fill="none" stroke="var(--fc-edge)" strokeWidth={1.2} />
        </>}
        {'ABCD'.includes(ch) && <Screw x={s / 2} y={s / 2} r={s * 0.12} />}
      </>
    );
  };
  return (
    <HowTo
      goal="Colour the whole map with four colours so no two neighbouring regions match."
      rules={[
        { show: <Scene bare bed="var(--fc-bg)" draw={draw} cell={40} gap={0} frames={['A00/0B0/00C', 'A30/0B0/00C', 'A30/4B0/00C', 'A32/4B1/24C']} />, text: 'Colour every region with one of the four colours. Pieces with a screw are there from the start and can’t change.' },
        { show: <Scene bare bed="var(--fc-bg)" draw={draw} cell={40} gap={0} frames={['A0/0B', 'A3/0B', 'A3/3B']} />, text: 'Two regions that share a border must be different colours. Touching only at a corner is fine.' },
      ]}
      controls={[['tap', 'Colour a region. Tap again for the next colour that fits, then back to none.'], ['hold', 'Clear a region']]}
      notes={['A region that matches a neighbour gets a red ring at its centre.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Any map can be coloured with four colours so that neighbours differ. Mapmakers knew it for centuries, but it took until 1976, and a computer, to prove it.</p>
      <p>As a puzzle, a few regions start coloured and there is only one way to finish. Look for regions surrounded by three different colours: they can only take the fourth.</p>
    </>
  );
}

export const fourcolours: PuzzleDef<FourColoursData, FourColours> = {
  id: 'fourcolours',
  name: 'Four Colours',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  empty: (p) => ({ v: new Uint8Array(p.n) }),
  wrong: (p, st, sol) => [...Array(p.n).keys()].filter((k) => !p.givens[k] && st.v[k] && st.v[k] !== sol[k]),
  solved: (p, st, sol) => sol.every((x, k) => (p.givens[k] || st.v[k]) === x),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--fourcolours)', tint: 'var(--fourcolours-tint)', ink: 'var(--fourcolours-ink)', sky: 'var(--fourcolours-sky)', fade: 'var(--fourcolours-fade)' },
  kicker: 'Mapmaking · 1852',
  intro: 'Colour the map with four colours so that no two neighbouring regions match. A few regions start coloured, and only one way finishes.',
};
