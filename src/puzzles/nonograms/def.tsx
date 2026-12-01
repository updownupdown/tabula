import { useId, useRef, useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { haptic } from '../../app/sound';
import { clueOf, cluesOf, deductions, lineIdx, Nonogram, NonogramData, TECHNIQUES } from './engine';

const pack = lazyPack<NonogramData>('nonograms', () => import('../../packs/nonograms.json'));
const INKS = 6;

const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

function lineState(p: Nonogram, st: St, k: number) {
  const idx = lineIdx(p, k);
  const cells = idx.map((i) => (st.v[i] === 1 ? 1 : 0));
  const clue = clueOf(p, k);
  const shaded = cells.reduce<number>((a, b) => a + b, 0);
  const sum = clue.reduce((a, b) => a + b, 0);
  return { done: same(cluesOf(cells), clue), over: shaded > sum };
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Nonogram>) {
  const { rows, cols } = p;
  const [mode, setMode] = useState<1 | 2>(1);
  const [focus, setFocus] = useState<number | null>(null);
  const drag = useRef<{ start: number; target: number; paint: boolean; base: St; last: number; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const fid = useId().replace(/:/g, '');
  /** Each puzzle gets its own ink. */
  const inkIx = (p as Nonogram & { ink?: number }).ink ?? 0;

  const rk = Math.max(1, ...p.rowClues.map((c) => c.length));
  const ck = Math.max(1, ...p.colClues.map((c) => c.length));
  const pad = 8;
  const NUM = 0.6; // width of one clue number, in cells
  const cell = Math.min(cols <= 5 ? 50 : cols <= 8 ? 40 : 34, (width - pad * 2) / (cols + rk * NUM));
  const left = pad + rk * cell * NUM;
  const top = pad + ck * cell * NUM;
  const W = left + cols * cell + pad;
  const H = top + rows * cell + pad;
  const fs = Math.max(10, Math.min(15, cell * 0.5));

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - left, y = ((e.clientY - r.top) * H) / r.height - top;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    if (c < 0 || rr < 0 || c >= cols || rr >= rows) return null;
    return rr * cols + c;
  };
  /** Cells from start to i, along whichever axis the finger moved most. */
  const path = (a: number, b: number) => {
    const ar = Math.floor(a / cols), ac = a % cols, br = Math.floor(b / cols), bc = b % cols;
    const out: number[] = [];
    if (Math.abs(br - ar) > Math.abs(bc - ac)) for (let r = Math.min(ar, br); r <= Math.max(ar, br); r++) out.push(r * cols + ac);
    else for (let c = Math.min(ac, bc); c <= Math.max(ac, bc); c++) out.push(ar * cols + c);
    return out;
  };
  const apply = (base: St, cells: number[], target: number, paint: boolean) => {
    const next = cloneSt(base);
    for (const i of cells) {
      if (paint && (next.v[i] === 0 || i === drag.current?.start)) next.v[i] = target;
      else if (!paint && next.v[i] === target) next.v[i] = 0;
    }
    return next;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i === null) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const paint = st.v[i] !== mode;
    const d = { start: i, target: mode, paint, base: st, last: i, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    // Holding still marks the other way: a cross in Shade mode, a shade in Cross mode.
    d.timer = setTimeout(() => {
      if (drag.current !== d || d.last !== d.start) return;
      d.long = true;
      const other = mode === 1 ? 2 : 1;
      const next = cloneSt(st);
      next.v[i] = st.v[i] === other ? 0 : other;
      haptic(15);
      commit(next, other === 1 && next.v[i] ? 'place' : 'soft');
    }, 420);
    drag.current = d;
    setFocus(i);
    preview(apply(st, [i], mode, paint));
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.long) return;
    const i = cellAt(e);
    if (i === null || i === d.last) return;
    clearTimeout(d.timer);
    d.last = i;
    setFocus(i);
    preview(apply(d.base, path(d.start, i), d.target, d.paint));
  };
  const up = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    clearTimeout(d.timer);
    if (d.long) return;
    const next = apply(d.base, path(d.start, d.last), d.target, d.paint);
    commit(next, d.paint && d.target === 1 ? 'place' : 'soft');
  };

  const fr = focus !== null ? Math.floor(focus / cols) : -1, fc = focus !== null ? focus % cols : -1;
  const els = [];
  // Clue bands, with the focused row and column tinted.
  if (!readOnly && fr >= 0) {
    els.push(<rect key="fr" x={pad / 2} y={top + fr * cell} width={left + cols * cell - pad / 2} height={cell} fill="var(--accent)" opacity={0.07} />);
    els.push(<rect key="fc" x={left + fc * cell} y={pad / 2} width={cell} height={top + rows * cell - pad / 2} fill="var(--accent)" opacity={0.07} />);
  }
  for (let r = 0; r < rows; r++) {
    const s = lineState(p, st, r);
    const clue = p.rowClues[r];
    clue.forEach((n, j) => els.push(
      <text key={`r${r}-${j}`} x={left - (clue.length - j - 0.5) * cell * NUM - 3} y={top + (r + 0.5) * cell} fontSize={fs} textAnchor="middle" dominantBaseline="central"
        fill={s.over ? 'var(--error)' : s.done ? 'var(--faint)' : 'var(--ink)'} fontWeight={500} className="num">{n}</text>,
    ));
  }
  for (let c = 0; c < cols; c++) {
    const s = lineState(p, st, rows + c);
    const clue = p.colClues[c];
    clue.forEach((n, j) => els.push(
      <text key={`c${c}-${j}`} x={left + (c + 0.5) * cell} y={top - (clue.length - j - 0.5) * cell * NUM - 3} fontSize={fs} textAnchor="middle" dominantBaseline="central"
        fill={s.over ? 'var(--error)' : s.done ? 'var(--faint)' : 'var(--ink)'} fontWeight={500} className="num">{n}</text>,
    ));
  }
  // Shaded cells are drawn as ink: runs flow together, and only the outer corners round off.
  const ink: React.ReactNode[] = [];
  const on = (r: number, c: number) => r >= 0 && c >= 0 && r < rows && c < cols && st.v[r * cols + c] === 1;
  const blot = (i: number, x: number, y: number) => {
    const r = Math.floor(i / cols), c = i % cols, k = cell * 0.34, e = 0.3;
    const n = on(r - 1, c), s = on(r + 1, c), w = on(r, c - 1), ea = on(r, c + 1);
    const tl = !n && !w ? k : 0, tr = !n && !ea ? k : 0, br = !s && !ea ? k : 0, bl = !s && !w ? k : 0;
    const x0 = x - (w ? e : -1), x1 = x + cell + (ea ? e : -1), y0 = y - (n ? e : -1), y1 = y + cell + (s ? e : -1);
    return `M${x0 + tl} ${y0}H${x1 - tr}Q${x1} ${y0} ${x1} ${y0 + tr}V${y1 - br}Q${x1} ${y1} ${x1 - br} ${y1}H${x0 + bl}Q${x0} ${y1} ${x0} ${y1 - bl}V${y0 + tl}Q${x0} ${y0} ${x0 + tl} ${y0}Z`;
  };
  for (let i = 0; i < rows * cols; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const x = left + c * cell, y = top + r * cell;
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    if (v === 1) ink.push(<path key={`v${i}`} className="ink-drop" d={blot(i, x, y)} fill={wrong ? 'var(--error)' : 'var(--ink-c)'} />);
    else if (v === 2) {
      const m = cell * 0.32;
      els.push(<path key={`v${i}`} d={`M${x + m} ${y + m}L${x + cell - m} ${y + cell - m}M${x + cell - m} ${y + m}L${x + m} ${y + cell - m}`} stroke={wrong ? 'var(--error)' : 'var(--muted)'} strokeWidth={wrong ? 2.4 : 1.6} strokeLinecap="round" />);
    }
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={3} fill="none" stroke="var(--accent)" strokeWidth={2.5} />);
  }
  // Grid, with a heavier line every five cells.
  const grid = [];
  for (let r = 0; r <= rows; r++) grid.push(<line key={`gr${r}`} x1={left} x2={left + cols * cell} y1={top + r * cell} y2={top + r * cell} stroke={r % 5 === 0 || r === rows ? 'var(--faint)' : 'var(--line)'} strokeWidth={r % 5 === 0 || r === rows ? 1.4 : 1} />);
  for (let c = 0; c <= cols; c++) grid.push(<line key={`gc${c}`} y1={top} y2={top + rows * cell} x1={left + c * cell} x2={left + c * cell} stroke={c % 5 === 0 || c === cols ? 'var(--faint)' : 'var(--line)'} strokeWidth={c % 5 === 0 || c === cols ? 1.4 : 1} />);
  const focusLines: number[] = [];
  marks.focus.forEach((i) => focusLines.push(i));
  const focusRects = focusLines.map((i) => {
    const r = Math.floor(i / cols), c = i % cols;
    return <rect key={`f${i}`} x={left + c * cell} y={top + r * cell} width={cell} height={cell} fill="var(--accent)" opacity={0.12} />;
  });

  return (
    <>
      <div className="pz-board" style={{ width: W, ['--ink-c' as string]: `var(--nink-${inkIx})` }}>
        <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          role="grid" aria-label={`${rows} by ${cols} nonogram`}>
          <defs><filter id={`ink-${fid}`} x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed={inkIx + 3} /><feDisplacementMap in="SourceGraphic" scale={Math.max(1.5, cell * 0.09)} /></filter></defs>
          <rect x={left} y={top} width={cols * cell} height={rows * cell} fill="var(--nonograms-paper)" />
          {focusRects}
          {grid}
          <g filter={`url(#ink-${fid})`} opacity={0.92}>{ink}</g>
          {els}
        </svg>
      </div>
      {!readOnly && (
        <div className="seg" role="group" aria-label="What a tap does" style={{ width: 220, marginTop: 12 }}>
          <button aria-pressed={mode === 1} onClick={() => setMode(1)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1" width="14" height="14" rx="5" fill={`var(--nink-${inkIx})`} /></svg>Shade
          </button>
          <button aria-pressed={mode === 2} onClick={() => setMode(2)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>Cross
          </button>
        </div>
      )}
    </>
  );
}

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic num" style={{ fontWeight: 600, color: 'var(--nonograms-ink)', fontSize: 14 }}>3 1</span>Each number is a run of shaded cells in that row or column, in order from left to right or top to bottom.</li>
        <li><span className="ic"><svg width="30" height="12" viewBox="0 0 30 12" aria-hidden="true"><rect x="0" y="0" width="12" height="12" rx="2" fill="var(--nonograms-ink)" /><rect x="18" y="0" width="12" height="12" rx="2" fill="var(--nonograms-ink)" /></svg></span>Runs are separated by at least one empty cell.</li>
        <li><span className="ic"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M5 5l12 12M17 5L5 17" stroke="var(--muted)" strokeWidth="2.2" strokeLinecap="round" /></svg></span>Cross out cells you know are empty. Every puzzle has one answer, and it is a picture.</li>
      </ul>
      <h3>Controls</h3>
      <p>Choose Shade or Cross below the board, then tap a cell. Tap it again to clear it. Drag along a row or column to paint several cells at once; start a drag on a painted cell to erase.</p>
      <p>A clue fades when its line matches it, and turns red if the line has too many shaded cells.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>In 1987 Non Ishida, a graphic designer in Tokyo, won a competition by making pictures out of lit and unlit skyscraper windows. That gave her the idea for grid puzzles that reveal an image. Tetsuya Nishio had the same idea at about the same time.</p>
      <p>Ishida took her puzzles to Britain, where James Dalgety named them Nonograms after her. A British Sunday paper began printing them weekly in 1990, and they have been everywhere since.</p>
      <p>Every puzzle here hides a small pattern, and each one can be solved line by line without guessing.</p>
    </>
  );
}

// A pixel landscape: sun, two peaks, and clue numbers along the top.
const PIC = [
  '...............##.........',
  '..............####........',
  '..............####........',
  '...............##.........',
  '..........................',
  '..........#...............',
  '.........###......#.......',
  '........#####....###......',
  '.......#######..#####.....',
  '......#########.######....',
  '.....##################...',
  '....####################..',
];
function Art() {
  const s = 10.5, ox = 46, oy = 58;
  const rects = [];
  for (let r = 0; r < PIC.length; r++) for (let c = 0; c < PIC[r].length; c++) {
    if (PIC[r][c] !== '#') continue;
    const sun = r < 5;
    rects.push(<rect key={`${r}-${c}`} x={ox + c * s + 0.8} y={oy + r * s + 0.8} width={s - 1.6} height={s - 1.6} rx={2} fill={sun ? 'var(--nonograms-sun)' : 'var(--nonograms)'} opacity={sun ? 1 : 0.55 + (r / PIC.length) * 0.45} />);
  }
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--nonograms-sky)" />
      <g stroke="var(--nonograms)" strokeOpacity="0.12">
        {Array.from({ length: 30 }, (_, k) => <line key={`v${k}`} x1={ox + k * s} x2={ox + k * s} y1={0} y2={300} />)}
        {Array.from({ length: 28 }, (_, k) => <line key={`h${k}`} y1={oy + (k - 2) * s} y2={oy + (k - 2) * s} x1={0} x2={366} />)}
      </g>
      {rects}
    </svg>
  );
}

export const nonograms: PuzzleDef<NonogramData, Nonogram> = {
  id: 'nonograms',
  name: 'Nonograms',
  pack,
  load: (e) => ({ ...e.d, ink: (e.n * 7) % INKS }),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x === 1 && sol[i] !== 1) || (x === 2 && sol[i] === 1)) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === 1) === (sol[i] === 1)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === 1 ? 1 : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 15,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--nonograms)', tint: 'var(--nonograms-tint)', ink: 'var(--nonograms-ink)', sky: 'var(--nonograms-sky)', fade: 'var(--nonograms-fade)' },
  kicker: 'Japan · 1987',
  intro: 'Numbers at the edge of each line tell you how its shaded cells run. Follow them, line by line, and a picture appears.',
  howTo: 'Tap or drag to shade. Switch to Cross to mark empty cells.',
};
