import { useMemo, useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { boxUnits, GridSweeps } from '../fx';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, Pair, std, Walls, Corner } from '../../app/HowTo';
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

function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<KS>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 4;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const sweepUnits = useMemo(() => {
    const u = boxUnits(N, p.bw, p.bh);
    p.cage.forEach((k, i) => { (u[`k${k}`] ??= []).push(i); });
    return u;
  }, [p, N]);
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
    let fill = given(i) ? 'var(--ks-given)' : 'var(--ks-paper)';
    if (p.cage[i] === selCage) fill = 'color-mix(in srgb, var(--ks-pen) 5%, var(--ks-paper))';
    if (lineSet?.has(i)) fill = 'color-mix(in srgb, var(--ks-pen) 8%, var(--ks-paper))';
    if (!readOnly && selV && v === selV) fill = 'var(--ks-same)';
    if (isSel) fill = 'var(--ks-same)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--ks-paper))';
    fills[i] = fill;
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} fill={fill} />
        {v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5}
            fontWeight={given(i) ? 650 : 450} fill={wrong ? 'var(--error)' : given(i) ? 'var(--ink)' : 'var(--ks-pen)'} className={given(i) ? 'num' : 'num pen-in'}>{v}</text>
        ) : (
          <NoteMarks x={x + cell * 0.04} y={y + cell * 0.1} size={cell * 0.9} mask={st.notes?.[i] ?? 0} max={N} color="var(--muted)" />
        )}
      </g>,
    );
    outlines.push(<path key={`o${i}`} d={cageEdges(p, i, x, y, cell, cell * 0.09)} stroke="var(--ks-cage)" strokeWidth={1.1} strokeDasharray="3 2.5" fill="none" pointerEvents="none" />);
    if (isSel) overlays.push(<rect key="sel" x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.12} fill="none" stroke="var(--ks-pen)" strokeWidth={2.5} pointerEvents="none" />);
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
  const fs = Math.max(10.5, cell * 0.24);
  p.cages.forEach((cs, k) => {
    const i = p.head[k];
    const { x, y } = at(i);
    const ds = cs.map((j) => st.v[j]);
    const full = ds.every(Boolean);
    const total = ds.reduce((a, b) => a + b, 0);
    const placed = ds.filter(Boolean);
    // Wrong as soon as it can be told: a digit twice in the cage, or more than the sum even with 1s in the empty cells.
    const clash = new Set(placed).size < placed.length;
    const over = total + (ds.length - placed.length) > p.sums[k];
    const state = clash || over ? 'off' : full ? (total === p.sums[k] ? 'done' : 'off') : 'open';
    const t = String(p.sums[k]);
    labels.push(
      <g key={`l${k}`} pointerEvents="none">
        <rect x={x + cell * 0.05} y={y + cell * 0.05} width={t.length * fs * 0.62 + 3} height={fs + 1} rx={2} fill={fills[i]} />
        <text x={x + cell * 0.05 + 1.5} y={y + cell * 0.05 + fs * 0.52 + 0.5} dominantBaseline="central" fontSize={fs} fontWeight={650}
          fill={state === 'off' ? 'var(--error)' : state === 'done' ? 'var(--ks-done)' : 'var(--ks-label)'} className="num">{t}</text>
      </g>,
    );
  });

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} killer sums`}>
          <rect x={pad - 1} y={pad - 1} width={N * cell + 2} height={N * cell + 2} rx={cell * 0.14} fill="var(--ks-paper)" />
          <g style={{ clipPath: `inset(${pad}px round ${cell * 0.12}px)` }}>{cells}</g>
          {grid}
          {outlines}
          {labels}
          <rect x={pad} y={pad} width={N * cell} height={N * cell} rx={cell * 0.12} fill="none" stroke="var(--ks-box)" strokeWidth={2.4} />
          {overlays}
        <GridSweeps color="var(--ks-pen)" n={N} v={st.v} wrong={marks.wrong} at={at} cell={cell} solved={solved} units={sweepUnits}
            ok={(u, cs) => u[0] !== 'k' || cs.reduce((t, i) => t + st.v[i], 0) === p.sums[Number(u.slice(1))]} /></svg>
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
  const cage = (s: number, cols: number, total: number) => (
    <g>
      <rect x={3} y={3} width={cols * s - 6} height={s - 6} rx={s * 0.14} fill="none" stroke="var(--ink)" strokeWidth={1.4} strokeDasharray="4 3" />
      <Corner r={0} c={0} s={s} t={total} />
    </g>
  );
  return (
    <HowTo
      goal="Fill the grid so every row, column and box has each digit once and every cage adds up to its total."
      rules={[
        { show: <Scene draw={draw} cell={30} over={(_, s) => <Walls map="aaabbb/aaabbb" s={s} />} frames={['1.5.../.6..3.', '1c5d../b6..3.', '1c5dfb/b6da3e']} />, text: 'Every row, column and outlined box holds each digit once, as in classic number place.' },
        { show: <Scene draw={draw} cell={40} over={(_, s) => cage(s, 3, 7)} frames={['...', 'd..', 'db.', 'dba']} />, text: 'The digits in a dashed cage add up to the total in its corner. Here 4 + 2 + 1 = 7.' },
        { show: <Pair good={<Scene draw={draw} cell={40} over={(_, s) => cage(s, 2, 4)} frames={['ac']} />} bad={<Scene draw={draw} cell={40} over={(_, s) => cage(s, 2, 4)} frames={[{ g: 'bb', m: 'rr' }]} />} />, text: 'A digit never repeats inside a cage.' },
      ]}
      controls={DIGIT_CONTROLS}
      notes={['Every row, column and box of a 9×9 adds up to 45 (21 on a 6×6). It’s often the key.', 'A cage’s sum turns green when it is filled and right, and red as soon as it can’t be: a digit twice, or already too much.']}
    />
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
  theme: { accent: 'var(--killer)', tint: 'var(--killer-tint)', ink: 'var(--killer-ink)', sky: 'var(--killer-sky)', fade: 'var(--killer-fade)', pen: 'var(--ks-pen)' },
  kicker: 'United Kingdom · 2005',
  intro: 'Number Place with no printed digits: dashed cages add up to their totals, and digits never repeat in a cage.',
};
