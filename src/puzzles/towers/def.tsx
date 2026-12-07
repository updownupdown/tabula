import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { clueCells, deductions, Towers, TowersData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<TowersData>('towers', () => import('../../packs/towers.json'));

/** Clue band, as a fraction of a cell. */
const BAND = 0.72;

function peersOf(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { if (k !== c) out.push(r * N + k); if (k !== r) out.push(k * N + c); }
  return out;
}

/** How a clue reads right now: over (more already visible than allowed), done, or open. */
function clueState(N: number, v: ArrayLike<number>, k: number, clue: number): 'over' | 'done' | 'open' {
  const cells = clueCells(N, k);
  let max = 0, seen = 0, full = true;
  for (const i of cells) {
    const h = v[i];
    if (!h) { full = false; break; }
    if (h > max) { max = h; seen++; }
  }
  if (seen > clue) return 'over';
  if (full && seen === clue) return 'done';
  return 'open';
}


/** A building standing in a cell, as tall as its number: the grid reads as a skyline. */
function Building({ x, y, s, h, N, lit, delay }: { x: number; y: number; s: number; h: number; N: number; lit?: boolean; delay?: number }) {
  const bh = (s - 6) * (0.22 + (0.78 * h) / N), bw = s * 0.64, bx = x + (s - bw) / 2, by = y + s - 3 - bh;
  const rows = Math.max(1, Math.floor((bh - s * 0.1) / (s * 0.12)));
  return (
    <g className="tw-rise" pointerEvents="none">
      <rect x={bx} y={by} width={bw} height={bh} rx={s * 0.04} fill="var(--tw-bldg)" />
      {/* Windows run up the two sides, clear of the number in the middle. */}
      {Array.from({ length: rows }, (_, r) => [0.09, 0.79].map((k) => (
        <rect key={`${r}-${k}`} x={bx + bw * k} y={by + s * 0.07 + r * s * 0.12} width={bw * 0.12} height={s * 0.055} rx={0.8}
          fill={lit ? 'var(--tw-window-on)' : 'var(--tw-window)'} className={lit ? 'tw-light' : undefined} style={lit ? { animationDelay: `${(delay ?? 0) + (rows - r) * 40}ms` } : undefined} />
      )))}
    </g>
  );
}

function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<Towers>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 6;
  const cell = Math.min(60 * useBig(), (width - pad * 2) / (N + 2 * BAND));
  const band = cell * BAND;
  const W = N * cell + 2 * band + pad * 2;
  const ox = pad + band, oy = pad + band;
  const at = (i: number) => ({ x: ox + (i % N) * cell, y: oy + Math.floor(i / N) * cell });
  const given = (i: number) => p.givens[i] > 0;

  const write = (d: number) => {
    if (sel === null || given(sel) || readOnly) return;
    const r = writeDigit(st, sel, d, notes, peersOf(N, sel), opts.tidy);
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

  const els = [];
  // The grid sits on one rounded panel; cells are drawn as tiles on it.
  els.push(<rect key="bg" x={ox - 2} y={oy - 2} width={N * cell + 4} height={N * cell + 4} rx={cell * 0.22} fill="var(--line)" opacity={0.5} />);
  for (let i = 0; i < N * N; i++) {
    const { x, y } = at(i);
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const inLine = !readOnly && sel !== null && (Math.floor(sel / N) === Math.floor(i / N) || sel % N === i % N);
    const same = !readOnly && selV && v === selV;
    const wrong = marks.wrong.has(i);
    let fill = given(i) ? 'var(--sunk)' : 'var(--card)';
    if (inLine) fill = 'color-mix(in srgb, var(--accent) 7%, var(--card))';
    if (same) fill = 'var(--accent-tint)';
    if (isSel) fill = 'var(--accent-tint)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--card))';
    // A thin bar along the bottom of each cell shows its height at a glance.
    const bar = v ? (v / N) * (cell - 10) : 0;
    els.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x + 1} y={y + 1} width={cell - 2} height={cell - 2} rx={cell * 0.16} fill={fill} stroke={isSel ? 'var(--accent)' : 'transparent'} strokeWidth={2.5} />
        {v > 0 && <Building key={`b${v}`} x={x} y={y} s={cell} h={v} N={N} lit={solved} delay={((i % N) + Math.floor(i / N)) * 50} />}
        {v > 0 && opts.bars && <rect x={x + 5} y={y + cell - 6} width={bar} height={2.5} rx={1.25} fill="var(--accent)" opacity={0.45} />}
        {v ? (
          <text x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5}
            fontWeight={given(i) ? 650 : 450} fill={wrong ? 'var(--error)' : given(i) ? 'var(--ink)' : 'var(--pen)'} className="num">{v}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--muted)" />
        )}
        {marks.hl.has(i) && <rect className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }
  for (let k = 0; k < 4 * N; k++) {
    const clue = p.clues[k];
    if (!clue) continue;
    const side = Math.floor(k / N), j = k % N;
    const cx = side < 2 ? ox + (j + 0.5) * cell : side === 2 ? pad + band / 2 : ox + N * cell + band / 2;
    const cy = side >= 2 ? oy + (j + 0.5) * cell : side === 0 ? pad + band / 2 : oy + N * cell + band / 2;
    const s = clueState(N, st.v, k, clue);
    const hot = sel !== null && !readOnly && (side < 2 ? sel % N === j : Math.floor(sel / N) === j);
    const col = s === 'over' ? 'var(--error)' : s === 'done' ? 'var(--done)' : hot ? 'var(--accent)' : 'var(--ink)';
    els.push(<text key={`c${k}`} x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.4} fontWeight={600} fill={col} className="num">{clue}</text>);
  }

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} Towers`}>{els}</svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic num" style={{ fontWeight: 600, color: 'var(--towers-ink)' }}>1–5</span>Each cell holds a tower. Every row and column has each height once: a 5×5 board uses heights 1 to 5.</li>
        <li><span className="ic"><svg width="30" height="26" viewBox="0 0 30 26" aria-hidden="true"><text x="4" y="14" textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="700" fill="var(--towers-ink)">2</text><rect x="10" y="12" width="5" height="12" rx="1" fill="var(--towers-b2)" /><rect x="16" y="4" width="5" height="20" rx="1" fill="var(--towers-b3)" /><rect x="22" y="16" width="5" height="8" rx="1" fill="var(--towers-b1)" opacity="0.45" /></svg></span>A number at the edge says how many towers you see looking in from there. Taller towers hide shorter ones behind them.</li>
        <li><span className="ic"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="12" textAnchor="middle" dominantBaseline="central" fontSize="16" fontWeight="650" fill="var(--ink)">3</text></svg></span>Printed heights are fixed. Every puzzle has exactly one answer.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A 1 means the tallest tower is right next to it. A clue as big as the board means the towers climb one step at a time. A clue fades once its line is full and right, and turns red if you can already see too many.</p>
      <h3>Controls</h3>
      <p>Tap a cell, then a height. Tap the same height again to clear it. Turn on Notes to pencil in the heights a cell could still be.</p>
      <p>On a keyboard, use the arrow keys, the digits, Backspace, and N for notes.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Picture a small city block from street level. Standing at the edge, you can count the rooftops you can see; the tall ones block the view of anything shorter behind them. That is the whole idea.</p>
      <p>The puzzle spread through puzzle magazines in the 1990s and is known by many names: skyscrapers, buildings, high-rises. Underneath, like Futoshiki, every answer is a Latin square, each height once in every row and column.</p>
      <p>The clues work from the outside in. The cells right next to the edge feel them most; the middle of the board is where the rows and columns have to agree.</p>
    </>
  );
}

function Art() {
  // A small skyline at dusk, with the clue numbers along the street.
  const blocks: [number, number][] = [[24, 60], [70, 112], [116, 84], [162, 150], [208, 96], [254, 128], [300, 70]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--towers-sky)" />
      <circle cx="300" cy="64" r="22" fill="var(--towers-sky-2)" />
      {blocks.map(([x, h], k) => (
        <g key={k}>
          <rect x={x} y={200 - h} width="40" height={h + 100} rx="5" fill={k % 3 === 0 ? 'var(--towers-b1)' : k % 3 === 1 ? 'var(--towers-b3)' : 'var(--towers-b2)'} />
          {Array.from({ length: Math.floor(h / 26) }, (_, w) => <rect key={w} x={x + 9} y={210 - h + w * 26} width="7" height="9" rx="1.5" fill="var(--towers-sky)" opacity="0.55" />)}
          {Array.from({ length: Math.floor(h / 26) }, (_, w) => <rect key={`b${w}`} x={x + 24} y={210 - h + w * 26} width="7" height="9" rx="1.5" fill="var(--towers-sky)" opacity="0.4" />)}
        </g>
      ))}
    </svg>
  );
}

export const towers: PuzzleDef<TowersData, Towers> = {
  id: 'towers',
  name: 'Towers',
  pack,
  load: (e) => e.d,
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${st.v.filter((x) => x > 0).length} of ${p.size * p.size} cells filled`,
  empty: (p) => ({ v: Uint8Array.from(p.givens), notes: new Uint16Array(p.size * p.size) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.givens[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  applyHint: (p, st, d) => {
    const next: St = cloneSt(st);
    for (const s of d.set) {
      next.v[s.i] = s.v;
      next.notes![s.i] = 0;
      for (const k of peersOf(p.size, s.i)) next.notes![k] &= ~(1 << s.v);
    }
    return next;
  },
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  options: [
    { key: 'tidy', label: 'Tidy notes', sub: 'Writing a height removes it from the notes in its row and column.', def: true },
    { key: 'bars', label: 'Height bars', sub: 'A small bar under each number shows how tall the tower is.', def: true },
  ],
  theme: { accent: 'var(--towers)', tint: 'var(--towers-tint)', ink: 'var(--towers-ink)', sky: 'var(--towers-sky)', fade: 'var(--towers-fade)' },
  kicker: 'Japan · 1990s',
  intro: 'Fill the city with towers, each height once per row and column. The numbers outside count the rooftops you can see.',
  howTo: 'Tap a cell, then a height. Notes let you pencil in candidates.',
};
