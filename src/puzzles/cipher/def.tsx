import { useState } from 'react';
import { NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { Num } from '../frame';
import { BoardProps, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Pair } from '../../app/HowTo';
import { Cipher, CipherData, deductions, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<CipherData>('cipher', () => import('../../packs/cipher.json'));

/** One letter of the sum: the letter alone, or its digit with the letter small above. */
function Tile({ x, y, s, letter, v, given, tone, wrong }: { x: number; y: number; s: number; letter: string; v: number; given?: boolean; tone: 'plain' | 'same' | 'sel'; wrong?: boolean }) {
  const g = s * 0.05;
  return (
    <g pointerEvents="none">
      <rect x={x + g} y={y + g + s * 0.04} width={s - 2 * g} height={s * 1.12 - 2 * g} rx={s * 0.15} fill="var(--ci-tile-lo)" />
      <rect x={x + g} y={y + g} width={s - 2 * g} height={s * 1.12 - 2 * g} rx={s * 0.15} fill={wrong ? 'var(--ci-wrong)' : tone === 'plain' ? 'var(--ci-tile)' : 'var(--ci-same)'} stroke={tone === 'sel' ? 'var(--accent)' : 'none'} strokeWidth={2.4} style={{ transition: 'fill 160ms ease' }} />
      {v ? (
        <>
          <Num x={x + s * 0.24} y={y + s * 0.25} size={s * 0.23} fill="var(--ci-small)" weight={600}>{letter}</Num>
          <g key={v} className={given ? undefined : 'ink-drop'}><Num x={x + s * 0.53} y={y + s * 0.62} size={s * 0.62} fill={wrong ? 'var(--error)' : given ? 'var(--ci-ink)' : 'var(--ci-pen)'} weight={given ? 700 : 600}>{v - 1}</Num></g>
        </>
      ) : <Num x={x + s / 2} y={y + s * 0.56} size={s * 0.52} fill="var(--ci-letter)" weight={650}>{letter}</Num>}
    </g>
  );
}

function Board({ p, st, commit, marks, width, readOnly, opts }: BoardProps<Cipher>) {
  const [sel, setSel] = useState<number | null>(null), [notes, setNotes] = useState(false);
  const n = p.letters.length, big = useBig(), pad = 14, wide = Math.max(p.sum.length, ...p.adds.map((w) => w.length)) + 0.8;
  const s = Math.min(58 * big, (width - 2 * pad) / wide), W = Math.max(wide * s + 2 * pad, Math.min(width, 330)), rh = s * 1.2;
  const sumY = pad + p.adds.length * rh + s * 0.22, keyTop = sumY + rh + s * 0.3;
  // The key under the sum: every letter with its digit or its notes.
  const cols = Math.ceil(n / 2), kw = (W - 2 * pad) / cols, kh = Math.min(kw * 0.86, 56 * big), H = readOnly ? sumY + rh + pad - 4 : keyTop + 2 * kh + pad;
  const given = (i: number) => p.givens[i] > 0;
  const write = (d: number) => {
    if (sel === null || given(sel) || readOnly) return;
    const r = writeDigit(st, sel, d, notes, Array.from({ length: n }, (_, i) => i).filter((i) => i !== sel), opts.tidy);
    if (r) commit(r.next, r.how);
  };
  const erase = () => { if (sel === null || given(sel) || readOnly) return; const x = eraseCell(st, sel); if (x) commit(x, 'soft'); };
  useDigitKeys(!readOnly, { move: (dr, dc) => setSel((x) => (x === null ? 0 : (x + (dc || dr * cols) + n) % n)), digit: (d) => write(d + 1), zero: () => write(1), erase, notes: () => setNotes((x) => !x) });

  const words = [...p.adds, p.sum], right = W - pad;
  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${p.adds.join(' plus ')} equals ${p.sum}`} style={{ borderRadius: 14 }}>
          <rect width={W} height={H} rx={14} fill="var(--ci-paper)" />
          {Array.from({ length: Math.floor(H / 22) }, (_, k) => <line key={k} x1={0} x2={W} y1={(k + 1) * 22} y2={(k + 1) * 22} stroke="var(--ci-rule)" strokeWidth={1} />)}
          {words.map((w, r) => {
            const y = r < p.adds.length ? pad + r * rh : sumY;
            return [...w].map((ch, k) => {
              const i = p.letters.indexOf(ch), x = right - (w.length - k) * s;
              return (
                <g key={`${r}/${k}`} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
                  <rect x={x} y={y} width={s} height={rh} fill="transparent" />
                  <Tile x={x} y={y} s={s} letter={ch} v={st.v[i]} given={given(i)} wrong={marks.wrong.has(i)} tone={sel === i && !readOnly ? 'same' : 'plain'} />
                  {(marks.hl.has(i) || marks.focus.has(i)) && <rect className={marks.hl.has(i) ? 'hl' : undefined} pointerEvents="none" x={x + 3} y={y + 3} width={s - 6} height={s * 1.12 - 6} rx={s * 0.13} fill="none" stroke="var(--accent)" strokeWidth={marks.hl.has(i) ? 3 : 2} strokeOpacity={marks.hl.has(i) ? 1 : 0.6} strokeDasharray={marks.hl.has(i) ? undefined : '4 4'} />}
                </g>
              );
            });
          })}
          <Num x={right - wide * s + s * 0.3} y={pad + (p.adds.length - 0.5) * rh} size={s * 0.6} fill="var(--ci-ink)" weight={500}>+</Num>
          <line x1={right - wide * s + 2} x2={right} y1={sumY - s * 0.1} y2={sumY - s * 0.1} stroke="var(--ci-ink)" strokeWidth={2.6} strokeLinecap="round" />
          {!readOnly && p.letters.map((ch, i) => {
            const x = pad + (i % cols) * kw, y = keyTop + Math.floor(i / cols) * kh, v = st.v[i], on = sel === i, m = st.notes?.[i] ?? 0;
            return (
              <g key={ch} onPointerDown={() => setSel(i)} style={{ cursor: 'pointer' }} role="button" aria-label={v ? `${ch} is ${v - 1}` : `Letter ${ch}`}>
                <rect x={x + 2} y={y + 2} width={kw - 4} height={kh - 4} rx={9} fill={on ? 'var(--ci-same)' : 'var(--ci-key)'} stroke={on ? 'var(--accent)' : 'var(--ci-key-edge)'} strokeWidth={on ? 2.4 : 1} />
                <Num x={x + kw * 0.5} y={y + kh * (v || !m ? 0.29 : 0.24)} size={kh * 0.3} fill="var(--ci-small)" weight={650}>{ch}</Num>
                {v ? <Num x={x + kw * 0.5} y={y + kh * 0.65} size={kh * 0.42} fill={given(i) ? 'var(--ci-ink)' : 'var(--ci-pen)'} weight={700}>{v - 1}</Num>
                  : Array.from({ length: 10 }, (_, d) => (m & (1 << (d + 1)) ? <Num key={d} className="note-in" x={x + kw * (0.18 + (d % 5) * 0.16)} y={y + kh * (0.55 + Math.floor(d / 5) * 0.25)} size={Math.min(kh * 0.22, kw * 0.17)} fill="var(--ci-note)" weight={550}>{d}</Num> : null))}
              </g>
            );
          })}
        </svg>
      </div>
      {!readOnly && (
        <NumPad cols={5} digits={[2, 3, 4, 5, 6, 7, 8, 9, 10, 1]} label={(d) => String(d - 1)} onDigit={write} onErase={erase} notes={notes} onNotes={() => setNotes((x) => !x)}
          done={new Set(Array.from(st.v).filter((x) => x))} disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

function Rules() {
  const S = ({ rows, v }: { rows: string[]; v: Record<string, number> }) => {
    const s = 34, n = Math.max(...rows.map((r) => r.length)) + 0.8, W = n * s + 12, h = s * 1.2, H = rows.length * h + 20;
    return (
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="ht-scene" aria-hidden="true">
        <rect width={W} height={H} rx={10} fill="var(--ci-paper)" />
        {rows.map((w, r) => [...w].map((ch, k) => <Tile key={`${r}${k}`} x={W - 6 - (w.length - k) * s} y={5 + r * h + (r === rows.length - 1 ? 8 : 0)} s={s} letter={ch} v={v[ch] === undefined ? 0 : v[ch] + 1} tone="plain" />))}
        <Num x={6 + s * 0.3} y={5 + (rows.length - 1.5) * h} size={s * 0.6} fill="var(--ci-ink)" weight={500}>+</Num>
        <line x1={8} x2={W - 6} y1={(rows.length - 1) * h + 7} y2={(rows.length - 1) * h + 7} stroke="var(--ci-ink)" strokeWidth={2.2} strokeLinecap="round" />
      </svg>
    );
  };
  return (
    <HowTo
      goal="Find the digit behind every letter so that the sum is right."
      rules={[
        { show: <Pair good={<S rows={['AB', 'AB', 'CD']} v={{ A: 1, B: 6, C: 3, D: 2 }} />} bad={<S rows={['AB', 'AB', 'CD']} v={{ A: 2, B: 6, C: 3, D: 2 }} />} goodLabel="16 + 16 = 32" badLabel="Doesn’t add up" />, text: 'Each letter stands for one digit, 0 to 9, the same wherever it appears. The sum has to work.' },
        { text: 'Different letters are always different digits.' },
        { text: 'No number starts with 0. The letters don’t spell anything; they are only labels.' },
      ]}
      controls={[['pick', 'Tap a letter, then a digit. The same digit again clears it.'], ['notes', 'Notes: pencil in what a letter could be.']]}
      notes={['Black digits are given to you.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Sums in disguise were printed in an American magazine as early as 1864. Henry Dudeney’s SEND + MORE = MONEY of 1924 is still the best known.</p>
      <p>Start on the left. When the answer has one digit more than the numbers above it, two numbers can only carry a 1 into it.</p>
    </>
  );
}

export const cipher: PuzzleDef<CipherData, Cipher> = {
  id: 'cipher',
  name: 'Cipher',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.letters.length} letters`,
  empty: (p) => ({ v: p.givens.slice() as Uint8Array<ArrayBuffer>, notes: new Uint16Array(p.letters.length) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => sol.every((x, i) => st.v[i] === x),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol), notes: new Uint16Array(sol.length) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  options: [{ key: 'tidy', label: 'Tidy notes', sub: 'Writing a digit clears it from the other letters’ notes', def: true }],
  theme: { accent: 'var(--cipher)', tint: 'var(--cipher-tint)', ink: 'var(--cipher-ink)', sky: 'var(--cipher-sky)', fade: 'var(--cipher-fade)' },
  kicker: 'United States · 1864',
  intro: 'A plain sum, except that every digit is hiding behind a letter. Unmask them all.',
};
