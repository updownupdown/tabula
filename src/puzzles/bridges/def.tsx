import { useRef } from 'react';
import { haptic } from '../../app/sound';
import { BoardProps, cloneSt, PuzzleDef, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { Bridges, BridgesData, deductions, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<BridgesData>('bridges', () => import('../../packs/bridges.json'));

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Bridges>) {
  const { rows, cols } = p;
  const pad = 6;
  const cell = Math.min(46 * useBig(), (width - pad * 2) / cols);
  const W = cols * cell + pad * 2, H = rows * cell + pad * 2;
  const cx = (c: number) => pad + (c + 0.5) * cell, cy = (r: number) => pad + (r + 0.5) * cell;
  const svg = useRef<SVGSVGElement>(null);
  const down = useRef<{ x: number; y: number; island: number | null } | null>(null);

  const sums = p.isl.map((_, k) => p.at[k].reduce((a, j) => a + st.v[j], 0));

  const toLocal = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
  };
  const islandAt = (x: number, y: number) => {
    const c = Math.floor((x - pad) / cell), r = Math.floor((y - pad) / cell);
    return p.isl.findIndex((s) => s.r === r && s.c === c);
  };
  const cycle = (j: number) => {
    const e = p.edges[j];
    const max = Math.min(2, p.isl[e.a].n, p.isl[e.b].n);
    // A right-click (or Shift) cycles the other way.
    const nv = press.alt ? (st.v[j] === 0 ? max : st.v[j] - 1) : st.v[j] >= max ? 0 : st.v[j] + 1;
    if (nv > 0 && p.crosses[j].some((x) => st.v[x] > 0)) { haptic(30); return; }
    const next = cloneSt(st);
    next.v[j] = nv;
    commit(next, nv > 0 ? 'place' : 'soft');
  };
  const onDown = (e: React.PointerEvent) => {
    if (readOnly) return;
    const { x, y } = toLocal(e);
    const k = islandAt(x, y);
    down.current = { x, y, island: k >= 0 ? k : null };
  };
  const onUp = (e: React.PointerEvent) => {
    const d = down.current;
    down.current = null;
    if (!d || readOnly) return;
    const { x, y } = toLocal(e);
    const dx = x - d.x, dy = y - d.y;
    if (d.island !== null && Math.hypot(dx, dy) > cell * 0.35) {
      // Drag from an island toward a neighbour.
      const s = p.isl[d.island];
      const horiz = Math.abs(dx) > Math.abs(dy);
      const j = p.at[d.island].find((j) => {
        const ed = p.edges[j];
        if (ed.horiz !== horiz) return false;
        const o = p.isl[ed.a === d.island ? ed.b : ed.a];
        return horiz ? Math.sign(o.c - s.c) === Math.sign(dx) : Math.sign(o.r - s.r) === Math.sign(dy);
      });
      if (j !== undefined) cycle(j);
      return;
    }
    if (d.island !== null) return;
    // A tap on the water between two islands.
    const c = Math.floor((x - pad) / cell), r = Math.floor((y - pad) / cell);
    const cellIdx = r * cols + c;
    const hits = p.edges.map((ed, j) => (ed.cells.includes(cellIdx) ? j : -1)).filter((j) => j >= 0);
    if (!hits.length) return;
    if (hits.length === 1) return cycle(hits[0]);
    const withBridge = hits.find((j) => st.v[j] > 0);
    if (withBridge !== undefined) return cycle(withBridge);
    const ox = Math.abs(x - cx(c)), oy = Math.abs(y - cy(r));
    cycle(hits.find((j) => p.edges[j].horiz === (oy < ox)) ?? hits[0]);
  };

  const lines = [];
  for (let j = 0; j < p.edges.length; j++) {
    const e = p.edges[j];
    const A = p.isl[e.a], B = p.isl[e.b];
    const x1 = cx(A.c), y1 = cy(A.r), x2 = cx(B.c), y2 = cy(B.r);
    const v = st.v[j];
    const wrong = marks.wrong.has(j);
    const col = wrong ? 'var(--error)' : 'var(--bridges-ink)';
    const off = cell * 0.11;
    const ox = e.horiz ? 0 : off, oy = e.horiz ? off : 0;
    if (marks.focus.has(j) && !marks.hl.has(j)) lines.push(<line key={`f${j}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeOpacity={0.18} strokeWidth={cell * 0.5} strokeLinecap="round" />);
    if (marks.hl.has(j)) lines.push(<line key={`h${j}`} className="hl" x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={cell * 0.42} strokeLinecap="round" />);
    if (v === 1) lines.push(<line key={j} x1={x1} y1={y1} x2={x2} y2={y2} stroke={col} strokeWidth={Math.max(2.5, cell * 0.08)} strokeLinecap="round" />);
    if (v === 2) {
      lines.push(<line key={`${j}a`} x1={x1 - ox} y1={y1 - oy} x2={x2 - ox} y2={y2 - oy} stroke={col} strokeWidth={Math.max(2.2, cell * 0.07)} strokeLinecap="round" />);
      lines.push(<line key={`${j}b`} x1={x1 + ox} y1={y1 + oy} x2={x2 + ox} y2={y2 + oy} stroke={col} strokeWidth={Math.max(2.2, cell * 0.07)} strokeLinecap="round" />);
    }
  }
  const dots = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) dots.push(<circle key={`${r}-${c}`} cx={cx(c)} cy={cy(r)} r={1.3} fill="var(--faint)" opacity={0.6} />);
  const islands = p.isl.map((s, k) => {
    const done = sums[k] === s.n, over = sums[k] > s.n;
    return (
      <g key={k}>
        <circle cx={cx(s.c)} cy={cy(s.r)} r={cell * 0.4} fill={done ? 'var(--accent)' : 'var(--card)'} stroke={over ? 'var(--error)' : done ? 'var(--accent)' : 'var(--bridges-ink)'} strokeWidth={over ? 2.4 : 1.8} />
        <text x={cx(s.c)} y={cy(s.r) + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.44} fontWeight={600}
          fill={over ? 'var(--error)' : done ? '#fff' : 'var(--ink)'} className="num">{s.n}</text>
      </g>
    );
  });

  return (
    <div className="pz-board" style={{ width: W, background: 'var(--bridges-water)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={onDown} onPointerUp={onUp}
        role="group" aria-label={`${rows} by ${cols} bridges puzzle with ${p.isl.length} islands`}>
        {dots}
        {lines}
        {islands}
      </svg>
    </div>
  );
}

const Isl = ({ n, x, y }: { n: number; x: number; y: number }) => (
  <g><circle cx={x} cy={y} r="9" fill="var(--card)" stroke="var(--bridges-ink)" strokeWidth="1.6" /><text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="600" fill="var(--ink)">{n}</text></g>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><svg width="34" height="22" viewBox="0 0 34 22" aria-hidden="true"><line x1="8" y1="11" x2="26" y2="11" stroke="var(--bridges-ink)" strokeWidth="2.2" /><Isl n={1} x={8} y={11} /><Isl n={1} x={26} y={11} /></svg></span>Each number says how many bridges leave that island.</li>
        <li><span className="ic"><svg width="34" height="22" viewBox="0 0 34 22" aria-hidden="true"><line x1="8" y1="8.5" x2="26" y2="8.5" stroke="var(--bridges-ink)" strokeWidth="2" /><line x1="8" y1="13.5" x2="26" y2="13.5" stroke="var(--bridges-ink)" strokeWidth="2" /><Isl n={2} x={8} y={11} /><Isl n={2} x={26} y={11} /></svg></span>Bridges run straight, across or down, and at most two join the same pair.</li>
        <li><span className="ic"><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M3 13h20M13 3v20" stroke="var(--muted)" strokeWidth="2" /><path d="M6 6l14 14" stroke="var(--error)" strokeWidth="2.2" strokeLinecap="round" /></svg></span>Bridges never cross each other or pass over an island.</li>
        <li><span className="ic"><svg width="30" height="22" viewBox="0 0 30 22" aria-hidden="true"><path d="M5 16L15 6L25 16" fill="none" stroke="var(--bridges-ink)" strokeWidth="2" /><circle cx="5" cy="16" r="3.5" fill="var(--bridges-ink)" /><circle cx="15" cy="6" r="3.5" fill="var(--bridges-ink)" /><circle cx="25" cy="16" r="3.5" fill="var(--bridges-ink)" /></svg></span>In the end every island is connected to every other one.</li>
      </ul>
      <h3>Controls</h3>
      <p>Drag from an island toward a neighbour to build a bridge, or tap the water between them. Do it again for a second bridge, and once more to remove both.</p>
      <p>An island fills in when it has all its bridges, and turns red if it has too many.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Bridges first appeared in a Japanese puzzle magazine in 1990, from the same circle of editors and readers who popularised many of the grid puzzles here. It travels under many names; the idea is always islands, numbers and straight bridges.</p>
      <p>The number rules are local, but the last rule is global: everything must join up. That one rule turns the harder puzzles into a game of not cutting yourself off.</p>
    </>
  );
}

function Art() {
  const I = ({ x, y, n }: { x: number; y: number; n: number }) => (
    <g>
      <circle cx={x} cy={y + 4} r="17" fill="var(--bridges)" opacity="0.15" />
      <circle cx={x} cy={y} r="17" fill="var(--bridges-island)" stroke="var(--bridges)" strokeWidth="2.5" />
      <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize="17" fontWeight="600" fill="var(--ink)" style={{ fontFamily: 'var(--font)' }}>{n}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--bridges-sky)" />
      {[0, 1, 2, 3].map((k) => (
        <path key={k} d={`M${-20 + (k % 2) * 30} ${168 + k * 14} q 16 -6 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0`} fill="none" stroke="var(--bridges)" strokeOpacity={0.18} strokeWidth="2" />
      ))}
      <g stroke="var(--bridges-ink)" strokeWidth="3" strokeLinecap="round">
        <line x1="70" y1="132" x2="170" y2="132" />
        <line x1="170" y1="76" x2="170" y2="132" />
        <line x1="170" y1="70" x2="276" y2="70" /><line x1="170" y1="80" x2="276" y2="80" />
        <line x1="276" y1="75" x2="276" y2="146" />
      </g>
      <I x={70} y={132} n={1} />
      <I x={170} y={132} n={2} />
      <I x={170} y={75} n={3} />
      <I x={276} y={75} n={3} />
      <I x={276} y={146} n={1} />
    </svg>
  );
}

export const bridges: PuzzleDef<BridgesData, Bridges> = {
  id: 'bridges',
  name: 'Bridges',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (p, st) => `${st.v.reduce((a, x) => a + x, 0)} of ${p.isl.reduce((a, x) => a + x.n, 0) / 2} bridges`,
  empty: (p) => ({ v: new Uint8Array(p.edges.length) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, j) => { if (x > sol[j]) w.push(j); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, j) => x === sol[j]),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--bridges)', tint: 'var(--bridges-tint)', ink: 'var(--bridges-ink)', sky: 'var(--bridges-sky)', fade: 'var(--bridges-fade)' },
  kicker: 'Japan · 1990',
  intro: 'Islands want a set number of bridges. Build them straight, never crossing, until every island can reach every other.',
  howTo: 'Drag from an island to a neighbour, or tap the water between them.',
};
