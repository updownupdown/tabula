import { useRef } from 'react';
import { drawRef } from '../fx';
import { boardPoint, Num } from '../frame';
import { useDigitKeys } from '../digits';
import { BoardProps, cloneSt, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Pair, Scene } from '../../app/HowTo';
import { deductions, load, options, position, startState, Stones, StonesData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<StonesData>('stones', () => import('../../packs/stones.json'));

/** A polished shell stone. */
function Stone({ x, y, r, ring, faint }: { x: number; y: number; r: number; ring?: string; faint?: boolean }) {
  return (
    <g pointerEvents="none" opacity={faint ? 0.55 : 1}>
      <ellipse cx={x + r * 0.07} cy={y + r * 0.17} rx={r} ry={r * 0.97} fill="var(--sto-shadow)" />
      <circle cx={x} cy={y} r={r} fill="var(--sto-stone)" stroke={ring ?? 'var(--sto-rim)'} strokeWidth={ring ? r * 0.17 : 1} />
      <path d={`M${x - r * 0.62} ${y + r * 0.12}q${r * 0.5} ${-r * 0.34} ${r * 1.24} ${-r * 0.1}M${x - r * 0.5} ${y + r * 0.44}q${r * 0.46} ${-r * 0.24} ${r * 1.02} ${-r * 0.06}`} stroke="var(--sto-grain)" strokeWidth={r * 0.06} fill="none" strokeLinecap="round" />
      <ellipse cx={x - r * 0.3} cy={y - r * 0.42} rx={r * 0.32} ry={r * 0.17} fill="var(--sto-shine)" transform={`rotate(-28 ${x - r * 0.3} ${y - r * 0.42})`} />
    </g>
  );
}
/** Where a stone was: a worn dent with its turn in the order. */
function Dent({ x, y, r, n, now, wrong }: { x: number; y: number; r: number; n: number; now: boolean; wrong?: boolean }) {
  return (
    <g pointerEvents="none" className="note-in">
      <circle cx={x} cy={y} r={r * (now ? 0.8 : 0.66)} fill={wrong ? 'var(--error)' : now ? 'var(--sto-path)' : 'var(--sto-dent)'} stroke="var(--sto-path)" strokeWidth={r * 0.11} />
      <Num x={x} y={y} size={r * (n > 9 ? 0.72 : 0.8)} fill={now || wrong ? 'var(--sto-now)' : 'var(--sto-num)'} weight={700}>{n}</Num>
    </g>
  );
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Stones>) {
  const R = p.rows, C = p.cols;
  const cell = Math.min(56 * useBig(), width / C), W = C * cell, H = R * cell, rad = cell * 0.39;
  const svg = useRef<SVGSVGElement>(null);
  /** The last stone taken in this drag, so one pass over it takes it once. */
  const drag = useRef<{ last: number } | null>(null);
  const s = position(p, st.v);
  const can = readOnly || s.at === undefined ? [] : options(p, s.on, s.at, s.dir);
  const mid = (i: number) => [(i % C) * cell + cell / 2, Math.floor(i / C) * cell + cell / 2];

  const pick = (i: number) => {
    const next = cloneSt(st);
    next.v[i] = s.path.length + 1;
    commit(next, 'place');
  };
  /** Put stones back so that the k-th is the last one picked up. */
  const backTo = (k: number) => {
    if (k < 1 || k >= s.path.length) return;
    const next = cloneSt(st);
    for (const i of p.cells) if (next.v[i] > k) next.v[i] = 0;
    commit(next, 'soft');
  };
  const at = (e: React.PointerEvent) => {
    const { x, y } = boardPoint(svg, e, W, H), c = Math.floor(x / cell), r = Math.floor(y / cell);
    return r < 0 || c < 0 || r >= R || c >= C ? -1 : r * C + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const i = at(e);
    drag.current = { last: i };
    if (i < 0) return;
    if (can.some((o) => o.to === i)) pick(i);
    else if (st.v[i]) backTo(i === s.at ? s.path.length - 1 : st.v[i]);
  };
  const move = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g) return;
    const i = at(e);
    if (i < 0 || i === g.last) return;
    g.last = i;
    if (can.some((o) => o.to === i)) pick(i);
  };
  const end = () => { drag.current = null; };
  useDigitKeys(!readOnly, {
    move: (dr, dc) => { const o = can.find((x) => x.dir === (dc > 0 ? 0 : dr > 0 ? 1 : dc < 0 ? 2 : 3)); if (o) pick(o.to); },
    digit: () => {}, erase: () => backTo(s.path.length - 1), notes: () => {},
  });

  let lines = '';
  for (let k = 0; k < C; k++) lines += `M${(k + 0.5) * cell} ${cell / 2}v${(R - 1) * cell}`;
  for (let k = 0; k < R; k++) lines += `M${cell / 2} ${(k + 0.5) * cell}h${(C - 1) * cell}`;
  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
        role="group" aria-label={`${R} by ${C} Stones, ${s.left} left to pick up`} style={{ touchAction: 'none', borderRadius: 12 }}>
        <rect width={W} height={H} rx={12} fill="var(--sto-wood)" />
        <path d={Array.from({ length: 9 }, (_, k) => `M0 ${(H * (k + 0.5)) / 9}q${W * 0.25} ${(k % 2 ? -1 : 1) * H * 0.03} ${W * 0.5} 0t${W * 0.5} 0`).join('')} stroke="var(--sto-woodgrain)" strokeWidth={cell * 0.05} fill="none" />
        <path d={lines} stroke="var(--sto-line)" strokeWidth={1.3} strokeLinecap="round" />
        {s.path.slice(1).map((i, k) => {
          const [x1, y1] = mid(s.path[k]), [x2, y2] = mid(i);
          return <line key={`${s.path[k]}-${i}`} ref={drawRef} pathLength={1} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--sto-path)" strokeWidth={cell * 0.07} strokeLinecap="round" />;
        })}
        {p.cells.map((i) => {
          const [x, y] = mid(i);
          return st.v[i] ? <Dent key={`d${i}`} x={x} y={y} r={rad} n={st.v[i]} now={i === s.at && s.left > 0} wrong={marks.wrong.has(i)} />
            : <Stone key={`s${i}`} x={x} y={y} r={rad} ring={can.some((o) => o.to === i) ? 'var(--sto-can)' : undefined} />;
        })}
        {[...marks.focus, ...marks.hl].map((i, k) => {
          const [x, y] = mid(i), on = marks.hl.has(i);
          return <circle key={k} className={on ? 'hl' : undefined} cx={x} cy={y} r={rad * 1.12} fill="none" stroke="var(--accent)" strokeWidth={on ? 4 : 2.5} strokeDasharray={on ? undefined : '4 4'} pointerEvents="none" />;
        })}
      </svg>
    </div>
  );
}

/** Scenes: "o" a stone, "1"–"9" where a stone was picked up. */
function Rules() {
  const draw = (ch: string, s: number) => (ch === 'o' ? <Stone x={s / 2} y={s / 2} r={s * 0.38} /> : ch >= '1' && ch <= '9' ? <Dent x={s / 2} y={s / 2} r={s * 0.4} n={+ch} now={false} /> : null);
  const path = (list: [number, number][]) => (k: number, s: number) => {
    const on = list.slice(0, k + 1);
    return <polyline points={on.map(([r, c]) => `${(c + 0.5) * s},${(r + 0.5) * s}`).join(' ')} fill="none" stroke="var(--sto-path)" strokeWidth={s * 0.08} strokeLinecap="round" strokeLinejoin="round" />;
  };
  const S = (o: { frames: string[]; p: [number, number][]; bad?: boolean }) => <Scene bare bed="var(--sto-wood)" lines="var(--sto-woodgrain)" gap={0} cell={36} draw={draw} frames={o.frames} under={path(o.p)} />;
  return (
    <HowTo
      goal="Pick up every stone, one at a time, starting from number 1."
      rules={[
        { show: <S frames={['1.oo/..../..o.', '1.2o/..../..o.', '1.2o/..../..3.']} p={[[0, 0], [0, 2], [2, 2]]} />, text: 'Go straight across or down to the next stone still on the board. You can’t skip past a stone.' },
        { show: <S frames={['1.o.o', '1.2.o', '1.2.3']} p={[[0, 0], [0, 2], [0, 4]]} />, text: 'A stone you have picked up is gone, so later you can pass over where it was.' },
        { show: <Pair good={<Scene bare bed="var(--sto-wood)" gap={0} cell={34} draw={draw} frames={['1.2/.../..3']} under={() => path([[0, 0], [0, 2], [2, 2]])(2, 34)} />} bad={<Scene bare bed="var(--sto-wood)" gap={0} cell={34} draw={draw} frames={['3.1.2']} under={() => path([[0, 2], [0, 4], [0, 0]])(2, 34)} />} />, text: 'At each stone go on ahead or turn left or right. Never turn straight back.' },
      ]}
      controls={[['tap', 'Tap a ringed stone to pick it up'], ['drag', 'Drag through stones to pick up several'], ['erase', 'Tap a number to go back to that point']]}
      notes={['Rings show the stones you can reach next.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Known in Japan as Goishi Hiroi, “picking up go stones”. It began as a betting game in the 14th century and was printed in a puzzle book in 1727.</p>
      <p>Look for lonely stones. One that lines up with only a single other stone must be the last one you pick up, or be taken on the way past.</p>
    </>
  );
}

export const stones: PuzzleDef<StonesData, Stones> = {
  id: 'stones',
  name: 'Stones',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cells.length} stones`,
  empty: (p) => ({ v: startState(p) }),
  // Everything picked up after the first wrong turn has to go back.
  wrong: (p, st, sol) => {
    const { path } = position(p, st.v), k = path.findIndex((i, n) => sol[i] !== n + 1);
    return k < 0 ? [] : path.slice(k);
  },
  solved: (p, st, sol) => p.cells.every((i) => st.v[i] === sol[i]),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--stones)', tint: 'var(--stones-tint)', ink: 'var(--stones-ink)', sky: 'var(--stones-sky)', fade: 'var(--stones-fade)' },
  kicker: 'Japan · 1300s',
  intro: 'Pick up every stone, one after another, along straight lines. Turn left or right whenever you like, but never turn back.',
};
