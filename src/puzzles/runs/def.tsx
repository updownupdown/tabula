import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { GridSweeps } from '../fx';
import { HintRing } from '../theme';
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

/** How far up the scale digit d of N sits, over the seven sunset stops. */
const step = (d: number, N: number) => (N > 1 ? ((d - 1) / (N - 1)) * 6 : 0);
/** The digit's own shade, from pale gold at 1 to plum at the biggest. */
function shade(d: number, N: number) {
  const t = step(d, N), i = Math.min(5, Math.floor(t)), k = t - i;
  return k < 0.01 ? `var(--rn-${i + 1})` : `color-mix(in srgb, var(--rn-${i + 2}) ${Math.round(k * 100)}%, var(--rn-${i + 1}))`;
}
const inkOn = (d: number, N: number) => (step(d, N) > 3.4 ? 'var(--rn-on)' : 'var(--rn-ink)');

function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<Runs>) {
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

  const cells = [];
  for (let i = 0; i < N * N; i++) {
    const { x, y } = at(i);
    const r = cell * 0.16;
    if (p.black[i]) {
      // Black cells melt into the board; a clue in one is outlined.
      if (p.givens[i] > 0) cells.push(
        <g key={i}>
          <rect x={x + cell * 0.1} y={y + cell * 0.1} width={cell * 0.8} height={cell * 0.8} rx={r} fill="none" stroke="var(--rn-clue-rim)" strokeWidth={1.8} />
          <text x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5} fontWeight={700} fill="var(--rn-clue)" className="num">{p.givens[i]}</text>
        </g>,
      );
      continue;
    }
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const wrong = marks.wrong.has(i);
    const fill = wrong ? 'var(--error)' : v ? shade(v, N) : isSel ? 'var(--rn-sel)' : 'var(--rn-tile)';
    const ink = wrong ? '#fff' : inkOn(v, N);
    const given = p.givens[i] > 0;
    cells.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} fill="transparent" />
        <rect x={x + 1.6} y={y + 1.6} width={cell - 3.2} height={cell - 3.2} rx={r} fill={fill} style={{ transition: 'fill .25s' }} />
        {v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.55}
            fontWeight={given ? 750 : 550} fill={ink} className={given ? 'num' : 'num pen-in'}>{v}</text>
        ) : (
          <NoteMarks x={x} y={y} size={cell} mask={st.notes?.[i] ?? 0} max={N} color="var(--rn-note)" />
        )}
        {given && <rect x={x + cell * 0.36} y={y + cell * 0.8} width={cell * 0.28} height={Math.max(2, cell * 0.048)} rx={1.2} fill={ink} opacity={0.75} />}
        {isSel && <rect x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={r} fill="none" stroke="var(--rn-ring)" strokeWidth={2.8} />}
        {marks.hl.has(i) && <HintRing x={x} y={y} s={cell} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={r} fill="none" stroke="var(--rn-ring)" strokeOpacity={0.8} strokeWidth={2} strokeDasharray="4 4" />}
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
        <GridSweeps color="var(--rn-ring)" n={N} v={st.v} wrong={marks.wrong} at={at} cell={cell} solved={solved} skip={(i) => p.black[i] === 1}
          units={Object.fromEntries(p.runs.map((r, k) => [`u${k}`, r]))} ok={(u, cs) => u[0] !== 'u' || finished(cs, st.v)} /></svg>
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
  const base = std({ shade: 'var(--rn-board)' });
  const draw = (ch: string, s: number) => {
    const d = ch >= 'a' && ch <= 'i' ? ch.charCodeAt(0) - 96 : ch >= '1' && ch <= '9' ? +ch : 0;
    if (d) return <text x={s / 2} y={s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.52} fontWeight={600} fill={inkOn(d, 7)} className="num">{d}</text>;
    if (ch >= 'A' && ch <= 'I') return <text x={s / 2} y={s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.5} fontWeight={600} fill="var(--rn-clue)" className="num">{ch.charCodeAt(0) - 64}</text>;
    return base.draw(ch, s);
  };
  const fill = (ch: string) => (ch === '#' || (ch >= 'A' && ch <= 'I') ? 'var(--rn-board)' : ch >= 'a' && ch <= 'i' ? shade(ch.charCodeAt(0) - 96, 7) : 'var(--rn-tile)');
  return (
    <HowTo
      goal="Fill the tiles so every stretch is a run of digits that follow on, with no digit repeated in a row or column."
      rules={[
        {
          show: <Scene draw={draw} fill={fill} cell={40} frames={['#...#', '#d..#', '#db.#', { g: '#dbc#', m: '.ggg.' }]} />,
          text: 'Each stretch of tiles between gaps holds digits that follow on, in any order: 4, 2 and 3 make a run of 2 to 4.',
        },
        {
          show: <Scene draw={draw} fill={fill} cell={36} frames={['ab#c/c.ba/.#../d..#', 'ab#c/cdba/.#../d..#', 'ab#c/cdba/b#ad/dac#']} />,
          text: 'No digit repeats in a row or column. On a 4×4 board the digits are 1 to 4, and not every digit has to appear.',
        },
        {
          show: <Scene draw={draw} fill={fill} cell={40} frames={['E...', { g: 'E...', m: '.aaa' }, 'Ebcd', { g: 'Ebcd', m: '.ggg' }]} />,
          text: 'An outlined digit in a gap is a clue. It counts as used in its row and column, so this stretch can’t hold a 5.',
        },
      ]}
      controls={DIGIT_CONTROLS}
      notes={['Each digit has its own colour, from pale gold for 1 to plum for the biggest, so a finished stretch reads as neighbouring shades.', 'Digits with a line under them are fixed. Gaps stay empty.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Runs mixes the no-repeat rule of Number Place with a new one: unbroken stretches of cells must hold consecutive digits. The genre appeared in European puzzle magazines in the 2000s and became a newspaper favourite.</p>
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
  intro: 'Fill the tiles so no digit repeats in a line. Every unbroken stretch of tiles holds digits that follow on, in any order.',
};
