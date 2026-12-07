import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { deductions, EMPTY, load, SHADED, SHAPES, shapeKey, Statues, StatuesData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<StatuesData>('statues', () => import('../../packs/statues.json'));

/** Shaded cells drawn as stone blocks, bridged to shaded neighbours so a piece reads as one. */
function stones(cells: Set<number>, N: number, x0: number, y0: number, s: number, fill: (i: number) => string, key = '') {
  const out: ReactElement[] = [], inset = s * 0.08;
  for (const i of cells) {
    const x = x0 + (i % N) * s, y = y0 + Math.floor(i / N) * s;
    out.push(<rect key={`${key}s${i}`} className="shade-in" x={x + inset} y={y + inset} width={s - 2 * inset} height={s - 2 * inset} rx={s * 0.16} fill={fill(i)} />);
    if (i % N < N - 1 && cells.has(i + 1)) out.push(<rect key={`${key}h${i}`} x={x + s / 2} y={y + inset} width={s} height={s - 2 * inset} fill={fill(i)} />);
    if (cells.has(i + N)) out.push(<rect key={`${key}v${i}`} x={x + inset} y={y + s / 2} width={s - 2 * inset} height={s} fill={fill(i)} />);
  }
  return out;
}

/** One piece of the set, for the tray. */
function PieceIcon({ id, done, s }: { id: string; done: boolean; s: number }) {
  const cells = SHAPES[id];
  const h = Math.max(...cells.map((c) => c[0])) + 1, w = Math.max(...cells.map((c) => c[1])) + 1;
  const set = new Set(cells.map(([r, c]) => r * w + c));
  return (
    <svg width={w * s + 2} height={h * s + 2} viewBox={`-1 -1 ${w * s + 2} ${h * s + 2}`} aria-label={done ? `${id} placed` : `${id} to place`} style={{ opacity: done ? 0.3 : 1, transition: 'opacity .25s' }}>
      {stones(set, w, 0, 0, s, () => 'var(--su-stone)')}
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
    tiles.push(<rect key={`g${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.16} fill={Math.floor(i / N) % 2 ? 'var(--su-lawn-2)' : 'var(--su-lawn)'} />);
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
      // A cell kept open gets a small flower.
      const r = Math.max(1.8, cell * 0.075), wrong = marks.wrong.has(i);
      marksEls.push(
        <g key={`d${i}`} className="th-piece th-pop" pointerEvents="none">
          {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={cx + Math.cos((a * Math.PI) / 180) * r * 1.25} cy={cy + Math.sin((a * Math.PI) / 180) * r * 1.25} r={r} fill={wrong ? 'var(--error)' : 'var(--su-petal)'} />)}
          <circle cx={cx} cy={cy} r={r * 0.8} fill="var(--su-heart)" />
        </g>,
      );
    }
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center', alignItems: 'center', padding: '10px 8px 4px' }}>
        {p.pieces.map((id, k) => <PieceIcon key={k} id={id} done={done[k]} s={Math.min(12, cell * 0.3)} />)}
      </div>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} statues puzzle`} style={{ touchAction: 'none' }}>
        {tiles}
        <g transform={`translate(0 ${cell * 0.07})`}>{stones(shaded, N, pad, pad, cell, () => 'var(--su-shadow)', 'sh')}</g>
        {stones(shaded, N, pad, pad, cell, (i) => (marks.wrong.has(i) ? 'var(--error)' : 'var(--su-stone)'))}
        <g pointerEvents="none">{marksEls}{top}</g>
      </svg>
    </div>
  );
}

function Rules() {
  const mini = (cells: number[], b: number[], w: number[]) => (
    <svg width="30" height="30" viewBox="-1 -1 32 32" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => <rect key={i} x={(i % 3) * 10 + 0.5} y={Math.floor(i / 3) * 10 + 0.5} width="9" height="9" rx="2" fill="var(--su-tile)" />)}
      {stones(new Set(cells), 3, 0, 0, 10, () => 'var(--su-stone)')}
      {b.map((i) => <circle key={`b${i}`} cx={(i % 3) * 10 + 5} cy={Math.floor(i / 3) * 10 + 5} r="2.2" fill="var(--su-on-stone)" />)}
      {w.map((i) => <circle key={`w${i}`} cx={(i % 3) * 10 + 5} cy={Math.floor(i / 3) * 10 + 5} r="2.2" fill="var(--su-tile)" stroke="var(--su-ink)" strokeWidth="1" />)}
    </svg>
  );
  return (
    <div className="rules">
      <ul>
        <li><span className="ic">{mini([0, 1, 2, 4], [], [])}</span>Place every piece shown above the grid, once each, as shaded cells. Pieces may be turned and flipped.</li>
        <li><span className="ic">{mini([0, 3, 2, 5, 8], [], [])}</span>Pieces never touch each other side by side, though corners are fine. All the unshaded cells join up side by side.</li>
        <li><span className="ic">{mini([0, 1, 4], [4], [6])}</span>Black circles are covered by a piece; white circles never are.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A piece in the tray fades once its shape is on the board. Every puzzle has one answer, reached by logic alone.</p>
      <h3>Controls</h3>
      <p>Tap a cell to shade it, again to mark it empty with a dot, once more to clear. Drag to paint several cells the same way.</p>
    </div>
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
  count: (p, st) => `${st.v.filter((x) => x === SHADED).length} of ${p.pieces.reduce((a, id) => a + SHAPES[id].length, 0)} cells shaded`,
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
  howTo: 'Tap to shade, again for a dot. Hold for a dot, drag to paint.',
};
