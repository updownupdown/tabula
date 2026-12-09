import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, std } from '../../app/HowTo';
import { deductions, load, Runs, RunsData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<RunsData>('runs', () => import('../../packs/runs.json'));

/** A run is finished when every cell is filled with digits that follow on. */
function finished(run: number[], v: ArrayLike<number>) {
  if (run.length < 2) return false;
  const ds = run.map((k) => v[k]);
  if (ds.some((d) => !d)) return false;
  return new Set(ds).size === ds.length && Math.max(...ds) - Math.min(...ds) === run.length - 1;
}

function Board({ p, st, commit, marks, width, readOnly, opts }: BoardProps<Runs>) {
  const N = p.size;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 6;
  const cell = Math.min(56 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const at = (i: number) => ({ x: pad + (i % N) * cell, y: pad + Math.floor(i / N) * cell });
  const fixed = (i: number) => p.black[i] === 1 || p.givens[i] > 0;

  const write = (d: number) => {
    if (sel === null || fixed(sel) || readOnly) return;
    const r = writeDigit(st, sel, d, notes, p.peers[sel], opts.tidy);
    if (r) commit(r.next, r.how);
  };
  const erase = () => {
    if (sel === null || fixed(sel) || readOnly) return;
    const next = eraseCell(st, sel);
    if (next) commit(next, 'soft');
  };
  useDigitKeys(!readOnly, {
    move: (dr, dc) => setSel((s) => {
      if (s === null) return p.black.indexOf(0);
      const r = Math.min(N - 1, Math.max(0, Math.floor(s / N) + dr)), c = Math.min(N - 1, Math.max(0, (s % N) + dc));
      return r * N + c;
    }),
    digit: (d) => { if (d <= N) write(d); },
    erase,
    notes: () => setNotes((x) => !x),
  });

  const done = new Set<number>();
  for (const run of p.runs) if (finished(run, st.v)) for (const k of run) done.add(k);

  const cells = [];
  for (let i = 0; i < N * N; i++) {
    const { x, y } = at(i);
    const r = cell * 0.22;
    if (p.black[i]) {
      cells.push(
        <g key={i}>
          <rect x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={r} fill="var(--rn-black)" />
          {p.givens[i] > 0 && <text x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5} fontWeight={600} fill="var(--rn-clue)" className="num">{p.givens[i]}</text>}
        </g>,
      );
      continue;
    }
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const wrong = marks.wrong.has(i);
    const fill = wrong ? 'color-mix(in srgb, var(--error) 14%, var(--rn-tile))' : done.has(i) ? 'var(--rn-done)' : 'var(--rn-tile)';
    const given = p.givens[i] > 0;
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={r} fill={fill} style={{ transition: 'fill .25s' }} />
        {isSel && <rect x={x + 3.25} y={y + 3.25} width={cell - 6.5} height={cell - 6.5} rx={r * 0.9} fill="none" stroke="var(--rn-pen)" strokeWidth={2.5} />}
        {v ? (
          <text x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.52}
            fontWeight={given ? 700 : 500} fill={wrong ? 'var(--error)' : given ? 'var(--rn-given)' : 'var(--rn-pen)'} className="num">{v}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--rn-note)" />
        )}
        {marks.hl.has(i) && <rect className="hl" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={r * 0.9} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={r * 0.9} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }

  const full = new Set<number>();

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} runs puzzle`}>
          <rect width={W} height={W} rx={14} fill="var(--rn-board)" />
          {cells}
        </svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: N }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={full} disabled={sel === null || fixed(sel)} />
      )}
    </>
  );
}

/** Scenes: "#" black, "A"–"I" a black cell printed 1–9, "1"–"9" given, "a"–"i" written. */
function Rules() {
  const base = std({ shade: 'var(--rn-black)' });
  const draw = (ch: string, s: number) => {
    if (ch >= 'A' && ch <= 'I') return <text x={s / 2} y={s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.5} fontWeight={600} fill="var(--rn-clue)" className="num">{ch.charCodeAt(0) - 64}</text>;
    return base.draw(ch, s);
  };
  const fill = (ch: string) => (ch === '#' || (ch >= 'A' && ch <= 'I') ? 'var(--rn-black)' : 'var(--rn-tile)');
  return (
    <HowTo
      goal="Fill the white cells so every stretch is a run of digits that follow on, with no digit repeated in a row or column."
      rules={[
        {
          show: <Scene draw={draw} fill={fill} cell={40} frames={['#...#', '#d..#', '#db.#', { g: '#dbc#', m: '.ggg.' }]} />,
          text: 'Each stretch of white cells between black cells holds digits that follow on, in any order: 4, 2 and 3 make a run of 2 to 4.',
        },
        {
          show: <Scene draw={draw} fill={fill} cell={36} frames={['ab#c/c.ba/.#../d..#', 'ab#c/cdba/.#../d..#', 'ab#c/cdba/b#ad/dac#']} />,
          text: 'No digit repeats in a row or column. On a 4×4 board the digits are 1 to 4, and not every digit has to appear.',
        },
        {
          show: <Scene draw={draw} fill={fill} cell={40} frames={['E...', { g: 'E...', m: '.aaa' }, 'Ebcd', { g: 'Ebcd', m: '.ggg' }]} />,
          text: 'A digit in a black cell is a clue. It counts as used in its row and column, so this stretch can’t hold a 5.',
        },
      ]}
      controls={DIGIT_CONTROLS}
      notes={['A finished stretch turns sage. Black cells stay empty.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Runs mixes the no-repeat rule of Number Place with a new one: unbroken stretches of white cells must hold consecutive digits. The genre appeared in European puzzle magazines in the 2000s and became a newspaper favourite.</p>
      <p>Because a stretch can hold any run of the right length, the trick is working out which runs still fit. A stretch of 6 on a 7×7 board must hold 1 to 6 or 2 to 7, so 2 to 6 are sure to be in it.</p>
    </>
  );
}

export const runs: PuzzleDef<RunsData, Runs> = {
  id: 'runs',
  name: 'Runs',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => {
    const total = p.black.filter((b) => !b).length;
    return `${st.v.filter((x, i) => x > 0 && !p.black[i]).length} of ${total} cells filled`;
  },
  empty: (p) => ({ v: Uint8Array.from(p.givens, (g, i) => (p.black[i] ? 0 : g)), notes: new Uint16Array(p.size * p.size) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.black[i] && !p.givens[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (p, st, sol) => st.v.every((x, i) => p.black[i] || x === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  applyHint: (p, st, d) => {
    const next: St = cloneSt(st);
    for (const s of d.set) {
      next.v[s.i] = s.v;
      next.notes![s.i] = 0;
      for (const k of p.peers[s.i]) next.notes![k] &= ~(1 << s.v);
    }
    return next;
  },
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  options: [
    { key: 'tidy', label: 'Tidy notes', sub: 'Writing a digit removes it from the notes in its row and column.', def: true },
  ],
  theme: { accent: 'var(--runs)', tint: 'var(--runs-tint)', ink: 'var(--runs-ink)', sky: 'var(--runs-sky)', fade: 'var(--runs-fade)' },
  kicker: 'Europe · 2000s',
  intro: 'Fill the white cells so no digit repeats in a line. Every unbroken stretch of white cells holds digits that follow on, in any order.',
  howTo: 'Tap a cell, then a digit. Notes let you pencil in candidates.',
};
