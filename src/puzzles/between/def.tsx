import { ReactElement, useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { betweenSum, deductions, Between, BetweenData, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<BetweenData>('between', () => import('../../packs/between.json'));

function peersOf(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { if (k !== c) out.push(r * N + k); if (k !== r) out.push(k * N + c); }
  return out;
}


function Board({ p, st, commit, marks, width, readOnly, opts }: BoardProps<Between>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 4;
  const cell = Math.min(56 * useBig(), (width - pad * 2) / (N + 0.8));
  const edge = cell * 0.8;
  const W = N * cell + edge + pad * 2;
  const ox = pad + edge, oy = pad + edge;
  const at = (i: number) => ({ x: ox + (i % N) * cell, y: oy + Math.floor(i / N) * cell });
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
    const wrong = marks.wrong.has(i);
    let fill = given(i) ? 'var(--sunk)' : 'var(--card)';
    if (inLine) fill = 'color-mix(in srgb, var(--accent) 7%, var(--card))';
    if (isSel) fill = 'var(--accent-tint)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--card))';
    const ink = wrong ? 'var(--error)' : given(i) ? 'var(--ink)' : 'var(--accent-ink)';
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill={fill}
          stroke={isSel ? 'var(--accent)' : given(i) ? 'transparent' : 'var(--line)'} strokeWidth={isSel ? 2.5 : 1.2} />
        {v ? (
          <text x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5}
            fontWeight={given(i) ? 650 : 450} fill={ink} className="num">{v}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--muted)" />
        )}
        {marks.hl.has(i) && <rect className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }

  // Sums along the top and left fade once their line is full and adds up.
  const clues: ReactElement[] = [];
  const met = (cells: number[], sum: number) => cells.every((k) => st.v[k]) && betweenSum(cells.map((k) => st.v[k]), N) === sum;
  for (let k = 0; k < N; k++) {
    const col = Array.from({ length: N }, (_, r) => r * N + k), row = Array.from({ length: N }, (_, c) => k * N + c);
    if (p.top[k] >= 0) clues.push(<text key={`t${k}`} x={ox + k * cell + cell / 2} y={pad + edge / 2} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.4} fontWeight={650}
      fill="var(--between-ink)" opacity={met(col, p.top[k]) ? 0.35 : 1} className="num" style={{ transition: 'opacity .25s' }}>{p.top[k]}</text>);
    if (p.left[k] >= 0) clues.push(<text key={`l${k}`} x={pad + edge / 2} y={oy + k * cell + cell / 2} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.4} fontWeight={650}
      fill="var(--between-ink)" opacity={met(row, p.left[k]) ? 0.35 : 1} className="num" style={{ transition: 'opacity .25s' }}>{p.left[k]}</text>);
  }

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="grid" aria-label={`${N} by ${N} between puzzle`}>
          {cells}
          <g pointerEvents="none">{clues}</g>
        </svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

const strip = (vals: number[], hl: [number, number]) => (
  <svg width={vals.length * 12 + 2} height="18" viewBox={`0 0 ${vals.length * 12 + 2} 18`} aria-hidden="true">
    {vals.map((v, k) => (
      <g key={k}>
        <rect x={1 + k * 12} y="2" width="11" height="14" rx="3" fill={k > hl[0] && k < hl[1] ? 'var(--between-tint)' : 'var(--card)'} />
        <text x={6.5 + k * 12} y="9.5" textAnchor="middle" dominantBaseline="central" fontSize="9" fontWeight={k === hl[0] || k === hl[1] ? 700 : 500} fill="var(--ink)">{v}</text>
      </g>
    ))}
  </svg>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic num" style={{ fontWeight: 600, color: 'var(--between-ink)' }}>1–6</span>Fill every row and column with each digit once. A 6×6 board uses 1 to 6.</li>
        <li><span className="ic">{strip([3, 1, 4, 2, 6, 5], [1, 4])}</span>A number beside a row or above a column is the sum of the digits between its 1 and its biggest digit. Here 4 + 2 = 6.</li>
        <li><span className="ic num" style={{ fontWeight: 650, color: 'var(--between-ink)' }}>0</span>A 0 means the 1 and the biggest digit sit side by side.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A sum fades once its line is full and adds up. Some lines have no sum. Every puzzle has one answer, reached by logic alone.</p>
      <h3>Controls</h3>
      <p>Tap a cell, then a digit. Tap the same digit again to clear it. Turn on Notes to pencil in the digits a cell could still be.</p>
      <p>On a keyboard, use the arrow keys, the digits, Backspace, and N for notes.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Sums squeezed between two marker digits became a favourite twist in puzzle contests in the 2010s. The smallest and largest digits act as the bread, and the clue tells you what is in the middle.</p>
      <p>A sum also hints at distance. On a 6×6 board, a sum of 14 needs every middle digit, so the 1 and the 6 must sit at opposite ends.</p>
    </>
  );
}

function Art() {
  const s = 44, ox = (366 - 6 * s) / 2, y = 66;
  const row = [3, 1, 4, 2, 6, 5];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--between-sky)" />
      <rect x={ox + 2 * s - 2} y={y - 6} width={2 * s + 4} height={s + 12} rx="14" fill="var(--between-tint)" />
      <text x={ox + 3 * s} y={y - 18} textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--between-ink)" style={{ fontFamily: 'var(--font)' }}>6</text>
      {row.map((d, k) => (
        <g key={k}>
          <rect x={ox + k * s + 3} y={y + 3} width={s - 6} height={s - 6} rx="10" fill="var(--between-tile)" />
          <text x={ox + k * s + s / 2} y={y + s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize="21" fontWeight={d === 1 || d === 6 ? 700 : 500} fill={d === 1 || d === 6 ? 'var(--between)' : 'var(--ink)'} style={{ fontFamily: 'var(--font)' }}>{d}</text>
        </g>
      ))}
    </svg>
  );
}

export const between: PuzzleDef<BetweenData, Between> = {
  id: 'between',
  name: 'Between',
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
  theme: { accent: 'var(--between)', tint: 'var(--between-tint)', ink: 'var(--between-ink)', sky: 'var(--between-sky)', fade: 'var(--between-fade)' },
  kicker: 'Europe · 2010s',
  intro: 'A Latin square with sums outside. Each sum adds up the digits lying between the 1 and the biggest digit in that line.',
  howTo: 'Tap a cell, then a digit. Notes let you pencil in candidates.',
};
