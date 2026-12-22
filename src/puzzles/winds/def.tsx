import { useRef } from 'react';
import { boardPoint, gridPath, HintRing, Num } from '../frame';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Pair, Scene } from '../../app/HowTo';
import { back, deductions, load, ownerOf, TECHNIQUES, Winds, WindsData } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<WindsData>('winds', () => import('../../packs/winds.json'));
const DR = [0, -1, 0, 1, 0], DC = [0, 0, 1, 0, -1];

/** A weather vane's hub with its number. */
function Hub({ x, y, s, n, state }: { x: number; y: number; s: number; n: number; state: 'open' | 'done' | 'over' }) {
  const c = s / 2, r = s * 0.34;
  return (
    <g pointerEvents="none" transform={`translate(${x + c} ${y + c})`}>
      <circle cy={s * 0.04} r={r} fill="var(--wd-shadow)" />
      <path d={[0, 90, 180, 270].map((a) => { const t = (a * Math.PI) / 180, q = (k: number, w: number) => `${(Math.cos(t) * k - Math.sin(t) * w).toFixed(2)} ${(Math.sin(t) * k + Math.cos(t) * w).toFixed(2)}`; return `M${q(s * 0.45, 0)}L${q(s * 0.28, s * 0.13)}L${q(s * 0.28, -s * 0.13)}Z`; }).join('')} fill={state === 'done' ? 'var(--wd-done)' : 'var(--wd-hub)'} style={{ transition: 'fill 250ms ease' }} />
      <circle r={r} fill={state === 'done' ? 'var(--wd-done)' : 'var(--wd-hub)'} style={{ transition: 'fill 250ms ease' }} />
      <Num x={0} y={0} size={s * (n > 9 ? 0.36 : 0.42)} fill={state === 'over' ? 'var(--wd-over)' : state === 'done' ? 'var(--wd-done-ink)' : 'var(--wd-hub-ink)'} weight={700}>{n}</Num>
    </g>
  );
}
/** A gust from (x1, y1) to (x2, y2), with a curl of wind along it. */
function Gust({ x1, y1, x2, y2, s, done, wrong }: { x1: number; y1: number; x2: number; y2: number; s: number; done?: boolean; wrong?: boolean }) {
  const c = wrong ? 'var(--error)' : done ? 'var(--wd-gust-done)' : 'var(--wd-gust)', a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
  return (
    <g pointerEvents="none" transform={`translate(${x1} ${y1}) rotate(${(a * 180) / Math.PI})`}>
      <line x1={0} x2={len} y1={0} y2={0} stroke={c} strokeWidth={s * 0.3} strokeLinecap="round" style={{ transition: 'stroke 250ms ease' }} />
      <path d={`M${s * 0.36} ${-s * 0.045}H${len - s * 0.02}M${s * 0.44} ${s * 0.055}H${len - s * 0.12}`} stroke="var(--wd-streak)" strokeWidth={s * 0.035} strokeLinecap="round" />
    </g>
  );
}

/** For each number, how far its line reaches in each direction. */
function arms(p: WindsData & { keys: number[] }, v: ArrayLike<number>) {
  return p.keys.map((k) => [1, 2, 3, 4].map((d) => {
    let r = Math.floor(k / p.cols), c = k % p.cols, n = 0;
    for (;;) { r += DR[d]; c += DC[d]; const i = r * p.cols + c; if (r < 0 || c < 0 || r >= p.rows || c >= p.cols || p.nums[i] || v[i] !== back(d)) return n; n++; }
  }));
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Winds>) {
  const R = p.rows, C = p.cols, pad = 7;
  const cell = Math.min(56 * useBig(), (width - 2 * pad) / C), W = C * cell + 2 * pad, H = R * cell + 2 * pad;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ key: number; start: number; dir: number; base: St; now: St; moved: boolean } | null>(null);
  const reach = arms(p, st.v);

  const cellAt = (e: React.PointerEvent) => {
    const q = boardPoint(svg, e, W, H), c = Math.floor((q.x - pad) / cell), r = Math.floor((q.y - pad) / cell);
    return c < 0 || r < 0 || c >= C || r >= R ? -1 : r * C + c;
  };
  /** The board with number key's line going dir made exactly n long, as far as there is room. */
  const stretch = (base: St, key: number, dir: number, n: number) => {
    const next = cloneSt(base);
    let r = Math.floor(key / C), c = key % C, open = true;
    for (let k = 1; ; k++) {
      r += DR[dir]; c += DC[dir];
      const i = r * C + c;
      if (r < 0 || c < 0 || r >= R || c >= C || p.nums[i]) break;
      const mine = next.v[i] === back(dir);
      if (next.v[i] && !mine) open = false;
      if (!open) break;
      if (k <= n) next.v[i] = back(dir); else if (mine) next.v[i] = 0; else break;
    }
    return next;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const key = p.nums[i] ? i : st.v[i] ? ownerOf(p, i, st.v[i]) : -1;
    g.current = { key, start: i, dir: p.nums[i] || !st.v[i] ? 0 : back(st.v[i]), base: st, now: st, moved: false };
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur) return;
    const q = boardPoint(svg, e, W, H), i = cellAt(e);
    if (i === cur.start && !cur.moved) return;
    cur.moved = true;
    // Started on an empty cell: the first number the finger meets, straight ahead, takes the line.
    if (cur.key < 0) {
      if (i < 0 || !p.nums[i] || (Math.floor(i / C) !== Math.floor(cur.start / C) && i % C !== cur.start % C)) return;
      const dr = Math.sign(Math.floor(cur.start / C) - Math.floor(i / C)), dc = Math.sign((cur.start % C) - (i % C));
      const dir = [1, 2, 3, 4].find((d) => DR[d] === dr && DC[d] === dc)!;
      cur.now = stretch(cur.base, i, dir, Math.max(Math.abs(Math.floor(cur.start / C) - Math.floor(i / C)), Math.abs((cur.start % C) - (i % C))));
      preview(cur.now);
      return;
    }
    const kx = pad + ((cur.key % C) + 0.5) * cell, ky = pad + (Math.floor(cur.key / C) + 0.5) * cell, dx = q.x - kx, dy = q.y - ky;
    const n = Math.floor(Math.max(Math.abs(dx), Math.abs(dy)) / cell + 0.5);
    // The line follows whichever way the finger has gone from its number; coming back and out again changes the way.
    if (n > 0) {
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 4) : dy > 0 ? 3 : 1;
      if (cur.dir !== dir && cur.start === cur.key) cur.dir = dir;
      if (!cur.dir) return;
    }
    if (!cur.dir) return;
    const along = Math.max(0, Math.round((dx * DC[cur.dir] + dy * DR[cur.dir]) / cell));
    cur.now = stretch(cur.base, cur.key, cur.dir, along);
    preview(cur.now);
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    preview(null);
    if (cur.moved) { if (cur.now !== cur.base) commit(cur.now, 'place'); return; }
    const v = st.v[cur.start];
    if (v) {
      // Tap a line: cut it back to before this cell.
      const d = Math.abs(Math.floor(cur.key / C) - Math.floor(cur.start / C)) + Math.abs((cur.key % C) - (cur.start % C));
      commit(stretch(st, cur.key, back(v), d - 1), 'soft');
    } else if (p.nums[cur.start]) {
      let next = st;
      for (let d = 1; d <= 4; d++) next = stretch(next, cur.start, d, 0);
      commit(next, 'soft');
    }
  };
  const cancel = () => { g.current = null; preview(null); };

  const mid = (i: number) => [pad + ((i % C) + 0.5) * cell, pad + (Math.floor(i / C) + 0.5) * cell];
  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
        role="group" aria-label={`${R} by ${C} Winds`} style={{ touchAction: 'none', borderRadius: 14 }}>
        <rect width={W} height={H} rx={14} fill="var(--wd-frame)" />
        <rect x={pad} y={pad} width={C * cell} height={R * cell} rx={8} fill="var(--wd-sky)" />
        <path d={gridPath(R, C, cell, pad, pad)} stroke="var(--wd-grid)" strokeWidth={1} fill="none" />
        {p.keys.map((k, j) => reach[j].map((n, d) => {
          if (!n) return null;
          const [x, y] = mid(k), wrong = Array.from({ length: n }, (_, q) => k + (q + 1) * (DR[d + 1] * C + DC[d + 1])).some((i) => marks.wrong.has(i));
          return <Gust key={`${k}/${d}`} x1={x} y1={y} x2={x + DC[d + 1] * n * cell} y2={y + DR[d + 1] * n * cell} s={cell} wrong={wrong} done={reach[j].reduce((a, b) => a + b) === p.nums[k]} />;
        }))}
        {/* A stretch that has come loose from its number (after a mistake is cleared) still shows. */}
        {p.cover.cells.map((i) => {
          if (!st.v[i]) return null;
          const k = p.keys.indexOf(ownerOf(p, i, st.v[i])), d = back(st.v[i]), far = k < 0 ? 0 : Math.abs(Math.floor(i / C) - Math.floor(p.keys[k] / C)) + Math.abs((i % C) - (p.keys[k] % C));
          if (k >= 0 && far <= reach[k][d - 1]) return null;
          const [x, y] = mid(i);
          return <circle key={`l${i}`} cx={x} cy={y} r={cell * 0.15} fill={marks.wrong.has(i) ? 'var(--error)' : 'var(--wd-gust)'} pointerEvents="none" />;
        })}
        {p.keys.map((k, j) => { const t = reach[j].reduce((a, b) => a + b), [x, y] = mid(k); return <Hub key={k} x={x - cell / 2} y={y - cell / 2} s={cell} n={p.nums[k]} state={t === p.nums[k] ? 'done' : t > p.nums[k] ? 'over' : 'open'} />; })}
        {p.nums.map((_, i) => <HintRing key={i} marks={marks} i={i} x={pad + (i % C) * cell} y={pad + Math.floor(i / C) * cell} s={cell} />)}
      </svg>
    </div>
  );
}

/** Scenes: digits are numbers; the lines are drawn from [row, col] by direction and length. */
function Rules() {
  type G = [number, number, number, number];
  const S = ({ g, lines, cell = 36 }: { g: string; lines: G[][]; cell?: number }) => {
    const rows = g.split('/');
    return (
      <Scene bare bed="var(--wd-sky)" lines="var(--wd-grid)" gap={0} cell={cell} frames={lines.map(() => g)}
        under={(k, s) => lines[k].map(([r, c, d, n], j) => <Gust key={j} x1={(c + 0.5) * s} y1={(r + 0.5) * s} x2={(c + 0.5 + DC[d] * n) * s} y2={(r + 0.5 + DR[d] * n) * s} s={s} />)}
        over={(k, s) => rows.flatMap((row, r) => [...row].map((ch, c) => {
          if (ch < '1' || ch > '9') return null;
          const t = lines[k].filter((l) => l[0] === r && l[1] === c).reduce((a, l) => a + l[3], 0);
          return <Hub key={`${r}${c}`} x={c * s} y={r * s} s={s} n={+ch} state={t === +ch ? 'done' : t > +ch ? 'over' : 'open'} />;
        }))} />
    );
  };
  return (
    <HowTo
      goal="Draw winds out from the numbers until every empty cell is covered."
      rules={[
        { show: <S g="..../.4../...." lines={[[], [[1, 1, 2, 2]], [[1, 1, 2, 2], [1, 1, 1, 1]], [[1, 1, 2, 2], [1, 1, 1, 1], [1, 1, 3, 1]]]} />, text: 'Winds blow straight up, down, left or right. A number is how many cells its winds cover in all, not counting its own.' },
        { show: <Pair good={<S cell={32} g="2../..2/..." lines={[[[0, 0, 2, 2], [1, 2, 4, 2]]]} />} bad={<S cell={32} g=".3./2../..." lines={[[[0, 1, 3, 2], [1, 0, 2, 2]]]} />} />, text: 'Winds can’t cross each other, share a cell or blow through a number.' },
        { text: 'Every empty cell is covered by exactly one wind.' },
      ]}
      controls={[['drag', 'Drag out from a number to draw a wind, or drag a wind to change its length'], ['tap', 'Tap a wind to cut it back to there, or a number to clear its winds']]}
      notes={['A number changes colour once its winds add up, and its digits turn red if they go over.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Known as Four Winds, or simply the line game, this one is a regular in European puzzle magazines and children’s puzzle books.</p>
      <p>Look for cells that only one number can see. Then check the big numbers: with little room around them, their winds have to run almost everywhere they can.</p>
    </>
  );
}

export const winds: PuzzleDef<WindsData, Winds> = {
  id: 'winds',
  name: 'Winds',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  empty: (p) => ({ v: new Uint8Array(p.nums.length) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => sol.every((x, i) => st.v[i] === x),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  creditMax: 9,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--winds)', tint: 'var(--winds-tint)', ink: 'var(--winds-ink)', sky: 'var(--winds-sky)', fade: 'var(--winds-fade)' },
  kicker: 'Four Winds',
  intro: 'Every number sends winds out across the map, and together they must reach every corner. A gentle one to start with.',
};
