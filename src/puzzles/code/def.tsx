import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { Num } from '../frame';
import { BoardProps, cloneSt, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo } from '../../app/HowTo';
import { Code, CodeData, deductions, IN, isSolved, load, OUT, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<CodeData>('code', () => import('../../packs/code.json'));

/** A number on a key, plain, crossed out or circled. */
function Key({ x, y, s, n, mark = 0, wrong }: { x: number; y: number; s: number; n: number; mark?: number; wrong?: boolean }) {
  const r = s * 0.42;
  return (
    <g pointerEvents="none">
      <rect x={x - r} y={y - r + s * 0.05} width={2 * r} height={2 * r} rx={s * 0.17} fill="var(--cd-key-lo)" opacity={mark === OUT ? 0.4 : 1} />
      <rect x={x - r} y={y - r} width={2 * r} height={2 * r} rx={s * 0.17} fill={wrong ? 'var(--error)' : mark === IN ? 'var(--cd-in)' : 'var(--cd-key)'} opacity={mark === OUT ? 0.45 : 1} style={{ transition: 'opacity 200ms ease, fill 200ms ease' }} />
      <g opacity={mark === OUT ? 0.42 : 1} style={{ transition: 'opacity 200ms ease' }}><Num x={x} y={y} size={s * 0.48} fill={wrong ? '#fff' : 'var(--cd-ink)'}>{n}</Num></g>
      {mark === IN && <rect className="note-in" x={x - r} y={y - r} width={2 * r} height={2 * r} rx={s * 0.17} fill="none" stroke="var(--cd-in-edge)" strokeWidth={2.4} />}
      {mark === OUT && <path className="note-in" d={`M${x - r * 0.6} ${y + r * 0.6}L${x + r * 0.6} ${y - r * 0.6}`} stroke="var(--cd-out)" strokeWidth={2.6} strokeLinecap="round" />}
    </g>
  );
}
/** A guess's score: filled dots first, then rings, in up to two rows. */
function Score({ x, y, s, hit, near }: { x: number; y: number; s: number; hit: number; near: number }) {
  const n = hit + near, r = s * 0.115, step = s * 0.33;
  if (!n) return <path d={`M${x} ${y}h${s * 0.3}`} stroke="var(--cd-none)" strokeWidth={2.4} strokeLinecap="round" />;
  return <>{Array.from({ length: n }, (_, k) => <circle key={k} cx={x + r + k * step} cy={y} r={r} fill={k < hit ? 'var(--cd-dot)' : 'none'} stroke="var(--cd-dot)" strokeWidth={s * 0.05} />)}</>;
}

function Board({ p, st, commit, marks, width, readOnly, solved, opts }: BoardProps<Code>) {
  const L = p.len, [sel, setSel] = useState<number | null>(null), [notes, setNotes] = useState(false);
  const pad = 14, tail = 0.35 * L + 0.35;
  const s = Math.min(54 * useBig(), (width - 2 * pad) / (L + tail)), W = (L + tail) * s + 2 * pad;
  const rows = p.guesses.length, gap = s * 0.14, top = pad, codeY = top + rows * (s + gap) + s * 0.42, H = codeY + s * 1.32 + pad;
  const markOf = (d: number) => (st.v[L + d - 1] || (Array.from(st.v).slice(0, L).includes(d) ? IN : 0));

  const write = (d: number) => {
    if (sel === null || readOnly || d > p.top) return;
    const r = writeDigit(st, sel, d, notes, notes ? [] : Array.from({ length: L }, (_, i) => i).filter((i) => i !== sel), opts.tidy);
    if (!r) return;
    // A number appears once in the code: writing it again moves it.
    if (!notes && r.next.v[sel] === d) for (let i = 0; i < L; i++) if (i !== sel && r.next.v[i] === d) r.next.v[i] = 0;
    commit(r.next, r.how);
  };
  const erase = () => { if (sel === null || readOnly) return; const n = eraseCell(st, sel); if (n) commit(n, 'soft'); };
  const mark = (d: number) => {
    const next = cloneSt(st), k = L + d - 1;
    next.v[k] = next.v[k] === 0 ? OUT : next.v[k] === OUT ? IN : 0;
    commit(next, 'soft');
  };
  useDigitKeys(!readOnly, { move: (dr, dc) => setSel((x) => (x === null ? 0 : Math.min(L - 1, Math.max(0, x + (dc || dr))))), digit: write, erase, notes: () => setNotes((x) => !x) });

  const cx = (i: number) => pad + (i + 0.5) * s;
  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Code of ${L} numbers with ${rows} guesses`} style={{ borderRadius: 16 }}>
          <rect width={W} height={H} rx={16} fill="var(--cd-safe)" />
          {p.guesses.map(({ g, hit, near }, r) => {
            const y = top + r * (s + gap) + s / 2;
            return (
              <g key={r}>
                <rect x={pad - 6} y={y - s * 0.53} width={W - 2 * pad + 12} height={s * 1.06} rx={s * 0.22} fill="var(--cd-row)" />
                {g.map((d, i) => (
                  <g key={i} role="button" aria-label={`Mark ${d}`} style={{ cursor: readOnly ? 'default' : 'pointer' }} onClick={readOnly ? undefined : () => mark(d)}>
                    <rect x={cx(i) - s / 2} y={y - s / 2} width={s} height={s} fill="transparent" />
                    <Key x={cx(i)} y={y} s={s} n={d} mark={markOf(d)} wrong={marks.wrong.has(L + d - 1)} />
                  </g>
                ))}
                <Score x={pad + (L + 0.24) * s} y={y} s={s} hit={hit} near={near} />
              </g>
            );
          })}
          <rect x={pad - 6} y={codeY - s * 0.14} width={W - 2 * pad + 12} height={s * 1.28} rx={s * 0.24} fill="var(--cd-door)" />
          {Array.from({ length: L }, (_, i) => {
            const v = st.v[i], x = cx(i), y = codeY + s / 2, on = sel === i && !readOnly, r = s * 0.42;
            return (
              <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }} role="button" aria-label={`Place ${i + 1}${v ? `, ${v}` : ''}`}>
                <rect x={x - s / 2} y={y - s / 2} width={s} height={s} fill="transparent" />
                <rect x={x - r} y={y - r} width={2 * r} height={2 * r} rx={s * 0.17} fill={marks.wrong.has(i) ? 'var(--error)' : on ? 'var(--cd-sel)' : 'var(--cd-slot)'} stroke={on ? 'var(--cd-ring)' : 'var(--cd-slot-edge)'} strokeWidth={on ? 2.6 : 1.5} />
                {v ? <g key={v} className="ink-drop"><Num x={x} y={y} size={s * 0.56} fill={marks.wrong.has(i) ? '#fff' : 'var(--cd-pen)'} weight={700}>{v}</Num></g>
                  : <NoteMarks x={x - r} y={y - r} size={2 * r} mask={st.notes?.[i] ?? 0} max={9} color="var(--cd-note)" />}
                {marks.hl.has(i) && <rect className="hl" x={x - r - 2} y={y - r - 2} width={2 * r + 4} height={2 * r + 4} rx={s * 0.2} fill="none" stroke="var(--cd-ring)" strokeWidth={3.4} />}
              </g>
            );
          })}
          {/* The bolt slides back when the code is right. */}
          <g transform={`translate(${pad + (L + 0.2) * s} ${codeY + s / 2})`}>
            <circle cx={tail * s * 0.36} r={s * 0.36} fill="var(--cd-dial)" stroke="var(--cd-dial-edge)" strokeWidth={2} />
            <g className={solved ? 'cd-open' : undefined} style={{ transformOrigin: `${tail * s * 0.36}px 0px` }}>
              {[0, 60, 120].map((a) => <line key={a} x1={tail * s * 0.36 - s * 0.25} x2={tail * s * 0.36 + s * 0.25} stroke="var(--cd-dial-edge)" strokeWidth={s * 0.07} strokeLinecap="round" transform={`rotate(${a} ${tail * s * 0.36} 0)`} />)}
              <circle cx={tail * s * 0.36} r={s * 0.1} fill="var(--cd-ring)" />
            </g>
          </g>
        </svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: p.top }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes} onNotes={() => setNotes((x) => !x)}
          done={new Set(Array.from({ length: p.top }, (_, k) => k + 1).filter((d) => st.v[L + d - 1] === OUT))} disabled={sel === null} />
      )}
    </>
  );
}

function Rules() {
  const Row = ({ g, hit, near, code }: { g: number[]; hit: number; near: number; code?: number[] }) => {
    const s = 38, w = g.length * s + 90, h = s + 8 + (code ? s + 10 : 0);
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="ht-scene" aria-hidden="true">
        <rect width={w} height={h} rx={12} fill="var(--cd-safe)" />
        {code && <><rect x={4} y={4} width={w - 8} height={s + 2} rx={9} fill="var(--cd-door)" />{code.map((n, i) => <Num key={i} x={8 + (i + 0.5) * s} y={5 + s / 2} size={s * 0.52} fill="var(--cd-ring)" weight={700}>{n}</Num>)}<Num x={g.length * s + 46} y={5 + s / 2} size={14} fill="var(--cd-ring)" weight={500}>the code</Num></>}
        <g transform={`translate(0 ${code ? s + 10 : 0})`}>
          {g.map((n, i) => <Key key={i} x={8 + (i + 0.5) * s} y={4 + s / 2} s={s} n={n} />)}
          <Score x={g.length * s + 18} y={4 + s / 2} s={s} hit={hit} near={near} />
        </g>
      </svg>
    );
  };
  return (
    <HowTo
      goal="Work out the hidden code from the guesses already made."
      rules={[
        { show: <Row g={[4, 2, 6]} hit={1} near={0} code={[1, 2, 3]} />, text: 'A filled dot means one number is right and in the right place. Here it is the 2.' },
        { show: <Row g={[3, 5, 1]} hit={0} near={2} code={[1, 2, 3]} />, text: 'A ring means one number is in the code, but in another place. Here they are the 3 and the 1.' },
        { show: <Row g={[4, 5, 6]} hit={0} near={0} code={[1, 2, 3]} />, text: 'A dash means none of the numbers are in the code.' },
        { text: 'Every number in the code is different. The dots don’t say which numbers earned them.' },
      ]}
      controls={[['pick', 'Tap a place in the code, then a number'], ['tap', 'Tap a number in a guess to cross it out, then to circle it'], ['notes', 'Notes: pencil in what a place could be.']]}
    />
  );
}

function About() {
  return (
    <>
      <p>This is the old pencil-and-paper game Bulls and Cows, turned into a puzzle: the guesses are made for you, and there is just enough in them to find the code.</p>
      <p>Compare two guesses that share numbers. What changed between their scores tells you about the numbers they don’t share.</p>
    </>
  );
}

export const code: PuzzleDef<CodeData, Code> = {
  id: 'code',
  name: 'Code',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.len} of ${p.top}`,
  empty: (p) => ({ v: new Uint8Array(p.len + p.top), notes: new Uint16Array(p.len + p.top) }),
  wrong: (p, st, sol) => {
    const w: number[] = [], secret = Array.from(sol).slice(0, p.len);
    st.v.forEach((x, i) => { if (x && (i < p.len ? x !== sol[i] : secret.includes(i - p.len + 1) !== (x === IN))) w.push(i); });
    return w;
  },
  solved: (p, st) => isSolved(p, st.v),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol), notes: new Uint16Array(sol.length) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  options: [{ key: 'tidy', label: 'Tidy notes', sub: 'Writing a number clears it from the notes', def: true }],
  theme: { accent: 'var(--code)', tint: 'var(--code-tint)', ink: 'var(--code-ink)', sky: 'var(--code-sky)', fade: 'var(--code-fade)' },
  kicker: 'Crack the safe',
  intro: 'Somebody has already tried a few codes on this safe, and every try was scored. Read the scores and open it on your first go.',
};
