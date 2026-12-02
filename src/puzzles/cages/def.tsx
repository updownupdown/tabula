import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { Cages, CagesData, deductions, label, load, meets, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<CagesData>('cages', () => import('../../packs/cages.json'));

function peersOf(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { if (k !== c) out.push(r * N + k); if (k !== r) out.push(k * N + c); }
  return out;
}

function Board({ p, st, commit, marks, width, readOnly, opts }: BoardProps<Cages>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 5;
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

  const selV = sel !== null ? st.v[sel] : 0;
  const counts = new Array(N + 1).fill(0);
  for (const x of st.v) if (x) counts[x]++;
  const done = new Set<number>();
  for (let d = 1; d <= N; d++) if (counts[d] >= N) done.add(d);
  const selCage = sel !== null && !readOnly ? p.cageOf[sel] : -1;
  const same = (a: number, b: number) => b >= 0 && b < N * N && p.cageOf[a] === p.cageOf[b];

  const els = [];
  els.push(<rect key="bg" x={pad - 2} y={pad - 2} width={N * cell + 4} height={N * cell + 4} rx={cell * 0.16} fill="var(--cg-wall)" />);
  for (let i = 0; i < N * N; i++) {
    const { x, y } = at(i);
    const r = Math.floor(i / N), c = i % N;
    const L = c > 0 && same(i, i - 1), R = c < N - 1 && same(i, i + 1), T = r > 0 && same(i, i - N), B = r < N - 1 && same(i, i + N);
    const g = 1.6;
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const inLine = !readOnly && sel !== null && (Math.floor(sel / N) === r || sel % N === c);
    const sameD = !readOnly && selV && v === selV;
    const wrong = marks.wrong.has(i);
    let fill = 'var(--card)';
    if (p.cageOf[i] === selCage) fill = 'color-mix(in srgb, var(--accent) 6%, var(--card))';
    if (inLine) fill = 'color-mix(in srgb, var(--accent) 9%, var(--card))';
    if (sameD) fill = 'var(--accent-tint)';
    if (isSel) fill = 'var(--accent-tint)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--card))';
    const joined = L || R || T || B;
    els.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x + (L ? 0 : g)} y={y + (T ? 0 : g)} width={cell - (L ? 0 : g) - (R ? 0 : g)} height={cell - (T ? 0 : g) - (B ? 0 : g)} rx={joined ? cell * 0.07 : cell * 0.16} fill={fill} />
        {R && <line x1={x + cell} y1={y + (T ? 0 : g + 4)} x2={x + cell} y2={y + cell - (B ? 0 : g + 4)} stroke="var(--cg-hair)" strokeWidth={1} strokeDasharray="2 3" />}
        {B && <line x1={x + (L ? 0 : g + 4)} y1={y + cell} x2={x + cell - (R ? 0 : g + 4)} y2={y + cell} stroke="var(--cg-hair)" strokeWidth={1} strokeDasharray="2 3" />}
        {isSel && <rect x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={2.5} />}
        {v ? (
          <text x={x + cell / 2} y={y + cell / 2 + cell * 0.07} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.48}
            fontWeight={450} fill={wrong ? 'var(--error)' : 'var(--accent-ink)'} className="num">{v}</text>
        ) : (
          <NoteMarks x={x} y={y + cell * 0.08} size={cell * 0.92} mask={st.notes?.[i] ?? 0} max={N} color="var(--muted)" />
        )}
        {marks.hl.has(i) && <rect className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }
  // Labels last, so nothing paints over them.
  p.cages.forEach((cg, k) => {
    const i = cg.cells[0];
    const { x, y } = at(i);
    const ds = cg.cells.map((j) => st.v[j]);
    const full = ds.every(Boolean);
    const state = full ? (meets(cg, ds) ? 'done' : 'off') : 'open';
    els.push(<text key={`l${k}`} x={x + cell * 0.12} y={y + cell * 0.22} fontSize={Math.max(10, cell * 0.22)} fontWeight={650} pointerEvents="none"
      fill={state === 'off' ? 'var(--error)' : state === 'done' ? 'var(--done)' : 'var(--cg-label)'} className="num">{label(cg)}</text>);
  });

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" data-grid={`${pad},${pad},${cell},${N},${N}`} width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} cages`}>{els}</svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done} disabled={sel === null} />
      )}
    </>
  );
}

const MiniCage = ({ text, cells }: { text: string; cells: string }) => {
  const s = 15;
  return (
    <svg width={cells.length * s + 4} height={s + 4} viewBox={`0 0 ${cells.length * s + 4} ${s + 4}`} aria-hidden="true">
      <rect x={1} y={1} width={cells.length * s + 2} height={s + 2} rx={4} fill="var(--cg-wall)" />
      <rect x={2} y={2} width={cells.length * s} height={s} rx={3} fill="var(--card)" />
      <text x={3.5} y={6.5} fontSize={5.5} fontWeight={700} fill="var(--cg-label)">{text}</text>
      {[...cells].map((d, k) => <text key={k} x={2 + k * s + s / 2} y={2 + s / 2 + 2} textAnchor="middle" dominantBaseline="central" fontSize={8.5} fontWeight={600} fill="var(--accent-ink)">{d}</text>)}
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic num" style={{ fontWeight: 600, color: 'var(--cages-ink)' }}>1–6</span>Fill every row and every column with each digit once: a 6×6 board uses 1 to 6.</li>
        <li><span className="ic"><MiniCage text="7+" cells="34" /></span>Each outlined cage shows a target and a sign. Its digits must reach the target: added (+), multiplied (×), or for two cells, the difference (−) or the larger divided by the smaller (÷).</li>
        <li><span className="ic"><MiniCage text="12×" cells="262" /></span>A digit can repeat inside a cage if the copies are in different rows and columns. A cage of one cell just gives its digit. Every puzzle has one answer.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A cage’s label fades once its cells are full and right, and turns red if they’re full and miss the target.</p>
      <h3>Controls</h3>
      <p>Tap a cell, then a digit. Tap the same digit again to clear it. Turn on Notes to pencil in candidates. On a keyboard, use the arrow keys, the digits, Backspace, and N for notes.</p>
    </div>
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
  count: (p, st) => `${st.v.filter((x) => x > 0).length} of ${p.size * p.size} cells filled`,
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
  howTo: 'Tap a cell, then a digit. Notes let you pencil in candidates.',
};
