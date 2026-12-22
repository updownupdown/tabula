import { useId, useRef, useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, holdMs, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std } from '../../app/HowTo';
import { haptic } from '../../app/sound';
import { clueOf, cluesOf, deductions, lineIdx, Nonogram, NonogramData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { outline } from '../shapes';
import { Cover, HintRing } from '../theme';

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
  const rk = Math.max(1, ...p.rowClues.map((c) => c.length));
  const ck = Math.max(1, ...p.colClues.map((c) => c.length));
  const pad = 8;
  const NUM = 0.6; // width of one clue number, in cells
  const cell = Math.min((cols <= 5 ? 50 : cols <= 8 ? 40 : 34) * useBig(), (width - pad * 2) / (cols + rk * NUM));
  const left = pad + rk * cell * NUM;
  const top = pad + ck * cell * NUM;
  const W = left + cols * cell + pad;
  const H = top + rows * cell + pad;
  const fs = Math.max(10.5, Math.min(18, cell * 0.55));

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
    // A right-click (or Shift) paints the other mark, and a right-drag paints it along the line.
    const target = press.alt ? (mode === 1 ? 2 : 1) : mode;
    const paint = st.v[i] !== target;
    const d = { start: i, target, paint, base: st, last: i, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    // Holding still marks the other way: a cross in Shade mode, a shade in Cross mode.
    if (!press.alt) d.timer = setTimeout(() => {
      if (drag.current !== d || d.last !== d.start) return;
      d.long = true;
      const other = mode === 1 ? 2 : 1;
      const next = cloneSt(st);
      next.v[i] = st.v[i] === other ? 0 : other;
      haptic(15);
      commit(next, other === 1 && next.v[i] ? 'place' : 'soft');
    }, holdMs(420));
    drag.current = d;
    setFocus(i);
    preview(apply(st, [i], target, paint));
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
        fill={s.over ? 'var(--error)' : s.done ? 'var(--ng-done)' : 'var(--ng-clue)'} fontWeight={600} className="num" style={{ transition: 'fill .25s' }}>{n}</text>,
    ));
  }
  for (let c = 0; c < cols; c++) {
    const s = lineState(p, st, rows + c);
    const clue = p.colClues[c];
    clue.forEach((n, j) => els.push(
      <text key={`c${c}-${j}`} x={left + (c + 0.5) * cell} y={top - (clue.length - j - 0.5) * cell * NUM - 3} fontSize={fs} textAnchor="middle" dominantBaseline="central"
        fill={s.over ? 'var(--error)' : s.done ? 'var(--ng-done)' : 'var(--ng-clue)'} fontWeight={600} className="num" style={{ transition: 'fill .25s' }}>{n}</text>,
    ));
  }
  // Shaded cells run together into one ink shape.
  const ink: React.ReactNode[] = [], R = Math.min(8, cell * 0.28);
  const shaded = Array.from(st.v.keys()).filter((i) => st.v[i] === 1);
  if (shaded.length) ink.push(<path key="ink" d={outline(shaded, cols, cell, left, top, 0.4, cell * 0.24)} fill="var(--ng-ink)" />);
  for (let i = 0; i < rows * cols; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const x = left + c * cell, y = top + r * cell;
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    if (v === 1) {
      ink.push(<Cover key={`v${i}`} x={x} y={y} s={cell} inset={0.5} fill="var(--ng-paper)" />);
      if (wrong) ink.push(<rect key={`w${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill="var(--error)" />);
    } else if (v === 2) {
      const k = Math.max(2.2, cell * 0.12);
      els.push(<path key={`v${i}`} className="ink-fade" d={`M${x + cell / 2 - k} ${y + cell / 2 - k}l${2 * k} ${2 * k}m0 ${-2 * k}l${-2 * k} ${2 * k}`} stroke={wrong ? 'var(--error)' : 'var(--ng-cross)'} strokeWidth={Math.max(1.4, cell * 0.055)} strokeLinecap="round" fill="none" />);
    }
    if (marks.hl.has(i)) ink.push(<HintRing key={`h${i}`} x={x} y={y} s={cell} inset={1.5} />);
  }
  // Grid, with a heavier line every five cells.
  const grid = [];
  for (let r = 1; r < rows; r++) grid.push(<line key={`gr${r}`} x1={left} x2={left + cols * cell} y1={top + r * cell} y2={top + r * cell} stroke={r % 5 === 0 ? 'var(--ng-five)' : 'var(--ng-fine)'} strokeWidth={r % 5 === 0 ? 1.6 : 1} />);
  for (let c = 1; c < cols; c++) grid.push(<line key={`gc${c}`} y1={top} y2={top + rows * cell} x1={left + c * cell} x2={left + c * cell} stroke={c % 5 === 0 ? 'var(--ng-five)' : 'var(--ng-fine)'} strokeWidth={c % 5 === 0 ? 1.6 : 1} />);
  // The same heavier lines, faint over the ink, so long runs can still be counted.
  let fives = '';
  for (let r = 5; r < rows; r += 5) fives += `M${left} ${top + r * cell}h${cols * cell}`;
  for (let c = 5; c < cols; c += 5) fives += `M${left + c * cell} ${top}v${rows * cell}`;
  const focusLines: number[] = [];
  marks.focus.forEach((i) => focusLines.push(i));
  const focusRects = focusLines.map((i) => {
    const r = Math.floor(i / cols), c = i % cols;
    return <rect key={`f${i}`} x={left + c * cell} y={top + r * cell} width={cell} height={cell} fill="var(--accent)" opacity={0.12} />;
  });

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg ref={svg} className="pz-svg" data-grid={`${left},${top},${cell},${cols},${rows}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          role="group" aria-label={`${rows} by ${cols} nonogram`}>
          <clipPath id={`nc-${fid}`}><rect x={left} y={top} width={cols * cell} height={rows * cell} rx={R} /></clipPath>
          <rect width={W} height={H} rx={12} fill="var(--ng-linen)" />
          <rect x={left} y={top} width={cols * cell} height={rows * cell} rx={R} fill="var(--ng-paper)" />
          <g clipPath={`url(#nc-${fid})`}>
            {focusRects}
            {grid}
          </g>
          <g>{ink}<path d={fives} stroke="var(--ng-on-five)" strokeWidth={1.4} pointerEvents="none" /></g>
          <rect x={left} y={top} width={cols * cell} height={rows * cell} rx={R} fill="none" stroke="var(--ng-five)" strokeWidth={1.8} />
          {els}
        </svg>
      </div>
      {!readOnly && (
        <div className="seg mode-seg" role="group" aria-label="What a tap does" style={{ width: W, marginTop: 22 }}>
          <button aria-pressed={mode === 1} onClick={() => setMode(1)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1" width="14" height="14" rx="5" fill="var(--ng-ink)" /></svg>Shade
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
  const { draw, fill } = std({ shade: 'var(--ng-ink)' });
  const sc = (g: string, m?: string) => <Scene draw={draw} fill={fill} cell={26} left={['2 1']} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Shade cells to reveal the hidden picture, so every row and column matches its clue."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={34} left={['2 1']} frames={['......', '##....', '##..#.']} />, text: 'Each number is a run of shaded cells in that row or column, in order from left to right or top to bottom.' },
        { show: <Pair good={sc('.##.#.')} bad={sc('.###..', '.rrr..')} />, text: 'Runs are separated by at least one empty cell.' },
        { show: <Scene draw={draw} fill={fill} cell={34} left={['2 1']} step={800} frames={['##..#.', '##x.#.', '##xx#.', '##xx#x']} />, text: 'Cross out cells you know are empty. Every picture has one answer.' },
      ]}
      controls={[['switch', 'Pick Shade or Cross under the board'], ['tap', 'Put that mark. Tap again to clear.'], ['hold', 'The other mark'], ['drag', 'Paint along a row or column']]}
    />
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
  count: (p, st) => `${st.v.filter((x) => x === 1).length} of ${p.rowClues.flat().reduce((a: number, x: number) => a + x, 0)} cells filled`,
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
};
