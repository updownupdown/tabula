import { useMemo, useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { boxUnits, GridSweeps } from '../fx';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, Pair, std, Walls, Corner } from '../../app/HowTo';
import { deductions, KS, KSData, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { outline, regionColours } from '../shapes';

const pack = lazyPack<KSData>('killer', () => import('../../packs/killer.json'));

/** The chosen cage under the board: its total, the digits in it so far, and what is still to come. */
function CageStrip({ sum, digits, width }: { sum?: number; digits: number[]; width: number }) {
  const have = digits.reduce((a, x) => a + x, 0), rest = (sum ?? 0) - have;
  return (
    <div className="ks-strip" style={{ maxWidth: Math.max(300, width) }} aria-live="off">
      {sum === undefined ? <span className="ks-strip-idle">Choose a cell to add up its cage</span> : (
        <>
          <b className="num">{sum}</b>
          <span className="ks-chips">{digits.map((d, k) => <i key={k} className={`num${d ? ' on' : ''}`}>{d || ''}</i>)}</span>
          <span className={`ks-rest num${rest < 0 ? ' over' : ''}`}>{rest < 0 ? `${-rest} over` : `${rest} to go`}</span>
        </>
      )}
    </div>
  );
}

function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<KS>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  // The cages run right to the edge of the card.
  const pad = 0;
  const cell = Math.min(50 * useBig(), width / N);
  const W = N * cell;
  const tones = useMemo(() => regionColours(p.cage, N, p.cages.length), [p, N]);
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
  const states = p.cages.map((cs, k) => {
    const ds = cs.map((j) => st.v[j]), placed = ds.filter(Boolean);
    const total = placed.reduce((a, b) => a + b, 0), full = placed.length === ds.length;
    // Wrong as soon as it can be told: a digit twice in the cage, or more than the sum even with 1s in the empty cells.
    const clash = new Set(placed).size < placed.length;
    const over = total + (ds.length - placed.length) > p.sums[k];
    return clash || over ? 'off' : full ? (total === p.sums[k] ? 'done' : 'off') : 'open';
  });

  // Each cage is one block of colour, paler once it adds up.
  const blocks = p.cages.map((cs, k) => (
    <path key={k} d={outline(cs, N, cell, pad, pad, cell * 0.032, cell * 0.17)} fill={states[k] === 'done' ? `color-mix(in srgb, var(--ks-c${tones[k] + 1}) 55%, var(--ks-paper))` : `var(--ks-c${tones[k] + 1})`}
      stroke={k === selCage ? `var(--ks-d${tones[k] + 1})` : 'none'} strokeWidth={2.6} style={{ transition: 'fill 300ms ease' }} />
  ));
  const cells: React.ReactElement[] = [], labels: React.ReactElement[] = [], overlays: React.ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const { x, y } = at(i), r = Math.floor(i / N), c = i % N;
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const wrong = marks.wrong.has(i);
    // Digits sit a little low and right, clear of the cage's total.
    const cx = x + cell * 0.56, cy = y + cell * 0.6;
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} fill="transparent" />
        {(c + 1) % p.bw !== 0 && p.cage[i + 1] === p.cage[i] && <path d={`M${x + cell} ${y + cell * 0.16}v${cell * 0.68}`} stroke="var(--ks-grid)" strokeWidth={1.2} strokeLinecap="round" />}
        {(r + 1) % p.bh !== 0 && p.cage[i + N] === p.cage[i] && <path d={`M${x + cell * 0.16} ${y + cell}h${cell * 0.68}`} stroke="var(--ks-grid)" strokeWidth={1.2} strokeLinecap="round" />}
        {wrong && <rect x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="color-mix(in srgb, var(--error) 22%, var(--ks-paper))" />}
        {isSel && <rect x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="var(--ks-sel)" stroke="var(--ks-box)" strokeWidth={2.6} />}
        {!isSel && !wrong && !readOnly && selV > 0 && v === selV && <circle cx={cx} cy={cy} r={cell * 0.335} fill="var(--ks-sel)" />}
        {v ? (
          <text key={`${v}`} x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.56}
            fontWeight={given(i) ? 750 : 550} fill={wrong ? 'var(--error)' : given(i) ? 'var(--ks-ink)' : 'var(--ks-pen)'} className={given(i) ? 'num' : 'num pen-in'}>{v}</text>
        ) : (
          <NoteMarks x={x + cell * 0.07} y={y + cell * 0.12} size={cell * 0.86} mask={st.notes?.[i] ?? 0} max={N} color="var(--ks-note)" />
        )}
      </g>,
    );
    if (marks.hl.has(i)) overlays.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
    else if (marks.focus.has(i)) overlays.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.14} fill="var(--accent)" fillOpacity={0.12} pointerEvents="none" />);
  }
  // Only the boxes are ruled; the cages show the cells between them.
  const grid = [];
  for (let k = 1; k < N; k++) {
    if (k % p.bw === 0) grid.push(<line key={`c${k}`} x1={k * cell} y1={0} x2={k * cell} y2={W} stroke="var(--ks-box)" strokeWidth={2.2} />);
    if (k % p.bh === 0) grid.push(<line key={`r${k}`} x1={0} y1={k * cell} x2={W} y2={k * cell} stroke="var(--ks-box)" strokeWidth={2.2} />);
  }
  const fs = Math.max(11, cell * 0.3);
  p.cages.forEach((_, k) => {
    const { x, y } = at(p.head[k]);
    labels.push(
      <text key={`l${k}`} x={x + cell * 0.11} y={y + cell * 0.11 + fs * 0.45} dominantBaseline="central" fontSize={fs} fontWeight={700} pointerEvents="none"
        fill={states[k] === 'off' ? 'var(--error)' : states[k] === 'done' ? 'var(--ks-done)' : 'var(--ks-label)'} className="num">{p.sums[k]}</text>,
    );
  });

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} killer sums`} style={{ borderRadius: 12 }}>
          <rect width={W} height={W} rx={12} fill="var(--ks-paper)" />
          <g pointerEvents="none">{blocks}</g>
          {cells}
          <g pointerEvents="none">{grid}</g>
          {labels}
          {overlays}
        <GridSweeps color="var(--ks-pen)" n={N} v={st.v} wrong={marks.wrong} at={at} cell={cell} solved={solved} units={sweepUnits}
            ok={(u, cs) => u[0] !== 'k' || cs.reduce((t, i) => t + st.v[i], 0) === p.sums[Number(u.slice(1))]} /></svg>
      </div>
      {!readOnly && <CageStrip width={W} sum={selCage >= 0 ? p.sums[selCage] : undefined} digits={selCage >= 0 ? p.cages[selCage].map((i) => st.v[i]) : []} />}
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done} left={(d) => Math.max(0, N - counts[d])} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

function Rules() {
  const { draw } = std();
  const cage = (s: number, cols: number, total: number) => (
    <g>
      <rect x={2} y={2} width={cols * s - 4} height={s - 4} rx={s * 0.16} fill="var(--ks-c1)" fillOpacity={0.55} stroke="var(--ks-d1)" strokeWidth={1.8} style={{ mixBlendMode: 'multiply' }} />
      <Corner r={0} c={0} s={s} t={total} />
    </g>
  );
  return (
    <HowTo
      goal="Fill the grid so every row, column and box has each digit once and every cage adds up to its total."
      rules={[
        { show: <Scene draw={draw} cell={30} over={(_, s) => <Walls map="aaabbb/aaabbb" s={s} />} frames={['1.5.../.6..3.', '1c5d../b6..3.', '1c5dfb/b6da3e']} />, text: 'Every row, column and outlined box holds each digit once, as in classic number place.' },
        { show: <Scene draw={draw} cell={40} over={(_, s) => cage(s, 3, 7)} frames={['...', 'd..', 'db.', 'dba']} />, text: 'The digits in a coloured cage add up to the total in its corner. Here 4 + 2 + 1 = 7.' },
        { show: <Pair good={<Scene draw={draw} cell={40} over={(_, s) => cage(s, 2, 4)} frames={['ac']} />} bad={<Scene draw={draw} cell={40} over={(_, s) => cage(s, 2, 4)} frames={[{ g: 'bb', m: 'rr' }]} />} />, text: 'A digit never repeats inside a cage.' },
      ]}
      controls={DIGIT_CONTROLS}
      notes={['Every row, column and box of a 9×9 adds up to 45 (21 on a 6×6). It’s often the key.', 'The strip under the board adds up the chosen cage. The small number on each key is how many of that digit are left.', 'A cage turns paler when it is filled and right, and its sum turns red as soon as it can’t be: a digit twice, or already too much.']}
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
  intro: 'Number Place with no printed digits: coloured cages add up to their totals, and digits never repeat in a cage.',
};
