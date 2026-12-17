import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { boxUnits, GridSweeps } from '../fx';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, Pair, std, Walls } from '../../app/HowTo';
import { deductions, load, NP, NPData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<NPData>('numberplace', () => import('../../packs/numberplace.json'));

function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<NP>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  // Graph paper: one sheet, hairline cell lines, bold box lines, alternate boxes faintly tinted.
  const pad = 4;
  const boxesAcross = N / p.bw;
  const cell = Math.min(48 * useBig(), (width - pad * 2) / N);
  const xOf = (c: number) => pad + c * cell;
  const yOf = (r: number) => pad + r * cell;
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
  const lines = [];
  for (let i = 0; i < N * N; i++) {
    const x = xOf(i % N), y = yOf(Math.floor(i / N));
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const same = !readOnly && selV && v === selV;
    const wrong = marks.wrong.has(i);
    const box = Math.floor(Math.floor(i / N) / p.bh) * boxesAcross + Math.floor((i % N) / p.bw);
    const alt = (Math.floor(box / boxesAcross) + (box % boxesAcross)) % 2 === 1;
    let fill = alt ? 'var(--ps-alt)' : 'var(--ps-paper)';
    if (peerSet?.has(i)) fill = `color-mix(in srgb, var(--ps-pen) 6%, ${fill})`;
    if (same || isSel) fill = 'var(--ps-same)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--ps-paper))';
    els.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} fill={fill} />
        {v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.56}
            fontWeight={given(i) ? 650 : 450} fill={wrong ? 'var(--error)' : given(i) ? 'var(--ps-ink)' : 'var(--ps-pen)'} className={given(i) ? 'num' : 'num pen-in'}>{v}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--ps-note)" />
        )}
      </g>,
    );
  }
  for (let k = 1; k < N; k++) {
    const tc = k % p.bw === 0, tr = k % p.bh === 0;
    lines.push(<line key={`c${k}`} x1={xOf(k)} y1={pad} x2={xOf(k)} y2={pad + N * cell} stroke={tc ? 'var(--ps-edge)' : 'var(--ps-fine)'} strokeWidth={tc ? 2.2 : 1} />);
    lines.push(<line key={`r${k}`} x1={pad} y1={yOf(k)} x2={pad + N * cell} y2={yOf(k)} stroke={tr ? 'var(--ps-edge)' : 'var(--ps-fine)'} strokeWidth={tr ? 2.2 : 1} />);
  }
  lines.push(<rect key="frame" x={pad} y={pad} width={N * cell} height={N * cell} rx={4} fill="none" stroke="var(--ps-edge)" strokeWidth={2.4} />);
  const over = [];
  if (sel !== null && !readOnly) {
    const x = xOf(sel % N), y = yOf(Math.floor(sel / N));
    over.push(<rect key="sel" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--ps-pen)" strokeWidth={2.4} pointerEvents="none" />);
  }
  for (let i = 0; i < N * N; i++) {
    const x = xOf(i % N), y = yOf(Math.floor(i / N));
    if (marks.hl.has(i)) over.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.14} fill="none" stroke="var(--ps-pen)" strokeWidth={3} pointerEvents="none" />);
    else if (marks.focus.has(i)) over.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.14} fill="var(--ps-pen)" fillOpacity={0.1} pointerEvents="none" />);
  }
  const W = N * cell + pad * 2, H = W;

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${N} by ${N} number place`}><g style={{ clipPath: `inset(${pad}px round 4px)` }}>{els}</g>{lines}{over}<GridSweeps color="var(--ps-pen)" n={N} v={st.v} wrong={marks.wrong} at={(i) => ({ x: xOf(i % N), y: yOf(Math.floor(i / N)) })} cell={cell} solved={solved} units={boxUnits(N, p.bw, p.bh)} /></svg>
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
      goal="Fill the grid so every row, column and box has each digit exactly once."
      rules={[
        { show: <Scene draw={draw} cell={36} frames={['1.3.62', '1e3.62', '1e3d62']} />, text: 'Every row and every column holds each digit once: 1 to 9, or 1 to 6 on the small boards.' },
        {
          show: <Pair good={<Scene draw={draw} cell={30} over={(_, s) => <Walls map="aaa/aaa" s={s} />} frames={['1c5/b64']} />} bad={<Scene draw={draw} cell={30} over={(_, s) => <Walls map="aaa/aaa" s={s} />} frames={[{ g: '1d5/b64', m: '.r./..r' }]} />} />,
          text: 'Each outlined box holds each digit once too.',
        },
      ]}
      controls={DIGIT_CONTROLS}
      notes={['Printed digits are fixed. Writing a digit tidies its notes away from its row, column and box.']}
    />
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
  theme: { accent: 'var(--np)', tint: 'var(--np-tint)', ink: 'var(--np-ink)', sky: 'var(--np-sky)', fade: 'var(--np-fade)', pen: 'var(--ps-pen)' },
  kicker: 'United States · 1979',
  intro: 'The classic: every row, column and box holds each digit once. Pure placement logic, no arithmetic and no guessing.',
};
