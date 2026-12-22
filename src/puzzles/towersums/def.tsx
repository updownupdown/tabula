import { ReactElement, useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { GridSweeps } from '../fx';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, std } from '../../app/HowTo';
import { deductions, towersumsSum, TowerSums, TowerSumsData, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { Building } from '../towers/skyline';
import { HintRing } from '../theme';

const pack = lazyPack<TowerSumsData>('towersums', () => import('../../packs/towersums.json'));

function peersOf(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { if (k !== c) out.push(r * N + k); if (k !== r) out.push(k * N + c); }
  return out;
}


function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<TowerSums>) {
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

  const selV = sel !== null ? st.v[sel] : 0;
  const cells = [];
  for (let i = 0; i < N * N; i++) {
    const { x, y } = at(i);
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const inLine = !readOnly && sel !== null && (Math.floor(sel / N) === Math.floor(i / N) || sel % N === i % N);
    const wrong = marks.wrong.has(i);
    const same = !readOnly && selV > 0 && v === selV, g = cell * 0.036;
    const box = { x: x + g, y: y + g, width: cell - 2 * g, height: cell - 2 * g, rx: cell * 0.08 };
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} fill="transparent" />
        <rect {...box} fill={isSel || same ? 'var(--sk-sel)' : inLine ? 'var(--sk-line)' : 'var(--sk-plot)'} style={{ transition: 'fill 160ms ease' }} />
        {v > 0 ? <Building key={`b${v}`} x={x} y={y} s={cell} h={v} N={N} given={given(i)} wrong={wrong} still={given(i)} />
          : <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--sk-note)" />}
        {isSel && <rect {...box} fill="none" stroke="var(--sk-ring)" strokeWidth={2.6} />}
        {marks.hl.has(i) && <HintRing x={x} y={y} s={cell} inset={g} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect {...box} fill="none" stroke="var(--accent)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }

  // Sums on all four sides fade once their line is full and adds up.
  const clues: ReactElement[] = [];
  const met = (cells: number[], sum: number) => cells.every((k) => st.v[k]) && towersumsSum(cells.map((k) => st.v[k])) === sum;
  // A sum turns red as soon as it is plainly wrong: the towers seen so far from that side (up to the first
  // empty cell) already add up to more, or the tallest tower is in and the total seen is not the sum.
  const off = (cells: number[], sum: number) => {
    let seen = 0, top = 0;
    for (const k of cells) {
      const h = st.v[k];
      if (!h) return seen > sum;
      if (h > top) { seen += h; top = h; }
      if (h === N) return seen !== sum;
    }
    return seen !== sum;
  };
  const far = ox + N * cell + edge / 2, near = pad + edge / 2;
  const clue = (key: string, x: number, y: number, sum: number, cells: number[]) => {
    if (sum < 0) return;
    clues.push(<text key={key} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.45} fontWeight={700}
      fill={met(cells, sum) ? 'var(--sk-sum-done)' : off(cells, sum) ? 'var(--error)' : 'var(--sk-pin)'} className="num" style={{ transition: 'fill .25s' }}>{sum}</text>);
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
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} tower sums puzzle`}>
          <rect width={W} height={W} rx={12} fill="var(--sk-board)" />
          <rect x={ox - cell * 0.06} y={oy - cell * 0.06} width={cell * (N + 0.12)} height={cell * (N + 0.12)} rx={cell * 0.15} fill="var(--sk-street)" />
          {cells}
          <g pointerEvents="none">{clues}</g>
        <GridSweeps color="var(--sk-ring)" n={N} v={st.v} wrong={marks.wrong} at={at} cell={cell} solved={solved} /></svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done}
          face={(d) => <svg width={44} height={44} viewBox="0 0 44 44" aria-hidden="true"><Building x={0} y={-1} s={44} h={d} N={N} still /></svg>} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

function Rules() {
  const { draw } = std();
  return (
    <HowTo
      goal="Build a tower in every cell so each row and column has every height once and each outside sum adds up the towers seen."
      rules={[
        { show: <Scene draw={draw} cell={36} frames={['3.4.6.', '3a4.6.', '3a4b6e']} />, text: 'A digit is a tower that tall. Every row and column has each height once: 1 to 6 on a 6×6 board.' },
        {
          show: <Scene draw={draw} cell={36} left={[13]} step={900} frames={[{ g: 'cadbfe' }, { g: 'cadbfe', m: 'g.....' }, { g: 'cadbfe', m: 'g.g...' }, { g: 'cadbfe', m: 'g.g.g.' }]} />,
          text: 'A tower is seen if every tower in front of it is shorter. A number outside adds up the heights seen: 3 + 4 + 6 = 13.',
        },
      ]}
      controls={[['pick', 'Tap a cell, then a height. The same height again clears it.'], DIGIT_CONTROLS[1]]}
      notes={['Towers with a dark rim are fixed.', 'Some lines have no sum. A sum fades once its line is full and adds up, and turns red as soon as the towers seen already make it impossible.']}
    />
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
  theme: { accent: 'var(--towersums)', tint: 'var(--towersums-tint)', ink: 'var(--towersums-ink)', sky: 'var(--towersums-sky)', fade: 'var(--towersums-fade)', pen: 'var(--sk-ink)' },
  kicker: 'Puzzle contests · 2000s',
  intro: 'Fill the grid so every row and column has each height once. Each number outside adds up the towers you can see from there.',
};
