import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { GridSweeps } from '../fx';
import { HintRing } from '../theme';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, Pair, std } from '../../app/HowTo';
import { deductions, Futoshiki, FutoshikiData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<FutoshikiData>('futoshiki', () => import('../../packs/futoshiki.json'));

/** Gap between cells, as a fraction of a cell: the funnels live there. */
const GAP = 0.3;

function peersOf(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { if (k !== c) out.push(r * N + k); if (k !== r) out.push(k * N + c); }
  return out;
}

/** A funnel joining two cells, centred between them: narrow at the smaller cell, wide at the bigger one, which lies along (dx, dy). */
function Funnel({ cx, cy, dx, dy, gap, cell, color }: { cx: number; cy: number; dx: number; dy: number; gap: number; cell: number; color: string }) {
  // Its ends tuck under the cells, so it reads as one piece with them.
  const h = gap / 2 + 1.5, thin = cell * 0.07, wide = cell * 0.38;
  const at = (along: number, side: number) => `${cx + dx * along - dy * side} ${cy + dy * along + dx * side}`;
  return <path d={`M${at(-h, thin)}L${at(h, wide)}L${at(h, -wide)}L${at(-h, -thin)}Z`} fill={color} style={{ transition: 'fill 200ms ease' }} />;
}

function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<Futoshiki>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 12;
  const cell = Math.min(62 * useBig(), (width - pad * 2) / (N + (N - 1) * GAP));
  const gap = cell * GAP;
  const W = N * cell + (N - 1) * gap + pad * 2;
  const at = (i: number) => ({ x: pad + (i % N) * (cell + gap), y: pad + Math.floor(i / N) * (cell + gap) });
  const given = (i: number) => p.givens[i] > 0;

  const write = (d: number) => {
    if (sel === null || given(sel) || readOnly) return;
    const r = writeDigit(st, sel, d, notes, peersOf(N, sel), opts.tidy);
    if (r) commit(r.next, r.how);
  };
  const erase = () => {
    if (sel === null || given(sel) || readOnly) return;
    const next = eraseCell(st, sel);
    if (next) commit(next, 'soft');
  };
  useDigitKeys(!readOnly, {
    move: (dr, dc) => setSel((s) => {
      if (s === null) return 0;
      const r = Math.min(N - 1, Math.max(0, Math.floor(s / N) + dr)), c = Math.min(N - 1, Math.max(0, (s % N) + dc));
      return r * N + c;
    }),
    digit: (d) => { if (d <= N) write(d); },
    erase,
    notes: () => setNotes((x) => !x),
  });

  const selV = sel !== null ? st.v[sel] : 0;
  const counts = new Array(N + 1).fill(0);
  for (const x of st.v) if (x) counts[x]++;
  const done = new Set<number>();
  for (let d = 1; d <= N; d++) if (counts[d] >= N) done.add(d);

  const cells = [];
  for (let i = 0; i < N * N; i++) {
    const { x, y } = at(i);
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const inLine = !readOnly && sel !== null && (Math.floor(sel / N) === Math.floor(i / N) || sel % N === i % N);
    const same = !readOnly && selV && v === selV;
    const wrong = marks.wrong.has(i);
    const fixed = given(i);
    let fill = fixed ? (same || isSel ? 'var(--ft-given-same)' : 'var(--ft-given)') : same || isSel ? 'var(--ft-same)' : inLine ? 'var(--ft-line)' : 'var(--ft-cell)';
    if (wrong) fill = 'var(--ft-wrong-bg)';
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} rx={cell * 0.2} fill={fill}
          stroke={isSel ? 'var(--ft-pen)' : fixed ? 'none' : inLine ? 'var(--ft-rim-on)' : 'var(--ft-rim)'} strokeWidth={isSel ? 3 : 1.4} style={{ transition: 'fill 160ms ease' }} />
        {v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.64}
            fontWeight={fixed ? 650 : 550} fill={wrong ? 'var(--ft-wrong)' : given(i) ? 'var(--ft-ink)' : 'var(--ft-pen)'} className={given(i) ? 'num' : 'num pen-in'}>{v}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--ft-note)" />
        )}
        {marks.hl.has(i) && <HintRing x={x} y={y} s={cell} inset={1} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill="none" stroke="var(--ft-pen)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }
  const signs = p.lt.map(([a, b], k) => {
    const A = at(a), B = at(b);
    const cx = (A.x + B.x) / 2 + cell / 2, cy = (A.y + B.y) / 2 + cell / 2;
    const dx = Math.sign(B.x - A.x), dy = Math.sign(B.y - A.y);
    // A funnel whose two digits are both in and the wrong way round shows red at once.
    const va = p.givens[a] || st.v[a], vb = p.givens[b] || st.v[b];
    return <Funnel key={k} cx={cx} cy={cy} dx={dx} dy={dy} gap={gap} cell={cell} color={va && vb && va >= vb ? 'var(--ft-wrong)' : 'var(--ft-sign)'} />;
  });

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} Futoshiki`}>
          <rect width={W} height={W} rx={cell * 0.28} fill="var(--ft-board)" />
          <g pointerEvents="none">{signs}</g>
          {cells}
        <GridSweeps color="var(--ft-pen)" n={N} v={st.v} wrong={marks.wrong} at={at} cell={cell} solved={solved} /></svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

function Rules() {
  const { draw } = std();
  // The scene's cells sit 12 apart; the funnel fills that gap, wide at the cell on its left.
  const sign = (s: number, bad?: boolean) => <Funnel cx={s + 6} cy={s / 2} dx={-1} dy={0} gap={12} cell={s} color={bad ? 'var(--error)' : 'var(--ft-sign)'} />;
  return (
    <HowTo
      goal="Fill the grid so every row and column has each digit once and every funnel opens toward the bigger digit."
      rules={[
        { show: <Scene draw={draw} cell={38} frames={['2.5.3', '2a5.3', '2a5d3']} />, text: 'Every row and column holds each digit once: 1 to 5 on a 5×5 board.' },
        {
          show: <Pair good={<Scene draw={draw} cell={40} gap={12} over={(_, s) => sign(s)} frames={['ca']} />} bad={<Scene draw={draw} cell={40} gap={12} over={(_, s) => sign(s, true)} frames={[{ g: 'ac', m: 'rr' }]} />} />,
          text: 'An orange funnel joins two cells. Its wide end is at the bigger digit, its narrow end at the smaller one.',
        },
      ]}
      controls={DIGIT_CONTROLS}
      notes={['White digits on dark cells are fixed.', 'A funnel turns red when the two digits it joins are the wrong way round.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Futoshiki (不等式) is Japanese for “inequality”. It grew up in Japanese puzzle magazines around 2001 and reached British newspapers a few years later, riding the wave of the sudoku boom.</p>
      <p>Underneath, every solution is a Latin square: a grid where each symbol appears once per row and column. Leonhard Euler studied them in the 1780s. What Futoshiki adds is the comparisons, drawn here as funnels. A handful of them, placed well, are enough to pin down every digit.</p>
      <p>Small boards teach you to read the funnels. Larger ones ask you to chain them together: four cells in a rising line can only hold the four smallest digits in order, or something close to it.</p>
    </>
  );
}

function Art() {
  // Rising stairs of tiles with signs between them, under a dusk moon.
  const tiles = [[40, 134, 1], [106, 112, 2], [172, 90, 3], [238, 68, 4]] as const;
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--futoshiki-sky)" />
      <circle cx="322" cy="104" r="24" fill="var(--futoshiki-sky-2)" />
      <circle cx="313" cy="98" r="24" fill="var(--futoshiki-sky)" />
      <path d="M0 170 C80 150 160 160 240 150 S330 140 366 146 V300 H0Z" fill="var(--futoshiki-sky-2)" />
      {tiles.map(([x, y, d], k) => (
        <g key={k}>
          <rect x={x} y={y + 6} width="48" height="48" rx="11" fill="var(--futoshiki)" opacity="0.16" />
          <rect x={x} y={y} width="48" height="48" rx="11" fill="var(--futoshiki-tile)" />
          <text x={x + 24} y={y + 25} textAnchor="middle" dominantBaseline="central" fontSize="25" fontWeight="600" fill={k === 3 ? 'var(--futoshiki)' : 'var(--ink)'} style={{ fontFamily: 'var(--font)' }}>{d}</text>
          {k < 3 && <path d={`M${x + 60.5} ${y + 6}l-7 7 7 7`} fill="none" stroke="var(--futoshiki)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />}
        </g>
      ))}
    </svg>
  );
}

export const futoshiki: PuzzleDef<FutoshikiData, Futoshiki> = {
  id: 'futoshiki',
  name: 'Futoshiki',
  pack,
  load: (e) => e.d,
  sizeLabel: (p) => `${p.size}×${p.size}`,
  empty: (p) => ({ v: Uint8Array.from(p.givens), notes: new Uint16Array(p.size * p.size) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.givens[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  applyHint: (p, st, d) => {
    const next: St = cloneSt(st);
    for (const s of d.set) {
      next.v[s.i] = s.v;
      next.notes![s.i] = 0;
      for (const k of peersOf(p.size, s.i)) next.notes![k] &= ~(1 << s.v);
    }
    return next;
  },
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  options: [
    { key: 'tidy', label: 'Tidy notes', sub: 'Writing a digit removes it from the notes in its row and column.', def: true },
  ],
  theme: { accent: 'var(--futoshiki)', tint: 'var(--futoshiki-tint)', ink: 'var(--futoshiki-ink)', sky: 'var(--futoshiki-sky)', fade: 'var(--futoshiki-fade)' },
  kicker: 'Japan · 2001',
  intro: 'A Latin square with funnels between some cells, each opening toward the bigger digit. A few well-placed ones are enough to fix every digit.',
};
