import { useEffect, useState } from 'react';
import { HintRing, Num } from '../frame';
import { BoardProps, cloneSt, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene } from '../../app/HowTo';
import { deductions, load, Numfit, NumfitData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<NumfitData>('numfit', () => import('../../packs/numfit.json'));

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Numfit>) {
  const R = p.rows, C = p.cols, pad = 6;
  const cell = Math.min(52 * useBig(), (width - 2 * pad) / C), W = C * cell + 2 * pad, H = R * cell + 2 * pad;
  const [cur, setCur] = useState<{ slot: number; cell: number } | null>(null);
  const [no, setNo] = useState<{ w: string; t: number } | null>(null);
  useEffect(() => { if (!no) return; const t = setTimeout(() => setNo(null), 350); return () => clearTimeout(t); }, [no]);
  const given = (i: number) => p.givens[i] > 0;
  const read = (k: number) => p.slots[k].map((i) => st.v[i] || '.').join('');
  /** Which numbers are in the grid, and where. */
  const used = new Map<string, number>();
  p.slots.forEach((_, k) => { const w = read(k); if (!w.includes('.') && p.list.includes(w)) used.set(w, k); });

  const pick = (i: number) => {
    if (readOnly || p.block[i]) return;
    // A second tap on the same cell turns to the entry going the other way.
    setCur((c) => { const at = p.at[i]; return { cell: i, slot: c && c.cell === i && at.length > 1 ? at.find((k) => k !== c.slot)! : c && at.includes(c.slot) ? c.slot : at[0] }; });
  };
  /** Take an entry's number out, leaving digits that a finished crossing entry still needs. */
  const clear = (v: Uint8Array, k: number) => {
    for (const i of p.slots[k]) {
      if (given(i)) continue;
      const other = p.at[i].find((x) => x !== k);
      if (other === undefined || p.slots[other].some((j) => !v[j])) v[i] = 0;
    }
  };
  const put = (w: string) => {
    if (!cur) return;
    const cells = p.slots[cur.slot], next = cloneSt(st), was = used.get(w);
    if (was === cur.slot) { clear(next.v, cur.slot); return commit(next, 'soft'); }
    // A number is used once: writing it here takes it out of where it was.
    if (was !== undefined) clear(next.v, was);
    if (!cells.some((i) => !next.v[i])) clear(next.v, cur.slot);
    if (cells.some((i, k) => next.v[i] && next.v[i] !== +w[k])) return setNo({ w, t: Date.now() });
    cells.forEach((i, k) => { next.v[i] = +w[k]; });
    commit(next, 'place');
  };
  const erase = () => { if (!cur) return; const next = cloneSt(st); clear(next.v, cur.slot); commit(next, 'soft'); };
  useEffect(() => {
    if (readOnly) return;
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (e.key === 'Backspace' || e.key === 'Delete') erase();
      else if (d) {
        let r = cur ? Math.floor(cur.cell / C) : 0, c = cur ? cur.cell % C : -1;
        do { r += cur ? d[0] : 0; c += cur ? d[1] : 1; } while (r >= 0 && c >= 0 && r < R && c < C && p.block[r * C + c]);
        if (r < 0 || c < 0 || r >= R || c >= C) return;
        const i = r * C + c, want = d[1] ? 1 : C;
        setCur({ cell: i, slot: p.at[i].find((k) => p.slots[k][1] - p.slots[k][0] === want) ?? p.at[i][0] });
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const inSlot = new Set(cur && !readOnly ? p.slots[cur.slot] : []), len = cur ? p.slots[cur.slot].length : 0;
  const lengths = [...new Set(p.list.map((w) => w.length))].sort((a, b) => a - b);
  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${R} by ${C} number grid`} style={{ borderRadius: 12 }}>
          <rect width={W} height={H} rx={12} fill="var(--nf-frame)" />
          {st.v.length > 0 && Array.from(p.block, (b, i) => {
            const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell, v = st.v[i], wrong = marks.wrong.has(i);
            if (b) return null;
            return (
              <g key={i} onPointerDown={readOnly ? undefined : () => pick(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
                <rect x={x} y={y} width={cell} height={cell} fill="transparent" />
                <rect x={x + 1.2} y={y + 1.2} width={cell - 2.4} height={cell - 2.4} rx={cell * 0.1} fill={wrong ? 'var(--nf-wrong)' : inSlot.has(i) ? 'var(--nf-sel)' : given(i) ? 'var(--nf-given)' : 'var(--nf-cell)'} style={{ transition: 'fill 140ms ease' }} />
                <path d={`M${x + 1.2} ${y + cell / 2}h${cell - 2.4}`} stroke="var(--nf-fold)" strokeWidth={1} />
                {v > 0 && <g key={v} className={given(i) ? undefined : 'nf-flip'}><Num x={x + cell / 2} y={y + cell / 2} size={cell * 0.56} fill={wrong ? 'var(--error)' : given(i) ? 'var(--nf-ink)' : 'var(--nf-pen)'} weight={given(i) ? 700 : 600}>{v}</Num></g>}
                <HintRing marks={marks} i={i} x={x} y={y} s={cell} r={cell * 0.12} />
              </g>
            );
          })}
        </svg>
      </div>
      {!readOnly && (
        <div className="nf-list">
          {lengths.map((n) => (
            <div key={n} className={`nf-row${len === n ? ' on' : ''}`}>
              <span className="nf-len num">{n}</span>
              <div>
                {p.list.filter((w) => w.length === n).map((w) => (
                  <button key={w} className={`num${used.has(w) ? ' used' : ''}${no?.w === w ? ' no' : ''}`} disabled={len !== n} onClick={() => put(w)} aria-label={`${w}${used.has(w) ? ', in the grid' : ''}`}>{w}</button>
                ))}
              </div>
            </div>
          ))}
          <button className="nf-erase" disabled={!cur} onClick={erase}>Clear entry</button>
        </div>
      )}
    </>
  );
}

/** Scenes: "#" dark, "1"–"9" printed, "a"–"i" written. */
function Rules() {
  const S = ({ frames }: { frames: string[] }) => (
    <Scene bare bed="var(--nf-frame)" gap={0} cell={34} frames={frames.map((f) => f.replaceAll('.', '_'))}
      draw={(ch, s) => (ch === '#' ? null : (
        <>
          <rect x={1} y={1} width={s - 2} height={s - 2} rx={s * 0.1} fill="var(--nf-cell)" />
          {ch >= '1' && ch <= '9' && <Num x={s / 2} y={s / 2} size={s * 0.56} fill="var(--nf-ink)" weight={700}>{ch}</Num>}
          {ch >= 'a' && ch <= 'i' && <Num x={s / 2} y={s / 2} size={s * 0.56} fill="var(--nf-pen)" weight={600}>{ch.charCodeAt(0) - 96}</Num>}
        </>
      ))} />
  );
  return (
    <HowTo
      goal="Fit every number on the list into the grid."
      rules={[
        { show: <S frames={['....#/.#.#./.....', 'dbgc#/.#.#./.....', 'dbgc#/a#e#./.....', 'dbgc#/a#e#./fgacd']} />, text: 'Numbers read across and down, and each fills an entry of its own length exactly.' },
        { text: 'Where two numbers cross, they share the digit.' },
        { text: 'Every number on the list is used once.' },
      ]}
      controls={[['pick', 'Tap an entry, then a number from the list. The same number again takes it out.'], ['tap', 'Tap the same cell again to switch between across and down']]}
      notes={['A number that clashes with digits already there won’t go in.']}
    />
  );
}

function About() {
  return (
    <>
      <p>A fill-in is a crossword without clues. The number version has been a newsstand staple for decades, and is as much about spotting patterns as about logic.</p>
      <p>Start with the length that has the fewest numbers, and use the crossings: often just one number has the right digit in the right place.</p>
    </>
  );
}

export const numfit: PuzzleDef<NumfitData, Numfit> = {
  id: 'numfit',
  name: 'Number Fit',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  empty: (p) => ({ v: Uint8Array.from(p.givens) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => sol.every((x, i) => st.v[i] === x),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  creditMax: 9,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--numfit)', tint: 'var(--numfit-tint)', ink: 'var(--numfit-ink)', sky: 'var(--numfit-sky)', fade: 'var(--numfit-fade)' },
  kicker: 'Fill-in',
  intro: 'A crossword with numbers and no clues. The whole list fits into the grid in exactly one way.',
};
