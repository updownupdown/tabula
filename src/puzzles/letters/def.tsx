import { ReactElement, useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { GridSweeps } from '../fx';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, std } from '../../app/HowTo';
import { deductions, LETTER, Letters, LettersData, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<LettersData>('letters', () => import('../../packs/letters.json'));

function peersOf(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { if (k !== c) out.push(r * N + k); if (k !== r) out.push(k * N + c); }
  return out;
}

const labelFor = (L: number) => (d: number) => (d === L + 1 ? '×' : LETTER(d));

function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<Letters>) {
  const N = p.size, L = p.letters, B = L + 1;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 4;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / (N + 1.5));
  const edge = cell * 0.75;
  const W = N * cell + edge * 2 + pad * 2;
  const ox = pad + edge, oy = pad + edge;
  const at = (i: number) => ({ x: ox + (i % N) * cell, y: oy + Math.floor(i / N) * cell });
  const given = (i: number) => p.givens[i] > 0;
  const label = labelFor(L);

  const write = (d: number) => {
    if (sel === null || given(sel) || readOnly) return;
    // Blanks repeat along a line, so only letters tidy the notes of their peers.
    const r = writeDigit(st, sel, d, notes, d === B ? [] : peersOf(N, sel), opts.tidy);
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
    digit: (d) => { if (d <= B) write(d); },
    erase,
    notes: () => setNotes((x) => !x),
  });

  const counts = new Array(B + 1).fill(0);
  for (const x of st.v) if (x) counts[x]++;
  const done = new Set<number>();
  for (let d = 1; d <= L; d++) if (counts[d] >= N) done.add(d);
  if (counts[B] >= N * (N - L)) done.add(B);

  const cells = [];
  for (let i = 0; i < N * N; i++) {
    const { x, y } = at(i);
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const inLine = !readOnly && sel !== null && (Math.floor(sel / N) === Math.floor(i / N) || sel % N === i % N);
    const wrong = marks.wrong.has(i);
    // Each letter has its own colour, on a pale wash of the same hue.
    const lettered = v > 0 && v !== B;
    let fill = lettered ? `var(--lt-bg${v})` : 'var(--lt-cell)';
    if (inLine && !lettered) fill = 'color-mix(in srgb, var(--accent) 7%, var(--lt-cell))';
    if (isSel && !lettered) fill = 'var(--accent-tint)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--lt-cell))';
    const ink = wrong ? 'var(--error)' : lettered ? `var(--lt-${v})` : 'var(--ink)';
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill={fill}
          stroke={isSel ? 'var(--ink)' : 'transparent'} strokeWidth={2.2} />
        {v === B ? (
          <path d={`M${x + cell * 0.36} ${y + cell / 2}h${cell * 0.28}`} stroke={wrong ? 'var(--error)' : 'var(--lt-blank)'} strokeWidth={2.6} strokeLinecap="round" />
        ) : v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5}
            fontWeight={given(i) ? 700 : 600} fill={ink} className={given(i) ? undefined : 'pen-in'}>{label(v)}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={B} color="var(--muted)" label={label} />
        )}
        {marks.hl.has(i) && <rect className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }

  // Clues around the edge fade once their line shows that letter first.
  const clues: ReactElement[] = [];
  const firstSeen = (cells: number[]) => {
    for (const k of cells) { if (st.v[k] === B) continue; return st.v[k]; }
    return 0;
  };
  for (let k = 0; k < N; k++) {
    const col = Array.from({ length: N }, (_, r) => r * N + k), row = Array.from({ length: N }, (_, c) => k * N + c);
    const items: [number, number[], number, number][] = [
      [p.top[k], col, ox + k * cell + cell / 2, pad + edge / 2],
      [p.bottom[k], col.slice().reverse(), ox + k * cell + cell / 2, oy + N * cell + edge / 2],
      [p.left[k], row, pad + edge / 2, oy + k * cell + cell / 2],
      [p.right[k], row.slice().reverse(), ox + N * cell + edge / 2, oy + k * cell + cell / 2],
    ];
    items.forEach(([clue, cells2, x, y], s) => {
      if (!clue) return;
      const seen = firstSeen(cells2), met = seen === clue, off = seen > 0 && !met;
      clues.push(<text key={`c${k}-${s}`} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.42} fontWeight={650}
        fill={met ? 'var(--lt-done)' : off ? 'var(--error)' : `var(--lt-${clue})`} style={{ transition: 'fill .25s' }}>{LETTER(clue)}</text>);
    });
  }

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} letters puzzle`}>
          <rect width={W} height={W} rx={cell * 0.3} fill="var(--lt-board)" />
          {cells}
          <g pointerEvents="none">{clues}</g>
        <GridSweeps color="var(--accent)" n={N} v={st.v} wrong={marks.wrong} at={at} cell={cell} solved={solved} free={B} /></svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: B }, (_, k) => k + 1)} label={label} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={done} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

function Rules() {
  const letter = (ch: string, s: number) => (ch >= 'A' && ch <= 'D' ? <text x={s / 2} y={s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.5} fontWeight={550} fill="var(--pen, var(--accent))">{ch}</text> : undefined);
  const { draw } = std({ extra: letter });
  return (
    <HowTo
      goal="Place each letter once in every row and column so every outside letter is the first one seen from that side."
      rules={[
        { show: <Scene draw={draw} cell={38} frames={['....', 'A...', 'A.x.', 'ACxB']} />, text: 'Each letter goes once in every row and column. The other cells stay blank.' },
        { show: <Scene draw={draw} cell={38} left={['B']} step={900} frames={[{ g: 'xBCA' }, { g: 'xBCA', m: 'a...' }, { g: 'xBCA', m: 'ag..' }]} />, text: 'A letter outside is the first letter you meet looking in from that side. Blanks don’t count.' },
      ]}
      controls={[['pick', 'Tap a cell, then a letter, or × for blank.'], DIGIT_CONTROLS[1]]}
      notes={['An outside letter turns green when it is the first one seen from its side, and red when another letter is seen first.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This letter-placing puzzle comes from Japanese puzzle magazines of the 1990s and later became a staple of the World Puzzle Championship, where it is often the warm-up round.</p>
      <p>It plays like a Latin square with holes. The holes are the trick: a clue says which letter is first, not where it is, so the blanks in front of it can slide.</p>
    </>
  );
}

function Art() {
  const s = 42, N = 4, ox = (366 - N * s) / 2, oy = 34;
  const grid = ['A', '', 'C', 'B', '', 'B', 'A', 'C', 'B', 'C', '', 'A', 'C', 'A', 'B', ''];
  const top = ['A', 'B', 'C', 'B'];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--letters-sky)" />
      {top.map((t, k) => <text key={`t${k}`} x={ox + k * s + s / 2} y={oy - 12} textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--letters-ink)" style={{ fontFamily: 'var(--font)' }}>{t}</text>)}
      {['A', '', 'B', 'C'].map((t, k) => t && <text key={`l${k}`} x={ox - 16} y={oy + k * s + s / 2 + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--letters-ink)" style={{ fontFamily: 'var(--font)' }}>{t}</text>)}
      {grid.map((g, i) => {
        const x = ox + (i % N) * s, y = oy + Math.floor(i / N) * s;
        return (
          <g key={i}>
            <rect x={x + 2} y={y + 2} width={s - 4} height={s - 4} rx="9" fill="var(--letters-tile)" />
            {g ? <text x={x + s / 2} y={y + s / 2 + 7} textAnchor="middle" fontSize="20" fontWeight="600" fill="var(--ink)" style={{ fontFamily: 'var(--font)' }}>{g}</text>
              : <path d={`M${x + 17} ${y + 17}l8 8m0-8l-8 8`} stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" />}
          </g>
        );
      })}
    </svg>
  );
}

export const letters: PuzzleDef<LettersData, Letters> = {
  id: 'letters',
  name: 'Letters',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size} · A–${String.fromCharCode(64 + p.letters)}`,
  empty: (p) => ({ v: Uint8Array.from(p.givens), notes: new Uint16Array(p.size * p.size) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.givens[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  applyHint: (p, st, d) => {
    const next: St = cloneSt(st);
    for (const s of d.set) {
      next.v[s.i] = s.v;
      next.notes![s.i] = 0;
      if (s.v <= p.letters) for (const k of peersOf(p.size, s.i)) next.notes![k] &= ~(1 << s.v);
    }
    return next;
  },
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  options: [
    { key: 'tidy', label: 'Tidy notes', sub: 'Writing a letter removes it from the notes in its row and column.', def: true },
  ],
  theme: { accent: 'var(--letters)', tint: 'var(--letters-tint)', ink: 'var(--letters-ink)', sky: 'var(--letters-sky)', fade: 'var(--letters-fade)' },
  kicker: 'Japan · 1990s',
  intro: 'Place each letter once in every row and column, leaving the rest blank. The letters around the edge say which comes first.',
};
