import { useId, useRef, useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, holdMs, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { haptic } from '../../app/sound';
import { clueOf, cluesOf, ColourNono, ColourNonoData, deductions, lineIdx, Run, TECHNIQUES, X } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<ColourNonoData>('colournono', () => import('../../packs/colournono.json'));

const ink = (pal: number, c: number) => `var(--cnn-${pal}-${c})`;
const sameRuns = (a: Run[], b: Run[]) => a.length === b.length && a.every((x, i) => x[0] === b[i][0] && x[1] === b[i][1]);

function lineDone(p: ColourNono, st: St, k: number) {
  return sameRuns(cluesOf(lineIdx(p, k).map((i) => st.v[i])), clueOf(p, k));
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
  const fs = Math.max(9.5, Math.min(15, cell * 0.46));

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
  const cw = cell * NUM - 2.5, ch = Math.min(cell - 4, cell * 0.8);
  const chip = (key: string, cx: number, cy: number, [n, col]: Run, done: boolean) => (
    <g key={key} opacity={done ? 0.5 : 1}>
      <rect x={cx - cw / 2} y={cy - ch / 2} width={cw} height={ch} rx={Math.min(6, cw * 0.28)} fill={ink(pal, col)} />
      <text x={cx} y={cy + 0.5} fontSize={fs} textAnchor="middle" dominantBaseline="central" fill="var(--cnn-on)" fontWeight={650} className="num">{n}</text>
    </g>
  );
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
      const w = cell - 4, h = cell * NUM - 2.5;
      els.push(
        <g key={`c${c}-${j}`} opacity={done ? 0.5 : 1}>
          <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={Math.min(6, h * 0.3)} fill={ink(pal, col)} />
          <text x={cx} y={cy + 0.5} fontSize={fs} textAnchor="middle" dominantBaseline="central" fill="var(--cnn-on)" fontWeight={650} className="num">{n}</text>
        </g>,
      );
    });
  }
  const tiles: React.ReactNode[] = [];
  const inset = Math.max(1.5, cell * 0.07), tileR = cell * 0.18, R = tileR + inset;
  for (let i = 0; i < rows * cols; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const x = left + c * cell, y = top + r * cell;
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    if (v && v !== X) {
      tiles.push(<rect key={`v${i}`} className="ink-drop" x={x + inset} y={y + inset} width={cell - inset * 2} height={cell - inset * 2} rx={tileR} fill={ink(pal, v)} />);
      if (wrong) tiles.push(<rect key={`w${i}`} x={x + inset + 1} y={y + inset + 1} width={cell - inset * 2 - 2} height={cell - inset * 2 - 2} rx={tileR} fill="none" stroke="var(--error)" strokeWidth={2.5} />);
    } else if (v === X) {
      const m = cell * 0.32;
      els.push(<path key={`v${i}`} d={`M${x + m} ${y + m}L${x + cell - m} ${y + cell - m}M${x + cell - m} ${y + m}L${x + m} ${y + cell - m}`} stroke={wrong ? 'var(--error)' : 'var(--muted)'} strokeWidth={wrong ? 2.4 : 1.6} strokeLinecap="round" />);
    }
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={3} fill="none" stroke="var(--accent)" strokeWidth={2.5} />);
  }
  const grid = [];
  for (let r = 1; r < rows; r++) grid.push(<line key={`gr${r}`} x1={left} x2={left + cols * cell} y1={top + r * cell} y2={top + r * cell} stroke={r % 5 === 0 ? 'var(--faint)' : 'var(--line)'} strokeWidth={r % 5 === 0 ? 1.4 : 1} />);
  for (let c = 1; c < cols; c++) grid.push(<line key={`gc${c}`} y1={top} y2={top + rows * cell} x1={left + c * cell} x2={left + c * cell} stroke={c % 5 === 0 ? 'var(--faint)' : 'var(--line)'} strokeWidth={c % 5 === 0 ? 1.4 : 1} />);
  const focusRects = [...marks.focus].map((i) => {
    const r = Math.floor(i / cols), c = i % cols;
    return <rect key={`f${i}`} x={left + c * cell} y={top + r * cell} width={cell} height={cell} fill="var(--accent)" opacity={0.12} />;
  });
  const modes = [...Array.from({ length: C }, (_, k) => k + 1), X];

  return (
    <>
      <div className="pz-board" style={{ width: W }}>
        <svg ref={svg} className="pz-svg" data-grid={`${left},${top},${cell},${cols},${rows}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          role="group" aria-label={`${rows} by ${cols} colour nonogram`}>
          <clipPath id={`cn-${fid}`}><rect x={left} y={top} width={cols * cell} height={rows * cell} rx={R} /></clipPath>
          <rect x={left} y={top} width={cols * cell} height={rows * cell} rx={R} fill="var(--cnn-paper)" />
          <g clipPath={`url(#cn-${fid})`}>{focusRects}{grid}</g>
          <rect x={left} y={top} width={cols * cell} height={rows * cell} rx={R} fill="none" stroke="var(--faint)" strokeWidth={1.4} />
          <g>{tiles}</g>
          {els}
        </svg>
      </div>
      {!readOnly && (
        <div className="seg" role="group" aria-label="What a tap does" style={{ width: Math.min(width, 64 * modes.length + 24), marginTop: 26 }}>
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

const Chip = ({ n, c, pal = 0 }: { n: number; c: number; pal?: number }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <rect x="1" y="1" width="16" height="16" rx="5" fill={ink(pal, c)} />
    <text x="9" y="9.5" fontSize="10.5" textAnchor="middle" dominantBaseline="central" fill="var(--cnn-on)" fontWeight="700">{n}</text>
  </svg>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic" style={{ display: 'flex', gap: 2 }}><Chip n={3} c={1} /><Chip n={2} c={2} /></span>Each clue is a run of cells in its colour, in order from left to right or top to bottom.</li>
        <li><span className="ic"><svg width="30" height="12" viewBox="0 0 30 12" aria-hidden="true"><rect x="0" y="0" width="14" height="12" rx="2" fill={ink(0, 1)} /><rect x="15" y="0" width="14" height="12" rx="2" fill={ink(0, 2)} /></svg></span>Runs of different colours may touch. Runs of the same colour need at least one empty cell between them.</li>
        <li><span className="ic"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M5 5l12 12M17 5L5 17" stroke="var(--muted)" strokeWidth="2.2" strokeLinecap="round" /></svg></span>Cross out cells you know are empty. Every puzzle has one answer, and none needs guessing.</li>
      </ul>
      <h3>Controls</h3>
      <p>Pick a colour or Cross below the board, then tap a cell. Tap it again to clear it. Drag along a row or column to paint several cells at once. Hold a cell to cross it.</p>
      <p>A line’s clues fade when it matches them.</p>
    </div>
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
  howTo: 'Pick a colour, then tap or drag to paint. Hold a cell to cross it.',
};
