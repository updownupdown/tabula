import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, load, NP, NPData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<NPData>('numberplace', () => import('../../packs/numberplace.json'));

function Board({ p, st, commit, marks, width, readOnly, opts }: BoardProps<NP>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 4, gap = 1.5, boxGap = 5;
  const boxesAcross = N / p.bw, boxesDown = N / p.bh;
  const cell = Math.min(48 * useBig(), (width - pad * 2 - gap * (N - boxesAcross) - boxGap * (boxesAcross - 1)) / N);
  const xOf = (c: number) => pad + c * (cell + gap) + Math.floor(c / p.bw) * (boxGap - gap);
  const yOf = (r: number) => pad + r * (cell + gap) + Math.floor(r / p.bh) * (boxGap - gap);
  const W = xOf(N - 1) + cell + pad, H = yOf(N - 1) + cell + pad;
  const given = (i: number) => p.givens[i] > 0;

  const write = (d: number) => {
    if (sel === null || given(sel) || readOnly) return;
    const r = writeDigit(st, sel, d, notes, p.peers[sel], opts.tidy);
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
  const peerSet = sel !== null && !readOnly ? new Set(p.peers[sel]) : null;

  const els = [];
  for (let by = 0; by < boxesDown; by++) for (let bx = 0; bx < boxesAcross; bx++) {
    const x = xOf(bx * p.bw) - 1.5, y = yOf(by * p.bh) - 1.5;
    const w = xOf(bx * p.bw + p.bw - 1) + cell - x + 1.5, h = yOf(by * p.bh + p.bh - 1) + cell - y + 1.5;
    els.push(<rect key={`box${bx}${by}`} x={x} y={y} width={w} height={h} rx={cell * 0.22} fill="var(--line)" opacity={0.55} />);
  }
  for (let i = 0; i < N * N; i++) {
    const x = xOf(i % N), y = yOf(Math.floor(i / N));
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const same = !readOnly && selV && v === selV;
    const wrong = marks.wrong.has(i);
    let fill = given(i) ? 'var(--sunk)' : 'var(--card)';
    if (peerSet?.has(i)) fill = 'color-mix(in srgb, var(--accent) 7%, var(--card))';
    if (same) fill = 'var(--accent-tint)';
    if (isSel) fill = 'var(--accent-tint)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--card))';
    els.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} rx={cell * 0.14} fill={fill} stroke={isSel ? 'var(--accent)' : 'transparent'} strokeWidth={2.5} />
        {v ? (
          <text x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.56}
            fontWeight={given(i) ? 650 : 450} fill={wrong ? 'var(--error)' : given(i) ? 'var(--ink)' : 'var(--accent-ink)'} className="num">{v}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--muted)" />
        )}
        {marks.hl.has(i) && <rect className="hl" x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.12} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.12} fill="var(--accent)" fillOpacity={0.1} />}
      </g>,
    );
  }

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${N} by ${N} number place`}>{els}</svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

const MiniGrid = () => {
  const s = 13;
  const nums = [5, 3, 0, 6, 0, 0, 0, 9, 8];
  return (
    <svg width={3 * s + 4} height={3 * s + 4} viewBox={`0 0 ${3 * s + 4} ${3 * s + 4}`} aria-hidden="true">
      <rect x={1} y={1} width={3 * s + 2} height={3 * s + 2} rx={5} fill="var(--line)" />
      {nums.map((n, k) => (
        <g key={k}>
          <rect x={2 + (k % 3) * s + 0.5} y={2 + Math.floor(k / 3) * s + 0.5} width={s - 1} height={s - 1} rx={2.5} fill="var(--card)" />
          {n > 0 && <text x={2 + (k % 3) * s + s / 2} y={2 + Math.floor(k / 3) * s + s / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={8.5} fontWeight={650} fill="var(--ink)">{n}</text>}
        </g>
      ))}
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic num" style={{ fontWeight: 600, color: 'var(--np-ink)' }}>1–9</span>Fill every row and every column with the digits 1 to 9, each once.</li>
        <li><span className="ic"><MiniGrid /></span>Each outlined 3×3 box also holds 1 to 9 once. (The smaller 6×6 boards use 1 to 6 and boxes of 2×3.)</li>
        <li><span className="ic"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="12" textAnchor="middle" dominantBaseline="central" fontSize="16" fontWeight="650" fill="var(--ink)">7</text></svg></span>Printed digits are fixed. Every puzzle has exactly one answer, and none needs guessing.</li>
      </ul>
      <h3>Controls</h3>
      <p>Tap a cell, then a digit. Tap the same digit again to clear it. Turn on Notes to pencil in the digits a cell could still be; writing a digit tidies them away from its row, column and box.</p>
      <p>On a keyboard, use the arrow keys, the digits, Backspace, and N for notes.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>This puzzle first appeared in an American puzzle magazine in 1979 under the name Number Place. It was taken up in Japan in the 1980s, where it got the short name most people know it by today, and in 2005 it swept newspapers around the world.</p>
      <p>There is no arithmetic in it at all; the digits could just as well be nine colours. It’s pure placement logic: where can this digit still go?</p>
    </>
  );
}

function Art() {
  const s = 40, ox = 3, oy = -6;
  const g = [
    [5, 3, 0, 0, 7, 0, 0, 0, 0],
    [6, 0, 0, 1, 9, 5, 0, 0, 0],
    [0, 9, 8, 0, 0, 0, 0, 6, 0],
    [8, 0, 0, 0, 6, 0, 0, 0, 3],
    [4, 0, 0, 8, 0, 3, 0, 0, 1],
    [7, 0, 0, 0, 2, 0, 0, 0, 6],
    [0, 6, 0, 0, 0, 0, 2, 8, 0],
  ];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--np-sky)" />
      {g.map((row, r) => row.map((n, c) => {
        const x = ox + c * s + Math.floor(c / 3) * 4, y = oy + r * s + Math.floor(r / 3) * 4;
        return (
          <g key={`${r}${c}`}>
            <rect x={x + 1} y={y + 1} width={s - 2} height={s - 2} rx="7" fill={n ? 'var(--np-tile)' : 'var(--np-tile-2)'} />
            {n > 0 && <text x={x + s / 2} y={y + s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight="600" fill="var(--np-ink)" style={{ fontFamily: 'var(--font)' }}>{n}</text>}
          </g>
        );
      }))}
    </svg>
  );
}

export const numberPlace: PuzzleDef<NPData, NP> = {
  id: 'numberplace',
  name: 'Number Place',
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
      for (const k of p.peers[s.i]) next.notes![k] &= ~(1 << s.v);
    }
    return next;
  },
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  options: [
    { key: 'tidy', label: 'Tidy notes', sub: 'Writing a digit removes it from the notes in its row, column and box.', def: true },
  ],
  theme: { accent: 'var(--np)', tint: 'var(--np-tint)', ink: 'var(--np-ink)', sky: 'var(--np-sky)', fade: 'var(--np-fade)' },
  kicker: 'United States · 1979',
  intro: 'The classic: every row, column and box holds each digit once. Pure placement logic, no arithmetic and no guessing.',
  howTo: 'Tap a cell, then a digit. Notes let you pencil in candidates.',
};
