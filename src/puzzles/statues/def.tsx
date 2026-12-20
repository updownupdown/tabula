import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { cutOff } from '../joined';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, SHADE_CONTROLS } from '../../app/HowTo';
import { deductions, EMPTY, load, SHADED, SHAPES, shapeKey, Statues, StatuesData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { tuftPath } from '../theme';

const pack = lazyPack<StatuesData>('statues', () => import('../../packs/statues.json'));

/** Shaded cells drawn as stone blocks, bridged to shaded neighbours so a piece reads as one. */
function stones(cells: Set<number>, N: number, x0: number, y0: number, s: number, fill: (i: number) => string, key = '') {
  const out: ReactElement[] = [], inset = s * 0.08;
  for (const i of cells) {
    const x = x0 + (i % N) * s, y = y0 + Math.floor(i / N) * s;
    out.push(<rect key={`${key}s${i}`} className="shade-in" x={x + inset} y={y + inset} width={s - 2 * inset} height={s - 2 * inset} rx={s * 0.16} fill={fill(i)} />);
    if (i % N < N - 1 && cells.has(i + 1)) out.push(<rect key={`${key}h${i}`} x={x + s / 2} y={y + inset} width={s} height={s - 2 * inset} fill={fill(i)} />);
    if (cells.has(i + N)) out.push(<rect key={`${key}v${i}`} x={x + inset} y={y + s / 2} width={s - 2 * inset} height={s} fill={fill(i)} />);
    // Fill the gap in the middle of a 2×2 block.
    if (i % N < N - 1 && cells.has(i + 1) && cells.has(i + N) && cells.has(i + N + 1)) out.push(<rect key={`${key}m${i}`} x={x + s / 2} y={y + s / 2} width={s} height={s} fill={fill(i)} />);
  }
  return out;
}

/** One piece of the set, for the tray. */
function PieceIcon({ id, done, s }: { id: string; done: boolean; s: number }) {
  const cells = SHAPES[id];
  const h = Math.max(...cells.map((c) => c[0])) + 1, w = Math.max(...cells.map((c) => c[1])) + 1;
  const set = new Set(cells.map(([r, c]) => r * w + c));
  return (
    <svg width={w * s + 2} height={h * s + 2} viewBox={`-1 -1 ${w * s + 2} ${h * s + 2}`} aria-label={done ? `${id} placed` : `${id} to place`} style={{ opacity: done ? 0.28 : 1, transition: 'opacity .25s' }}>
      {stones(set, w, 0, 0, s, () => 'var(--su-tray)')}
    </svg>
  );
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Statues>) {
  const N = p.size;
  const pad = 5;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / N);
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

  // Shaded groups that match a piece of the set count as placed in the tray.
  const shaded = new Set([...st.v.keys()].filter((i) => st.v[i] === SHADED));
  const seen = new Set<number>(), keys: string[] = [];
  for (const i of shaded) {
    if (seen.has(i)) continue;
    const grp = [i], stack = [i];
    seen.add(i);
    while (stack.length) { const x = stack.pop()!; for (const y of p.nb[x]) if (shaded.has(y) && !seen.has(y)) { seen.add(y); grp.push(y); stack.push(y); } }
    if (grp.length <= 5) keys.push(shapeKey(grp.map((c) => [Math.floor(c / N), c % N])));
  }
  const done = p.pieces.map(() => false);
  for (const k of keys) { const j = p.pieces.findIndex((_, m) => !done[m] && p.keys[m] === k); if (j >= 0) done[j] = true; }

  const tiles: ReactElement[] = [], top: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    // A mown lawn: rows alternate shades like mower stripes.
    tiles.push(<rect key={`g${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.16} fill="var(--su-lawn)" />);
    if (marks.hl.has(i)) top.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    else if (marks.focus.has(i)) top.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="var(--accent)" fillOpacity={0.14} />);
  }
  const marksEls: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const cx = pad + (i % N) * cell + cell / 2, cy = pad + Math.floor(i / N) * cell + cell / 2;
    const c = p.circle[i];
    if (c === SHADED) marksEls.push(<circle key={`c${i}`} cx={cx} cy={cy} r={cell * 0.2} fill={st.v[i] === SHADED ? 'var(--su-on-stone)' : 'var(--su-ink)'} />);
    else if (c === EMPTY) marksEls.push(<circle key={`c${i}`} cx={cx} cy={cy} r={cell * 0.19} fill="var(--su-tile)" stroke={st.v[i] === SHADED ? 'var(--su-on-stone)' : 'var(--su-ink)'} strokeWidth={Math.max(1.8, cell * 0.05)} />);
    else if (st.v[i] === EMPTY) {
      // A cell kept open gets a small tuft of grass.
      const wrong = marks.wrong.has(i);
      marksEls.push(<path key={`d${i}`} className="th-piece th-pop" style={{ transformOrigin: '50% 100%' }} d={tuftPath(cx, cy + cell * 0.14, cell * 0.014)} fill={wrong ? 'var(--error)' : 'var(--su-tuft)'} pointerEvents="none" />);
    }
  }

  // Open cells walled off from the rest break the "joins up" rule, so they show red as soon as they are cut off.
  for (const i of cutOff(N, N, (i) => st.v[i] === 1, (i) => st.v[i] === 2 || p.circle[i] === 2)) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    top.push(<rect key={`cut${i}`} className="th-pop th-piece" pointerEvents="none" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--error)" fillOpacity={0.18} stroke="var(--error)" strokeWidth={2.5} />);
  }
  return (
    <>
    {/* The set of pieces sits above the board, like Fleet's ships; placed pieces fade. */}
    <div className="su-tray" aria-label={`Pieces to place: ${done.filter((d) => !d).length} left`} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 14px', justifyContent: 'center', alignItems: 'center', marginBottom: 14, maxWidth: W }}>
      {p.pieces.map((id, k) => <PieceIcon key={k} id={id} done={done[k]} s={Math.round(Math.min(14, Math.max(10, cell * 0.3)))} />)}
    </div>
    <div className="pz-board" style={{ width: W, padding: 0, overflow: 'hidden', background: 'var(--su-board)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} statues puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={W} fill="var(--su-board)" />
        {tiles}
        <g transform={`translate(0 ${cell * 0.07})`}>{stones(shaded, N, pad, pad, cell, () => 'var(--su-shadow)', 'sh')}</g>
        {stones(shaded, N, pad, pad, cell, (i) => (marks.wrong.has(i) ? 'var(--error)' : 'var(--su-stone)'))}
        <g pointerEvents="none">{marksEls}{top}</g>
      </svg>
    </div>
    </>
  );
}

function Rules() {
  // "#" a stone, "B"/"W" a stone on a black/white circle, "@"/"o" a black/white circle on open lawn, "+" a tuft.
  const stone = (ch: string) => ch === '#' || ch === 'B' || ch === 'W';
  const draw = (ch: string, s: number) => {
    const c = s / 2;
    return (
      <>
        {stone(ch) && <><rect x={1.5} y={1.5 + s * 0.07} width={s - 3} height={s - 3} rx={s * 0.16} fill="var(--su-shadow)" /><rect x={1.5} y={1.5} width={s - 3} height={s - 3} rx={s * 0.16} fill="var(--su-stone)" /></>}
        {(ch === 'B' || ch === '@') && <circle cx={c} cy={c} r={s * 0.2} fill={ch === 'B' ? 'var(--su-on-stone)' : 'var(--su-ink)'} />}
        {(ch === 'W' || ch === 'o') && <circle cx={c} cy={c} r={s * 0.19} fill="var(--su-tile)" stroke={ch === 'W' ? 'var(--su-on-stone)' : 'var(--su-ink)'} strokeWidth={Math.max(1.8, s * 0.05)} />}
        {ch === '+' && <path d={tuftPath(c, c + s * 0.14, s * 0.014)} fill="var(--su-tuft)" />}
      </>
    );
  };
  const fill = () => 'var(--su-lawn)';
  const sc = (g: string, m?: string) => <Scene bed="var(--su-board)" draw={draw} fill={fill} cell={28} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Place every stone piece on the lawn so the circles are right and the open lawn stays in one piece."
      rules={[
        { show: <Scene bed="var(--su-board)" draw={draw} fill={fill} cell={36} frames={['.../.../...', '#../.../...', '#../#../...', '#../#../##.']} />, text: 'Place every piece shown above the grid once, as stone blocks. Pieces may be turned and flipped.' },
        { show: <Pair good={sc('##../#..#/...#')} bad={sc('##../#.#./..#.', '..../..r./..r.')} />, text: 'Pieces never touch side by side. Corners are fine.' },
        { show: <Pair good={sc('#.../.#../....')} bad={sc('#.../.#../#...', '..../r.../....')} />, text: 'All the open lawn joins up: no patch of lawn can be walled in by stone or the edge.' },
        { show: <Pair good={sc('B#o/...')} bad={sc('##W/@..', '..r/r..')} />, text: 'Black circles are always under a stone; white circles never are.' },
      ]}
      controls={SHADE_CONTROLS('stone', 'grass')}
      notes={['Lawn walled off from the rest shows red.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Placing a set of shapes in a park of circles comes from puzzle contests of the 2000s, where the set was often the twelve pentominoes. Here the sets are smaller, mixing dominoes, triominoes and tetrominoes.</p>
      <p>Start with the circles: a run of black circles often only fits one piece. Then watch the open cells. They must all stay joined, so a piece can't wall off a corner.</p>
    </>
  );
}

function Art() {
  const s = 40, N = 6, ox = (366 - N * s) / 2, oy = 10;
  const sh = new Set(ART.shaded);
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--statues-sky)" />
      {Array.from({ length: N * N }, (_, i) => <rect key={i} x={ox + (i % N) * s + 1.5} y={oy + Math.floor(i / N) * s + 1.5} width={s - 3} height={s - 3} rx="7" fill="var(--su-tile)" />)}
      {stones(sh, N, ox, oy, s, () => 'var(--su-stone)', 'a')}
      {ART.black.map((i) => <circle key={`b${i}`} cx={ox + (i % N) * s + s / 2} cy={oy + Math.floor(i / N) * s + s / 2} r={s * 0.2} fill="var(--su-on-stone)" />)}
      {ART.white.map((i) => <circle key={`w${i}`} cx={ox + (i % N) * s + s / 2} cy={oy + Math.floor(i / N) * s + s / 2} r={s * 0.19} fill="var(--su-tile)" stroke="var(--su-ink)" strokeWidth="2" />)}
    </svg>
  );
}
const ART = { shaded: [0, 5, 6, 11, 13, 14, 16, 17, 19, 28, 33, 34, 35], black: [0, 5, 11, 13, 16, 17, 19, 35], white: [1, 18, 20] };

export const statues: PuzzleDef<StatuesData, Statues> = {
  id: 'statues',
  name: 'Statues',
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
  theme: { accent: 'var(--statues)', tint: 'var(--statues-tint)', ink: 'var(--statues-ink)', sky: 'var(--statues-sky)', fade: 'var(--statues-fade)' },
  kicker: 'Puzzle contests · 2000s',
  intro: 'Place every piece of the set as shaded cells, apart from each other, keeping the open ground joined.',
};
