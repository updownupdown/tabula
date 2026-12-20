import { useRef, useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, DIGIT_CONTROLS, Scene, Pair, std, Walls } from '../../app/HowTo';
import { deductions, load, reach, Ripples, RipplesData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<RipplesData>('ripples', () => import('../../packs/ripples.json'));

/** Writing d clears it from its region and from the cells in its row and column within d. */
const peersOf = (p: Ripples, i: number, d: number) => [...new Set([...p.cells[p.region[i]], ...reach(p, i, d)])].filter((j) => j !== i);


function Board({ p, st, commit, marks, width, readOnly, opts, solved }: BoardProps<Ripples>) {
  // A digit just written sends out rings as far as it reaches, the rule made visible.
  const prevV = useRef<Uint8Array | null>(null);
  const rings = useRef<{ i: number; v: number; id: number }[]>([]);
  const ringId = useRef(0);
  if (prevV.current !== st.v) {
    const was = prevV.current;
    if (was) { rings.current = []; st.v.forEach((v, i) => { if (v && v !== was[i]) rings.current.push({ i, v, id: ++ringId.current }); }); }
    prevV.current = st.v;
  }
  const R = p.rows, C = p.cols;
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const pad = 5;
  const cell = Math.min(58 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const at = (i: number) => ({ x: pad + (i % C) * cell, y: pad + Math.floor(i / C) * cell });
  const given = (i: number) => p.givens[i] > 0;
  const sizeAt = (i: number) => p.cells[p.region[i]].length;

  const write = (d: number) => {
    if (sel === null || given(sel) || readOnly || d > sizeAt(sel)) return;
    const r = writeDigit(st, sel, d, notes, peersOf(p, sel, d), opts.tidy);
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
  const near = new Set(sel !== null && !readOnly && selV ? reach(p, sel, selV) : []);
  const same = (a: number, b: number) => p.region[a] === p.region[b];
  const maxSize = Math.max(...p.cells.map((c) => c.length));
  // A region full of different digits settles: its tint deepens a touch.
  const full = p.cells.map((cs) => cs.every((i) => st.v[i]) && new Set(cs.map((i) => st.v[i])).size === cs.length);
  // Clear breaks show at once: a digit too big for its region, twice in it, or too close to its twin in a line.
  const clash = new Set<number>();
  for (let i = 0; i < R * C; i++) {
    const v = st.v[i];
    if (v && (v > p.cells[p.region[i]].length || peersOf(p, i, v).some((j) => st.v[j] === v))) clash.add(i);
  }

  // A pond: pale water cells, stone kerbs between regions, and a faint ring round every digit.
  const els = [];
  els.push(<rect key="bg" x={pad - 3} y={pad - 3} width={C * cell + 6} height={R * cell + 6} rx={cell * 0.16} fill="var(--rp-pond)" />);
  for (let i = 0; i < R * C; i++) {
    const { x, y } = at(i);
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const sameD = !readOnly && selV && v === selV;
    const wrong = marks.wrong.has(i) || clash.has(i);
    let fill = given(i) ? 'var(--rp-given)' : 'var(--rp-cell)';
    if (full[p.region[i]]) fill = `color-mix(in srgb, var(--rp-pen) 15%, ${fill})`;
    if (p.region[i] === selRegion || near.has(i)) fill = `color-mix(in srgb, var(--rp-pen) 10%, ${fill})`;
    if (sameD || isSel) fill = 'color-mix(in srgb, var(--rp-pen) 20%, var(--rp-cell))';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--rp-cell))';
    els.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} fill={fill} style={{ transition: 'fill 220ms ease' }} />
        {v ? (
          <>
            <circle cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.36} fill="none" stroke="var(--rp-halo)" strokeWidth={Math.max(1.2, cell * 0.03)} />
            <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5}
              fontWeight={given(i) ? 650 : 500} fill={wrong ? 'var(--error)' : given(i) ? 'var(--rp-ink)' : 'var(--rp-pen)'} className={given(i) ? 'num' : 'num rg-pop'}>{v}</text>
          </>
        ) : (
          <NoteMarks x={x} y={y + cell * 0.04} size={cell * 0.92} mask={st.notes?.[i] ?? 0} max={sizeAt(i)} color="var(--rp-note)" />
        )}
      </g>,
    );
  }
  for (let k = 1; k < C; k++) els.push(<line key={`gc${k}`} x1={pad + k * cell} y1={pad} x2={pad + k * cell} y2={pad + R * cell} stroke="var(--rp-fine)" strokeWidth={1} pointerEvents="none" />);
  for (let k = 1; k < R; k++) els.push(<line key={`gr${k}`} x1={pad} y1={pad + k * cell} x2={pad + C * cell} y2={pad + k * cell} stroke="var(--rp-fine)" strokeWidth={1} pointerEvents="none" />);
  let kerb = '';
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const i = r * C + c, x = pad + c * cell, y = pad + r * cell;
    if (c < C - 1 && !same(i, i + 1)) kerb += `M${x + cell} ${y}V${y + cell}`;
    if (r < R - 1 && !same(i, i + C)) kerb += `M${x} ${y + cell}H${x + cell}`;
  }
  const kw = Math.max(2.5, cell * 0.055);
  els.push(<path key="kerb" d={kerb} stroke="var(--rp-kerb)" strokeWidth={kw} strokeLinecap="round" fill="none" pointerEvents="none" />);
  els.push(<rect key="frame" x={pad} y={pad} width={C * cell} height={R * cell} rx={cell * 0.08} fill="none" stroke="var(--rp-kerb)" strokeWidth={kw} pointerEvents="none" />);
  for (let i = 0; i < R * C; i++) {
    const { x, y } = at(i);
    if (!readOnly && sel === i) els.push(<rect key="sel" x={x + 3.5} y={y + 3.5} width={cell - 7} height={cell - 7} rx={cell * 0.14} fill="none" stroke="var(--rp-pen)" strokeWidth={2.5} pointerEvents="none" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="none" stroke="var(--rp-pen)" strokeWidth={3} pointerEvents="none" />);
    else if (marks.focus.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="none" stroke="var(--rp-pen)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="4 4" pointerEvents="none" />);
  }

  const room = sel !== null ? sizeAt(sel) : maxSize;
  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" data-grid={`${pad},${pad},${cell},${C},${R}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${R} by ${C} ripples puzzle`}>
          {els}
          <g pointerEvents="none">
            {(solved ? Array.from(st.v, (v, i) => ({ i, v, id: -1 - i })).filter((r) => r.v) : rings.current.slice(0, 3)).map(({ i, v, id }) =>
              (solved ? [0] : [0, 1]).map((k) => (
                <circle key={`${id}-${k}`} className="rp-ring" cx={pad + (i % C + 0.5) * cell} cy={pad + (Math.floor(i / C) + 0.5) * cell} r={solved ? cell * 0.48 : (v + 0.5) * cell * (k ? 0.6 : 1)}
                  fill="none" stroke="var(--rp-ring)" strokeWidth={Math.max(1.5, cell * 0.05)} style={{ animationDelay: `${(solved ? ((i % C) + Math.floor(i / C)) * 60 : 0) + k * 140}ms` }} />
              )))}
          </g>
        </svg>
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
      goal="Fill every region with 1 up to its size so equal digits in a line are always far enough apart."
      rules={[
        { show: <Scene draw={draw} cell={38} over={(_, s) => <Walls map="aaabb" s={s} />} frames={['.3..1', 'b3..1', 'b3ab1']} />, text: 'Each region of N cells holds 1 to N: a three-cell region holds 1, 2 and 3.' },
        { show: <Pair good={<Scene draw={draw} cell={32} frames={[{ g: 'bacb', m: '.gg.' }]} />} bad={<Scene draw={draw} cell={32} frames={[{ g: 'bab.', m: 'r.r.' }]} />} />, text: 'Two of the same digit in a row or column need at least that many cells between them: two 2s need two cells between.' },
      ]}
      controls={DIGIT_CONTROLS}
      notes={['The rule crosses region edges.', 'Picking a digit shows how far it reaches along its row and column.', 'A digit turns red as soon as it is too close to its twin, repeats in its region or is too big for it. A finished region takes a deeper tint.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This puzzle comes from Japanese puzzle magazines of the late 1990s. Its rule spreads out from each digit like a ripple on water: the bigger the digit, the further it keeps its twins away.</p>
      <p>The 1s are easy to place and the 5s are fussy. A 5 in the middle of a short row leaves no room for another 5 anywhere in it.</p>
    </>
  );
}

function Art() {
  // A 3 dropped in a row of tiles: rings spread three cells each way, and the next 3 waits beyond them.
  const s = 40, ox = (366 - 8 * s) / 2, y = 70;
  const row = [3, 1, 2, 4, 1, 2, 1, 3];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--ripples-sky)" />
      {[1, 2, 3].map((k) => <circle key={k} cx={ox + s / 2} cy={y + s / 2} r={k * s + s / 2 - 4} fill="none" stroke="var(--ripples)" strokeOpacity={0.34 - k * 0.08} strokeWidth="2.5" />)}
      <rect x={ox - 3} y={y - 3} width={8 * s + 6} height={s + 6} rx="13" fill="var(--rp-wall)" />
      {row.map((d, k) => (
        <g key={k}>
          <rect x={ox + k * s + 2} y={y + 2} width={s - 4} height={s - 4} rx="8" fill={`var(--rp-${(k % 4) + 1})`} />
          <text x={ox + k * s + s / 2} y={y + s / 2 + 2} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight={d === 3 ? 700 : 550} fill={d === 3 ? 'var(--ripples)' : 'var(--ripples-ink)'} style={{ fontFamily: 'var(--font)' }}>{d}</text>
        </g>
      ))}
    </svg>
  );
}

export const ripples: PuzzleDef<RipplesData, Ripples> = {
  id: 'ripples',
  name: 'Ripples',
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
      for (const k of peersOf(p, s.i, s.v)) next.notes![k] &= ~(1 << s.v);
    }
    return next;
  },
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  options: [
    { key: 'tidy', label: 'Tidy notes', sub: 'Writing a digit removes it from the notes in its region and the cells it reaches.', def: true },
  ],
  theme: { accent: 'var(--ripples)', tint: 'var(--ripples-tint)', ink: 'var(--ripples-ink)', sky: 'var(--ripples-sky)', fade: 'var(--ripples-fade)', pen: 'var(--rp-pen)' },
  kicker: 'Japan · 1990s',
  intro: 'Fill each region with 1 up to its size. Two copies of a digit in a row or column need at least that many cells between them.',
};
