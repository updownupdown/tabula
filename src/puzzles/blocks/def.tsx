import { useMemo, useRef, useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, Pair, std } from '../../app/HowTo';
import { Blocks, BlocksData, blocksOf, deductions, load, MAXV, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { blobCell } from '../theme';

const pack = lazyPack<BlocksData>('blocks', () => import('../../packs/blocks.json'));

const DIGITS = Array.from({ length: MAXV }, (_, k) => k + 1);

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Blocks>) {
  const R = p.rows, C = p.cols;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ from: number; val: number; moved: boolean; next: St } | null>(null);
  const pad = 5;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / C);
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
  const els: React.ReactNode[] = [];
  els.push(<rect key="bg" width={W} height={H} rx={cell * 0.24} fill="var(--nb-wall)" />);
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    els.push(<rect key={`c${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.13} fill="var(--nb-cell)" />);
  }
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    const r = Math.floor(i / C), c = i % C;
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const wrong = marks.wrong.has(i);
    const done = shape.done[i];
    // A finished block becomes one flat rounded tile in the colour of its size.
    const jn = (rr: number, cc: number) => rr >= 0 && cc >= 0 && rr < R && cc < C && st.v[rr * C + cc] === v && !!shape.done[rr * C + cc];
    let tile = null;
    if (done) {
      const d = blobCell(x, y, cell, { l: jn(r, c - 1), r: jn(r, c + 1), t: jn(r - 1, c), b: jn(r + 1, c) },
        { tl: jn(r - 1, c - 1), tr: jn(r - 1, c + 1), br: jn(r + 1, c + 1), bl: jn(r + 1, c - 1) }, 2, cell * 0.15);
      tile = <path d={d} fill={`var(--nb-${v})`} className="rc-in" />;
    } else if (!readOnly && selV && v === selV) tile = <rect x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.13} fill="var(--accent-tint)" />;
    if (wrong) tile = <rect x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.13} fill="color-mix(in srgb, var(--error) 16%, var(--nb-cell))" />;
    const ink = shape.over[i] || wrong ? 'var(--error)' : given(i) ? 'var(--nb-given)' : done ? `color-mix(in srgb, var(--nb-${v}) 45%, var(--nb-mix))` : 'var(--nb-pen)';
    els.push(
      <g key={i}>
        {tile}
        {isSel && <rect x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.15} fill="none" stroke="var(--accent)" strokeWidth={2.5} />}
        {v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + cell * 0.03} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.46}
            fontWeight={given(i) ? 700 : 500} fill={ink} className={given(i) ? 'num' : 'num nb-pop'} style={{ transition: 'fill 260ms ease' }}>{v}</text>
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
      <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--nb-wall)' }}>
        <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
          onPointerCancel={() => { drag.current = null; preview(null); }} role="group" aria-label={`${R} by ${C} number blocks`} style={{ touchAction: 'none' }}>{els}</svg>
      </div>
      {!readOnly && (
        <NumPad digits={DIGITS} onDigit={write} onErase={erase} notes={notes} onNotes={() => setNotes((x) => !x)} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

function Rules() {
  const tint = (ch: string) => ({ c: 'color-mix(in srgb, var(--accent) 22%, var(--card))', '3': 'color-mix(in srgb, var(--accent) 22%, var(--card))', b: 'color-mix(in srgb, #d99a1e 24%, var(--card))', '2': 'color-mix(in srgb, #d99a1e 24%, var(--card))', a: 'color-mix(in srgb, #3e8e5e 20%, var(--card))', '1': 'color-mix(in srgb, #3e8e5e 20%, var(--card))' } as Record<string, string>)[ch];
  const { draw } = std();
  return (
    <HowTo
      goal="Fill every cell with a number so the grid splits into blocks whose sizes match their numbers."
      rules={[
        { show: <Scene draw={draw} fill={tint} cell={38} frames={['3.2/.../...', '3c2/.../...', '3c2/c.b/...', '3c2/cab/...']} />, text: 'Write a number in every cell. Touching cells with the same number form a block, and a block has exactly that many cells.' },
        { show: <Pair good={<Scene draw={draw} fill={tint} cell={34} frames={['bbc/acc']} />} bad={<Scene draw={draw} cell={34} frames={[{ g: 'bb/bb', m: 'rr/rr' }]} />} />, text: 'So two blocks of the same size never touch along a side: they would merge into one too big.' },
      ]}
      controls={[DIGIT_CONTROLS[0], ['drag', 'Drag out of a filled cell to paint its number along.'], DIGIT_CONTROLS[1]]}
      notes={['Some blocks have no given number at all.']}
    />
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
  count: (p, st) => `${st.v.filter((x) => x > 0).length} of ${p.rows * p.cols} cells filled`,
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
  theme: { accent: 'var(--blocks)', tint: 'var(--blocks-tint)', ink: 'var(--blocks-ink)', sky: 'var(--blocks-sky)', fade: 'var(--blocks-fade)' },
  kicker: 'Japan · 1980s',
  intro: 'Fill every cell with a number so that each block of matching numbers has exactly that many cells.',
  howTo: 'Tap a cell, then a number. Drag out of a filled cell to paint its number along.',
};
