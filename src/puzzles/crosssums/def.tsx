import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { GridSweeps } from '../fx';
import { outline } from '../shapes';
import { HintRing } from '../theme';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, Pair, std } from '../../app/HowTo';
import { CrossSums, CrossSumsData, deductions, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<CrossSumsData>('cross-sums', () => import('../../packs/crosssums.json'));
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function peersOf(p: CrossSums, i: number) {
  return [...new Set(p.runsOf[i].flatMap((k) => p.runs[k].cells))].filter((j) => j !== i);
}

function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<CrossSums>) {
  const { rows, cols } = p;
  const [sel, setSel] = useState<number | null>(() => p.white.findIndex((w) => w));
  const [notes, setNotes] = useState(false);
  const pad = 6;
  const cell = Math.min(52 * useBig(), (width - pad * 2) / cols);
  const W = cols * cell + pad * 2, H = rows * cell + pad * 2;
  const X = (i: number) => pad + (i % cols) * cell, Y = (i: number) => pad + Math.floor(i / cols) * cell;

  const write = (d: number) => {
    if (sel === null || !p.white[sel] || readOnly) return;
    const r = writeDigit(st, sel, d, notes, peersOf(p, sel), opts.tidy);
    if (r) commit(r.next, r.how);
  };
  const erase = () => {
    if (sel === null || readOnly) return;
    const next = eraseCell(st, sel);
    if (next) commit(next, 'soft');
  };
  useDigitKeys(!readOnly, {
    move: (dr, dc) => setSel((s) => {
      let r = s === null ? 1 : Math.floor(s / cols), c = s === null ? 1 : s % cols;
      for (let k = 0; k < Math.max(rows, cols); k++) {
        r += dr; c += dc;
        if (r < 0 || c < 0 || r >= rows || c >= cols) return s;
        if (p.white[r * cols + c]) return r * cols + c;
      }
      return s;
    }),
    digit: write,
    erase,
    notes: () => setNotes((x) => !x),
  });

  // Run status from what's written: done when full and adding up, red when over.
  const runState = p.runs.map((run) => {
    const vals = run.cells.map((i) => st.v[i]);
    const sum = vals.reduce((a, b) => a + b, 0);
    return sum > run.sum ? 'over' : vals.every((x) => x) && sum === run.sum ? 'done' : '';
  });
  const clueColor = (k: number | undefined) => (k === undefined ? 'transparent' : runState[k] === 'over' ? 'var(--crosssums-clue-over)' : runState[k] === 'done' ? 'var(--crosssums-clue-done)' : 'var(--crosssums-clue)');
  const runAt = new Map<string, number>();
  p.runs.forEach((run, k) => runAt.set(`${run.clue}:${run.across ? 'a' : 'd'}`, k));
  const selRuns = new Set(sel !== null && !readOnly ? p.runsOf[sel] ?? [] : []);
  const inSel = new Set([...selRuns].flatMap((k) => p.runs[k].cells));

  const els = [];
  // Sandstone laid in one piece, with a seam between cells.
  const stone = p.white.flatMap((w, i) => (w ? [i] : []));
  let seams = '';
  for (const i of stone) {
    if ((i + 1) % cols && p.white[i + 1]) seams += `M${X(i) + cell} ${Y(i) + 2}v${cell - 4}`;
    if (p.white[i + cols]) seams += `M${X(i) + 2} ${Y(i) + cell}h${cell - 4}`;
  }
  els.push(<path key="stone" d={outline(stone, cols, cell, pad, pad, 0.8, Math.min(6, cell * 0.14))} fill="var(--crosssums-cell)" />, <path key="seams" d={seams} stroke="var(--crosssums-seam)" strokeWidth={1.2} strokeLinecap="round" />);
  for (let i = 0; i < rows * cols; i++) {
    const x = X(i), y = Y(i);
    if (!p.white[i]) {
      const a = runAt.get(`${i}:a`), d = runAt.get(`${i}:d`);
      // A black cell with no clue says nothing, so it is left as plain board.
      if (a === undefined && d === undefined) continue;
      const hot = (a !== undefined && selRuns.has(a)) || (d !== undefined && selRuns.has(d));
      const focus = marks.focus.has(i);
      els.push(
        <g key={i}>
          <rect x={x + 0.5} y={y + 0.5} width={cell - 1} height={cell - 1} rx={Math.min(6, cell * 0.14)} fill={hot || focus ? 'var(--crosssums-block-hot)' : 'var(--crosssums-block)'} />
          <line x1={x + cell * 0.12} y1={y + cell * 0.12} x2={x + cell * 0.88} y2={y + cell * 0.88} stroke="var(--crosssums-diag)" strokeWidth={1.2} strokeLinecap="round" />
          {a !== undefined && <text x={x + cell * 0.7} y={y + cell * 0.32} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.37} fontWeight={700} fill={clueColor(a)} className="num">{p.runs[a].sum}</text>}
          {d !== undefined && <text x={x + cell * 0.3} y={y + cell * 0.7} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.37} fontWeight={700} fill={clueColor(d)} className="num">{p.runs[d].sum}</text>}
        </g>,
      );
      continue;
    }
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const wrong = marks.wrong.has(i);
    let fill = 'transparent';
    if (inSel.has(i) || marks.focus.has(i)) fill = 'var(--crosssums-lit)';
    if (isSel) fill = 'var(--crosssums-sel)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 24%, var(--crosssums-cell))';
    els.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x + 0.5} y={y + 0.5} width={cell - 1} height={cell - 1} rx={Math.min(5, cell * 0.12)} fill={fill} />
        {isSel && <rect x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={Math.min(5, cell * 0.12)} fill="none" stroke="var(--crosssums-pen)" strokeWidth={2.6} />}
        {v ? <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.6} fontWeight={600} fill={wrong ? 'var(--error)' : 'var(--crosssums-pen)'} className="num pen-in">{v}</text>
          : <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={9} color="var(--crosssums-note)" />}
        {marks.hl.has(i) && <HintRing x={x} y={y} s={cell} inset={2} />}
      </g>,
    );
  }
  return (
    <>
      <div className="pz-board" style={{ width: W }}>
        <svg className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${cols} by ${rows} cross sums`}><rect width={W} height={H} rx={Math.min(12, cell * 0.24)} fill="var(--crosssums-board)" />{els}<GridSweeps color="var(--crosssums-pen)" n={0} lines={false} v={st.v} wrong={marks.wrong} at={(i) => ({ x: X(i), y: Y(i) })} cell={cell} solved={solved}
          units={Object.fromEntries(p.runs.map((r, k) => [`u${k}`, r.cells]))} ok={(u, cs) => cs.reduce((t, i) => t + st.v[i], 0) === p.runs[Number(u.slice(1))].sum} /></svg>
      </div>
      {!readOnly && <NumPad digits={DIGITS} onDigit={write} onErase={erase} notes={notes} onNotes={() => setNotes((x) => !x)} disabled={sel === null || !p.white[sel]} />}
    </>
  );
}

function Rules() {
  // K a blank black cell; P/Q sums down (4, 3); R/S sums across (3, 4).
  const clue = (ch: string, s: number) => {
    const k = { K: null, P: [4, 'd'], Q: [3, 'd'], R: [3, 'r'], S: [4, 'r'] }[ch] as [number, string] | null | undefined;
    if (k === undefined) return undefined;
    return (
      <g>
        <rect x={1} y={1} width={s - 2} height={s - 2} rx={s * 0.16} fill="var(--crosssums-block)" />
        {k && <path d={`M${s * 0.15} ${s * 0.15}L${s * 0.85} ${s * 0.85}`} stroke="var(--crosssums-diag)" strokeWidth={1.2} />}
        {k && <text x={k[1] === 'r' ? s * 0.66 : s * 0.33} y={k[1] === 'r' ? s * 0.33 : s * 0.68} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.3} fontWeight={700} fill="var(--crosssums-clue)" className="num">{k[0]}</text>}
      </g>
    );
  };
  const { draw } = std({ extra: clue });
  return (
    <HowTo
      goal="Fill the sandstone cells so every run adds up to its clue, with no digit repeated in a run."
      rules={[
        { show: <Scene draw={draw} cell={42} frames={['KPQ/R../S..', 'KPQ/Ra./S..', 'KPQ/Rab/S..', 'KPQ/Rab/Sca']} />, text: 'Write 1 to 9 in the sandstone cells. A clue above the line is the sum of the run to its right; below the line, the run underneath.' },
        { show: <Pair good={<Scene draw={draw} cell={40} frames={['Sac']} />} bad={<Scene draw={draw} cell={40} frames={[{ g: 'Sbb', m: '.rr' }]} />} />, text: 'No digit repeats within a run.' },
      ]}
      controls={DIGIT_CONTROLS}
      notes={['Some sums can only be made one way: two cells adding to 3 are 1 and 2; to 17, 8 and 9. These are the way in.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Cross Sums appeared in American puzzle magazines in the 1950s: a crossword where the answers are numbers. The publisher Dell made it a regular feature.</p>
      <p>In 1980 the Japanese publisher of many of the puzzles in this app picked it up, and it came back to the West in the 2000s, alongside sudoku, under a Japanese name. The rules have never changed.</p>
      <p>It rewards arithmetic memory. After a while you just know that 23 in three cells means 6, 8 and 9.</p>
    </>
  );
}

function Art() {
  const s = 46, ox = 60, oy = 34;
  const grid = [
    ['b', 'c:0/11', 'c:0/8', 'b', 'b'],
    ['c:9/0', '2', '7', 'b', 'b'],
    ['c:13/0', '9', '1', '3', '..'],
  ];
  const out = [];
  for (let r = 0; r < grid.length; r++) for (let c = 0; c < grid[r].length; c++) {
    const x = ox + c * s, y = oy + r * s, t = grid[r][c];
    if (t === '..') continue;
    if (t === 'b' || t.startsWith('c')) {
      out.push(<rect key={`${r}${c}`} x={x} y={y} width={s - 4} height={s - 4} rx="8" fill="var(--crosssums-block)" />);
      if (t.startsWith('c')) {
        const [ac, dn] = t.slice(2).split('/').map(Number);
        out.push(<line key={`l${r}${c}`} x1={x + 5} y1={y + 5} x2={x + s - 9} y2={y + s - 9} stroke="var(--crosssums-diag)" />);
        if (ac) out.push(<text key={`a${r}${c}`} x={x + 30} y={y + 13} textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="600" fill="var(--crosssums-clue)" style={{ fontFamily: 'var(--font)' }}>{ac}</text>);
        if (dn) out.push(<text key={`d${r}${c}`} x={x + 12} y={y + 29} textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="600" fill="var(--crosssums-clue)" style={{ fontFamily: 'var(--font)' }}>{dn}</text>);
      }
    } else {
      out.push(<rect key={`${r}${c}`} x={x} y={y} width={s - 4} height={s - 4} rx="8" fill="var(--crosssums-tile)" />);
      out.push(<text key={`t${r}${c}`} x={x + (s - 4) / 2} y={y + (s - 4) / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize="22" fontWeight="600" fill={t === '3' ? 'var(--kakuro)' : 'var(--ink)'} style={{ fontFamily: 'var(--font)' }}>{t}</text>);
    }
  }
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--crosssums-sky)" />
      <g transform="rotate(-6 183 100)">{out}</g>
    </svg>
  );
}

export const crossSums: PuzzleDef<CrossSumsData, CrossSums> = {
  id: 'cross-sums',
  name: 'Cross Sums',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  empty: (p) => ({ v: new Uint8Array(p.white.length), notes: new Uint16Array(p.white.length) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (p, st, sol) => p.white.every((w, i) => !w || st.v[i] === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  applyHint: (p, st, d) => {
    const next: St = cloneSt(st);
    for (const s of d.set) {
      next.v[s.i] = s.v;
      next.notes![s.i] = 0;
      for (const k of peersOf(p, s.i)) next.notes![k] &= ~(1 << s.v);
    }
    return next;
  },
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  options: [{ key: 'tidy', label: 'Tidy notes', sub: 'Writing a digit removes it from the notes in its runs.', def: true }],
  theme: { accent: 'var(--kakuro)', tint: 'var(--crosssums-tint)', ink: 'var(--crosssums-ink)', sky: 'var(--crosssums-sky)', fade: 'var(--crosssums-fade)', pen: 'var(--crosssums-pen)' },
  kicker: 'United States · 1950',
  intro: 'A crossword made of numbers. Each run of cells adds up to its clue, and no digit repeats within a run.',
};
