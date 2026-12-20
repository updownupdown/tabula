import { useRef } from 'react';
import { BoardProps, cloneSt, holdMs, press, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene } from '../../app/HowTo';
import { haptic } from '../../app/sound';
import { BALLOON, DOT, WEIGHT, deductions, load, Balloons, BalloonsData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<BalloonsData>('balloons', () => import('../../packs/balloons.json'));

export function BalloonIcon({ x, y, s, fill = 'var(--bl-balloon)' }: { x: number; y: number; s: number; fill?: string }) {
  const cx = x + s / 2, cy = y + s * 0.42;
  return (
    <g pointerEvents="none">
      <path d={`M${cx} ${cy + s * 0.27} q${-s * 0.08} ${s * 0.12} 0 ${s * 0.24}`} stroke="var(--bl-string)" strokeWidth={Math.max(1, s * 0.03)} fill="none" />
      <ellipse cx={cx} cy={cy} rx={s * 0.24} ry={s * 0.28} fill={fill} />
      <path d={`M${cx - s * 0.07} ${cy + s * 0.31} h${s * 0.14} l${-s * 0.07} ${-s * 0.09}z`} fill={fill} />
    </g>
  );
}
export function WeightIcon({ x, y, s, fill = 'var(--bl-weight)' }: { x: number; y: number; s: number; fill?: string }) {
  const cx = x + s / 2;
  return (
    <g pointerEvents="none">
      <circle cx={cx} cy={y + s * 0.32} r={s * 0.1} fill="none" stroke={fill} strokeWidth={s * 0.065} />
      <path d={`M${cx - s * 0.17} ${y + s * 0.42} h${s * 0.34} l${s * 0.08} ${s * 0.4} h${-s * 0.5} z`} fill={fill} strokeLinejoin="round" stroke={fill} strokeWidth={s * 0.03} />
    </g>
  );
}

function doneRegions(p: Balloons, v: ArrayLike<number>): Set<number> {
  const out = new Set<number>();
  p.regions.forEach((g, k) => {
    const val = (i: number) => p.givens[i] || v[i];
    if (g.filter((i) => val(i) === BALLOON).length === 1 && g.filter((i) => val(i) === WEIGHT).length === 1 && g.every((i) => val(i))) out.add(k);
  });
  return out;
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Balloons>) {
  const R = p.rows, C = p.cols;
  const pad = 6;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ i: number; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= C || rr >= R ? -1 : rr * C + c;
  };
  const set = (i: number, val: number) => {
    if (st.v[i] === val) return;
    const next = cloneSt(st);
    next.v[i] = val;
    commit(next, val === BALLOON || val === WEIGHT ? 'place' : 'soft');
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0 || p.black[i] || p.givens[i]) return;
    if (press.alt) { set(i, st.v[i] === DOT ? 0 : DOT); return; }
    const cur = { i, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    cur.timer = setTimeout(() => {
      if (g.current !== cur) return;
      cur.long = true;
      haptic(15);
      set(i, st.v[i] === DOT ? 0 : DOT);
    }, holdMs(400));
    g.current = cur;
  };
  const up = (e: React.PointerEvent) => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long || cellAt(e) !== cur.i) return;
    const v = st.v[cur.i];
    // Tap: balloon, weight, then clear.
    set(cur.i, v === BALLOON ? WEIGHT : v === WEIGHT ? 0 : BALLOON);
  };

  const done = doneRegions(p, st.v);
  // A region with two balloons or two weights is wrong at once: they show red.
  const twice = new Set<number>();
  p.regions.forEach((g) => {
    for (const kind of [BALLOON, WEIGHT]) {
      const at = g.filter((i) => (p.givens[i] || st.v[i]) === kind);
      if (at.length > 1) at.forEach((i) => twice.add(i));
    }
  });
  const cells: React.ReactNode[] = [], blacks: React.ReactNode[] = [], pieces: React.ReactNode[] = [], lines: React.ReactNode[] = [];
  for (let i = 0; i < R * C; i++) {
    const r = Math.floor(i / C), c = i % C, x = pad + c * cell, y = pad + r * cell;
    if (p.black[i]) { blacks.push(<rect key={`b${i}`} x={x - 0.5} y={y - 0.5} width={cell + 1} height={cell + 1} fill="var(--bl-black)" />); continue; }
    const fill = done.has(p.region[i]) ? 'var(--bl-done)' : p.givens[i] ? 'var(--bl-given)' : 'var(--bl-cell)';
    cells.push(<rect key={`c${i}`} x={x} y={y} width={cell} height={cell} fill={fill} style={{ transition: 'fill 250ms ease' }} />);
    const v = p.givens[i] || st.v[i], wrong = marks.wrong.has(i) || twice.has(i);
    if (v === BALLOON) pieces.push(<g key={`p${i}`} className="ink-drop"><BalloonIcon x={x} y={y} s={cell} fill={wrong ? 'var(--error)' : undefined} /></g>);
    else if (v === WEIGHT) pieces.push(<g key={`p${i}`} className="ink-drop"><WeightIcon x={x} y={y} s={cell} fill={wrong ? 'var(--error)' : undefined} /></g>);
    else if (v === DOT) pieces.push(<circle key={`p${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2.2, cell * 0.065)} fill={wrong ? 'var(--error)' : 'var(--bl-dot)'} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) pieces.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={5} fill="none" stroke="var(--accent)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) pieces.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={5} fill="none" stroke="var(--accent)" strokeWidth={3} />);
  }
  for (let k = 1; k < C; k++) lines.push(<path key={`v${k}`} d={`M${pad + k * cell} ${pad}V${pad + R * cell}`} stroke="var(--bl-grid)" strokeWidth={1} />);
  for (let k = 1; k < R; k++) lines.push(<path key={`h${k}`} d={`M${pad} ${pad + k * cell}H${pad + C * cell}`} stroke="var(--bl-grid)" strokeWidth={1} />);
  lines.push(...blacks);
  const ew = Math.max(2.5, cell * 0.07);
  for (let i = 0; i < R * C; i++) {
    const r = Math.floor(i / C), c = i % C, x = pad + c * cell, y = pad + r * cell;
    if (c + 1 < C && p.region[i] !== p.region[i + 1]) lines.push(<path key={`er${i}`} d={`M${x + cell} ${y}v${cell}`} stroke="var(--bl-edge)" strokeWidth={ew} strokeLinecap="round" />);
    if (r + 1 < R && p.region[i] !== p.region[i + C]) lines.push(<path key={`eb${i}`} d={`M${x} ${y + cell}h${cell}`} stroke="var(--bl-edge)" strokeWidth={ew} strokeLinecap="round" />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" data-grid={`${pad},${pad},${cell},${C},${R}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`}
        onPointerDown={down} onPointerUp={up} onPointerCancel={() => { g.current = null; }} role="group" aria-label={`${R} by ${C} balloons puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={H} rx={10} fill="var(--bl-edge)" />
        {cells}
        {lines}
        <rect x={pad} y={pad} width={C * cell} height={R * cell} fill="none" stroke="var(--bl-edge)" strokeWidth={ew} />
        {pieces}
      </svg>
    </div>
  );
}

/** Scenes: "w" empty cell, "#" black, "b" balloon, "k" weight, "x" a balloon that breaks the rule. */
function Rules() {
  const draw = (ch: string, s: number) => (
    <>
      <rect width={s} height={s} fill={ch === '#' ? 'var(--bl-black)' : 'var(--bl-cell)'} stroke="var(--bl-grid)" strokeWidth={ch === '#' ? 0 : 1} />
      {ch === 'b' && <BalloonIcon x={0} y={0} s={s} />}
      {ch === 'k' && <WeightIcon x={0} y={0} s={s} />}
      {ch === 'x' && <BalloonIcon x={0} y={0} s={s} fill="var(--error)" />}
    </>
  );
  return (
    <HowTo
      goal="Give every region one balloon and one weight, so each balloon floats up against something and each weight rests on something."
      rules={[
        { show: <Scene bare draw={draw} cell={40} gap={0} frames={['www/www', 'bww/www', 'bww/wwk']} />, text: 'Each region (here, the whole box) gets exactly one balloon and one weight. The other cells stay empty.' },
        { show: <Scene bare draw={draw} cell={40} gap={0} frames={['w#w/www/www', 'w#w/wbw/www', 'b#w/wbw/www', 'b#w/wbw/wwx']} />, text: 'A balloon floats up. It must touch the top edge, a black cell or another balloon above it. The red balloon has nothing to stop it.' },
        { show: <Scene bare draw={draw} cell={40} gap={0} frames={['www/w#w/www', 'wkw/w#w/www', 'wkw/w#w/kww']} />, text: 'A weight sinks. It must rest on the bottom edge, a black cell or another weight.' },
      ]}
      controls={[['tap', 'Tap a cell for a balloon, again for a weight, again to clear'], ['hold', 'Mark a cell that stays empty']]}
      notes={['Pieces shown at the start sit on a pale blue cell. A region with its balloon and weight turns green once its other cells are marked empty.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This puzzle comes from Japan, where it is known as Dosun-Fuwari, roughly “thud and float”. It appeared in puzzle magazines in the 2000s.</p>
      <p>The trick is to think in columns. A balloon low on the board needs a whole stack of balloons above it, and those balloons all have to come from different regions.</p>
    </>
  );
}

export const balloons: PuzzleDef<BalloonsData, Balloons> = {
  id: 'balloons',
  name: 'Balloons',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (p, st, sol) => p.whites.filter((i) => !p.givens[i] && st.v[i] && (st.v[i] === DOT ? sol[i] !== 0 : st.v[i] !== sol[i])),
  solved: (p, st, sol) => p.whites.every((i) => p.givens[i] || (sol[i] ? st.v[i] === sol[i] : st.v[i] === 0 || st.v[i] === DOT)),
  finish: (p, st, sol) => { const next = cloneSt(st); for (const i of p.whites) if (!sol[i] && !p.givens[i]) next.v[i] = DOT; return next; },
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--balloons)', tint: 'var(--balloons-tint)', ink: 'var(--balloons-ink)', sky: 'var(--balloons-sky)', fade: 'var(--balloons-fade)' },
  kicker: 'Japan · 2000s',
  intro: 'Every region holds one balloon and one weight. Balloons float up until something stops them; weights sink down until something holds them.',
};
