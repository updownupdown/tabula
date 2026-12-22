import { useId, useRef, useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, holdMs, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std } from '../../app/HowTo';
import { haptic } from '../../app/sound';
import { clueOf, cluesOf, ColourNono, ColourNonoData, deductions, lineIdx, Run, TECHNIQUES, X } from './engine';
import { useBig } from '../../app/layout';
import { outline } from '../shapes';
import { Cover, HintRing } from '../theme';

const pack = lazyPack<ColourNonoData>('colournono', () => import('../../packs/colournono.json'));

const ink = (pal: number, c: number) => `var(--cnn-${pal}-${c})`;
const sameRuns = (a: Run[], b: Run[]) => a.length === b.length && a.every((x, i) => x[0] === b[i][0] && x[1] === b[i][1]);

function lineDone(p: ColourNono, st: St, k: number) {
  return sameRuns(cluesOf(lineIdx(p, k).map((i) => st.v[i])), clueOf(p, k));
}

/** A line with more cells of some colour than its clues hold is wrong already. */
function lineOver(p: ColourNono, st: St, k: number) {
  const want = new Map<number, number>();
  for (const [n, col] of clueOf(p, k)) want.set(col, (want.get(col) ?? 0) + n);
  const have = new Map<number, number>();
  for (const i of lineIdx(p, k)) { const v = st.v[i]; if (v > 0 && v <= p.colours) have.set(v, (have.get(v) ?? 0) + 1); }
  return [...have].some(([col, n]) => n > (want.get(col) ?? 0));
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<ColourNono>) {
  const { rows, cols, colours: C, pal } = p;
  const [mode, setMode] = useState<number>(1);
  const [focus, setFocus] = useState<number | null>(null);
  const drag = useRef<{ start: number; target: number; paint: boolean; base: St; last: number; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const fid = useId().replace(/:/g, '');

  const rk = Math.max(1, ...p.rowClues.map((c) => c.length));
  const ck = Math.max(1, ...p.colClues.map((c) => c.length));
  const pad = 8;
  const NUM = 0.66;
  const cell = Math.min((cols <= 5 ? 50 : cols <= 8 ? 40 : 34) * useBig(), (width - pad * 2) / (cols + rk * NUM));
  const left = pad + rk * cell * NUM;
  const top = pad + ck * cell * NUM;
  const W = left + cols * cell + pad;
  const H = top + rows * cell + pad;
  const fs = Math.max(10, Math.min(17, cell * 0.52));

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - left, y = ((e.clientY - r.top) * H) / r.height - top;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    if (c < 0 || rr < 0 || c >= cols || rr >= rows) return null;
    return rr * cols + c;
  };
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
      // A colour paints over empty cells and over other colours (not crosses); a cross only fills empty cells.
      if (paint && (next.v[i] === 0 || i === drag.current?.start || (target !== X && next.v[i] !== X))) next.v[i] = target;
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
    const target = press.alt ? (mode === X ? 1 : X) : mode;
    const paint = st.v[i] !== target;
    const d = { start: i, target, paint, base: st, last: i, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    // Holding still crosses a cell (or, in Cross mode, paints the last colour used).
    if (!press.alt) d.timer = setTimeout(() => {
      if (drag.current !== d || d.last !== d.start) return;
      d.long = true;
      const other = mode === X ? 1 : X;
      const next = cloneSt(st);
      next.v[i] = st.v[i] === other ? 0 : other;
      haptic(15);
      commit(next, other !== X && next.v[i] ? 'place' : 'soft');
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
    commit(apply(d.base, path(d.start, d.last), d.target, d.paint), d.paint && d.target !== X ? 'place' : 'soft');
  };

  const fr = focus !== null ? Math.floor(focus / cols) : -1, fc = focus !== null ? focus % cols : -1;
  const els = [];
  if (!readOnly && fr >= 0) {
    els.push(<rect key="fr" x={pad / 2} y={top + fr * cell} width={left + cols * cell - pad / 2} height={cell} fill="var(--accent)" opacity={0.07} />);
    els.push(<rect key="fc" x={left + fc * cell} y={pad / 2} width={cell} height={top + rows * cell - pad / 2} fill="var(--accent)" opacity={0.07} />);
  }
  const chip = (key: string, cx: number, cy: number, [n, col]: Run, done: boolean) => (
    <g key={key} opacity={done ? 0.4 : 1}>
      <text x={cx} y={cy + 0.5} fontSize={fs * 1.08} textAnchor="middle" dominantBaseline="central" fill={ink(pal, col)} fontWeight={700} className="num">{n}</text>
    </g>
  );
  for (let r = 0; r < rows; r++) if (lineOver(p, st, r)) els.push(<rect key={`ro${r}`} x={pad / 2} y={top + r * cell + 1} width={left - pad / 2 - 1} height={cell - 2} rx={4} fill="var(--error)" opacity={0.18} />);
  for (let c = 0; c < cols; c++) if (lineOver(p, st, rows + c)) els.push(<rect key={`co${c}`} x={left + c * cell + 1} y={pad / 2} width={cell - 2} height={top - pad / 2 - 1} rx={4} fill="var(--error)" opacity={0.18} />);
  for (let r = 0; r < rows; r++) {
    const done = lineDone(p, st, r);
    const clue = p.rowClues[r];
    clue.forEach((run, j) => els.push(chip(`r${r}-${j}`, left - (clue.length - j - 0.5) * cell * NUM - 2, top + (r + 0.5) * cell, run, done)));
  }
  for (let c = 0; c < cols; c++) {
    const done = lineDone(p, st, rows + c);
    const clue = p.colClues[c];
    // Column chips are stacked, so they're as tall as a row of numbers and as wide as the cell.
    clue.forEach(([n, col], j) => {
      const cx = left + (c + 0.5) * cell, cy = top - (clue.length - j - 0.5) * cell * NUM - 2;
      els.push(
        <g key={`c${c}-${j}`} opacity={done ? 0.4 : 1}>
          <text x={cx} y={cy + 0.5} fontSize={fs * 1.08} textAnchor="middle" dominantBaseline="central" fill={ink(pal, col)} fontWeight={700} className="num">{n}</text>
        </g>,
      );
    });
  }
  const tiles: React.ReactNode[] = [];
  // Cells of one colour run together into solid paint.
  const R = Math.min(8, cell * 0.28);
  for (let k = 1; k <= C; k++) {
    const cs = Array.from(st.v.keys()).filter((i) => st.v[i] === k);
    if (cs.length) tiles.push(<path key={`c${k}`} d={outline(cs, cols, cell, left, top, 0.3, cell * 0.24)} fill={ink(pal, k)} />);
  }
  for (let i = 0; i < rows * cols; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const x = left + c * cell, y = top + r * cell;
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    if (v && v !== X) {
      tiles.push(<Cover key={`v${i}-${v}`} x={x} y={y} s={cell} inset={0.5} fill="var(--cnn-paper)" />);
      if (wrong) tiles.push(<rect key={`w${i}`} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="#fff" strokeWidth={5} />, <rect key={`w2${i}`} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--error)" strokeWidth={2.5} />);
    } else if (v === X) {
      const k = Math.max(2.2, cell * 0.11);
      els.push(<path key={`v${i}`} className="ink-fade" d={`M${x + cell / 2 - k} ${y + cell / 2 - k}l${2 * k} ${2 * k}m0 ${-2 * k}l${-2 * k} ${2 * k}`} stroke={wrong ? 'var(--error)' : 'var(--cnn-cross)'} strokeWidth={Math.max(1.4, cell * 0.055)} strokeLinecap="round" fill="none" />);
    }
    if (marks.hl.has(i)) els.push(<HintRing key={`h${i}`} x={x} y={y} s={cell} inset={1.5} />);
  }
  const grid = [];
  for (let r = 1; r < rows; r++) grid.push(<line key={`gr${r}`} x1={left} x2={left + cols * cell} y1={top + r * cell} y2={top + r * cell} stroke={r % 5 === 0 ? 'var(--cnn-five)' : 'var(--cnn-fine)'} strokeWidth={r % 5 === 0 ? 1.4 : 1} />);
  for (let c = 1; c < cols; c++) grid.push(<line key={`gc${c}`} y1={top} y2={top + rows * cell} x1={left + c * cell} x2={left + c * cell} stroke={c % 5 === 0 ? 'var(--cnn-five)' : 'var(--cnn-fine)'} strokeWidth={c % 5 === 0 ? 1.4 : 1} />);
  // The same heavier lines, faint over the paint, so long runs can still be counted.
  let fives = '';
  for (let r = 5; r < rows; r += 5) fives += `M${left} ${top + r * cell}h${cols * cell}`;
  for (let c = 5; c < cols; c += 5) fives += `M${left + c * cell} ${top}v${rows * cell}`;
  const focusRects = [...marks.focus].map((i) => {
    const r = Math.floor(i / cols), c = i % cols;
    return <rect key={`f${i}`} x={left + c * cell} y={top + r * cell} width={cell} height={cell} fill="var(--accent)" opacity={0.12} />;
  });
  const modes = [...Array.from({ length: C }, (_, k) => k + 1), X];

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg ref={svg} className="pz-svg" data-grid={`${left},${top},${cell},${cols},${rows}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          role="group" aria-label={`${rows} by ${cols} colour nonogram`}>
          <clipPath id={`cn-${fid}`}><rect x={left} y={top} width={cols * cell} height={rows * cell} rx={R} /></clipPath>
          <rect width={W} height={H} rx={12} fill="var(--cnn-linen)" />
          <rect x={left} y={top} width={cols * cell} height={rows * cell} rx={R} fill="var(--cnn-paper)" />
          <g clipPath={`url(#cn-${fid})`}>{focusRects}{grid}</g>
          <g>{tiles}<path d={fives} stroke="var(--cnn-on-five)" strokeWidth={1.4} pointerEvents="none" /></g>
          <rect x={left} y={top} width={cols * cell} height={rows * cell} rx={R} fill="none" stroke="var(--cnn-five)" strokeWidth={1.4} />
          {els}
        </svg>
      </div>
      {!readOnly && (
        <div className="seg mode-seg" role="group" aria-label="What a tap does" style={{ width: W, marginTop: 22 }}>
          {modes.map((m) => (
            <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)} aria-label={m === X ? 'Cross' : `Colour ${m}`}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              {m === X
                ? <><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>Cross</>
                : <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><rect x="2" y="2" width="18" height="18" rx="6" fill={ink(pal, m)} /></svg>}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Rules() {
  const { draw, fill } = std({ fillExtra: (ch) => (ch === 'R' ? '#d0573f' : ch === 'B' ? '#2f7fb5' : undefined) });
  const sc = (g: string, m?: string) => <Scene draw={draw} fill={fill} cell={26} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Colour in the hidden picture so every row and column matches its coloured clues."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={34} frames={['......', 'RR....', 'RRB...', 'RRB.R.']} />, text: 'Each clue is a run of cells in its colour, in order. Here: 2 red, 1 blue, 1 red.' },
        { show: <Pair good={sc('RRB.R.')} bad={sc('RRR...', 'rrr...')} goodLabel="Colours may touch" badLabel="Same colour needs a gap" />, text: 'Runs of different colours may touch. Runs of the same colour need at least one empty cell between them.' },
      ]}
      controls={[['switch', 'Pick a colour or Cross under the board'], ['tap', 'Put it. Tap again to clear.'], ['hold', 'Cross'], ['drag', 'Paint along a row or column']]}
      notes={['A line’s clues fade once it matches, and turn red when it has more cells of a colour than its clues add up to.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Colour picture puzzles grew out of Nonograms in the 1990s, in the Japanese and Dutch puzzle magazines that printed the black-and-white ones. Their pictures could be far richer: a red-roofed house, a goldfish, a flag.</p>
      <p>Colour changes the logic in a pleasing way. Because runs of different colours can sit side by side, they pack more tightly, and a single colour change in a line can tell you a lot.</p>
    </>
  );
}

// A little house with a red roof, a blue door and a gold sun.
const PIC = [
  '..........333......',
  '.........33333.....',
  '.....1....333......',
  '....111............',
  '...11111...........',
  '..1111111..........',
  '.111111111.........',
  '..2222222..........',
  '..2233322..........',
  '..2233322..........',
  '..2233322..........',
];
function Art() {
  const s = 12, ox = 150, oy = 8;
  const rects = [];
  for (let r = 0; r < PIC.length; r++) for (let c = 0; c < PIC[r].length; c++) {
    const ch = PIC[r][c];
    if (ch === '.') continue;
    rects.push(<rect key={`${r}-${c}`} x={ox + c * s + 1} y={oy + r * s + 1} width={s - 2} height={s - 2} rx={3} fill={ink(0, Number(ch))} />);
  }
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--colournono-sky)" />
      <g stroke="var(--colournono)" strokeOpacity="0.12">
        {Array.from({ length: 25 }, (_, k) => <line key={`v${k}`} x1={ox + k * s} x2={ox + k * s} y1={0} y2={300} />)}
        {Array.from({ length: 22 }, (_, k) => <line key={`h${k}`} y1={oy + (k - 2) * s} y2={oy + (k - 2) * s} x1={0} x2={366} />)}
      </g>
      {rects}
      <g transform={`translate(${ox + 118} ${oy + 92})`}>
        {[[3, 1], [2, 2], [1, 3]].map(([n, c], k) => (
          <g key={k} transform={`translate(${k * 26} 0)`}><rect width="22" height="22" rx="6" fill={ink(0, c)} /><text x="11" y="11.5" fontSize="12" textAnchor="middle" dominantBaseline="central" fill="var(--cnn-on)" fontWeight="700" style={{ fontFamily: 'var(--font)' }}>{n}</text></g>
        ))}
      </g>
    </svg>
  );
}

export const colourNono: PuzzleDef<ColourNonoData, ColourNono> = {
  id: 'colournono',
  name: 'Colour Nonograms',
  pack,
  load: (e) => e.d,
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (p, st) => `${st.v.filter((x) => x && x !== X).length} of ${p.rowClues.flat().reduce((a: number, r: Run) => a + r[0], 0)} cells filled`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x && x !== X && sol[i] !== x) || (x === X && sol[i])) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === X ? 0 : x) === sol[i]),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 15,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--colournono)', tint: 'var(--colournono-tint)', ink: 'var(--colournono-ink)', sky: 'var(--colournono-sky)', fade: 'var(--colournono-fade)' },
  kicker: 'Netherlands · 1990s',
  intro: 'Nonograms in colour: each clue is a run of its colour, and runs of different colours can touch. Solve it and a picture appears.',
};
