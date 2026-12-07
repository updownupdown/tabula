import { useMemo, useRef, useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, load, reach, Ripples, RipplesData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<RipplesData>('ripples', () => import('../../packs/ripples.json'));

/** Writing d clears it from its region and from the cells in its row and column within d. */
const peersOf = (p: Ripples, i: number, d: number) => [...new Set([...p.cells[p.region[i]], ...reach(p, i, d)])].filter((j) => j !== i);

/** Four soft tints, so that no two ripples side by side share one. */
function paint(p: Ripples): number[] {
  const out: number[] = new Array(p.cells.length).fill(-1);
  const nb = p.cells.map(() => new Set<number>());
  for (let i = 0; i < p.region.length; i++) {
    const r = Math.floor(i / p.cols), c = i % p.cols;
    for (const j of [c < p.cols - 1 ? i + 1 : -1, r < p.rows - 1 ? i + p.cols : -1]) {
      if (j >= 0 && p.region[j] !== p.region[i]) { nb[p.region[i]].add(p.region[j]); nb[p.region[j]].add(p.region[i]); }
    }
  }
  const order = p.cells.map((_, k) => k).sort((a, b) => nb[b].size - nb[a].size);
  for (const g of order) {
    const used = new Set([...nb[g]].map((h) => out[h]));
    let k = (g * 7) % 4;
    for (let t = 0; t < 4 && used.has(k); t++) k = (k + 1) % 4;
    out[g] = k;
  }
  return out;
}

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
  const tint = useMemo(() => paint(p), [p]);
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

  const els = [];
  els.push(<rect key="bg" x={pad - 2} y={pad - 2} width={C * cell + 4} height={R * cell + 4} rx={cell * 0.16} fill="var(--rp-wall)" />);
  for (let i = 0; i < R * C; i++) {
    const { x, y } = at(i);
    const r = Math.floor(i / C), c = i % C;
    const L = c > 0 && same(i, i - 1), Rt = c < C - 1 && same(i, i + 1), T = r > 0 && same(i, i - C), B = r < R - 1 && same(i, i + C);
    const g = 1.8;
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const sameD = !readOnly && selV && v === selV;
    const wrong = marks.wrong.has(i);
    const base = `var(--rp-${tint[p.region[i]] + 1})`;
    let fill = given(i) ? `color-mix(in srgb, var(--ink) 6%, ${base})` : base;
    if (full[p.region[i]]) fill = `color-mix(in srgb, var(--accent) 10%, ${fill})`;
    if (p.region[i] === selRegion || near.has(i)) fill = `color-mix(in srgb, var(--accent) 12%, ${fill})`;
    if (sameD || isSel) fill = 'var(--accent-tint)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--card))';
    const joined = L || Rt || T || B;
    els.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x + (L ? 0 : g)} y={y + (T ? 0 : g)} width={cell - (L ? 0 : g) - (Rt ? 0 : g)} height={cell - (T ? 0 : g) - (B ? 0 : g)} rx={joined ? cell * 0.07 : cell * 0.16} fill={fill} style={{ transition: 'fill 220ms ease' }} />
        {Rt && <line x1={x + cell} y1={y + (T ? 0 : g + 5)} x2={x + cell} y2={y + cell - (B ? 0 : g + 5)} stroke="var(--rp-hair)" strokeWidth={1} />}
        {B && <line x1={x + (L ? 0 : g + 5)} y1={y + cell} x2={x + cell - (Rt ? 0 : g + 5)} y2={y + cell} stroke="var(--rp-hair)" strokeWidth={1} />}
        {isSel && <rect x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={2.5} />}
        {v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + cell * 0.04} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5}
            fontWeight={given(i) ? 650 : 450} fill={wrong ? 'var(--error)' : given(i) ? 'var(--ink)' : 'var(--pen)'} className={given(i) ? 'num' : 'num rg-pop'}>{v}</text>
        ) : (
          <NoteMarks x={x} y={y + cell * 0.04} size={cell * 0.92} mask={st.notes?.[i] ?? 0} max={sizeAt(i)} color="var(--muted)" />
        )}
        {marks.hl.has(i) && <rect className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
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

const Mini = ({ cells }: { cells: string }) => {
  const s = 15;
  return (
    <svg width={cells.length * s + 4} height={s + 4} viewBox={`0 0 ${cells.length * s + 4} ${s + 4}`} aria-hidden="true">
      <rect x={1} y={1} width={cells.length * s + 2} height={s + 2} rx={4} fill="var(--rp-wall)" />
      <rect x={2} y={2} width={cells.length * s} height={s} rx={3} fill="var(--rp-1)" />
      {[...cells].map((d, k) => <text key={k} x={2 + k * s + s / 2} y={2 + s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={9} fontWeight={600} fill="var(--accent-ink)">{d}</text>)}
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Mini cells="312" /></span>The grid is split into ripples of one to five cells. A region of three cells holds 1, 2 and 3; a region of five holds 1 to 5.</li>
        <li><span className="ic num" style={{ fontWeight: 650, color: 'var(--ripples-ink)' }}>2··2</span>Two copies of a digit in the same row or column need at least that many cells between them: two 2s need two cells between, two 3s need three. The rule crosses region edges.</li>
        <li><span className="ic num" style={{ fontWeight: 650, color: 'var(--ripples-ink)' }}>!</span>Some digits are given. Every puzzle has one answer, reached by logic alone.</li>
      </ul>
      <h3>Good to know</h3>
      <p>The digit pad greys out digits too big for the region you’ve selected. Selecting a digit shows how far it reaches along its row and column. A region turns a little deeper once all its cells hold different digits.</p>
      <h3>Controls</h3>
      <p>Tap a cell, then a digit. Tap the same digit again to clear it. Turn on Notes to pencil in candidates. On a keyboard, use the arrow keys, the digits, Backspace, and N for notes.</p>
    </div>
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
  count: (p, st) => `${st.v.filter((x) => x > 0).length} of ${p.rows * p.cols} cells filled`,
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
  theme: { accent: 'var(--ripples)', tint: 'var(--ripples-tint)', ink: 'var(--ripples-ink)', sky: 'var(--ripples-sky)', fade: 'var(--ripples-fade)' },
  kicker: 'Japan · 1990s',
  intro: 'Fill each region with 1 up to its size. Two copies of a digit in a row or column need at least that many cells between them.',
  howTo: 'Tap a cell, then a digit. Notes let you pencil in candidates.',
};
