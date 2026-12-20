import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { GridSweeps } from '../fx';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, Pair, std } from '../../app/HowTo';
import { BLACK, deductions, dotFor, Dots, DotsData, load, TECHNIQUES, WHITE } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<DotsData>('dotpairs', () => import('../../packs/dotpairs.json'));

/** Gap between cells, as a fraction of a cell: the signs live there. */
const GAP = 0.1;

function peersOf(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { if (k !== c) out.push(r * N + k); if (k !== r) out.push(k * N + c); }
  return out;
}

/** A white or black dot sitting on the line between two cells. */
function Dot({ cx, cy, r, kind, bad }: { cx: number; cy: number; r: number; kind: number; bad?: boolean }) {
  // A pearl resting on the linen: soft shadow, then the bead.
  const black = kind === BLACK;
  return (
    <g>
      <circle cx={cx} cy={cy + r * 0.22} r={r} fill="var(--dt-shadow)" />
      <circle cx={cx} cy={cy} r={r} fill={black ? 'var(--dt-black)' : 'var(--dt-white)'} stroke={black ? 'var(--dt-brim)' : 'var(--dt-rim)'} strokeWidth={Math.max(1.2, r * 0.16)} />
      {bad && <circle className="th-pop" cx={cx} cy={cy} r={r * 1.45} fill="none" stroke="var(--error)" strokeWidth={Math.max(2, r * 0.3)} />}
    </g>
  );
}

function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<Dots>) {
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
    let fill = given(i) ? 'var(--dt-given)' : 'var(--dt-cell)';
    if (inLine) fill = `color-mix(in srgb, var(--dt-pen) 7%, ${fill})`;
    if (same || isSel) fill = 'color-mix(in srgb, var(--dt-pen) 16%, var(--dt-cell))';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--dt-cell))';
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} rx={cell * 0.2} fill={fill}
          stroke={isSel ? 'var(--dt-pen)' : 'transparent'} strokeWidth={2.5} />
        {v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.52}
            fontWeight={given(i) ? 650 : 450} fill={wrong ? 'var(--error)' : given(i) ? 'var(--ink)' : 'var(--dt-pen)'} className={given(i) ? 'num' : 'num pen-in'}>{v}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--dt-note)" />
        )}
        {marks.hl.has(i) && <rect className="hl" x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }
  const signs = p.ends.map(([a, b], k) => {
    const A = at(a), B = at(b);
    const cx = (A.x + B.x) / 2 + cell / 2, cy = (A.y + B.y) / 2 + cell / 2;
    // A dot whose two digits are both in and don't fit it gets a red ring at once, and so does the
    // gap between two digits that would need a dot where there is none.
    const va = p.givens[a] || st.v[a], vb = p.givens[b] || st.v[b];
    if (!p.dots[k]) return va && vb && dotFor(va, vb) ? <circle key={k} className="th-pop" cx={cx} cy={cy} r={Math.max(5, cell * 0.12) * 1.2} fill="none" stroke="var(--error)" strokeWidth={2.5} strokeDasharray="3 3" /> : null;
    return <Dot key={k} cx={cx} cy={cy} r={Math.max(5, cell * 0.12)} kind={p.dots[k]} bad={!!(va && vb && dotFor(va, vb) !== p.dots[k])} />;
  });

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} dots puzzle`}>
          <rect width={W} height={W} rx={cell * 0.28} fill="var(--dt-linen)" />
          {cells}
          <g pointerEvents="none">{signs}</g>
        <GridSweeps color="var(--dt-pen)" n={N} v={st.v} wrong={marks.wrong} at={at} cell={cell} solved={solved} /></svg>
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
  const dot = (s: number, black: boolean) => <circle cx={s} cy={s / 2} r={s * 0.13} fill={black ? 'var(--ink)' : 'var(--card)'} stroke="var(--ink)" strokeWidth={1.6} />;
  const pair = (g: string, black: boolean, bad?: boolean) => <Scene draw={draw} cell={40} gap={10} over={(_, s) => dot(s, black)} frames={[{ g, m: bad ? 'rr' : undefined }]} />;
  return (
    <HowTo
      goal="Fill the grid so every row and column has each digit once and every dot, and every gap without one, is right."
      rules={[
        { show: <Scene draw={draw} cell={36} frames={['3.4.6.', '3a4.6.', '3a4b6e']} />, text: 'Every row and column holds each digit once: 1 to 6 on a 6×6 board.' },
        { show: <Pair good={pair('de', false)} bad={pair('db', false, true)} />, text: 'A white dot joins two digits one apart, like 4 and 5.' },
        { show: <Pair good={pair('cf', true)} bad={pair('ce', true, true)} />, text: 'A black dot joins two digits where one is double the other, like 3 and 6.' },
      ]}
      controls={DIGIT_CONTROLS}
      notes={['Every dot is shown: two neighbours with no dot are neither one apart nor double.', '1 and 2 always get a black dot.', 'A red ring marks a dot (or a gap) that the two digits beside it don’t fit.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This puzzle comes from Poland, where its dots gave it its name, and spread through puzzle championships in the 2000s. Most printed versions sit on a full sudoku grid; this one keeps just the Latin square so the dots do the work.</p>
      <p>The empty lines matter as much as the dots. Because every dot is drawn, a 1 with no dots around it can’t sit beside a 2, and a 5 never touches a black dot at all.</p>
    </>
  );
}

function Art() {
  // A row of tiles joined by white and black dots, under a pale sky.
  const tiles = [[1, 2, BLACK], [2, 3, WHITE], [3, 6, BLACK], [6, 5, WHITE]] as const;
  const s = 50, g = 18, ox = (366 - 5 * s - 4 * g) / 2, y = 52;
  const digits = [1, 2, 3, 6, 5];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--dotpairs-sky)" />
      {digits.map((d, k) => (
        <g key={k}>
          <rect x={ox + k * (s + g)} y={y + 5} width={s} height={s} rx="12" fill="var(--dotpairs)" opacity="0.14" />
          <rect x={ox + k * (s + g)} y={y} width={s} height={s} rx="12" fill="var(--dotpairs-tile)" />
          <text x={ox + k * (s + g) + s / 2} y={y + s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize="24" fontWeight="600" fill="var(--ink)" style={{ fontFamily: 'var(--font)' }}>{d}</text>
        </g>
      ))}
      {tiles.map(([, , kind], k) => <circle key={`d${k}`} cx={ox + (k + 1) * (s + g) - g / 2} cy={y + s / 2} r="7" fill={kind === BLACK ? 'var(--dt-black)' : 'var(--dt-white)'} stroke="var(--dt-black)" strokeWidth="2" />)}
    </svg>
  );
}

export const dotPairs: PuzzleDef<DotsData, Dots> = {
  id: 'dotpairs',
  name: 'Dot Pairs',
  pack,
  load: (e) => load(e.d),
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
  theme: { accent: 'var(--dotpairs)', tint: 'var(--dotpairs-tint)', ink: 'var(--dotpairs-ink)', sky: 'var(--dotpairs-sky)', fade: 'var(--dotpairs-fade)', pen: 'var(--dt-pen)' },
  kicker: 'Poland · modern',
  intro: 'A Latin square where every pair of neighbours tells you something: one apart, one double the other, or neither.',
};
