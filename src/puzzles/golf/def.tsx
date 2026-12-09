import { useRef } from 'react';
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

function Flag({ x, y, s, done }: { x: number; y: number; s: number; done: boolean }) {
  return (
    <g pointerEvents="none">
      <ellipse cx={x + s / 2} cy={y + s * 0.64} rx={s * 0.23} ry={s * 0.13} fill="var(--gf-cup)" />
      <path d={`M${x + s / 2} ${y + s * 0.64}V${y + s * 0.14}`} stroke="var(--gf-pole)" strokeWidth={Math.max(1.4, s * 0.04)} />
      <path d={`M${x + s / 2} ${y + s * 0.14}l${s * 0.25} ${s * 0.085}l${-s * 0.25} ${s * 0.085}z`} fill={done ? 'var(--gf-flag-done)' : 'var(--gf-flag)'} style={{ transition: 'fill 300ms ease' }} />
    </g>
  );
}
function Ball({ x, y, s, n }: { x: number; y: number; s: number; n: number }) {
  return (
    <g pointerEvents="none">
      <circle cx={x + s / 2} cy={y + s / 2} r={s * 0.34} fill="var(--gf-ball)" stroke="var(--gf-ball-edge)" strokeWidth={1.2} />
      <text x={x + s / 2} y={y + s / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.42} fontWeight={700} fill="var(--gf-ball-ink)" className="num">{n}</text>
    </g>
  );
}
function Pond({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g pointerEvents="none">
      <rect x={x + 2} y={y + 2} width={s - 4} height={s - 4} rx={s * 0.26} fill="var(--gf-water)" />
      <path d={`M${x + s * 0.25} ${y + s * 0.55}q${s * 0.125} ${-s * 0.1} ${s * 0.25} 0t${s * 0.25} 0`} stroke="var(--gf-ripple)" strokeWidth={Math.max(1.2, s * 0.04)} fill="none" strokeLinecap="round" />
    </g>
  );
}
function Arrow({ x1, y1, x2, y2, s, col }: { x1: number; y1: number; x2: number; y2: number; s: number; col: string }) {
  const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, px = -uy, py = ux;
  const head = s * 0.23, ex = x2 - ux * head * 1.2, ey = y2 - uy * head * 1.2, w = Math.max(2.6, s * 0.08);
  const sx = x1 + ux * s * 0.36, sy = y1 + uy * s * 0.36;
  const tip = `M${x2 - ux * head * 0.4} ${y2 - uy * head * 0.4}L${ex + px * head * 0.62} ${ey + py * head * 0.62}L${ex - px * head * 0.62} ${ey - py * head * 0.62}Z`;
  // A dark edge under the white shot keeps it readable on pale grass.
  return (
    <g pointerEvents="none">
      <line x1={sx} y1={sy} x2={ex} y2={ey} stroke="var(--gf-shot-edge)" strokeWidth={w + 2.4} strokeLinecap="round" />
      <path d={tip} fill="var(--gf-shot-edge)" strokeLinejoin="round" stroke="var(--gf-shot-edge)" strokeWidth={3.4} />
      <line x1={sx} y1={sy} x2={ex + ux * 1} y2={ey + uy * 1} stroke={col} strokeWidth={w} strokeLinecap="round" />
      <path d={tip} fill={col} strokeLinejoin="round" stroke={col} strokeWidth={1} />
    </g>
  );
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Golf>) {
  const R = p.rows, C = p.cols;
  const pad = 6;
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

  const filled = new Set(tr.filter((b) => b.holed).map((b) => b.at));
  const els: React.ReactNode[] = [];
  for (let i = 0; i < R * C; i++) {
    const r = Math.floor(i / C), x = pad + (i % C) * cell, y = pad + r * cell;
    els.push(<rect key={`c${i}`} x={x} y={y} width={cell} height={cell} fill="var(--gf-grass-a)" />);
    if (p.cells[i] === WATER) els.push(<Pond key={`w${i}`} x={x} y={y} s={cell} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={5} fill="none" stroke="var(--accent)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={5} fill="none" stroke="var(--accent)" strokeWidth={3} />);
  }
  for (let k = 1; k < C; k++) els.push(<line key={`gx${k}`} x1={pad + k * cell} y1={pad} x2={pad + k * cell} y2={pad + R * cell} stroke="var(--gf-grid)" strokeWidth={1} />);
  for (let k = 1; k < R; k++) els.push(<line key={`gy${k}`} x1={pad} y1={pad + k * cell} x2={pad + C * cell} y2={pad + k * cell} stroke="var(--gf-grid)" strokeWidth={1} />);
  const ctr = (i: number) => [pad + (i % C) * cell + cell / 2, pad + Math.floor(i / C) * cell + cell / 2];
  for (const t of tr) for (const [a, b] of t.shots) {
    const [x1, y1] = ctr(a), [x2, y2] = ctr(b);
    els.push(<Arrow key={`s${a}`} x1={x1} y1={y1} x2={x2} y2={y2} s={cell} col={marks.wrong.has(a) ? 'var(--error)' : 'var(--gf-shot)'} />);
  }
  // Where a ball came to rest between shots: a small mark; where it lies now: a bigger one.
  for (const t of tr) t.shots.forEach(([, b], k) => {
    if (p.cells[b] === HOLE) return;
    const [x, y] = ctr(b), last = k === t.shots.length - 1;
    els.push(<circle key={`l${b}`} cx={x} cy={y} r={cell * (last ? 0.14 : 0.08)} fill="var(--gf-ball)" stroke="var(--gf-ball-edge)" strokeWidth={1} />);
  });
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    if (p.cells[i] === HOLE) els.push(<Flag key={`h${i}`} x={x} y={y} s={cell} done={filled.has(i)} />);
    else if (p.cells[i] > 0) els.push(<Ball key={`b${i}`} x={x} y={y} s={cell} n={p.cells[i]} />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { g.current = null; }}
        role="group" aria-label={`${R} by ${C} golf puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={H} rx={10} fill="var(--gf-frame)" />
        {els}
      </svg>
    </div>
  );
}

/** Scenes: "1"–"4" ball, "o" hole, "~" water, "." grass. Shots are drawn over the frames. */
function Rules() {
  const draw = (ch: string, s: number) => (
    <>
      <rect width={s} height={s} fill="var(--gf-grass-a)" stroke="var(--gf-grid)" strokeWidth={1} />
      {ch === '~' && <Pond x={0} y={0} s={s} />}
      {ch === 'o' && <Flag x={0} y={0} s={s} done={false} />}
      {ch === 'O' && <Flag x={0} y={0} s={s} done />}
      {ch >= '1' && ch <= '4' && <Ball x={0} y={0} s={s} n={+ch} />}
    </>
  );
  const shots = (list: [number, number, number, number][][]) => (k: number, s: number) => (
    <>{(list[k] ?? []).map(([r1, c1, r2, c2], j) => <Arrow key={j} x1={(c1 + 0.5) * s} y1={(r1 + 0.5) * s} x2={(c2 + 0.5) * s} y2={(r2 + 0.5) * s} s={s} col="var(--gf-shot-scene)" />)}</>
  );
  return (
    <HowTo
      goal="Play every ball into a hole of its own, with paths that never cross."
      rules={[
        { show: <Scene bare draw={draw} cell={34} gap={0} frames={['3..../...../...o.', '3..../...../...o.', '3..../...../...O.']} over={shots([[], [[0, 0, 0, 3]], [[0, 0, 0, 3], [0, 3, 2, 3]]])} />, text: 'Play each ball into a hole. Its first shot goes as many cells as its number, straight across or down; each later shot is one cell shorter.' },
        { show: <Scene bare draw={draw} cell={34} gap={0} frames={['3.~..o', '3.~..O']} over={shots([[], [[0, 0, 0, 3], [0, 3, 0, 5]]])} />, text: 'A shot may fly over water, but it can’t stop in it.' },
        { show: <Scene bare draw={draw} cell={34} gap={0} frames={['1o../.2.o', '1O../.2.O']} over={shots([[], [[0, 0, 0, 1], [1, 1, 1, 3]]])} />, text: 'Every hole takes exactly one ball. Paths can’t cross or share a cell, and a shot can’t pass over a hole or another ball.' },
      ]}
      controls={[['drag', 'Swipe from a ball (or where it landed) to play its next shot'], ['tap', 'Tap a ball or a shot’s start to take that shot back']]}
      notes={['A hole’s flag turns gold once a ball drops in.']}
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
  count: (p, st) => `Holes ${trace(p, st.v).filter((b) => b.holed).length} of ${p.holes.length}`,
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
  howTo: 'Swipe from a ball to play a shot. Tap a ball to take its shots back.',
};
