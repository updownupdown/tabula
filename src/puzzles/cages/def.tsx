import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { GridSweeps } from '../fx';
import { outline } from '../shapes';
import { HintRing } from '../theme';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, std, Walls, Corner } from '../../app/HowTo';
import { Cages, CagesData, deductions, label, load, meets, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<CagesData>('cages', () => import('../../packs/cages.json'));

function peersOf(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { if (k !== c) out.push(r * N + k); if (k !== r) out.push(k * N + c); }
  return out;
}

function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<Cages>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 7;
  const cell = Math.min(58 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const at = (i: number) => ({ x: pad + (i % N) * cell, y: pad + Math.floor(i / N) * cell });

  const write = (d: number) => {
    if (sel === null || readOnly) return;
    const r = writeDigit(st, sel, d, notes, peersOf(N, sel), opts.tidy);
    if (r) commit(r.next, r.how);
  };
  const erase = () => {
    if (sel === null || readOnly) return;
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
  const same = (a: number, b: number) => b >= 0 && b < N * N && p.cageOf[a] === p.cageOf[b];

  // How each cage stands. A + or × cage can be wrong before it is full: past the target even with 1s still
  // to come, or (for ×) a product the target can't be divided by.
  const states = p.cages.map((cg) => {
    const ds = cg.cells.map((j) => st.v[j]), placed = ds.filter(Boolean), empty = ds.length - placed.length;
    if (!empty) return meets(cg, ds) ? 'done' : 'off';
    const sum = placed.reduce((a, b) => a + b, 0), prod = placed.reduce((a, b) => a * b, 1);
    return placed.length > 0 && ((cg.op === '+' && sum + empty > cg.target) || (cg.op === '×' && cg.target % prod !== 0)) ? 'off' : 'open';
  });

  // Graph paper: fine squares under the cells, green cage lines, a tint over each finished cage.
  const els = [], side = N * cell;
  let graph = '', grid = '';
  for (let k = 0; k <= N * 8; k++) graph += `M${pad + (k * cell) / 8} ${pad}v${side}M${pad} ${pad + (k * cell) / 8}h${side}`;
  for (let k = 1; k < N; k++) grid += `M${pad + k * cell} ${pad}v${side}M${pad} ${pad + k * cell}h${side}`;
  els.push(<rect key="bg" width={W} height={W} fill="var(--cg-sheet)" />, <rect key="paper" x={pad} y={pad} width={side} height={side} rx={6} fill="var(--cg-cell)" />, <path key="graph" d={graph} stroke="var(--cg-graph)" strokeWidth={0.7} />);
  p.cages.forEach((cg, k) => { if (states[k] === 'done') els.push(<path key={`t${k}`} className="mark-in" d={outline(cg.cells, N, cell, pad, pad, 0, 0)} fill="var(--cg-full)" opacity={0.85} />); });
  for (let i = 0; i < N * N; i++) {
    const { x, y } = at(i);
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const wrong = marks.wrong.has(i);
    els.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} fill={wrong ? 'color-mix(in srgb, var(--error) 24%, var(--cg-cell))' : isSel ? 'var(--cg-sel)' : 'transparent'} />
        {v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell * 0.6} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.52}
            fontWeight={550} fill={wrong ? 'var(--error)' : 'var(--cg-pen)'} className="num pen-in">{v}</text>
        ) : (
          <NoteMarks x={x + cell * 0.04} y={y + cell * 0.12} size={cell * 0.88} mask={st.notes?.[i] ?? 0} max={N} color="var(--cg-note)" />
        )}
      </g>,
    );
  }
  els.push(<path key="grid" d={grid} stroke="var(--cg-fine)" strokeWidth={1.1} pointerEvents="none" />);
  let walls = '';
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const i = r * N + c, x = pad + c * cell, y = pad + r * cell;
    if (c < N - 1 && !same(i, i + 1)) walls += `M${x + cell} ${y}V${y + cell}`;
    if (r < N - 1 && !same(i, i + N)) walls += `M${x} ${y + cell}H${x + cell}`;
  }
  els.push(<path key="walls" d={walls} stroke="var(--cg-wall)" strokeWidth={Math.max(2, cell * 0.044)} strokeLinecap="round" fill="none" pointerEvents="none" />);
  els.push(<rect key="frame" x={pad} y={pad} width={side} height={side} rx={6} fill="none" stroke="var(--cg-wall)" strokeWidth={Math.max(2, cell * 0.044)} pointerEvents="none" />);
  for (let i = 0; i < N * N; i++) {
    const { x, y } = at(i);
    if (!readOnly && sel === i) els.push(<rect key="sel" x={x + 1.25} y={y + 1.25} width={cell - 2.5} height={cell - 2.5} fill="none" stroke="var(--cg-ring)" strokeWidth={2.5} pointerEvents="none" />);
    if (marks.hl.has(i)) els.push(<g key={`h${i}`} pointerEvents="none"><HintRing x={x} y={y} s={cell} inset={3.5} /></g>);
    else if (marks.focus.has(i)) els.push(<rect key={`f${i}`} x={x + 3.5} y={y + 3.5} width={cell - 7} height={cell - 7} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.7} strokeWidth={2} strokeDasharray="4 4" pointerEvents="none" />);
  }
  // Labels last, so nothing paints over them.
  p.cages.forEach((cg, k) => {
    const { x, y } = at(cg.cells[0]);
    const off = states[k] === 'off', fs = Math.max(11, cell * 0.245), text = label(cg);
    els.push(
      <g key={`l${k}`} pointerEvents="none">
        {/* A cage that can't reach its target any more: white on red, so it never reads as the ordinary ink. */}
        {off && <rect x={x + cell * 0.055} y={y + cell * 0.055} width={fs * (text.length * 0.6 + 0.35)} height={fs * 1.12} rx={fs * 0.28} fill="var(--cg-off)" />}
        <text x={x + cell * 0.1} y={y + cell * 0.055 + fs * 0.92} fontSize={fs} fontWeight={700} fill={off ? '#fff' : states[k] === 'done' ? 'var(--cg-done)' : 'var(--cg-label)'} className="num">{text}</text>
      </g>,
    );
  });

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0, overflow: 'hidden', background: 'var(--cg-sheet)' }}>
        <svg className="pz-svg" data-grid={`${pad},${pad},${cell},${N},${N}`} width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} cages`}>{els}<GridSweeps color="var(--cg-ring)" n={N} v={st.v} wrong={marks.wrong} at={at} cell={cell} solved={solved} /></svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done} disabled={sel === null} />
      )}
    </>
  );
}

function Rules() {
  const { draw } = std();
  const cages = (s: number) => (
    <g>
      <Walls map="aab/ccb" s={s} />
      <Corner r={0} c={0} s={s} t="5+" />
      <Corner r={0} c={2} s={s} t="2÷" />
      <Corner r={1} c={0} s={s} t="3−" />
    </g>
  );
  return (
    <HowTo
      goal="Fill the grid so every row and column has each digit once and every cage reaches its target."
      rules={[
        { show: <Scene draw={draw} cell={36} frames={['3.4.6.', '3a4.6.', '3a4b6e']} />, text: 'Every row and column holds each digit once: 1 to 6 on a 6×6 board.' },
        { show: <Scene draw={draw} cell={46} over={(_, s) => cages(s)} frames={['.../...', 'bc./...', 'bca/..b', 'bca/dab']} />, text: 'Each cage reaches its target: added (+), multiplied (×), the difference (−), or the larger divided by the smaller (÷).' },
      ]}
      controls={DIGIT_CONTROLS}
      notes={['A digit may repeat in a cage if the copies are in different rows and columns. A one-cell cage just gives its digit.', 'A cage is tinted green once it is filled and right. Its target turns red when it is filled and wrong, and in a + or × cage as soon as its digits can no longer make it.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Cage puzzles were devised in Japan in the early 2000s by a maths teacher who wanted his pupils to practise arithmetic and logic together. They spread worldwide within a few years and are now a newspaper staple, best known under a trademarked name.</p>
      <p>Underneath it is a Latin square, like Towers and Number Place. The cages add a little arithmetic: 3× in two cells can only be 1 and 3, and that one fact often cracks a whole row.</p>
    </>
  );
}

function Art() {
  const s = 46, ox = 22, oy = 8;
  const grid = [
    [3, 1, 4, 2, 6, 5, 1], [1, 4, 2, 6, 5, 3, 2], [4, 2, 6, 5, 3, 1, 4], [2, 6, 5, 3, 1, 4, 6], [6, 5, 3, 1, 4, 2, 5],
  ];
  const labels: [number, number, string][] = [[0, 0, '4+'], [0, 2, '8×'], [0, 4, '1−'], [1, 1, '2÷'], [1, 3, '11+'], [2, 0, '6×'], [2, 5, '3−'], [3, 2, '15×'], [3, 4, '5+'], [4, 0, '30×']];
  const shown = new Set(['0,0', '0,1', '1,1', '2,3', '3,4', '4,1', '1,5', '2,2']);
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--cages-sky)" />
      <rect x={ox - 3} y={oy - 3} width={7 * s + 6} height={5 * s + 6} rx="16" fill="var(--cg-wall)" />
      {grid.map((row, r) => row.map((d, c) => (
        <g key={`${r}${c}`}>
          <rect x={ox + c * s + 2} y={oy + r * s + 2} width={s - 4} height={s - 4} rx="8" fill="var(--card)" />
          {shown.has(`${r},${c}`) && <text x={ox + c * s + s / 2} y={oy + r * s + s / 2 + 4} textAnchor="middle" dominantBaseline="central" fontSize="20" fontWeight="500" fill="var(--cages-ink)" style={{ fontFamily: 'var(--font)' }}>{d}</text>}
        </g>
      )))}
      {labels.map(([r, c, t]) => <text key={t + r + c} x={ox + c * s + 7} y={oy + r * s + 14} fontSize="10.5" fontWeight="700" fill="var(--cg-label)" style={{ fontFamily: 'var(--font)' }}>{t}</text>)}
    </svg>
  );
}

export const cages: PuzzleDef<CagesData, Cages> = {
  id: 'cages',
  name: 'Cages',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size), notes: new Uint16Array(p.size * p.size) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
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
  theme: { accent: 'var(--cages)', tint: 'var(--cages-tint)', ink: 'var(--cages-ink)', sky: 'var(--cages-sky)', fade: 'var(--cages-fade)' },
  kicker: 'Japan · 2004',
  intro: 'A Latin square with arithmetic: every row and column holds each digit once, and each cage’s digits must reach its target.',
};
