import { useEffect, useRef, useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std, through } from '../../app/HowTo';
import { deductions, dist, load, NumPath, NumPathData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<NumPathData>('numpath', () => import('../../packs/numpath.json'));

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<NumPath>) {
  const R = p.rows, C = p.cols;
  const pad = 6;
  const cell = Math.min(56 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const [cur, setCur] = useState<number | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  const given = (i: number) => p.givens[i] > 0;
  const where = new Map<number, number>();
  st.v.forEach((x, i) => { if (x) where.set(x, i); });
  // Start from 1 so the first tap does something useful.
  useEffect(() => { if (cur === null && !readOnly) setCur(1); }, [cur, readOnly]);
  const curAt = cur !== null ? where.get(cur) ?? -1 : -1;
  const next = cur !== null ? cur + dir : 0;
  const nextOk = next >= 1 && next <= p.n && !where.has(next);

  // One press: tap a number to carry on from it, tap an empty cell to put the next number there,
  // or drag from cell to cell to lay down numbers as you go. Dragging onto the number that
  // comes next follows it; dragging back the way you came rubs out what you passed.
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ next: St; at: number; cur: number; changed: boolean } | null>(null);
  const cellAt = (e: React.PointerEvent, inner: boolean) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    if (c < 0 || rr < 0 || c >= C || rr >= R) return -1;
    // While dragging, only count a cell once the finger is well inside it, so diagonal moves
    // don't clip the cells beside the corner.
    if (inner && Math.hypot(x - (c + 0.5) * cell, y - (rr + 0.5) * cell) > cell * 0.4) return -1;
    return rr * C + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e, false);
    if (i < 0) return;
    const v = st.v[i];
    const n = cloneSt(st);
    if (v) {
      setCur(v);
      g.current = { next: n, at: i, cur: v, changed: false };
    } else {
      if (cur === null || !nextOk) return;
      n.v[i] = next;
      setCur(next);
      g.current = { next: n, at: i, cur: next, changed: true };
      preview(cloneSt(n));
    }
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const stepTo = (b: number) => {
    const d = g.current!;
    const v = d.next.v, fwd = d.cur + dir, back = d.cur - dir;
    if (v[b] && v[b] === fwd) { d.cur = fwd; d.at = b; return true; }
    if (v[b] && v[b] === back) {
      if (!given(d.at)) { v[d.at] = 0; d.changed = true; }
      d.cur = back; d.at = b; return true;
    }
    if (!v[b] && fwd >= 1 && fwd <= p.n && !v.includes(fwd)) {
      v[b] = fwd; d.cur = fwd; d.at = b; d.changed = true; return true;
    }
    return false;
  };
  const move = (e: React.PointerEvent) => {
    const d = g.current;
    if (!d) return;
    const i = cellAt(e, true);
    if (i < 0 || i === d.at) return;
    // A fast finger can skip cells: walk there one step at a time, stopping where the path can't go.
    for (let guard = 0; d.at !== i && guard < R + C; guard++) {
      const ar = Math.floor(d.at / C), ac = d.at % C;
      const b = (ar + Math.sign(Math.floor(i / C) - ar)) * C + ac + Math.sign((i % C) - ac);
      if (!stepTo(b)) break;
    }
    setCur(d.cur);
    if (d.changed) preview(cloneSt(d.next));
  };
  const up = () => {
    const d = g.current;
    g.current = null;
    if (!d) return;
    setCur(d.cur);
    if (d.changed) commit(d.next, 'place');
    else preview(null);
  };
  const erase = () => {
    if (curAt < 0 || given(curAt) || readOnly || cur === null) return;
    const n = cloneSt(st);
    n.v[curAt] = 0;
    commit(n, 'soft');
    const back = cur - dir;
    setCur(where.has(back) ? back : null);
  };

  const x0 = (i: number) => pad + (i % C) * cell, y0 = (i: number) => pad + Math.floor(i / C) * cell;
  const cx = (i: number) => x0(i) + cell / 2, cy = (i: number) => y0(i) + cell / 2;
  const els: React.ReactNode[] = [];
  els.push(<rect key="bg" width={W} height={H} rx={cell * 0.24} fill="var(--np-bg)" />);
  for (let k = 0; k <= C; k++) els.push(<line key={`gv${k}`} x1={pad + k * cell} y1={pad} x2={pad + k * cell} y2={pad + R * cell} stroke="var(--np-grid)" strokeWidth={1} />);
  for (let k = 0; k <= R; k++) els.push(<line key={`gh${k}`} x1={pad} y1={pad + k * cell} x2={pad + C * cell} y2={pad + k * cell} stroke="var(--np-grid)" strokeWidth={1} />);
  for (let i = 0; i < R * C; i++) {
    const near = curAt >= 0 && !st.v[i] && nextOk && dist(p, i, curAt) === 1;
    if (near) els.push(<rect key={`c${i}`} x={x0(i) + 2} y={y0(i) + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="var(--np-near)" />);
    if (!st.v[i]) els.push(<circle key={`e${i}`} cx={cx(i)} cy={cy(i)} r={cell * 0.11} fill="none" stroke={marks.wrong.has(i) ? 'var(--error)' : 'var(--np-empty)'} strokeWidth={2} />);
  }
  // The line so far: a stretch of track joins each number to the next where they touch.
  for (const [k, i] of where) {
    const j = where.get(k + 1);
    if (j === undefined || dist(p, i, j) !== 1) continue;
    els.push(<line key={`l${k}`} className="np-link" x1={cx(i)} y1={cy(i)} x2={cx(j)} y2={cy(j)} stroke="var(--np-line)" strokeWidth={Math.max(5, cell * 0.185)} strokeLinecap="round" />);
  }
  for (let i = 0; i < R * C; i++) {
    const v = st.v[i];
    if (!v) continue;
    const isCur = !readOnly && i === curAt;
    // Stations: given ones ringed in white, yours in amber. The one you are counting from is filled.
    const ring = marks.wrong.has(i) ? 'var(--error)' : given(i) ? 'var(--np-ink)' : 'var(--np-line)';
    els.push(
      <g key={`n${i}`} pointerEvents="none">
        <circle cx={cx(i)} cy={cy(i)} r={cell * 0.35} fill={isCur ? ring : 'var(--np-bg)'} stroke={ring} strokeWidth={Math.max(3, cell * 0.083)} className={given(i) ? undefined : 'np-pop'} />
        <text x={cx(i)} y={cy(i) + cell * 0.01} textAnchor="middle" dominantBaseline="central" fontSize={cell * (v > 99 ? 0.3 : 0.38)} fontWeight={700}
          fill={isCur ? 'var(--np-bg)' : ring} className="num">{v}</text>
      </g>,
    );
  }
  for (let i = 0; i < R * C; i++) {
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x0(i) + 2.5} y={y0(i) + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
    else if (marks.focus.has(i)) els.push(<rect key={`f${i}`} x={x0(i) + 2.5} y={y0(i) + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" pointerEvents="none" />);
  }

  let note = '';
  if (!readOnly && cur !== null) {
    if (next < 1 || next > p.n) note = dir === 1 ? `${cur} is the last number.` : '1 is the first number.';
    else if (!nextOk) note = `${next} is already placed. Tap it, or drag onto it, to carry on from there.`;
    else if (curAt < 0) note = `Tap ${cur} on the board to carry on from it.`;
    else note = `Tap or drag to a cell for ${next}.`;
  }
  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--np-bg)' }}>
        <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${R} by ${C} number path`}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { g.current = null; preview(null); }}
          style={{ touchAction: 'none', cursor: readOnly ? 'default' : 'pointer' }}>{els}</svg>
      </div>
      {!readOnly && (
        <div style={{ width: W, display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', marginTop: 12, flexWrap: 'wrap' }}>
          <button className="pill-btn" onClick={() => setDir((d) => (d === 1 ? -1 : 1))} aria-label="Switch counting direction">{dir === 1 ? 'Counting up ↑' : 'Counting down ↓'}</button>
          <button className="pill-btn" disabled={curAt < 0 || given(curAt)} onClick={erase}>Erase {cur !== null && curAt >= 0 && !given(curAt) ? cur : ''}</button>
          <div className="muted" style={{ width: '100%', textAlign: 'center', fontSize: 14, minHeight: 20 }}>{note}</div>
        </div>
      )}
    </>
  );
}

function Rules() {
  const { draw } = std();
  const order: [number, number][] = [[0, 0], [0, 1], [1, 0], [2, 0], [2, 1], [1, 1], [0, 2], [1, 2], [2, 2]];
  const line = (n: number) => (_k: number, s: number) => <path d={through(order.slice(0, n), s)} fill="none" stroke="var(--accent)" strokeOpacity={0.4} strokeWidth={s * 0.1} strokeLinecap="round" strokeLinejoin="round" />;
  const F = ['1../.6./..9', '1b./.6./..9', '1b./c6./..9', '1b./c6./d.9', '1b./c6./de9', '1bg/c6./de9', '1bg/c6h/de9'];
  const reach = [1, 2, 3, 4, 5, 7, 9];
  return (
    <HowTo
      goal="Write every number from 1 to the last so they make one path, each number touching the next."
      rules={[
        { show: <Scene draw={draw} cell={42} frames={F} under={(k, s) => line(reach[k])(k, s)} />, text: 'Fill the grid with 1 up to the number of cells, each once. Each number touches the next, side by side or corner to corner.' },
        { show: <Pair good={<Scene draw={draw} cell={34} frames={['1b.']} />} bad={<Scene draw={draw} cell={34} frames={[{ g: '1.b', m: 'r.r' }]} />} />, text: 'So the numbers make one path through the whole grid.' },
      ]}
      controls={[['tap', 'Tap a number to carry on from it, then a cell for the next'], ['drag', 'Drag from a number through empty cells to fill in the numbers that follow. Drag onto the next number to carry on, or back to rub out'], ['switch', 'Switch to counting down to work backwards'], ['erase', 'Erase removes the number you’re on']]}
      notes={['Some numbers are given, always including the first and the last.', 'Two numbers n apart are at most n cells apart.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Number-path puzzles were popularised in the 2000s by an Israeli mathematician, and spread through newspapers under a trademarked name. Related puzzles that allow only side-by-side steps are just as old.</p>
      <p>They reward looking for bottlenecks: a corner cell, a narrow passage, a gap between two given numbers that only one route can bridge.</p>
    </>
  );
}

function Art() {
  const s = 46, ox = 22, oy = 10;
  const grid = [
    [1, 2, 9, 10, 11, 12, 13],
    [4, 3, 8, 21, 20, 14, 15],
    [5, 6, 7, 22, 19, 17, 16],
    [26, 25, 24, 23, 18, 34, 35],
    [27, 28, 29, 30, 31, 32, 33],
  ];
  const where: Record<number, [number, number]> = {};
  grid.forEach((row, r) => row.forEach((v, c) => { where[v] = [r, c]; }));
  const shown = new Set([1, 7, 12, 16, 20, 25, 29, 33, 35]);
  const upTo = 22;
  const path = Object.keys(where).map(Number).sort((a, b) => a - b).filter((v) => v <= upTo).map((v) => `${ox + where[v][1] * s + s / 2},${oy + where[v][0] * s + s / 2}`).join(' ');
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--np-sky)" />
      <rect x={ox - 3} y={oy - 3} width={7 * s + 6} height={5 * s + 6} rx="16" fill="var(--np-wall)" />
      {grid.map((row, r) => row.map((_, c) => <rect key={`${r}${c}`} x={ox + c * s + 2} y={oy + r * s + 2} width={s - 4} height={s - 4} rx={8} fill="var(--card)" />))}
      <polyline points={path} fill="none" stroke="var(--np-path)" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
      {grid.map((row, r) => row.map((v, c) => (v <= upTo || shown.has(v)) && (
        <g key={`n${r}${c}`}>
          <circle cx={ox + c * s + s / 2} cy={oy + r * s + s / 2} r={14} fill={shown.has(v) ? 'var(--np-given)' : 'var(--np-dot)'} />
          <text x={ox + c * s + s / 2} y={oy + r * s + s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize="15" fontWeight={shown.has(v) ? 700 : 500} fill="var(--np-given-ink)" style={{ fontFamily: 'var(--font)' }}>{v}</text>
        </g>
      )))}
    </svg>
  );
}

export const numPath: PuzzleDef<NumPathData, NumPath> = {
  id: 'numpath',
  name: 'Number Path',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (p, st) => `${st.v.filter((x) => x > 0).length} of ${p.rows * p.cols} cells filled`,
  empty: (p) => ({ v: Uint8Array.from(p.givens) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.givens[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  applyHint: (_p, st, d) => { const n: St = cloneSt(st); for (const s of d.set) n.v[s.i] = s.v; return n; },
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--numpath)', tint: 'var(--numpath-tint)', ink: 'var(--numpath-ink)', sky: 'var(--np-sky)', fade: 'var(--numpath-fade)' },
  kicker: 'Israel · 2000s',
  intro: 'Fill the grid with one long chain of numbers, each touching the next.',
};
