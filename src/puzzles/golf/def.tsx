import { useMemo, useRef } from 'react';
import { drawRef } from '../fx';
import { blobCell } from '../theme';
import { scatter } from '../shapes';
import { BoardProps, cloneSt, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene } from '../../app/HowTo';
import { deductions, Golf, GolfData, HOLE, load, TECHNIQUES, WATER } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<GolfData>('golf', () => import('../../packs/golf.json'));
const DR = [0, -1, 0, 1, 0], DC = [0, 0, 1, 0, -1];

/** Follow each ball's shots: the shots drawn, where it is now, and how long its next shot is. */
function trace(p: Golf, v: ArrayLike<number>) {
  const C = p.cols, out: { ball: number; shots: [number, number][]; at: number; next: number; holed: boolean }[] = [];
  for (const b of p.balls) {
    let at = b, n = p.cells[b];
    const shots: [number, number][] = [];
    for (let guard = 0; guard < 8 && v[at] && n > 0; guard++) {
      const r = Math.floor(at / C) + DR[v[at]] * n, c = (at % C) + DC[v[at]] * n;
      if (r < 0 || c < 0 || r >= p.rows || c >= C) break;
      const to = r * C + c;
      shots.push([at, to]);
      at = to;
      n--;
      if (p.cells[at] === HOLE) break;
    }
    out.push({ ball: b, shots, at, next: n, holed: p.cells[at] === HOLE });
  }
  return out;
}

/** The green a hole sits on, with a bunker beside it. */
function Green({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g pointerEvents="none" transform={`translate(${x + s / 2} ${y + s / 2}) scale(${s / 50})`}>
      <path d="M-21 6C-24 19 -8 24 3 20C-6 17 -13 12 -21 6Z" fill="var(--gf-sand)" stroke="var(--gf-sand-edge)" strokeWidth={1.2} strokeLinejoin="round" />
      <path d="M-20 2C-21 -16 -4 -21 8 -18S23 0 18 11S-18 20 -20 2Z" fill="var(--gf-green)" stroke="var(--gf-green-edge)" strokeWidth={1.4} />
    </g>
  );
}
function Flag({ x, y, s, done }: { x: number; y: number; s: number; done: boolean }) {
  const c = done ? 'var(--gf-flag-done)' : 'var(--gf-flag)';
  return (
    <g pointerEvents="none" transform={`translate(${x + s / 2} ${y + s / 2}) scale(${s / 50})`}>
      <ellipse cy={10} rx={9} ry={4.6} fill="var(--gf-cup)" />
      <path d="M0 10V-17" stroke="var(--gf-pole)" strokeWidth={2.2} strokeLinecap="round" />
      <path d="M0 -18L16 -12L0 -6Z" fill={c} stroke={c} strokeWidth={1.5} strokeLinejoin="round" style={{ transition: 'fill 300ms ease, stroke 300ms ease' }} />
    </g>
  );
}
function Ball({ x, y, s, n, done }: { x: number; y: number; s: number; n: number; done?: boolean }) {
  return (
    <g pointerEvents="none">
      <circle cx={x + s / 2} cy={y + s / 2 + s * 0.045} r={s * 0.36} fill="var(--gf-shadow)" />
      <circle cx={x + s / 2} cy={y + s / 2} r={s * 0.36} fill={done ? 'var(--gf-ball-done)' : 'var(--gf-ball)'} stroke={done ? 'var(--gf-ball-done-edge)' : 'var(--gf-ball-edge)'} strokeWidth={s * (done ? 0.036 : 0.052)} style={{ transition: 'fill 300ms ease, stroke 300ms ease' }} />
      <text x={x + s / 2} y={y + s / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.46} fontWeight={700} fill={done ? 'var(--gf-ball-done-ink)' : 'var(--gf-ball-ink)'} className="num">{n}</text>
    </g>
  );
}
/** One cell of a pond; cells of water side by side run together. */
function Pond({ x, y, s, wet = () => false }: { x: number; y: number; s: number; wet?: (dr: number, dc: number) => boolean }) {
  const j = { l: wet(0, -1), r: wet(0, 1), t: wet(-1, 0), b: wet(1, 0) };
  const diag = { tl: wet(-1, -1), tr: wet(-1, 1), br: wet(1, 1), bl: wet(1, -1) };
  return (
    <g pointerEvents="none">
      <path d={blobCell(x, y, s, j, diag, s * 0.05, s * 0.32)} fill="var(--gf-shore)" />
      <path d={blobCell(x, y, s, j, diag, s * 0.11, s * 0.27)} fill="var(--gf-water)" />
      <path d={`M${x + s * 0.27} ${y + s * 0.45}q${s * 0.115} ${-s * 0.09} ${s * 0.23} 0t${s * 0.23} 0M${x + s * 0.36} ${y + s * 0.62}q${s * 0.08} ${-s * 0.07} ${s * 0.16} 0t${s * 0.16} 0`} stroke="var(--gf-ripple)" strokeWidth={Math.max(1.2, s * 0.035)} fill="none" strokeLinecap="round" />
    </g>
  );
}
/** One shot, as a stretch of a ball's white line. A shot into a hole stops at the cup's edge. */
function Shot({ x1, y1, x2, y2, s, holed, wrong, layer }: { x1: number; y1: number; x2: number; y2: number; s: number; holed: boolean; wrong?: boolean; layer: 'shadow' | 'line' }) {
  let ex = x2, ey = y2;
  if (holed) { if (y1 === y2) ex += Math.sign(x1 - x2) * s * 0.24; else ey += y1 < y2 ? -s * 0.26 : s * 0.25; }
  return layer === 'shadow'
    ? <line ref={drawRef} pathLength={1} x1={x1} y1={y1 + s * 0.04} x2={ex} y2={ey + s * 0.04} stroke="var(--gf-shadow)" strokeWidth={s * 0.16} strokeLinecap="round" />
    : <line ref={drawRef} pathLength={1} x1={x1} y1={y1} x2={ex} y2={ey} stroke={wrong ? 'var(--error)' : 'var(--gf-shot)'} strokeWidth={s * 0.1} strokeLinecap="round" />;
}
/** Where a ball touched down: a small dot on its line, a little bigger where it lies now. */
function Dot({ x, y, s, now }: { x: number; y: number; s: number; now: boolean }) {
  return <circle className="note-in" cx={x} cy={y} r={s * (now ? 0.135 : 0.1)} fill={now ? 'var(--gf-shot)' : 'var(--gf-dot)'} stroke={now ? 'var(--gf-dot)' : 'var(--gf-shot)'} strokeWidth={s * (now ? 0.055 : 0.035)} pointerEvents="none" />;
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Golf>) {
  const R = p.rows, C = p.cols;
  // Room round the course for the trees.
  const pad = 18;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ i: number; x: number; y: number } | null>(null);
  const tr = trace(p, st.v);

  const local = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width - pad, y: ((e.clientY - r.top) * H) / r.height - pad };
  };
  const cellAt = (x: number, y: number) => {
    const c = Math.floor(x / cell), r = Math.floor(y / cell);
    return c < 0 || r < 0 || c >= C || r >= R ? -1 : r * C + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const { x, y } = local(e);
    g.current = { i: cellAt(x, y), x, y };
  };
  const up = (e: React.PointerEvent) => {
    const cur = g.current;
    g.current = null;
    if (!cur || cur.i < 0) return;
    const { x, y } = local(e);
    const dx = x - cur.x, dy = y - cur.y;
    const next = cloneSt(st);
    if (Math.hypot(dx, dy) >= cell * 0.35) {
      // Swipe from a ball, or from where it lies now, to play its next shot.
      const t = tr.find((b) => b.at === cur.i && !b.holed && b.next > 0);
      if (!t) return;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 4) : dy > 0 ? 3 : 1;
      const r = Math.floor(cur.i / C) + DR[dir] * t.next, c = (cur.i % C) + DC[dir] * t.next;
      if (r < 0 || c < 0 || r >= R || c >= C) return;
      next.v[cur.i] = dir;
      commit(next, 'place');
      return;
    }
    // Tap a ball or a shot's start: take back that shot and every later one.
    const t = tr.find((b) => b.ball === cur.i || b.shots.some(([a]) => a === cur.i));
    if (!t) return;
    const k = t.ball === cur.i ? 0 : t.shots.findIndex(([a]) => a === cur.i);
    if (k >= t.shots.length) return;
    for (const [a] of t.shots.slice(k)) next.v[a] = 0;
    commit(next, 'soft');
  };

  const trees = useMemo(() => {
    const rnd = scatter(5), out: { x: number; y: number; r: number; k: number }[] = [];
    const put = (x: number, y: number) => out.push({ x, y, r: 8 + rnd() * 4, k: 1 + Math.floor(rnd() * 3) });
    for (let q = 4; q < W; q += 14.5) { put(q, 1 + rnd() * 4); put(q, H - 1 - rnd() * 4); }
    for (let q = 16; q < H - 8; q += 14.5) { put(1 + rnd() * 4, q); put(W - 1 - rnd() * 4, q); }
    return out;
  }, [W, H]);

  const filled = new Set(tr.filter((b) => b.holed).map((b) => b.at));
  const els: React.ReactNode[] = [];
  for (let i = 0; i < R * C; i++) {
    const r = Math.floor(i / C), x = pad + (i % C) * cell, y = pad + r * cell;
    if (p.cells[i] === WATER) els.push(<Pond key={`w${i}`} x={x} y={y} s={cell} wet={(dr, dc) => { const rr = r + dr, cc = (i % C) + dc; return rr >= 0 && cc >= 0 && rr < R && cc < C && p.cells[rr * C + cc] === WATER; }} />);
    if (p.cells[i] === HOLE) els.push(<Green key={`g${i}`} x={x} y={y} s={cell} />);
    if (p.cells[i] === 0) {
      // Two tufts per open cell, always in the same spots.
      const a = ((i * 7919) % 97) / 97, b = ((i * 6101) % 89) / 89, k = cell / 50;
      els.push(<path key={`t${i}`} d={[[0.22 + a * 0.2, 0.36 + b * 0.08], [0.52 + b * 0.24, 0.74 + a * 0.08]].map(([u, v]) => `M${x + u * cell - 4 * k} ${y + v * cell}l${-1.5 * k} ${-5 * k}M${x + u * cell} ${y + v * cell}v${-7 * k}M${x + u * cell + 4 * k} ${y + v * cell}l${1.5 * k} ${-5 * k}`).join('')} fill="none" stroke="var(--gf-tuft)" strokeWidth={1.8 * k} strokeLinecap="round" />);
    }
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={5} fill="none" stroke="var(--gf-shot)" strokeOpacity={0.85} strokeWidth={2} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={5} fill="none" stroke="var(--gf-shot)" strokeWidth={3.5} />);
  }
  for (let k = 1; k < C; k++) els.push(<line key={`gx${k}`} x1={pad + k * cell} y1={pad} x2={pad + k * cell} y2={pad + R * cell} stroke="var(--gf-grid)" strokeWidth={1} />);
  for (let k = 1; k < R; k++) els.push(<line key={`gy${k}`} x1={pad} y1={pad + k * cell} x2={pad + C * cell} y2={pad + k * cell} stroke="var(--gf-grid)" strokeWidth={1} />);
  const ctr = (i: number) => [pad + (i % C) * cell + cell / 2, pad + Math.floor(i / C) * cell + cell / 2];
  for (const layer of ['shadow', 'line'] as const) for (const t of tr) for (const [a, b] of t.shots) {
    const [x1, y1] = ctr(a), [x2, y2] = ctr(b);
    els.push(<Shot key={`${layer}${a}-${b}`} layer={layer} x1={x1} y1={y1} x2={x2} y2={y2} s={cell} holed={p.cells[b] === HOLE} wrong={marks.wrong.has(a)} />);
  }
  for (const t of tr) t.shots.forEach(([, b], k) => {
    if (p.cells[b] === HOLE) return;
    const [x, y] = ctr(b);
    els.push(<Dot key={`l${b}`} x={x} y={y} s={cell} now={k === t.shots.length - 1} />);
  });
  const home = new Set(tr.filter((b) => b.holed).map((b) => b.ball));
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    if (p.cells[i] === HOLE) els.push(<Flag key={`h${i}`} x={x} y={y} s={cell} done={filled.has(i)} />);
    else if (p.cells[i] > 0) els.push(<Ball key={`b${i}`} x={x} y={y} s={cell} n={p.cells[i]} done={home.has(i)} />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { g.current = null; }}
        role="group" aria-label={`${R} by ${C} golf puzzle`} style={{ touchAction: 'none', borderRadius: 12 }}>
        <rect width={W} height={H} rx={12} fill="var(--gf-frame)" />
        <rect x={pad - 7} y={pad - 7} width={W - 2 * pad + 14} height={H - 2 * pad + 14} rx={16} fill="var(--gf-rough)" />
        <rect x={pad - 2} y={pad - 2} width={W - 2 * pad + 4} height={H - 2 * pad + 4} rx={11} fill="var(--gf-grass-a)" />
        {els}
        <g pointerEvents="none">
          {trees.map((t, k) => <g key={k}><circle cx={t.x + 1.5} cy={t.y + 2.5} r={t.r} fill="var(--gf-shadow)" /><circle cx={t.x} cy={t.y} r={t.r} fill={`var(--gf-tree-${t.k})`} /><circle cx={t.x - t.r * 0.25} cy={t.y - t.r * 0.28} r={t.r * 0.55} fill="var(--gf-tree-hi)" /></g>)}
        </g>
      </svg>
    </div>
  );
}

/** Scenes: "1"–"4" ball, "o" hole, "~" water, "." grass. Shots are drawn over the frames. */
function Rules() {
  const draw = (ch: string, s: number) => (
    <>
      {ch === '~' && <Pond x={0} y={0} s={s} />}
      {(ch === 'o' || ch === 'O') && <Green x={0} y={0} s={s} />}
      {ch >= '1' && ch <= '4' && <Ball x={0} y={0} s={s} n={+ch} />}
    </>
  );
  // The shots go over the balls' cells, so the balls and flags are drawn again on top.
  const shots = (list: [number, number, number, number][][], pieces: [number, number, string][]) => (k: number, s: number) => {
    const now = list[k] ?? [], end = (r: number, c: number) => pieces.some(([a, b, t]) => a === r && b === c && t === 'o');
    const on = (r: number, c: number) => now.some(([r1, c1]) => r1 === r && c1 === c);
    return (
      <>
        {(['shadow', 'line'] as const).map((layer) => now.map(([r1, c1, r2, c2], j) => <Shot key={`${layer}${j}`} layer={layer} x1={(c1 + 0.5) * s} y1={(r1 + 0.5) * s} x2={(c2 + 0.5) * s} y2={(r2 + 0.5) * s} s={s} holed={end(r2, c2)} />))}
        {now.map(([, , r, c], j) => !end(r, c) && <Dot key={`d${j}`} x={(c + 0.5) * s} y={(r + 0.5) * s} s={s} now={!on(r, c)} />)}
        {pieces.map(([r, c, t]) => (t === 'o' ? <Flag key={`${r}${c}`} x={c * s} y={r * s} s={s} done={now.some(([, , a, b]) => a === r && b === c)} /> : <Ball key={`${r}${c}`} x={c * s} y={r * s} s={s} n={+t} />))}
      </>
    );
  };
  return (
    <HowTo
      goal="Play every ball into a hole of its own, with paths that never cross."
      rules={[
        { show: <Scene bare bed="var(--gf-grass-a)" lines="var(--gf-grid)" draw={draw} cell={36} gap={0} frames={['3..../...../...o.', '3..../...../...o.', '3..../...../...O.']} over={shots([[], [[0, 0, 0, 3]], [[0, 0, 0, 3], [0, 3, 2, 3]]], [[0, 0, '3'], [2, 3, 'o']])} />, text: 'Play each ball into a hole. Its first shot goes as many cells as its number, straight across or down; each later shot is one cell shorter.' },
        { show: <Scene bare bed="var(--gf-grass-a)" lines="var(--gf-grid)" draw={draw} cell={36} gap={0} frames={['3.~..o', '3.~..O']} over={shots([[], [[0, 0, 0, 3], [0, 3, 0, 5]]], [[0, 0, '3'], [0, 5, 'o']])} />, text: 'A shot may fly over water, but it can’t stop in it.' },
        { show: <Scene bare bed="var(--gf-grass-a)" lines="var(--gf-grid)" draw={draw} cell={36} gap={0} frames={['1o../.2.o', '1O../.2.O']} over={shots([[], [[0, 0, 0, 1], [1, 1, 1, 3]]], [[0, 0, '1'], [0, 1, 'o'], [1, 1, '2'], [1, 3, 'o']])} />, text: 'Every hole takes exactly one ball. Paths can’t cross or share a cell, and a shot can’t pass over a hole or another ball.' },
      ]}
      controls={[['drag', 'Swipe from a ball (or where it landed) to play its next shot'], ['tap', 'Tap a ball or a shot’s start to take that shot back']]}
      notes={['Dots on a line show where the ball touched down; the ringed one is where it lies now.', 'A hole’s flag turns gold once a ball drops in.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This puzzle comes from Japanese puzzle magazines, where it goes by Herugolf. Each ball tires as it goes: every shot is one cell shorter than the one before.</p>
      <p>Start with the balls that have few ways to reach any hole, and with holes that only one ball can reach.</p>
    </>
  );
}

export const golf: PuzzleDef<GolfData, Golf> = {
  id: 'golf',
  name: 'Golf',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => sol.every((x, i) => (st.v[i] || 0) === x),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--golf)', tint: 'var(--golf-tint)', ink: 'var(--golf-ink)', sky: 'var(--golf-sky)', fade: 'var(--golf-fade)' },
  kicker: 'Japan · 2000s',
  intro: 'Sink every ball. Each shot runs straight, and each is one cell shorter than the last; no landing in water, and no crossing paths.',
};
