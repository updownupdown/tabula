import { ReactElement, useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { GridSweeps } from '../fx';
import { HintRing } from '../theme';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, std } from '../../app/HowTo';
import { betweenSum, deductions, Between, BetweenData, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<BetweenData>('between', () => import('../../packs/between.json'));

function peersOf(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { if (k !== c) out.push(r * N + k); if (k !== r) out.push(k * N + c); }
  return out;
}


function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<Between>) {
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

  const cells = [], digits: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const { x, y } = at(i);
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const inLine = !readOnly && sel !== null && (Math.floor(sel / N) === Math.floor(i / N) || sel % N === i % N);
    const wrong = marks.wrong.has(i);
    // 1 and the biggest digit are the ends of every sum, so they stand as solid bookends.
    const end = v === 1 || v === N;
    const box = { x: x + 1.5, y: y + 1.5, width: cell - 3, height: cell - 3, rx: cell * 0.14 };
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} fill="transparent" />
        <rect {...box} fill={wrong ? 'color-mix(in srgb, var(--error) 16%, var(--bt-empty))' : isSel ? 'var(--bt-sel)' : inLine ? 'var(--bt-line)' : 'var(--bt-empty)'} stroke="var(--bt-rim)" strokeWidth={1.2} style={{ transition: 'fill .2s' }} />
      </g>,
    );
    const m = cell * 0.09;
    digits.push(
      <g key={i}>
        {end && <rect x={x + m} y={y + m} width={cell - 2 * m} height={cell - 2 * m} rx={cell * 0.12} fill={wrong ? 'var(--error)' : v === 1 ? 'var(--bt-lo)' : 'var(--bt-hi)'} />}
        {v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.52}
            fontWeight={given(i) ? 750 : 600} fill={end ? 'var(--bt-end-ink)' : wrong ? 'var(--error)' : given(i) ? 'var(--bt-given)' : 'var(--bt-pen)'} className={given(i) ? 'num' : 'num pen-in'}>{v}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--bt-note)" />
        )}
        {given(i) && <rect x={x + cell * 0.36} y={y + cell * 0.79} width={cell * 0.28} height={Math.max(2, cell * 0.045)} rx={1.3} fill={end ? 'var(--bt-end-ink)' : 'var(--bt-given)'} opacity={0.7} />}
        {isSel && <rect {...box} fill="none" stroke="var(--bt-ring)" strokeWidth={3} />}
        {marks.hl.has(i) && <HintRing x={x} y={y} s={cell} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }

  // In a line with a sum, a band runs from one bookend to the other over the digits it adds up.
  const bands: ReactElement[] = [];
  const band = (key: string, line: number[]) => {
    const a = line.findIndex((k) => st.v[k] === 1), b = line.findIndex((k) => st.v[k] === N);
    if (a < 0 || b < 0) return;
    const A = at(line[Math.min(a, b)]), B = at(line[Math.max(a, b)]), w = cell * 0.5, off = (cell - w) / 2;
    bands.push(<rect key={key} className="mark-in" x={A.x + off} y={A.y + off} width={B.x - A.x + w} height={B.y - A.y + w} fill="var(--bt-band)" opacity={0.75} />);
  };

  // Sums along the top and left fade once their line is full and adds up.
  const clues: ReactElement[] = [];
  const met = (cells: number[], sum: number) => cells.every((k) => st.v[k]) && betweenSum(cells.map((k) => st.v[k]), N) === sum;
  for (let k = 0; k < N; k++) {
    const col = Array.from({ length: N }, (_, r) => r * N + k), row = Array.from({ length: N }, (_, c) => k * N + c);
    if (p.top[k] >= 0) band(`t${k}`, col);
    if (p.left[k] >= 0) band(`l${k}`, row);
    if (p.top[k] >= 0) clues.push(<text key={`t${k}`} x={ox + k * cell + cell / 2} y={pad + edge / 2} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.43} fontWeight={700}
      fill={met(col, p.top[k]) ? 'var(--bt-done)' : 'var(--bt-clue)'} className="num" style={{ transition: 'fill .25s' }}>{p.top[k]}</text>);
    if (p.left[k] >= 0) clues.push(<text key={`l${k}`} x={pad + edge / 2} y={oy + k * cell + cell / 2} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.43} fontWeight={700}
      fill={met(row, p.left[k]) ? 'var(--bt-done)' : 'var(--bt-clue)'} className="num" style={{ transition: 'fill .25s' }}>{p.left[k]}</text>);
  }

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} between puzzle`}>
          <rect width={W} height={W} rx={12} fill="var(--bt-board)" />
          {cells}
          <g pointerEvents="none">{bands}{digits}{clues}</g>
        <GridSweeps color="var(--bt-ring)" n={N} v={st.v} wrong={marks.wrong} at={at} cell={cell} solved={solved} /></svg>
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
  return (
    <HowTo
      goal="Fill the grid so every row and column has each digit once and every outside sum adds up."
      rules={[
        { show: <Scene draw={draw} cell={36} frames={['3.4.6.', '3a4.6.', '3a4b6e']} />, text: 'Every row and column holds each digit once: 1 to 6 on a 6×6 board.' },
        {
          show: <Scene draw={draw} cell={40} left={[6]} step={1000} frames={[{ g: 'cadbe' }, { g: 'cadbe', m: '.a..a' }, { g: 'cadbe', m: '.agga' }]} />,
          text: 'The 1 and the biggest digit are bookends. A number outside is the sum of the digits between them, marked by the gold band. Here 4 + 2 = 6.',
        },
        {
          show: <Scene draw={draw} cell={40} left={[0]} frames={[{ g: 'cbaed', m: '..aa.' }]} />,
          text: 'A 0 means the two bookends sit side by side.',
        },
      ]}
      controls={DIGIT_CONTROLS}
      notes={['Digits with a line under them are fixed.', 'Some lines have no sum. A sum fades once its line is full and adds up.']}
    />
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
};
