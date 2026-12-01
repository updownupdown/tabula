import { useMemo, useRef, useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { Blocks, BlocksData, blocksOf, deductions, load, MAXV, TECHNIQUES } from './engine';

const pack = lazyPack<BlocksData>('blocks', () => import('../../packs/blocks.json'));

const DIGITS = Array.from({ length: MAXV }, (_, k) => k + 1);

function Board({ p, st, commit, preview, marks, width, readOnly, opts }: BoardProps<Blocks>) {
  const R = p.rows, C = p.cols;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ from: number; val: number; moved: boolean; next: St } | null>(null);
  const pad = 5;
  const cell = Math.min(54, (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const given = (i: number) => p.givens[i] > 0;

  // Block sizes as they stand: a block with exactly its number of cells is done, one with more is over.
  const shape = useMemo(() => {
    const done = new Uint8Array(R * C), over = new Uint8Array(R * C);
    for (const b of blocksOf(p, st.v)) {
      const k = st.v[b[0]];
      if (b.length === k) for (const i of b) done[i] = 1;
      if (b.length > k) for (const i of b) over[i] = 1;
    }
    return { done, over };
  }, [p, st, R, C]);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= C || rr >= R ? -1 : rr * C + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    setSel(i);
    if (!st.v[i]) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { from: i, val: st.v[i], moved: false, next: cloneSt(st) };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const i = cellAt(e);
    if (i < 0 || i === d.from && !d.moved || given(i)) return;
    // Dragging out of a number paints it along the way: quick for growing a block.
    d.moved = true;
    if (d.next.v[i] !== d.val) { d.next.v[i] = d.val; d.next.notes![i] = 0; preview(cloneSt(d.next)); setSel(i); }
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) commit(d.next, 'place');
  };

  const write = (d: number) => {
    if (sel === null || given(sel) || readOnly) return;
    const r = writeDigit(st, sel, d, notes, [], false);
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
      const r = Math.min(R - 1, Math.max(0, Math.floor(s / C) + dr)), c = Math.min(C - 1, Math.max(0, (s % C) + dc));
      return r * C + c;
    }),
    digit: write,
    erase,
    notes: () => setNotes((x) => !x),
  });

  const selV = sel !== null ? st.v[sel] : 0;
  const els = [];
  els.push(<rect key="bg" x={pad - 2} y={pad - 2} width={C * cell + 4} height={R * cell + 4} rx={cell * 0.18} fill="var(--nb-wall)" />);
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    const r = Math.floor(i / C), c = i % C;
    const v = st.v[i];
    const same = (j: number) => v > 0 && st.v[j] === v;
    const L = c > 0 && same(i - 1), Rt = c < C - 1 && same(i + 1), T = r > 0 && same(i - C), B = r < R - 1 && same(i + C);
    const g = 1.8;
    const isSel = !readOnly && sel === i;
    const wrong = marks.wrong.has(i);
    let fill = v ? 'var(--nb-open)' : 'var(--card)';
    if (shape.done[i]) fill = `var(--nb-${v})`;
    if (!readOnly && opts.same && selV && v === selV && !shape.done[i]) fill = 'var(--accent-tint)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--card))';
    const joined = L || Rt || T || B;
    const ink = shape.over[i] || wrong ? 'var(--error)' : given(i) ? 'var(--ink)' : 'var(--accent-ink)';
    els.push(
      <g key={i}>
        <rect x={x + (L ? 0 : g)} y={y + (T ? 0 : g)} width={cell - (L ? 0 : g) - (Rt ? 0 : g)} height={cell - (T ? 0 : g) - (B ? 0 : g)}
          rx={joined ? cell * 0.08 : cell * 0.18} fill={fill} style={{ transition: 'fill 260ms ease' }} />
        {Rt && <line x1={x + cell} y1={y + (T ? 0 : g + 6)} x2={x + cell} y2={y + cell - (B ? 0 : g + 6)} stroke="var(--nb-hair)" strokeWidth={1} />}
        {B && <line x1={x + (L ? 0 : g + 6)} y1={y + cell} x2={x + cell - (Rt ? 0 : g + 6)} y2={y + cell} stroke="var(--nb-hair)" strokeWidth={1} />}
        {isSel && <rect x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.15} fill="none" stroke="var(--accent)" strokeWidth={2.5} />}
        {v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + cell * 0.04} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5}
            fontWeight={given(i) ? 650 : 450} fill={ink} className={given(i) ? 'num' : 'num nb-pop'}>{v}</text>
        ) : (
          <NoteMarks x={x} y={y + cell * 0.04} size={cell * 0.92} mask={st.notes?.[i] ?? 0} max={MAXV} color="var(--muted)" />
        )}
        {marks.hl.has(i) && <rect className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.15} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.15} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
          onPointerCancel={() => { drag.current = null; preview(null); }} role="grid" aria-label={`${R} by ${C} number blocks`} style={{ touchAction: 'none' }}>{els}</svg>
      </div>
      {!readOnly && (
        <NumPad digits={DIGITS} onDigit={write} onErase={erase} notes={notes} onNotes={() => setNotes((x) => !x)} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

const Mini = ({ cells }: { cells: [number, number][] }) => {
  const s = 15;
  return (
    <svg width={cells.length * s + 4} height={s + 4} viewBox={`0 0 ${cells.length * s + 4} ${s + 4}`} aria-hidden="true">
      <rect x={1} y={1} width={cells.length * s + 2} height={s + 2} rx={4} fill="var(--nb-wall)" />
      {cells.map(([d, run], k) => {
        const L = k > 0 && cells[k - 1][1] === run, Rt = k < cells.length - 1 && cells[k + 1][1] === run;
        return (
          <g key={k}>
            <rect x={2 + k * s + (L ? 0 : 1)} y={3} width={s - (L ? 0 : 1) - (Rt ? 0 : 1)} height={s - 2} rx={L || Rt ? 1 : 3} fill={`var(--nb-${d})`} />
            <text x={2 + k * s + s / 2} y={2 + s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={9} fontWeight={600} fill="var(--accent-ink)">{d}</text>
          </g>
        );
      })}
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Mini cells={[[3, 0], [3, 0], [3, 0], [1, 1]]} /></span>Write a number in every cell. Side-by-side cells with the same number form a block.</li>
        <li><span className="ic"><Mini cells={[[2, 0], [2, 0], [4, 1], [4, 1]]} /></span>Each block has exactly as many cells as its number: a 3 block has three cells, a 1 stands alone.</li>
        <li><span className="ic num" style={{ fontWeight: 650, color: 'var(--blocks-ink)' }}>2|2</span>So two blocks of the same size can never touch along a side, or they would merge into one too big.</li>
        <li><span className="ic num" style={{ fontWeight: 650, color: 'var(--blocks-ink)' }}>!</span>Some numbers are given, and some blocks have no given number at all. Every puzzle has one answer, reached by logic alone.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A block takes on its colour once it has exactly the right number of cells. If a block grows past its number, its digits turn red.</p>
      <h3>Controls</h3>
      <p>Tap a cell, then a number. Drag out of a filled cell to paint its number into the cells you pass over. Notes let you pencil in candidates. On a keyboard, use the arrow keys, the digits, Backspace, and N for notes.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>This puzzle was first published in Japan in the 1980s and became a favourite of puzzle magazines and championships. It is best known under a trademarked name.</p>
      <p>The rule fits in one sentence, yet the thinking is all about space: how much room a number has to grow, where it is forced to go, and which blocks must stay apart.</p>
    </>
  );
}

function Art() {
  const s = 44, ox = 29, oy = 12;
  const grid = [
    [3, 3, 1, 4, 4, 2, 2],
    [3, 2, 2, 4, 4, 1, 3],
    [1, 5, 5, 5, 1, 3, 3],
    [4, 4, 5, 5, 2, 2, 1],
    [4, 4, 2, 2, 3, 3, 3],
  ];
  const shown = new Set(['0,0', '0,3', '1,6', '2,1', '2,4', '3,0', '3,5', '4,3', '4,6']);
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--blocks-sky)" />
      <rect x={ox - 3} y={oy - 3} width={7 * s + 6} height={5 * s + 6} rx="16" fill="var(--nb-wall)" />
      {grid.map((row, r) => row.map((v, c) => {
        const L = c > 0 && row[c - 1] === v, Rt = c < 6 && row[c + 1] === v, T = r > 0 && grid[r - 1][c] === v, B = r < 4 && grid[r + 1][c] === v;
        const x = ox + c * s, y = oy + r * s, k = 2;
        return (
          <g key={`${r}${c}`}>
            <rect x={x + (L ? 0 : k)} y={y + (T ? 0 : k)} width={s - (L ? 0 : k) - (Rt ? 0 : k)} height={s - (T ? 0 : k) - (B ? 0 : k)} rx={L || Rt || T || B ? 3 : 9} fill={`var(--nb-${v})`} />
            <text x={x + s / 2} y={y + s / 2 + 2} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight={shown.has(`${r},${c}`) ? 650 : 400}
              fill="var(--blocks-ink)" opacity={shown.has(`${r},${c}`) ? 1 : 0.55} style={{ fontFamily: 'var(--font)' }}>{v}</text>
          </g>
        );
      }))}
    </svg>
  );
}

export const blocks: PuzzleDef<BlocksData, Blocks> = {
  id: 'blocks',
  name: 'Number Blocks',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  empty: (p) => ({ v: Uint8Array.from(p.givens), notes: new Uint16Array(p.rows * p.cols) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.givens[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  applyHint: (_p, st, d) => {
    const next: St = cloneSt(st);
    for (const s of d.set) { next.v[s.i] = s.v; next.notes![s.i] = 0; }
    return next;
  },
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  options: [
    { key: 'same', label: 'Highlight same numbers', sub: 'Tint every cell holding the number you have selected.', def: true },
  ],
  theme: { accent: 'var(--blocks)', tint: 'var(--blocks-tint)', ink: 'var(--blocks-ink)', sky: 'var(--blocks-sky)', fade: 'var(--blocks-fade)' },
  kicker: 'Japan · 1980s',
  intro: 'Fill every cell with a number so that each block of matching numbers has exactly that many cells.',
  howTo: 'Tap a cell, then a number. Drag out of a filled cell to paint its number along.',
};
