import { useMemo, useState } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, load, Regions, RegionsData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<RegionsData>('regions', () => import('../../packs/regions.json'));

/** A writing digit clears itself from its region and from the eight cells around it. */
const peersOf = (p: Regions, i: number) => [...new Set([...p.cells[p.region[i]], ...p.touch[i]])].filter((j) => j !== i);

/** Four soft tints, so that no two regions side by side share one. */
function paint(p: Regions): number[] {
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

function Board({ p, st, commit, marks, width, readOnly, opts }: BoardProps<Regions>) {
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
  // A region full of different digits settles: its tint deepens a touch.
  const full = p.cells.map((cs) => cs.every((i) => st.v[i]) && new Set(cs.map((i) => st.v[i])).size === cs.length);

  const els = [];
  els.push(<rect key="bg" x={pad - 2} y={pad - 2} width={C * cell + 4} height={R * cell + 4} rx={cell * 0.16} fill="var(--rg-wall)" />);
  for (let i = 0; i < R * C; i++) {
    const { x, y } = at(i);
    const r = Math.floor(i / C), c = i % C;
    const L = c > 0 && same(i, i - 1), Rt = c < C - 1 && same(i, i + 1), T = r > 0 && same(i, i - C), B = r < R - 1 && same(i, i + C);
    const g = 1.8;
    const v = st.v[i];
    const isSel = !readOnly && sel === i;
    const sameD = !readOnly && selV && v === selV;
    const wrong = marks.wrong.has(i);
    const base = `var(--rg-${tint[p.region[i]] + 1})`;
    let fill = given(i) ? `color-mix(in srgb, var(--ink) 6%, ${base})` : base;
    if (full[p.region[i]]) fill = `color-mix(in srgb, var(--accent) 10%, ${fill})`;
    if (p.region[i] === selRegion || near.has(i)) fill = `color-mix(in srgb, var(--accent) 12%, ${fill})`;
    if (sameD || isSel) fill = 'var(--accent-tint)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--card))';
    const joined = L || Rt || T || B;
    els.push(
      <g key={i} onPointerDown={readOnly ? undefined : () => setSel(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
        <rect x={x + (L ? 0 : g)} y={y + (T ? 0 : g)} width={cell - (L ? 0 : g) - (Rt ? 0 : g)} height={cell - (T ? 0 : g) - (B ? 0 : g)} rx={joined ? cell * 0.07 : cell * 0.16} fill={fill} style={{ transition: 'fill 220ms ease' }} />
        {Rt && <line x1={x + cell} y1={y + (T ? 0 : g + 5)} x2={x + cell} y2={y + cell - (B ? 0 : g + 5)} stroke="var(--rg-hair)" strokeWidth={1} />}
        {B && <line x1={x + (L ? 0 : g + 5)} y1={y + cell} x2={x + cell - (Rt ? 0 : g + 5)} y2={y + cell} stroke="var(--rg-hair)" strokeWidth={1} />}
        {isSel && <rect x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={2.5} />}
        {v ? (
          <text key={`${v}`} x={x + cell / 2} y={y + cell / 2 + cell * 0.04} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5}
            fontWeight={given(i) ? 650 : 450} fill={wrong ? 'var(--error)' : given(i) ? 'var(--ink)' : 'var(--accent-ink)'} className={given(i) ? 'num' : 'num rg-pop'}>{v}</text>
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

const Mini = ({ cells }: { cells: string }) => {
  const s = 15;
  return (
    <svg width={cells.length * s + 4} height={s + 4} viewBox={`0 0 ${cells.length * s + 4} ${s + 4}`} aria-hidden="true">
      <rect x={1} y={1} width={cells.length * s + 2} height={s + 2} rx={4} fill="var(--rg-wall)" />
      <rect x={2} y={2} width={cells.length * s} height={s} rx={3} fill="var(--rg-1)" />
      {[...cells].map((d, k) => <text key={k} x={2 + k * s + s / 2} y={2 + s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={9} fontWeight={600} fill="var(--accent-ink)">{d}</text>)}
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Mini cells="312" /></span>The grid is split into regions of one to five cells. A region of three cells holds 1, 2 and 3; a region of five holds 1 to 5.</li>
        <li><span className="ic num" style={{ fontWeight: 650, color: 'var(--regions-ink)' }}>2 2</span>The same digit may never touch itself, not side by side and not at a corner, even across a region’s edge.</li>
        <li><span className="ic num" style={{ fontWeight: 650, color: 'var(--regions-ink)' }}>!</span>Some digits are given. Every puzzle has one answer, reached by logic alone.</li>
      </ul>
      <h3>Good to know</h3>
      <p>The digit pad greys out digits too big for the region you’ve selected. A region turns a little deeper once all its cells hold different digits.</p>
      <h3>Controls</h3>
      <p>Tap a cell, then a digit. Tap the same digit again to clear it. Turn on Notes to pencil in candidates. On a keyboard, use the arrow keys, the digits, Backspace, and N for notes.</p>
    </div>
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
  howTo: 'Tap a cell, then a digit. Notes let you pencil in candidates.',
};
