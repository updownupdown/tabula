import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { BLACK, deductions, load, TECHNIQUES, WHITE, YinYang, YinYangData } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<YinYangData>('yinyang', () => import('../../packs/yinyang.json'));

function Stone({ cx, cy, r, colour, wrong, cls }: { cx: number; cy: number; r: number; colour: number; wrong?: boolean; cls?: string }) {
  // Polished stones on a wooden board: a soft shadow, the stone, and a gleam up and to the left.
  const black = colour === BLACK;
  return (
    <g className={cls}>
      <circle cx={cx + r * 0.06} cy={cy + r * 0.14} r={r} fill="var(--yy-shadow)" />
      <circle cx={cx} cy={cy} r={r} fill={wrong ? 'var(--error)' : black ? 'var(--yy-black)' : 'var(--yy-white)'} stroke={wrong ? 'var(--error)' : black ? 'none' : 'var(--yy-rim)'} strokeWidth={black ? 0 : 1} />
      {!black && <circle cx={cx} cy={cy + r * 0.08} r={r * 0.9} fill="none" stroke="var(--yy-white-shade)" strokeWidth={r * 0.16} />}
      <ellipse cx={cx - r * 0.34} cy={cy - r * 0.38} rx={r * 0.36} ry={r * 0.22} transform={`rotate(-35 ${cx - r * 0.34} ${cy - r * 0.38})`} fill="#fff" opacity={black ? 0.22 : 0.9} />
    </g>
  );
}

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<YinYang>) {
  const N = p.size;
  const pad = 6;
  const cell = Math.min(52 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ start: number; val: number; painting: boolean; long: boolean; timer?: ReturnType<typeof setTimeout>; next: St } | null>(null);
  const given = (i: number) => p.givens[i] > 0;

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * W) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const cycle = (v: number) => cyc3(v, BLACK, WHITE);
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0 || given(i)) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const cur = { start: i, val: cycle(st.v[i]), painting: false, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined, next: cloneSt(st) };
    // Holding puts the second mark at once (or clears it), like Tents.
    cur.timer = holdMark(() => g.current === cur && !cur.painting, () => { cur.long = true; const nx = cloneSt(st); nx.v[i] = st.v[i] === WHITE ? 0 : WHITE; commit(nx, 'soft'); });
    g.current = cur;
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.long) return;
    const i = cellAt(e);
    if (i < 0 || given(i) || (i === cur.start && !cur.painting)) return;
    // Dragging paints every cell crossed the way the first one went.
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
    commit(cur.next, cur.val ? 'place' : 'soft');
  };

  const els: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    els.push(<rect key={`b${i}`} x={x + 1} y={y + 1} width={cell - 2} height={cell - 2} rx={cell * 0.12} fill={given(i) ? 'var(--yy-given)' : 'var(--yy-tile)'} />);
    // Grain: two faint strokes per square so the wood never looks flat.
    els.push(<path key={`g${i}`} d={`M${x + cell * 0.1} ${y + cell * (0.3 + (i % 3) * 0.12)}q${cell * 0.4} ${-cell * 0.05} ${cell * 0.8} 0M${x + cell * 0.15} ${y + cell * (0.72 + (i % 2) * 0.08)}q${cell * 0.35} ${cell * 0.04} ${cell * 0.7} 0`} fill="none" stroke="var(--yy-grain)" strokeWidth={1} pointerEvents="none" />);
    const v = st.v[i];
    if (v) els.push(<Stone key={`s${i}${solved ? 'w' : ''}`} cls={solved ? 'th-piece th-wave' : given(i) ? undefined : 'shade-in'} cx={x + cell / 2} cy={y + cell / 2} r={cell * (given(i) ? 0.36 : 0.33)} colour={v} wrong={marks.wrong.has(i)} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={6} fill="var(--accent)" fillOpacity={0.16} />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={6} fill="none" stroke="var(--accent)" strokeWidth={3} />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--yy-board)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} yin and yang puzzle`} style={{ touchAction: 'none' }}>
        {els}
      </svg>
    </div>
  );
}

const sq = (cols: number[]) => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
    {cols.map((c, k) => <Stone key={k} cx={7 + (k % 2) * 12} cy={7 + Math.floor(k / 2) * 12} r={5} colour={c} />)}
  </svg>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic">{sq([BLACK, WHITE, BLACK, BLACK])}</span>Fill every cell with a black or a white stone.</li>
        <li><span className="ic"><svg width="30" height="20" viewBox="0 0 30 20" aria-hidden="true"><Stone cx={5} cy={10} r={4} colour={BLACK} /><Stone cx={15} cy={10} r={4} colour={BLACK} /><Stone cx={25} cy={10} r={4} colour={BLACK} /></svg></span>All the black stones form one group joined side by side, and so do all the white ones.</li>
        <li><span className="ic">{sq([WHITE, WHITE, WHITE, WHITE])}</span>No 2×2 square is all one colour.</li>
      </ul>
      <h3>Good to know</h3>
      <p>Stones on darker squares are given. Every puzzle has one answer, reached by logic alone.</p>
      <h3>Controls</h3>
      <p>Tap a cell for black, again for white, once more to clear. Drag to paint several cells the same way.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>This two-colour puzzle grew up in Japanese puzzle circles in the 2000s and takes its name from the old symbol of two halves that fit together. Each colour has to hold together while leaving room for the other.</p>
      <p>A neat fact helps: going round the edge of the grid, the colour can only change twice. If black and white took turns more often, one of them would be cut in two.</p>
    </>
  );
}

function Art() {
  const s = 34, N = 7, ox = (366 - N * s) / 2, oy = 14;
  const rows = ['BBBBBBW', 'BWWWBWW', 'BWBWBBW', 'BWBWWBW', 'BBBBWBW', 'WWWBWWW'];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--yinyang-sky)" />
      {rows.flatMap((row, r) => [...row].map((ch, c) => (
        <g key={`${r}-${c}`}>
          <rect x={ox + c * s + 1.5} y={oy + r * s + 1.5} width={s - 3} height={s - 3} rx="7" fill="var(--yy-tile)" opacity="0.7" />
          <Stone cx={ox + c * s + s / 2} cy={oy + r * s + s / 2} r={s * 0.34} colour={ch === 'B' ? BLACK : WHITE} />
        </g>
      )))}
    </svg>
  );
}

export const yinyang: PuzzleDef<YinYangData, YinYang> = {
  id: 'yinyang',
  name: 'Yin and Yang',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${st.v.filter((x, i) => x && !p.givens[i]).length} of ${p.givens.filter((x) => !x).length} cells filled`,
  empty: (p) => ({ v: Uint8Array.from(p.givens) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.givens[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--yinyang)', tint: 'var(--yinyang-tint)', ink: 'var(--yinyang-ink)', sky: 'var(--yinyang-sky)', fade: 'var(--yinyang-fade)' },
  kicker: 'Japan · 2000s',
  intro: 'Fill the grid with black and white so each colour stays in one joined group, with no 2×2 square of a single colour.',
  howTo: 'Tap for black, again for white. Hold for white, drag to paint.',
};
