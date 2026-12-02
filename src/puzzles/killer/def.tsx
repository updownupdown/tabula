import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, KS, KSData, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<KSData>('killer', () => import('../../packs/killer.json'));

/** Dashed inset outline segments for one cell of a cage. */
function cageEdges(p: KS, i: number, x: number, y: number, s: number, e: number): string {
  const N = p.size, r = Math.floor(i / N), c = i % N, k = p.cage[i];
  const inC = (dr: number, dc: number) => {
    const rr = r + dr, cc = c + dc;
    return rr >= 0 && cc >= 0 && rr < N && cc < N && p.cage[rr * N + cc] === k;
  };
  const d: string[] = [];
  const end = (side: boolean, corner: boolean, base: number, dir: 1 | -1) => (side ? (corner ? base + dir * e : base) : base - dir * e);
  if (!inC(-1, 0)) d.push(`M${end(inC(0, -1), inC(-1, -1), x, -1)} ${y + e}H${end(inC(0, 1), inC(-1, 1), x + s, 1)}`);
  if (!inC(1, 0)) d.push(`M${end(inC(0, -1), inC(1, -1), x, -1)} ${y + s - e}H${end(inC(0, 1), inC(1, 1), x + s, 1)}`);
  if (!inC(0, -1)) d.push(`M${x + e} ${end(inC(-1, 0), inC(-1, -1), y, -1)}V${end(inC(1, 0), inC(1, -1), y + s, 1)}`);
  if (!inC(0, 1)) d.push(`M${x + s - e} ${end(inC(-1, 0), inC(-1, 1), y, -1)}V${end(inC(1, 0), inC(1, 1), y + s, 1)}`);
  return d.join('');
}

function Board({ p, st, commit, marks, width, readOnly, opts }: BoardProps<KS>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 4;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const at = (i: number) => ({ x: pad + (i % N) * cell, y: pad + Math.floor(i / N) * cell });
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
  const selCage = sel !== null && !readOnly ? p.cage[sel] : -1;
  const lineSet = sel !== null && !readOnly ? new Set(p.units.filter((u) => u.includes(sel)).flat()) : null;

  const fills: string[] = [];
  const cells: React.ReactElement[] = [], outlines: React.ReactElement[] = [], labels: React.ReactElement[] = [], overlays: React.ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const { x, y } = at(i);
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const wrong = marks.wrong.has(i);
    let fill = given(i) ? 'var(--ks-given)' : 'var(--card)';
    if (p.cage[i] === selCage) fill = 'color-mix(in srgb, var(--accent) 6%, var(--card))';
    if (lineSet?.has(i)) fill = 'color-mix(in srgb, var(--accent) 10%, var(--card))';
    if (!readOnly && selV && v === selV) fill = 'var(--accent-tint)';
    if (isSel) fill = 'var(--accent-tint)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--card))';
    fills[i] = fill;
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} fill={fill} />
        {v ? (
          <text x={x + cell / 2} y={y + cell / 2 + cell * 0.06} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5}
            fontWeight={given(i) ? 650 : 450} fill={wrong ? 'var(--error)' : given(i) ? 'var(--ink)' : 'var(--accent-ink)'} className="num">{v}</text>
        ) : (
          <NoteMarks x={x + cell * 0.04} y={y + cell * 0.1} size={cell * 0.9} mask={st.notes?.[i] ?? 0} max={N} color="var(--muted)" />
        )}
      </g>,
    );
    outlines.push(<path key={`o${i}`} d={cageEdges(p, i, x, y, cell, cell * 0.09)} stroke="var(--ks-cage)" strokeWidth={1.1} strokeDasharray="3 2.5" fill="none" pointerEvents="none" />);
    if (isSel) overlays.push(<rect key="sel" x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.12} fill="none" stroke="var(--accent)" strokeWidth={2.5} pointerEvents="none" />);
    if (marks.hl.has(i)) overlays.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.12} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
    else if (marks.focus.has(i)) overlays.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.12} fill="var(--accent)" fillOpacity={0.1} pointerEvents="none" />);
  }
  // Thin cell lines, then the thicker box lines.
  const grid = [];
  for (let k = 1; k < N; k++) {
    const thickC = k % p.bw === 0, thickR = k % p.bh === 0;
    grid.push(<line key={`c${k}`} x1={pad + k * cell} y1={pad} x2={pad + k * cell} y2={pad + N * cell} stroke={thickC ? 'var(--ks-box)' : 'var(--ks-grid)'} strokeWidth={thickC ? 2 : 1} />);
    grid.push(<line key={`r${k}`} x1={pad} y1={pad + k * cell} x2={pad + N * cell} y2={pad + k * cell} stroke={thickR ? 'var(--ks-box)' : 'var(--ks-grid)'} strokeWidth={thickR ? 2 : 1} />);
  }
  const fs = Math.max(9.5, cell * 0.21);
  p.cages.forEach((cs, k) => {
    const i = p.head[k];
    const { x, y } = at(i);
    const ds = cs.map((j) => st.v[j]);
    const full = ds.every(Boolean);
    const total = ds.reduce((a, b) => a + b, 0);
    const state = full ? (total === p.sums[k] ? 'done' : 'off') : 'open';
    const t = String(p.sums[k]);
    labels.push(
      <g key={`l${k}`} pointerEvents="none">
        <rect x={x + cell * 0.05} y={y + cell * 0.05} width={t.length * fs * 0.62 + 3} height={fs + 1} rx={2} fill={fills[i]} />
        <text x={x + cell * 0.05 + 1.5} y={y + cell * 0.05 + fs * 0.52 + 0.5} dominantBaseline="central" fontSize={fs} fontWeight={650}
          fill={state === 'off' ? 'var(--error)' : state === 'done' ? 'var(--faint)' : 'var(--ks-label)'} className="num">{t}</text>
      </g>,
    );
  });

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="grid" aria-label={`${N} by ${N} killer sums`}>
          <rect x={pad - 1} y={pad - 1} width={N * cell + 2} height={N * cell + 2} rx={cell * 0.14} fill="var(--card)" />
          <g style={{ clipPath: `inset(${pad}px round ${cell * 0.12}px)` }}>{cells}</g>
          {grid}
          {outlines}
          {labels}
          <rect x={pad} y={pad} width={N * cell} height={N * cell} rx={cell * 0.12} fill="none" stroke="var(--ks-box)" strokeWidth={2.4} />
          {overlays}
        </svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

/** A little cage of cells with a total, for the rules. */
const MiniCage = ({ sum, cells }: { sum: number; cells: string }) => {
  const s = 15, w = cells.length * s + 4;
  return (
    <svg width={w} height={s + 4} viewBox={`0 0 ${w} ${s + 4}`} aria-hidden="true">
      <rect x={1} y={1} width={w - 2} height={s + 2} rx={3.5} fill="var(--card)" stroke="var(--ks-box)" strokeWidth={1} />
      <rect x={3} y={3} width={w - 6} height={s - 2} rx={2} fill="none" stroke="var(--ks-cage)" strokeWidth={0.8} strokeDasharray="2 1.6" />
      <rect x={3.5} y={3.5} width={String(sum).length * 3.6 + 1.5} height={5.6} fill="var(--card)" />
      <text x={4} y={6.6} fontSize={5.6} fontWeight={700} fill="var(--ks-label)" dominantBaseline="central">{sum}</text>
      {[...cells].map((d, k) => <text key={k} x={2 + k * s + s / 2} y={2 + s / 2 + 2} textAnchor="middle" dominantBaseline="central" fontSize={8.5} fontWeight={600} fill="var(--accent-ink)">{d}</text>)}
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic num" style={{ fontWeight: 600, color: 'var(--killer-ink)' }}>1–9</span>Fill every row, column and outlined box with the digits 1 to 9, each once. The smaller 6×6 boards use 1 to 6 and boxes of 2×3.</li>
        <li><span className="ic"><MiniCage sum={10} cells="37" /></span>Dashed cages cover the grid. The digits in a cage add up to the small total in its corner.</li>
        <li><span className="ic"><MiniCage sum={6} cells="123" /></span>A digit never repeats inside a cage, even across boxes. Every puzzle has exactly one answer, and none needs guessing.</li>
      </ul>
      <h3>Good to know</h3>
      <p>The 45 rule: every row, column and box of a 9×9 adds up to 45 (21 on a 6×6). It’s often the key to the harder puzzles. A cage’s total fades once its cells are full and right, and turns red if they’re full and add up wrong.</p>
      <h3>Controls</h3>
      <p>Tap a cell, then a digit. Tap the same digit again to clear it. Turn on Notes to pencil in candidates. On a keyboard, use the arrow keys, the digits, Backspace, and N for notes.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Killer puzzles join Number Place to the old Japanese sum puzzles. They took off in British newspapers in 2005, just as Number Place was sweeping the world, and the name stuck because the hardest ones were fearsome.</p>
      <p>There are usually no printed digits at all. Everything starts from small arithmetic facts: 3 in two cells must be 1 and 2, 17 in two cells must be 8 and 9.</p>
    </>
  );
}

function Art() {
  const s = 42, ox = 8, oy = -4;
  // Cage map over a 8×6 patch, with totals on each cage's first cell.
  const cg = [
    'aabccdde',
    'fgbbhide',
    'fgjjhiik',
    'llmnnook',
    'pqmmrsst',
    'pqquursv',
  ];
  const sums: Record<string, number> = { a: 7, b: 19, c: 11, d: 14, e: 9, f: 10, g: 4, h: 13, i: 20, j: 9, k: 8, l: 12, m: 16, n: 6, o: 15, p: 11, q: 18, r: 10, s: 17, t: 5, u: 9, v: 3 };
  const shown: Record<string, number> = { '1,2': 8, '2,5': 9, '3,3': 2, '0,6': 6, '4,1': 7, '2,7': 5, '5,4': 4 };
  const at = (r: number, c: number) => cg[r]?.[c];
  const e = 4;
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--killer-sky)" />
      <rect x={ox} y={oy} width={8 * s} height={6 * s} rx="14" fill="var(--killer-tile)" />
      {cg.map((row, r) => [...row].map((k, c) => {
        const x = ox + c * s, y = oy + r * s;
        const L = at(r, c - 1) === k, R = at(r, c + 1) === k, T = at(r - 1, c) === k, B = at(r + 1, c) === k;
        const d = [
          !T && `M${x + (L ? 0 : e)} ${y + e}H${x + s - (R ? 0 : e)}`,
          !B && `M${x + (L ? 0 : e)} ${y + s - e}H${x + s - (R ? 0 : e)}`,
          !L && `M${x + e} ${y + (T ? 0 : e)}V${y + s - (B ? 0 : e)}`,
          !R && `M${x + s - e} ${y + (T ? 0 : e)}V${y + s - (B ? 0 : e)}`,
        ].filter(Boolean).join('');
        const head = cg.findIndex((rw) => rw.includes(k)) === r && row.indexOf(k) === c;
        return (
          <g key={`${r}${c}`}>
            <path d={d} stroke="var(--killer-cage)" strokeWidth="1.3" strokeDasharray="4 3" fill="none" />
            {head && <><rect x={x + 3} y={y + 3} width={String(sums[k]).length * 7 + 3} height={12} fill="var(--killer-tile)" /><text x={x + 4.5} y={y + 9.5} fontSize="10.5" fontWeight="700" fill="var(--killer-ink)" dominantBaseline="central" style={{ fontFamily: 'var(--font)' }}>{sums[k]}</text></>}
            {shown[`${r},${c}`] && <text x={x + s / 2} y={y + s / 2 + 3} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight="500" fill="var(--killer)" style={{ fontFamily: 'var(--font)' }}>{shown[`${r},${c}`]}</text>}
          </g>
        );
      }))}
      {[1, 2, 3, 4, 5, 6, 7].map((k) => <line key={`v${k}`} x1={ox + k * s} y1={oy} x2={ox + k * s} y2={oy + 6 * s} stroke="var(--killer-grid)" strokeWidth={k % 4 === 0 ? 2 : 1} />)}
      {[1, 2, 3, 4, 5].map((k) => <line key={`h${k}`} x1={ox} y1={oy + k * s} x2={ox + 8 * s} y2={oy + k * s} stroke="var(--killer-grid)" strokeWidth={k % 3 === 0 ? 2 : 1} />)}
    </svg>
  );
}

export const killer: PuzzleDef<KSData, KS> = {
  id: 'killer',
  name: 'Killer Sums',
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
    { key: 'tidy', label: 'Tidy notes', sub: 'Writing a digit removes it from the notes in its row, column, box and cage.', def: true },
  ],
  theme: { accent: 'var(--killer)', tint: 'var(--killer-tint)', ink: 'var(--killer-ink)', sky: 'var(--killer-sky)', fade: 'var(--killer-fade)' },
  kicker: 'United Kingdom · 2005',
  intro: 'Number Place with no printed digits: dashed cages add up to their totals, and digits never repeat in a cage.',
  howTo: 'Tap a cell, then a digit. Notes let you pencil in candidates.',
};
