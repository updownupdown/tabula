import { useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std } from '../../app/HowTo';
import { Binary, BinaryData, deductions, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<BinaryData>('binary', () => import('../../packs/binary.json'));

const FILL = ['', 'var(--bin-zero)', 'var(--bin-one)'];
const INK = ['', 'var(--bin-zero-ink)', 'var(--bin-one-ink)'];

/** The digit drawn as a shape too, so the two never rely on colour alone. */
function Glyph({ x, y, s, v, heavy }: { x: number; y: number; s: number; v: number; heavy?: boolean }) {
  const cx = x + s / 2, cy = y + s / 2;
  const col = INK[v], w = s * (heavy ? 0.1 : 0.08);
  return v === 1
    ? <ellipse cx={cx} cy={cy} rx={s * 0.17} ry={s * 0.22} fill="none" stroke={col} strokeWidth={w} />
    : <path d={`M${cx - s * 0.08} ${cy - s * 0.14}L${cx + s * 0.02} ${cy - s * 0.22}V${cy + s * 0.22}`} fill="none" stroke={col} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
}

function starPts(cx: number, cy: number, ro: number, ri: number) {
  return Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? ri : ro; return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`; }).join(' ');
}

/** A copper 1 (star) or silver 0 (ring). Given coins are square-cut. */
function Coin({ cx, cy, s, v, square }: { cx: number; cy: number; s: number; v: number; square: boolean }) {
  const m = v === 1 ? 'cu' : 'ag', edge = `var(--bn-${m}-edge)`, face = `var(--bn-${m})`, deco = `var(--bn-${m}-deco)`;
  const R = s * 0.35, d = s * 0.046;
  return (
    <>
      {square ? <>
        <rect x={cx - R - s * 0.035} y={cy - R - s * 0.035 + d} width={2 * R + s * 0.07} height={2 * R + s * 0.07} rx={s * 0.16} fill={edge} />
        <rect x={cx - R - s * 0.035} y={cy - R - s * 0.035} width={2 * R + s * 0.07} height={2 * R + s * 0.07} rx={s * 0.16} fill={face} />
        <rect x={cx - R + s * 0.04} y={cy - R + s * 0.04} width={2 * R - s * 0.08} height={2 * R - s * 0.08} rx={s * 0.1} fill="none" stroke={deco} strokeWidth={Math.max(1.2, s * 0.03)} />
      </> : <>
        <circle cx={cx} cy={cy + d} r={R} fill={edge} />
        <circle cx={cx} cy={cy} r={R} fill={face} />
        <circle cx={cx} cy={cy} r={R - s * 0.074} fill="none" stroke={deco} strokeWidth={Math.max(1.2, s * 0.028)} />
      </>}
      {v === 1 ? <polygon points={starPts(cx, cy, s * 0.157, s * 0.07)} fill={deco} /> : <circle cx={cx} cy={cy} r={s * 0.115} fill="none" stroke={deco} strokeWidth={Math.max(2, s * 0.048)} />}
    </>
  );
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Binary>) {
  const N = p.size;
  const pad = 6;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ start: number; val: number; painting: boolean; long: boolean; timer?: ReturnType<typeof setTimeout>; next: typeof st } | null>(null);
  const given = (i: number) => p.givens[i] > 0;

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * W) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0 || given(i)) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const next = cloneSt(st);
    const val = cyc3(st.v[i], 1, 2);
    next.v[i] = val;
    const cur = { start: i, val, painting: false, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined, next };
    // Holding puts the second mark at once (or clears it), like Tents.
    cur.timer = holdMark(() => g.current === cur && !cur.painting, () => { cur.long = true; const nx = cloneSt(st); nx.v[i] = st.v[i] === 2 ? 0 : 2; commit(nx, 'soft'); });
    g.current = cur;
    preview(cloneSt(next));
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.long) return;
    const i = cellAt(e);
    if (i < 0 || given(i) || i === cur.start && !cur.painting) return;
    // Dragging paints the same digit along the way.
    cur.painting = true; clearTimeout(cur.timer);
    if (cur.next.v[i] !== cur.val) { cur.next.v[i] = cur.val; preview(cloneSt(cur.next)); }
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long) return;
    commit(cur.next, cur.val ? 'place' : 'soft');
  };

  const els: React.ReactNode[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    els.push(<rect key={`c${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.13} fill="var(--bn-cell)" />);
    // Copper 1s carry a star, silver 0s a ring. Givens are square-cut, yours are round.
    if (v) els.push(<g key={`t${i}-${v}`} pointerEvents="none" className={given(i) ? undefined : 'bn-in'}><Coin cx={x + cell / 2} cy={y + cell / 2} s={cell} v={v} square={given(i)} /></g>);
    if (wrong) els.push(<rect key={`w${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="none" stroke="var(--error)" strokeWidth={2.5} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--accent)" fillOpacity={0.16} pointerEvents="none" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--bn-bg)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} binary puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={W} rx={cell * 0.28} fill="var(--bn-bg)" />
        {els}
      </svg>
    </div>
  );
}

function Rules() {
  // "O" a copper coin, "Z" a silver one, drawn as on the board.
  const bits = (ch: string, s: number) => (ch === 'Z' || ch === 'O' ? <Coin cx={s / 2} cy={s / 2} s={s} v={ch === 'O' ? 1 : 2} square={false} /> : undefined);
  const { draw, fill } = std({ extra: bits });
  const sc = (g: string, m?: string, cell = 32) => <Scene draw={draw} fill={fill} cell={cell} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Fill every cell with a copper or silver coin so every row and column is balanced, with no three alike in a row and no two lines the same."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={36} frames={['Z.O..O', 'ZZO..O', 'ZZOZ.O', 'ZZOZOO']} />, text: 'Fill every cell with a copper or a silver coin. Each row and each column has as many of one as the other.' },
        { show: <Pair good={sc('ZZOZ')} bad={sc('ZZZO', 'rrr.')} />, text: 'Never three of the same coin side by side, across or down.' },
        { show: <Pair good={sc('ZOZO/OZZO')} bad={sc('ZOOZ/ZOOZ', 'rrrr/rrrr')} />, text: 'No two rows are the same, and no two columns.' },
      ]}
      controls={[['tap', 'Copper, then silver, then clear'], ['hold', 'Silver straight away'], ['drag', 'Paint the same coin along the way']]}
      notes={['Square-cut coins are given.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This puzzle grew up in the Netherlands and Belgium in the 2000s and spread quickly once it reached phones. Its rules are about as simple as rules get, and yet the larger grids hold some surprisingly deep reasoning.</p>
      <p>Look for pairs first: two of a kind side by side always has the other digit at both ends.</p>
    </>
  );
}

function Art() {
  const s = 42, ox = 15, oy = 6, n = 8;
  const g = [
    '10010110', '01101001', '10100110', '01011001', '10110010', '01001101', '00110101',
  ];
  const blank = new Set([3, 9, 12, 18, 20, 27, 30, 33, 41, 44, 50]);
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--bin-sky)" />
      {g.flatMap((row, r) => [...row].map((ch, c) => {
        const i = r * n + c, v = ch === '0' ? 1 : 2;
        const x = ox + c * s, y = oy + r * s;
        return (
          <g key={i}>
            <rect x={x + 2} y={y + 2} width={s - 4} height={s - 4} rx="9" fill={blank.has(i) ? 'var(--bin-tile)' : FILL[v]} />
            {!blank.has(i) && <Glyph x={x} y={y} s={s} v={v} />}
          </g>
        );
      }))}
    </svg>
  );
}

export const binary: PuzzleDef<BinaryData, Binary> = {
  id: 'binary',
  name: 'Binary',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${st.v.filter((x) => x > 0).length} of ${p.size * p.size} cells filled`,
  empty: (p) => ({ v: Uint8Array.from(p.givens) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.givens[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 6,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--bin)', tint: 'var(--bin-tint)', ink: 'var(--bin-ink)', sky: 'var(--bin-sky)', fade: 'var(--bin-fade)' },
  kicker: 'Netherlands · 2000s',
  intro: 'Zeros and ones, half and half in every line, never three alike in a row. Simple rules, and the bigger grids get deep.',
  howTo: 'Tap for 0, again for 1. Hold for 1, drag to paint.',
};
