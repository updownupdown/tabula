import { useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { Binary, BinaryData, deductions, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<BinaryData>('binary', () => import('../../packs/binary.json'));

const FILL = ['', 'var(--bin-zero)', 'var(--bin-one)'];
const INK = ['', 'var(--bin-zero-ink)', 'var(--bin-one-ink)'];
const GIVEN = ['', 'var(--bin-zero-given)', 'var(--bin-one-given)'];

/** The digit drawn as a shape too, so the two never rely on colour alone. */
function Glyph({ x, y, s, v, heavy }: { x: number; y: number; s: number; v: number; heavy?: boolean }) {
  const cx = x + s / 2, cy = y + s / 2;
  const col = INK[v], w = s * (heavy ? 0.1 : 0.08);
  return v === 1
    ? <ellipse cx={cx} cy={cy} rx={s * 0.17} ry={s * 0.22} fill="none" stroke={col} strokeWidth={w} />
    : <path d={`M${cx - s * 0.08} ${cy - s * 0.14}L${cx + s * 0.02} ${cy - s * 0.22}V${cy + s * 0.22}`} fill="none" stroke={col} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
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

  const els = [];
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    // Given digits are printed: square tiles in a deeper shade. Yours are round, lighter and bright.
    const fixed = given(i);
    els.push(<rect key={`c${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={fixed ? cell * 0.05 : cell * 0.28}
      fill={v ? (fixed ? GIVEN[v] : FILL[v]) : 'var(--card)'} className={v && !fixed ? 'bin-in' : undefined} />);
    if (v && !fixed) els.push(<rect key={`r${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.25} fill="none" stroke={INK[v]} strokeOpacity={0.22} strokeWidth={1.4} pointerEvents="none" />);
    if (v) els.push(<g key={`t${i}`} pointerEvents="none"><Glyph x={x} y={y} s={cell} v={v} heavy={fixed} /></g>);
    if (wrong) els.push(<rect key={`w${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="none" stroke="var(--error)" strokeWidth={2.5} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--accent)" fillOpacity={0.12} pointerEvents="none" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} binary puzzle`} style={{ touchAction: 'none' }}>
        <rect x={pad} y={pad} width={N * cell} height={N * cell} rx={cell * 0.22} fill="var(--line)" opacity={0.4} />
        {els}
      </svg>
    </div>
  );
}

const Row = ({ vals, cross }: { vals: number[]; cross?: number }) => {
  const s = 16;
  return (
    <svg width={vals.length * s + 2} height={s + 2} viewBox={`0 0 ${vals.length * s + 2} ${s + 2}`} aria-hidden="true">
      {vals.map((v, k) => (
        <g key={k}>
          <rect x={1 + k * s + 1} y={2} width={s - 2} height={s - 2} rx={3.5} fill={v ? FILL[v] : 'var(--card)'} stroke="var(--line)" strokeWidth={0.6} />
          {v > 0 && <Glyph x={1 + k * s} y={1} s={s} v={v} />}
        </g>
      ))}
      {cross != null && <path d={`M${1 + cross * s + 3} ${4}l${s - 6} ${s - 6}M${1 + cross * s + s - 3} ${4}l${-(s - 6)} ${s - 6}`} stroke="var(--error)" strokeWidth={1.6} strokeLinecap="round" />}
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Row vals={[1, 2, 2, 1, 2, 1]} /></span>Fill every cell with 0 or 1. Each row and each column has as many 0s as 1s.</li>
        <li><span className="ic"><Row vals={[2, 2, 0]} cross={2} /></span>Never three of the same digit side by side, across or down.</li>
        <li><span className="ic"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><rect x="2" y="4" width="30" height="10" rx="3" fill="var(--bin-zero)" opacity="0.7" /><rect x="2" y="20" width="30" height="10" rx="3" fill="var(--bin-zero)" opacity="0.7" /><text x="17" y="17.5" textAnchor="middle" dominantBaseline="central" fontSize="9" fontWeight="700" fill="var(--error)">≠</text></svg></span>No two rows are the same, and no two columns. Every puzzle has one answer.</li>
      </ul>
      <h3>Controls</h3>
      <p>Tap a cell for 0, again for 1, and once more to clear it. Drag from a cell to paint the same digit across several.</p>
    </div>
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
