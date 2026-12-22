import { useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, Pair, std, Walls } from '../../app/HowTo';
import { deductions, load, Regions, RegionsData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { outline } from '../shapes';
import { HintRing } from '../theme';

const pack = lazyPack<RegionsData>('regions', () => import('../../packs/regions.json'));

/** A writing digit clears itself from its region and from the eight cells around it. */
const peersOf = (p: Regions, i: number) => [...new Set([...p.cells[p.region[i]], ...p.touch[i]])].filter((j) => j !== i);

function Board({ p, st, commit, marks, width, readOnly, opts }: BoardProps<Regions>) {
  const R = p.rows, C = p.cols;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 6;
  const cell = Math.min(58 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const at = (i: number) => ({ x: pad + (i % C) * cell, y: pad + Math.floor(i / C) * cell });
  const given = (i: number) => p.givens[i] > 0;
  const sizeAt = (i: number) => p.cells[p.region[i]].length;

  const write = (d: number) => {
    if (sel === null || given(sel) || readOnly || d > sizeAt(sel)) return;
    const r = writeDigit(st, sel, d, notes, peersOf(p, sel), opts.tidy);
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
      const r = Math.min(R - 1, Math.max(0, Math.floor(s / C) + dr)), c = Math.min(C - 1, Math.max(0, (s % C) + dc));
      return r * C + c;
    }),
    digit: write,
    erase,
    notes: () => setNotes((x) => !x),
  });

  const selV = sel !== null ? st.v[sel] : 0;
  const selRegion = sel !== null && !readOnly ? p.region[sel] : -1;
  const near = new Set(sel !== null && !readOnly ? p.touch[sel] : []);
  const same = (a: number, b: number) => p.region[a] === p.region[b];
  const maxSize = Math.max(...p.cells.map((c) => c.length));

  const els: React.ReactNode[] = [];
  els.push(<rect key="bg" width={W} height={H} rx={cell * 0.2} fill="var(--rg-board)" />);
  // Clear breaks show at once: a digit touching itself (corners too), twice in a region, or bigger than its region.
  const clash = new Set<number>();
  for (let i = 0; i < R * C; i++) {
    const v = st.v[i];
    if (!v) continue;
    if (v > p.cells[p.region[i]].length) clash.add(i);
    for (const j of p.cells[p.region[i]]) if (j !== i && st.v[j] === v) clash.add(i);
    const r = Math.floor(i / C), c = i % C;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if ((dr || dc) && rr >= 0 && cc >= 0 && rr < R && cc < C && st.v[rr * C + cc] === v) clash.add(i);
    }
  }
  // Each region is one slab, paler once every cell in it is filled without a clash.
  p.cells.forEach((cs, k) => {
    const full = cs.every((i) => st.v[i] && !clash.has(i));
    els.push(<path key={`s${k}`} d={outline(cs, C, cell, pad, pad, 2, cell * 0.17)} fill={full ? 'var(--rg-full)' : k === selRegion ? 'var(--rg-on)' : 'var(--rg-slab)'} style={{ transition: 'fill 220ms ease' }} />);
  });
  let seams = '';
  for (let i = 0; i < R * C; i++) {
    const { x, y } = at(i), k = cell * 0.25;
    if ((i + 1) % C && same(i, i + 1)) seams += `M${x + cell} ${y + k}v${cell - 2 * k}`;
    if (i + C < R * C && same(i, i + C)) seams += `M${x + k} ${y + cell}h${cell - 2 * k}`;
  }
  els.push(<path key="seams" d={seams} stroke="var(--rg-seam)" strokeWidth={1.3} strokeLinecap="round" />);
  for (let i = 0; i < R * C; i++) {
    const { x, y } = at(i);
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const sameD = !readOnly && selV && v === selV;
    const wrong = marks.wrong.has(i) || clash.has(i);
    // Every digit has its own colour. A given is a solid tile of it with dark ink; yours are written in it.
    const col = `var(--rg-d${Math.min(v, 9)})`;
    const m = cell * 0.05, lift = isSel ? 0 : sameD ? 0.17 : near.has(i) ? 0.06 : 0;
    els.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} fill="transparent" />
        <rect x={x + m} y={y + m} width={cell - 2 * m} height={cell - 2 * m} rx={cell * 0.14} fill="var(--rg-near)" opacity={lift} style={{ transition: 'opacity 220ms ease' }} />
        {v && given(i) ? <rect x={x + cell * 0.16} y={y + cell * 0.16} width={cell * 0.68} height={cell * 0.68} rx={cell * 0.14} fill={col} /> : null}
        {isSel && <rect x={x + 4} y={y + 4} width={cell - 8} height={cell - 8} rx={cell * 0.14} fill="none" stroke="var(--rg-ring)" strokeWidth={2.8} />}
        {wrong && <circle cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.41} fill="none" stroke="var(--rg-clash)" strokeWidth={2.8} />}
        {v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + cell * 0.02} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.52}
            fontWeight={given(i) ? 750 : 600} fill={given(i) ? 'var(--rg-deep)' : col} className={given(i) ? 'num' : 'num rg-pop'}>{v}</text>
        ) : (
          <NoteMarks x={x + cell * 0.04} y={y + cell * 0.04} size={cell * 0.92} mask={st.notes?.[i] ?? 0} max={sizeAt(i)} color="var(--rg-note)" />
        )}
        {marks.hl.has(i) && <HintRing x={x} y={y} s={cell} inset={3.5} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 3.5} y={y + 3.5} width={cell - 7} height={cell - 7} rx={cell * 0.14} fill="none" stroke="var(--rg-ring)" strokeOpacity={0.75} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }

  const room = sel !== null ? sizeAt(sel) : maxSize;
  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--rg-board)' }}>
        <svg className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${R} by ${C} regions`}>{els}</svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: maxSize }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes}
          onNotes={() => setNotes((x) => !x)} done={new Set(Array.from({ length: maxSize }, (_, k) => k + 1).filter((d) => d > room))}
          disabled={sel === null || given(sel)} />
      )}
    </>
  );
}

function Rules() {
  const { draw } = std();
  return (
    <HowTo
      goal="Fill every region with 1 up to its size so the same digit never touches itself."
      rules={[
        { show: <Scene draw={draw} cell={38} over={(_, s) => <Walls map="aaabb" s={s} />} frames={['.3..2', 'a3..2', 'a3ba2']} />, text: 'Each slab is a region. A region of N cells holds 1 to N: a three-cell region holds 1, 2 and 3.' },
        { show: <Pair good={<Scene draw={draw} cell={34} frames={['b.b/.a./...']} />} bad={<Scene draw={draw} cell={34} frames={[{ g: 'b../.b./...', m: 'r../.r./...' }]} />} />, text: 'The same digit never touches itself, not even at a corner, and not across a region’s edge.' },
      ]}
      controls={DIGIT_CONTROLS}
      notes={['Digits on a coloured tile are fixed. A slab turns paler once it is full.', 'The digit pad greys out digits too big for the region you’ve picked.', 'A digit gets a red ring as soon as it touches its twin, repeats in its region or is too big for it.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Region-numbering puzzles come from Japan, first published in the early 2000s, and spread through puzzle magazines in Europe soon after. They go by several names, one of them trademarked.</p>
      <p>The no-touching rule makes it feel unlike other number puzzles: a digit reaches out into the eight cells around it, so a 1 in one region quietly shapes its neighbours.</p>
    </>
  );
}

function Art() {
  const s = 46, ox = 22, oy = 8;
  const region = [
    [0, 0, 1, 1, 2, 2, 3], [0, 4, 4, 1, 2, 3, 3], [0, 4, 5, 1, 2, 6, 3], [7, 4, 5, 5, 6, 6, 3], [7, 7, 5, 8, 8, 6, 9],
  ];
  const digits = [
    [1, 3, 1, 2, 1, 3, 1], [4, 2, 4, 3, 2, 5, 2], [2, 1, 3, 4, 4, 1, 4], [3, 4, 2, 1, 3, 2, 3], [1, 2, 4, 2, 1, 4, 1],
  ];
  const tints = [1, 2, 3, 4, 1, 2, 3, 2, 3, 4];
  const shown = new Set(['0,0', '0,3', '1,1', '1,5', '2,2', '2,6', '3,0', '3,4', '4,1', '4,5']);
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--regions-sky)" />
      <rect x={ox - 3} y={oy - 3} width={7 * s + 6} height={5 * s + 6} rx="16" fill="var(--rg-wall)" />
      {region.map((row, r) => row.map((g, c) => {
        const L = c > 0 && row[c - 1] === g, Rt = c < 6 && row[c + 1] === g, T = r > 0 && region[r - 1][c] === g, B = r < 4 && region[r + 1][c] === g;
        const x = ox + c * s, y = oy + r * s, k = 2;
        return (
          <g key={`${r}${c}`}>
            <rect x={x + (L ? 0 : k)} y={y + (T ? 0 : k)} width={s - (L ? 0 : k) - (Rt ? 0 : k)} height={s - (T ? 0 : k) - (B ? 0 : k)} rx={L || Rt || T || B ? 3 : 8} fill={`var(--rg-${tints[g]})`} />
            {shown.has(`${r},${c}`) && <text x={x + s / 2} y={y + s / 2 + 2} textAnchor="middle" dominantBaseline="central" fontSize="20" fontWeight="550" fill="var(--regions-ink)" style={{ fontFamily: 'var(--font)' }}>{digits[r][c]}</text>}
          </g>
        );
      }))}
    </svg>
  );
}

export const regions: PuzzleDef<RegionsData, Regions> = {
  id: 'regions',
  name: 'Regions',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  empty: (p) => ({ v: Uint8Array.from(p.givens), notes: new Uint16Array(p.rows * p.cols) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.givens[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  applyHint: (p, st, d) => {
    const next: St = cloneSt(st);
    for (const s of d.set) {
      next.v[s.i] = s.v;
      next.notes![s.i] = 0;
      for (const k of peersOf(p, s.i)) next.notes![k] &= ~(1 << s.v);
    }
    return next;
  },
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  options: [
    { key: 'tidy', label: 'Tidy notes', sub: 'Writing a digit removes it from the notes in its region and the cells around it.', def: true },
  ],
  theme: { accent: 'var(--regions)', tint: 'var(--regions-tint)', ink: 'var(--regions-ink)', sky: 'var(--regions-sky)', fade: 'var(--regions-fade)' },
  kicker: 'Japan · 2000s',
  intro: 'Fill each region with 1 up to its size, so that no digit ever touches a copy of itself, not even at a corner.',
};
