import { ReactElement, useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, towersumsSum, TowerSums, TowerSumsData, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<TowerSumsData>('towersums', () => import('../../packs/towersums.json'));

function peersOf(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { if (k !== c) out.push(r * N + k); if (k !== r) out.push(k * N + c); }
  return out;
}


function Board({ p, st, commit, marks, width, readOnly, opts }: BoardProps<TowerSums>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 4;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / (N + 1.4));
  const edge = cell * 0.7;
  const W = N * cell + edge * 2 + pad * 2;
  const ox = pad + edge, oy = pad + edge;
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
    const wrong = marks.wrong.has(i);
    let fill = given(i) ? 'var(--sunk)' : 'var(--card)';
    if (inLine) fill = 'color-mix(in srgb, var(--accent) 7%, var(--card))';
    if (isSel) fill = 'var(--accent-tint)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--card))';
    const ink = wrong ? 'var(--error)' : given(i) ? 'var(--ink)' : 'var(--accent-ink)';
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill={fill}
          stroke={isSel ? 'var(--accent)' : given(i) ? 'transparent' : 'var(--line)'} strokeWidth={isSel ? 2.5 : 1.2} />
        {v ? (
          <text x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5}
            fontWeight={given(i) ? 650 : 450} fill={ink} className="num">{v}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--muted)" />
        )}
        {marks.hl.has(i) && <rect className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }

  // Sums on all four sides fade once their line is full and adds up.
  const clues: ReactElement[] = [];
  const met = (cells: number[], sum: number) => cells.every((k) => st.v[k]) && towersumsSum(cells.map((k) => st.v[k])) === sum;
  const far = ox + N * cell + edge / 2, near = pad + edge / 2;
  const clue = (key: string, x: number, y: number, sum: number, cells: number[]) => {
    if (sum < 0) return;
    clues.push(<text key={key} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={cell * (sum > 9 ? 0.34 : 0.38)} fontWeight={650}
      fill="var(--towersums-ink)" opacity={met(cells, sum) ? 0.35 : 1} className="num" style={{ transition: 'opacity .25s' }}>{sum}</text>);
  };
  for (let k = 0; k < N; k++) {
    const col = Array.from({ length: N }, (_, r) => r * N + k), row = Array.from({ length: N }, (_, c) => k * N + c);
    const cx = ox + k * cell + cell / 2, cy = oy + k * cell + cell / 2;
    clue(`t${k}`, cx, near, p.top[k], col);
    clue(`b${k}`, cx, far, p.bottom[k], col.slice().reverse());
    clue(`l${k}`, near, cy, p.left[k], row);
    clue(`r${k}`, far, cy, p.right[k], row.slice().reverse());
  }

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="grid" aria-label={`${N} by ${N} tower sums puzzle`}>
          {cells}
          <g pointerEvents="none">{clues}</g>
        </svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

/** A row of towers seen from the left: the seen ones are dark. */
const skyline = (vals: number[]) => {
  let top = 0;
  return (
    <svg width={vals.length * 9 + 2} height="22" viewBox={`0 0 ${vals.length * 9 + 2} 22`} aria-hidden="true">
      {vals.map((v, k) => {
        const seen = v > top;
        if (seen) top = v;
        const h = 3 + v * 3;
        return <rect key={k} x={1 + k * 9} y={21 - h} width="7" height={h} rx="1.5" fill={seen ? 'var(--towersums)' : 'var(--towersums-tint)'} />;
      })}
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic num" style={{ fontWeight: 600, color: 'var(--towersums-ink)' }}>1–6</span>Fill every row and column with each digit once. A 6×6 board uses 1 to 6.</li>
        <li><span className="ic">{skyline([3, 1, 4, 2, 6, 5])}</span>Each digit is a tower that tall. Looking along a line, a tower is seen if every tower in front of it is shorter.</li>
        <li><span className="ic num" style={{ fontWeight: 650, color: 'var(--towersums-ink)' }}>13</span>A number outside the grid adds up the towers seen from there. From the left, 3 1 4 2 6 5 shows 3, 4 and 6: 13.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A sum fades once its line is full and adds up. Some lines have no sum. Every puzzle has one answer, reached by logic alone.</p>
      <h3>Controls</h3>
      <p>Tap a cell, then a digit. Tap the same digit again to clear it. Turn on Notes to pencil in the digits a cell could still be.</p>
      <p>On a keyboard, use the arrow keys, the digits, Backspace, and N for notes.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>This is a twist on the classic towers puzzle, where the clues count the towers you can see. Adding up their heights instead turned up in puzzle contests in the 2000s, and it gives each clue a little more to say.</p>
      <p>Start with the extremes. A sum equal to the biggest digit means the tallest tower stands right in front. A large sum means many towers climb in a staircase.</p>
    </>
  );
}

function Art() {
  const s = 44, ox = (366 - 6 * s) / 2, base = 186;
  const row = [3, 1, 4, 2, 6, 5];
  let top = 0;
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--towersums-sky)" />
      <text x={ox - 20} y={base - 30} textAnchor="middle" fontSize="22" fontWeight="700" fill="var(--towersums-ink)" style={{ fontFamily: 'var(--font)' }}>13</text>
      {row.map((d, k) => {
        const seen = d > top;
        if (seen) top = d;
        const h = 16 + d * 20;
        return (
          <g key={k}>
            <rect x={ox + k * s + 5} y={base - h} width={s - 10} height={h} rx="8" fill={seen ? 'var(--towersums)' : 'var(--ts-tile)'} />
            <text x={ox + k * s + s / 2} y={base - h + 18} textAnchor="middle" fontSize="17" fontWeight="700" fill={seen ? '#fff' : 'var(--towersums-ink)'} style={{ fontFamily: 'var(--font)' }}>{d}</text>
          </g>
        );
      })}
      <rect x={ox - 4} y={base} width={6 * s + 8} height="4" rx="2" fill="var(--towersums-ink)" opacity="0.25" />
    </svg>
  );
}

export const towersums: PuzzleDef<TowerSumsData, TowerSums> = {
  id: 'towersums',
  name: 'Tower Sums',
  pack,
  load: (e) => load(e.d),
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
  theme: { accent: 'var(--towersums)', tint: 'var(--towersums-tint)', ink: 'var(--towersums-ink)', sky: 'var(--towersums-sky)', fade: 'var(--towersums-fade)' },
  kicker: 'Puzzle contests · 2000s',
  intro: 'Fill the grid so every row and column has each height once. Each number outside adds up the towers you can see from there.',
  howTo: 'Tap a cell, then a digit. Notes let you pencil in candidates.',
};
