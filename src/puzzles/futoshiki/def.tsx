import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, Futoshiki, FutoshikiData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<FutoshikiData>('futoshiki', () => import('../../packs/futoshiki.json'));

/** Gap between cells, as a fraction of a cell: the signs live there. */
const GAP = 0.46;

function peersOf(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { if (k !== c) out.push(r * N + k); if (k !== r) out.push(k * N + c); }
  return out;
}

/** A chevron whose point faces the smaller cell. */
function Sign({ cx, cy, dx, dy, s, color }: { cx: number; cy: number; dx: number; dy: number; s: number; color: string }) {
  const px = -dy, py = dx;
  const tip = [cx + dx * s * 0.34, cy + dy * s * 0.34];
  const a = [cx - dx * s * 0.34 + px * s * 0.6, cy - dy * s * 0.34 + py * s * 0.6];
  const b = [cx - dx * s * 0.34 - px * s * 0.6, cy - dy * s * 0.34 - py * s * 0.6];
  return <path d={`M${a[0]} ${a[1]}L${tip[0]} ${tip[1]}L${b[0]} ${b[1]}`} fill="none" stroke={color} strokeWidth={Math.max(2.2, s * 0.14)} strokeLinecap="round" strokeLinejoin="round" />;
}

function Board({ p, st, commit, marks, width, readOnly, opts }: BoardProps<Futoshiki>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 12;
  const cell = Math.min(62 * useBig(), (width - pad * 2) / (N + (N - 1) * GAP));
  const gap = cell * GAP;
  const W = N * cell + (N - 1) * gap + pad * 2;
  const at = (i: number) => ({ x: pad + (i % N) * (cell + gap), y: pad + Math.floor(i / N) * (cell + gap) });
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

  const cells = [];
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
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} rx={cell * 0.2} fill={fill}
          stroke={isSel ? 'var(--accent)' : given(i) ? 'transparent' : 'var(--line)'} strokeWidth={isSel ? 2.5 : 1.2} />
        {v ? (
          <text x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.52}
            fontWeight={given(i) ? 650 : 450} fill={wrong ? 'var(--error)' : given(i) ? 'var(--ink)' : 'var(--accent-ink)'} className="num">{v}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--muted)" />
        )}
        {marks.hl.has(i) && <rect className="hl" x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }
  const signs = p.lt.map(([a, b], k) => {
    const A = at(a), B = at(b);
    const cx = (A.x + B.x) / 2 + cell / 2, cy = (A.y + B.y) / 2 + cell / 2;
    const dx = Math.sign(A.x - B.x), dy = Math.sign(A.y - B.y);
    return <Sign key={k} cx={cx} cy={cy} dx={dx} dy={dy} s={gap} color="var(--accent)" />;
  });

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} Futoshiki`}>
          {cells}
          <g pointerEvents="none">{signs}</g>
        </svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

const lt = (a: number) => <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="1" y="6" width="10" height="14" rx="3" fill="var(--card)" /><text x="6" y="14" textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="600" fill="var(--ink)">{a}</text><path d="M18 9l-4 4 4 4" fill="none" stroke="var(--futoshiki)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><rect x="20" y="6" width="5" height="14" rx="2" fill="var(--card)" /></svg>;

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic num" style={{ fontWeight: 600, color: 'var(--futoshiki-ink)' }}>1–5</span>Fill every row and column with each digit once. A 5×5 board uses 1 to 5.</li>
        <li><span className="ic">{lt(2)}</span>Signs between cells must hold. The point of a sign faces the smaller digit.</li>
        <li><span className="ic"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="12" textAnchor="middle" dominantBaseline="central" fontSize="16" fontWeight="650" fill="var(--ink)">3</text></svg></span>Printed digits are fixed. Every puzzle has exactly one answer.</li>
      </ul>
      <h3>Controls</h3>
      <p>Tap a cell, then a digit. Tap the same digit again to clear it. Turn on Notes to pencil in the digits a cell could still be; writing a digit tidies those notes away from its row and column.</p>
      <p>On a keyboard, use the arrow keys, the digits, Backspace, and N for notes.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Futoshiki (不等式) is Japanese for “inequality”. It grew up in Japanese puzzle magazines around 2001 and reached British newspapers a few years later, riding the wave of the sudoku boom.</p>
      <p>Underneath, every solution is a Latin square: a grid where each symbol appears once per row and column. Leonhard Euler studied them in the 1780s. What Futoshiki adds is the signs. A handful of them, placed well, are enough to pin down every digit.</p>
      <p>Small boards teach you to read the signs. Larger ones ask you to chain them together: four cells in a rising line can only hold the four smallest digits in order, or something close to it.</p>
    </>
  );
}

function Art() {
  // Rising stairs of tiles with signs between them, under a dusk moon.
  const tiles = [[40, 134, 1], [106, 112, 2], [172, 90, 3], [238, 68, 4]] as const;
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--futoshiki-sky)" />
      <circle cx="322" cy="104" r="24" fill="var(--futoshiki-sky-2)" />
      <circle cx="313" cy="98" r="24" fill="var(--futoshiki-sky)" />
      <path d="M0 170 C80 150 160 160 240 150 S330 140 366 146 V300 H0Z" fill="var(--futoshiki-sky-2)" />
      {tiles.map(([x, y, d], k) => (
        <g key={k}>
          <rect x={x} y={y + 6} width="48" height="48" rx="11" fill="var(--futoshiki)" opacity="0.16" />
          <rect x={x} y={y} width="48" height="48" rx="11" fill="var(--futoshiki-tile)" />
          <text x={x + 24} y={y + 25} textAnchor="middle" dominantBaseline="central" fontSize="25" fontWeight="600" fill={k === 3 ? 'var(--futoshiki)' : 'var(--ink)'} style={{ fontFamily: 'var(--font)' }}>{d}</text>
          {k < 3 && <path d={`M${x + 60.5} ${y + 6}l-7 7 7 7`} fill="none" stroke="var(--futoshiki)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />}
        </g>
      ))}
    </svg>
  );
}

export const futoshiki: PuzzleDef<FutoshikiData, Futoshiki> = {
  id: 'futoshiki',
  name: 'Futoshiki',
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
    { key: 'tidy', label: 'Tidy notes', sub: 'Writing a digit removes it from the notes in its row and column.', def: true },
  ],
  theme: { accent: 'var(--futoshiki)', tint: 'var(--futoshiki-tint)', ink: 'var(--futoshiki-ink)', sky: 'var(--futoshiki-sky)', fade: 'var(--futoshiki-fade)' },
  kicker: 'Japan · 2001',
  intro: 'A Latin square with signs between some cells. A few well-placed signs are enough to fix every digit.',
  howTo: 'Tap a cell, then a digit. Notes let you pencil in candidates.',
};
