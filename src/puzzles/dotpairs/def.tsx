import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { BLACK, deductions, Dots, DotsData, load, TECHNIQUES, WHITE } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<DotsData>('dotpairs', () => import('../../packs/dotpairs.json'));

/** Gap between cells, as a fraction of a cell: the signs live there. */
const GAP = 0.3;

function peersOf(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { if (k !== c) out.push(r * N + k); if (k !== r) out.push(k * N + c); }
  return out;
}

/** A white or black dot sitting on the line between two cells. */
function Dot({ cx, cy, r, kind }: { cx: number; cy: number; r: number; kind: number }) {
  return <circle cx={cx} cy={cy} r={r} fill={kind === BLACK ? 'var(--dt-black)' : 'var(--dt-white)'} stroke="var(--dt-black)" strokeWidth={Math.max(1.6, r * 0.28)} />;
}

function Board({ p, st, commit, marks, width, readOnly, opts }: BoardProps<Dots>) {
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
    let fill = given(i) ? 'var(--sunk)' : 'var(--card)';
    if (inLine) fill = 'color-mix(in srgb, var(--accent) 7%, var(--card))';
    if (same) fill = 'var(--accent-tint)';
    if (isSel) fill = 'var(--accent-tint)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--card))';
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} rx={cell * 0.2} fill={fill}
          stroke={isSel ? 'var(--accent)' : given(i) ? 'transparent' : 'var(--line)'} strokeWidth={isSel ? 2.5 : 1.2} />
        {v ? (
          <text x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.52}
            fontWeight={given(i) ? 650 : 450} fill={wrong ? 'var(--error)' : given(i) ? 'var(--ink)' : 'var(--accent-ink)'} className="num">{v}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--muted)" />
        )}
        {marks.hl.has(i) && <rect className="hl" x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }
  const signs = p.ends.map(([a, b], k) => {
    if (!p.dots[k]) return null;
    const A = at(a), B = at(b);
    const cx = (A.x + B.x) / 2 + cell / 2, cy = (A.y + B.y) / 2 + cell / 2;
    return <Dot key={k} cx={cx} cy={cy} r={Math.max(5, gap * 0.4)} kind={p.dots[k]} />;
  });

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} dots puzzle`}>
          {cells}
          <g pointerEvents="none">{signs}</g>
        </svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

const pair = (a: number, b: number, kind: number) => (
  <svg width="34" height="22" viewBox="0 0 34 22" aria-hidden="true">
    <rect x="1" y="3" width="15" height="16" rx="4" fill="var(--card)" /><rect x="18" y="3" width="15" height="16" rx="4" fill="var(--card)" />
    <text x="8.5" y="11.5" textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="600" fill="var(--ink)">{a}</text>
    <text x="25.5" y="11.5" textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="600" fill="var(--ink)">{b}</text>
    <circle cx="17" cy="11" r="3.6" fill={kind === BLACK ? 'var(--dt-black)' : 'var(--dt-white)'} stroke="var(--dt-black)" strokeWidth="1.3" />
  </svg>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic num" style={{ fontWeight: 600, color: 'var(--dotpairs-ink)' }}>1–6</span>Fill every row and column with each digit once. A 6×6 board uses 1 to 6.</li>
        <li><span className="ic">{pair(4, 5, WHITE)}</span>A white dot joins two digits one apart, like 4 and 5.</li>
        <li><span className="ic">{pair(3, 6, BLACK)}</span>A black dot joins two digits where one is double the other, like 3 and 6. 1 and 2 always get a black dot.</li>
        <li><span className="ic">{pair(2, 5, 0)}</span>Every dot is shown: two neighbours with no dot are neither one apart nor double.</li>
      </ul>
      <h3>Controls</h3>
      <p>Tap a cell, then a digit. Tap the same digit again to clear it. Turn on Notes to pencil in the digits a cell could still be; writing a digit tidies those notes away from its row and column.</p>
      <p>On a keyboard, use the arrow keys, the digits, Backspace, and N for notes.</p>
    </div>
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
  count: (p, st) => `${st.v.filter((x) => x > 0).length} of ${p.size * p.size} cells filled`,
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
  theme: { accent: 'var(--dotpairs)', tint: 'var(--dotpairs-tint)', ink: 'var(--dotpairs-ink)', sky: 'var(--dotpairs-sky)', fade: 'var(--dotpairs-fade)' },
  kicker: 'Poland · modern',
  intro: 'A Latin square where every pair of neighbours tells you something: one apart, one double the other, or neither.',
  howTo: 'Tap a cell, then a digit. Notes let you pencil in candidates.',
};
