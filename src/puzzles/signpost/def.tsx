import { useRef, useState, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, std, starD, through } from '../../app/HowTo';
import { deductions, DIRS, load, Signpost, SignpostData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<SignpostData>('signpost', () => import('../../packs/signpost.json'));

/** Labels for every cell: a number where its piece of chain reaches a given number, else a letter with an offset. */
function labels(p: Signpost, v: ArrayLike<number>) {
  const n = p.size * p.size;
  const prev = new Array(n).fill(-1);
  for (let i = 0; i < n; i++) if (v[i]) prev[v[i] - 1] = i;
  const out: { text: string; anchored: boolean }[] = new Array(n).fill(null).map(() => ({ text: '', anchored: false }));
  let letter = 0;
  for (let h = 0; h < n; h++) {
    if (prev[h] >= 0) continue;
    const cells: number[] = [];
    for (let k = h, g = 0; k >= 0 && g < n; k = v[k] ? v[k] - 1 : -1, g++) cells.push(k);
    const gi = cells.findIndex((k) => p.givens[k]);
    if (gi >= 0) {
      const head = p.givens[cells[gi]] - gi;
      cells.forEach((k, j) => (out[k] = { text: head + j >= 1 ? String(head + j) : '?', anchored: true }));
    } else if (cells.length > 1) {
      const L = String.fromCharCode(97 + (letter++ % 26));
      cells.forEach((k, j) => (out[k] = { text: j ? `${L}+${j}` : L, anchored: false }));
    }
  }
  return out;
}

/** A solid wedge at the edge of the cell, pointing out the way the sign points. */
function Pointer({ cx, cy, s, dir, color }: { cx: number; cy: number; s: number; dir: number; color: string }) {
  const [dr, dc] = DIRS[dir];
  const ang = (Math.atan2(dr, dc) * 180) / Math.PI;
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${ang})`} pointerEvents="none">
      <path d={`M${s} 0L${-s * 0.55} ${-s * 0.8}Q${-s * 0.3} 0 ${-s * 0.55} ${s * 0.8}Z`} fill={color} stroke={color} strokeWidth={Math.max(1.5, s * 0.25)} strokeLinejoin="round" />
    </g>
  );
}

function Star({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  const pts = Array.from({ length: 10 }, (_, k) => {
    const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r;
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
  }).join(' ');
  return <polygon points={pts} fill={color} />;
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Signpost>) {
  const N = p.size;
  const pad = 5;
  const cell = Math.min(56 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const [sel, setSel] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const down = useRef<number | null>(null);
  const lab = labels(p, st.v);
  const centre = (i: number) => ({ x: pad + (i % N) * cell + cell / 2, y: pad + Math.floor(i / N) * cell + cell / 2 });

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * W) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const linkUp = (a: number, b: number) => {
    const next: St = cloneSt(st);
    for (let k = 0; k < next.v.length; k++) if (next.v[k] === b + 1) next.v[k] = 0;
    next.v[a] = b + 1;
    commit(next, 'place');
  };
  const onDown = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    down.current = i;
  };
  const onUp = (e: React.PointerEvent) => {
    const a = down.current;
    down.current = null;
    if (a === null || readOnly) return;
    const b = cellAt(e);
    if (b >= 0 && b !== a) {
      // Dragged from a to b: link them if b lies along a's arrow.
      if (p.ahead[a].includes(b)) { linkUp(a, b); setSel(null); }
      return;
    }
    if (sel === null) { setSel(a); return; }
    if (sel === a) {
      // Tapping the chosen cell again unlinks it.
      if (st.v[a]) { const next = cloneSt(st); next.v[a] = 0; commit(next, 'soft'); }
      setSel(null);
      return;
    }
    if (p.ahead[sel].includes(a)) { linkUp(sel, a); setSel(null); } else setSel(a);
  };

  const els: ReactElement[] = [];
  const reach = new Set(sel !== null && !readOnly ? p.ahead[sel] : []);
  const gap = cell * 0.066;
  // Links run underneath the cells, so they show in the gaps and never cross a number.
  for (let i = 0; i < N * N; i++) {
    if (!st.v[i]) continue;
    const A = centre(i), B = centre(st.v[i] - 1);
    els.push(<line key={`l${i}`} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={marks.wrong.has(i) ? 'var(--error)' : 'var(--sp-link)'} strokeWidth={Math.max(3, cell * 0.066)} strokeLinecap="round" />);
  }
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    const wrong = marks.wrong.has(i);
    // Cells in a piece of chain not yet joined to a number share a soft tint.
    let fill = lab[i].text && !lab[i].anchored && !p.givens[i] ? 'var(--sp-chain)' : 'var(--sp-tile)';
    if (reach.has(i)) fill = 'var(--sp-reach)';
    if (sel === i) fill = 'var(--sp-sel)';
    if (wrong) fill = 'color-mix(in srgb, var(--error) 14%, var(--sp-tile))';
    els.push(<rect key={`b${i}`} x={x + gap} y={y + gap} width={cell - 2 * gap} height={cell - 2 * gap} rx={cell * 0.13} fill={fill} stroke={sel === i ? 'var(--sp-ring)' : 'none'} strokeWidth={2.5} />);
  }
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    const given = p.givens[i] > 0, L = lab[i];
    if (p.dir[i] >= 0) {
      // Diagonal signs sit in the corner, straight ones at the middle of a side.
      const [dr, dc] = DIRS[p.dir[i]], L = (cell / 2 - gap - cell * 0.11) * (dr && dc ? 0.86 : 1);
      els.push(<Pointer key={`p${i}`} cx={x + cell / 2 + dc * L} cy={y + cell / 2 + dr * L} s={cell * 0.1} dir={p.dir[i]} color={st.v[i] ? 'var(--sp-pointer-done)' : 'var(--sp-pointer)'} />);
    } else els.push(<Star key={`s${i}`} cx={x + cell * 0.76} cy={y + cell * 0.24} r={cell * 0.11} color="var(--sp-star)" />);
    const text = given ? String(p.givens[i]) : L.text;
    if (text) {
      const small = text.length > 2;
      els.push(<text key={`t${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * (small ? 0.27 : L.anchored || given ? 0.37 : 0.3)} className="num"
        fontWeight={given ? 700 : 600} fill={given ? 'var(--sp-ink)' : L.anchored ? 'var(--sp-pen)' : 'var(--sp-chain-ink)'} style={{ pointerEvents: 'none' }}>{text}</text>);
    }
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    else if (marks.focus.has(i)) els.push(<rect key={`f${i}`} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={onDown} onPointerUp={onUp}
        onPointerCancel={() => { down.current = null; }} role="group" aria-label={`${N} by ${N} signpost puzzle`} style={{ touchAction: 'none' }}><rect width={W} height={W} rx={12} fill="var(--sp-paper)" />{els}</svg>
    </div>
  );
}

function Rules() {
  // Arrows by cell (row by row); the chain runs 1 → 2 → … → star.
  const ARROW = [0, 90, 90, -45, null, 180] as const;
  const order: [number, number][] = [[0, 0], [0, 2], [1, 2], [1, 0], [0, 1], [1, 1]];
  const { draw: digit } = std();
  const draw = (ch: string, s: number, i: number) => {
    const a = ARROW[i];
    return (
      <g>
        {a === null ? <path d={starD(s * 0.8, s * 0.2, s * 0.12)} fill="var(--signpost-ink)" /> : <g transform={`translate(${s * 0.8} ${s * 0.2}) rotate(${a})`}><path d={`M${-s * 0.1} 0h${s * 0.18}m-${s * 0.07} -${s * 0.06}l${s * 0.07} ${s * 0.06}l-${s * 0.07} ${s * 0.06}`} fill="none" stroke="var(--signpost-ink)" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></g>}
        {ch !== '-' && digit(ch, s)}
      </g>
    );
  };
  return (
    <HowTo
      goal="Link every cell into one chain from 1 to the star, each cell’s arrow pointing the way to the next."
      rules={[
        { show: <Scene draw={draw} cell={46} frames={['1--/-6-', '1-b/-6-', '1-b/-6c', '1-b/d6c', '1eb/d6c']} under={(k, s) => <path d={through(order.slice(0, k + 1), s)} fill="none" stroke="var(--accent)" strokeOpacity={0.45} strokeWidth={s * 0.1} strokeLinecap="round" strokeLinejoin="round" />} />, text: 'Link every cell into one chain, from 1 to the star. Each arrow points to the next cell, near or far.' },
      ]}
      controls={[['drag', 'Drag from a cell to the next one'], ['tap', 'Or tap a cell, then the next. Tap a linked cell twice to undo.']]}
      notes={['Bold numbers are given.', 'Pieces of chain not joined to a number yet get letters, so you can see how long they are.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This chain-building puzzle grew out of Japanese and European puzzle magazines and was made popular by computer puzzle collections in the 2000s. Every cell is a signpost, and the answer is a single tour of the whole grid.</p>
      <p>Look for cells that only one arrow can reach, and for numbers that sit far apart: a long gap has to be filled by a piece of chain exactly that long.</p>
    </>
  );
}

function Art() {
  const s = 44, N = 4, ox = (366 - N * s) / 2, oy = 10;
  const order = [0, 1, 2, 3, 7, 6, 5, 4, 8, 13, 14, 15, 11, 10, 9, 12];
  const num = new Array(16).fill(0);
  order.forEach((i, k) => (num[i] = k + 1));
  const dirOf = (a: number, b: number) => DIRS.findIndex(([r, c]) => r === Math.sign(Math.floor(b / N) - Math.floor(a / N)) && c === Math.sign((b % N) - (a % N)));
  const ctr = (i: number) => ({ x: ox + (i % N) * s + s / 2, y: oy + Math.floor(i / N) * s + s / 2 });
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--signpost-sky)" />
      {Array.from({ length: 16 }, (_, i) => <rect key={i} x={ox + (i % N) * s + 2} y={oy + Math.floor(i / N) * s + 2} width={s - 4} height={s - 4} rx="9" fill="var(--sp-tile)" />)}
      {order.slice(0, 9).map((i, k) => { const A = ctr(i), B = ctr(order[k + 1]); return <line key={`l${k}`} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--signpost)" strokeOpacity="0.35" strokeWidth="4" strokeLinecap="round" />; })}
      {Array.from({ length: 16 }, (_, i) => {
        const x = ox + (i % N) * s, y = oy + Math.floor(i / N) * s, k = order.indexOf(i);
        return (
          <g key={`c${i}`}>
            {k < 15 ? <Pointer cx={x + s * 0.78} cy={y + s * 0.22} s={s * 0.12} dir={dirOf(i, order[k + 1])} color="var(--sp-pointer)" /> : <Star cx={x + s * 0.78} cy={y + s * 0.22} r={s * 0.12} color="var(--signpost)" />}
            {(k < 10 || k === 15) && <text x={x + s / 2} y={y + s * 0.62} textAnchor="middle" fontSize="16" fontWeight={k === 0 || k === 15 ? 700 : 500} fill={k === 0 || k === 15 ? 'var(--ink)' : 'var(--signpost-ink)'} style={{ fontFamily: 'var(--font)' }}>{num[i]}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export const signpost: PuzzleDef<SignpostData, Signpost> = {
  id: 'signpost',
  name: 'Signpost',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${st.v.filter((x) => x).length} of ${p.size * p.size - 1} links made`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--signpost)', tint: 'var(--signpost-tint)', ink: 'var(--signpost-ink)', sky: 'var(--signpost-sky)', fade: 'var(--signpost-fade)', pen: 'var(--sp-pen)' },
  kicker: 'Europe · 2000s',
  intro: 'Every cell points the way. Link them all into one chain from 1 to the star, each step following its cell’s arrow.',
  howTo: 'Drag from a cell to the next, or tap one then the other.',
};
