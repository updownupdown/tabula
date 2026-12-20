import { useId, useRef } from 'react';
import { haptic } from '../../app/sound';
import { BoardProps, cloneSt, PuzzleDef, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { Bridges, BridgesData, deductions, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { Island, Plank, wave } from './pieces';

const pack = lazyPack<BridgesData>('bridges', () => import('../../packs/bridges.json'));

function Board({ p, st, commit, marks, width, readOnly, solved }: BoardProps<Bridges>) {
  const { rows, cols } = p;
  const cell = Math.min(46 * useBig(), (width - 12) / (cols + 0.3));
  const pad = cell * 0.15;
  const W = cols * cell + pad * 2, H = rows * cell + pad * 2;
  const cx = (c: number) => pad + (c + 0.5) * cell, cy = (r: number) => pad + (r + 0.5) * cell;
  const svg = useRef<SVGSVGElement>(null);
  const down = useRef<{ x: number; y: number; island: number | null } | null>(null);
  /** The island the last bridge was dragged from, so it can be built outward from there. */
  const from = useRef<{ j: number; k: number } | null>(null);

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
      if (j !== undefined) { from.current = { j, k: d.island }; cycle(j); }
      return;
    }
    if (d.island !== null) return;
    from.current = null;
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

  // Remember which bridges just went up (to build them across) and which islands just filled.
  const prev = useRef<{ v: Uint8Array; done: boolean[] } | null>(null);
  const tick = useRef<{ edge: number[]; isl: number[]; ripple: number[] }>({ edge: [], isl: [], ripple: [] });
  const doneNow = p.isl.map((s, k) => sums[k] === s.n);
  if (prev.current && prev.current.v !== st.v) {
    const t = tick.current;
    for (let j = 0; j < p.edges.length; j++) {
      if (st.v[j] > prev.current.v[j]) {
        t.edge[j] = (t.edge[j] ?? 0) + 1;
        const to = from.current?.j === j ? (p.edges[j].a === from.current.k ? p.edges[j].b : p.edges[j].a) : null;
        for (const k of to === null ? [p.edges[j].a, p.edges[j].b] : [to]) t.ripple[k] = (t.ripple[k] ?? 0) + 1;
      }
    }
    doneNow.forEach((d, k) => { if (d && !prev.current!.done[k]) t.isl[k] = (t.isl[k] ?? 0) + 1; });
  }
  const fresh = prev.current !== null;
  if (!prev.current || prev.current.v !== st.v) prev.current = { v: st.v, done: doneNow };
  const R = cell * 0.36;

  const lines = [];
  for (let j = 0; j < p.edges.length; j++) {
    const e = p.edges[j];
    const A = p.isl[e.a], B = p.isl[e.b];
    const x1 = cx(A.c), y1 = cy(A.r), x2 = cx(B.c), y2 = cy(B.r);
    const v = st.v[j];
    const wrong = marks.wrong.has(j);
    if (marks.focus.has(j) && !marks.hl.has(j)) lines.push(<line key={`f${j}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeOpacity={0.18} strokeWidth={cell * 0.5} strokeLinecap="round" />);
    if (marks.hl.has(j)) lines.push(<line key={`h${j}`} className="hl" x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={cell * 0.5} strokeLinecap="round" />);
    if (!v) continue;
    // A new bridge is built out from the island it was dragged from, or from both banks when tapped.
    const k = tick.current.edge[j] ?? 0;
    const src = from.current?.j === j ? p.isl[from.current.k] : null;
    const ox = src ? cx(src.c) : (x1 + x2) / 2, oy = src ? cy(src.r) : (y1 + y2) / 2;
    const anim = k && fresh ? (e.horiz ? 'br-build-h' : 'br-build-v') : undefined;
    const off = cell * 0.17;
    const dx = e.horiz ? 0 : off, dy = e.horiz ? off : 0;
    lines.push(
      <g key={`b${j}-${k}`} className={anim} style={anim ? { transformOrigin: `${ox}px ${oy}px` } : undefined}>
        {v === 1
          ? <Plank x1={x1} y1={y1} x2={x2} y2={y2} w={cell * 0.24} width={cell * 0.2} wrong={wrong} />
          : <><Plank x1={x1 - dx} y1={y1 - dy} x2={x2 - dx} y2={y2 - dy} w={cell * 0.24} width={cell * 0.13} wrong={wrong} /><Plank x1={x1 + dx} y1={y1 + dy} x2={x2 + dx} y2={y2 + dy} w={cell * 0.24} width={cell * 0.13} wrong={wrong} /></>}
      </g>,
    );
  }
  const occupied = new Set(p.isl.map((s) => s.r * cols + s.c));
  for (const ed of p.edges) for (let j = 0; j < ed.cells.length; j++) if (st.v[p.edges.indexOf(ed)]) occupied.add(ed.cells[j]);
  // Faint wavelets and dots mark every open square of sea.
  const waves = [];
  const t = Math.max(2, cell * 0.055);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (occupied.has(r * cols + c)) continue;
    if ((r * 7 + c * 3) % 4 === 0) waves.push(<path key={`${r}-${c}`} d={wave(cx(c) + ((r * 5 + c) % 3 - 1) * t, cy(r) + ((r + c * 3) % 3 - 1) * t, t * 1.6)} fill="none" stroke="var(--br-dot)" strokeWidth={1.1} strokeLinecap="round" />);
    else waves.push(<circle key={`${r}-${c}`} cx={cx(c)} cy={cy(r)} r={1} fill="var(--br-dot)" />);
  }
  const islands = p.isl.map((s, k) => {
    const done = doneNow[k], over = sums[k] > s.n;
    const bump = tick.current.isl[k] ?? 0, rip = tick.current.ripple[k] ?? 0;
    return (
      <g key={k}>
        {rip > 0 && fresh && <circle key={`r${rip}`} className="br-ripple" cx={cx(s.c)} cy={cy(s.r)} r={R * 1.15} stroke="var(--br-route)" strokeOpacity={0.5} strokeWidth={2} />}
        <g key={`i${bump}-${solved ? 'w' : ''}`} className={`th-piece${solved ? ' th-wave' : bump && fresh ? ' th-bump' : ''}`} style={solved ? { animationDelay: `${(s.r + s.c) * 55}ms` } : undefined}>
          <Island x={cx(s.c)} y={cy(s.r)} R={R} n={s.n} done={done} over={over} font={R * 1.5} seed={s.r * 13 + s.c * 7} />
        </g>
      </g>
    );
  });

  // Every island can have its bridges and the map still be in separate groups. Once all are green,
  // ring the islands that are not joined to the biggest group, since everything must connect.
  const apart: React.ReactNode[] = [];
  if (!solved && doneNow.every(Boolean)) {
    const group = p.isl.map((_, k) => k);
    const find = (k: number): number => (group[k] === k ? k : (group[k] = find(group[k])));
    p.edges.forEach((e, j) => { if (st.v[j] > 0) group[find(e.a)] = find(e.b); });
    const size = new Map<number, number>();
    p.isl.forEach((_, k) => size.set(find(k), (size.get(find(k)) ?? 0) + 1));
    if (size.size > 1) {
      const main = [...size.entries()].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
      p.isl.forEach((s, k) => { if (find(k) !== main) apart.push(<circle key={`ap${k}`} className="th-pop" pointerEvents="none" cx={cx(s.c)} cy={cy(s.r)} r={R * 1.3} fill="none" stroke="var(--error)" strokeWidth={3} strokeDasharray="5 4" />); });
    }
  }

  const seaId = `brsea${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <div className="pz-board" style={{ width: W, background: 'linear-gradient(180deg, var(--br-sea-hi), var(--br-sea))' }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={onDown} onPointerUp={onUp}
        role="group" aria-label={`${rows} by ${cols} bridges puzzle with ${p.isl.length} islands`}>
        {/* The sea is drawn in the board too, so the header art and thumbnail show it. */}
        <defs><linearGradient id={seaId} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--br-sea-hi)" /><stop offset="1" stopColor="var(--br-sea)" /></linearGradient></defs>
        <rect width={W} height={H} rx={12} fill={`url(#${seaId})`} />
        <g>{waves}</g>
        {lines}
        {islands}
        {apart}
      </svg>
    </div>
  );
}

function Rules() {
  // The board's own pieces: a chart island on the sea, with inked routes between.
  // Digits are islands still short of bridges; a capital letter is one with just enough (A = 1, B = 2 …).
  const draw = (ch: string, s: number) => (ch >= '0' && ch <= '9' ? <Island x={s / 2} y={s / 2} R={s * 0.34} n={+ch} font={s * 0.4} />
    : ch >= 'A' && ch <= 'I' ? <Island x={s / 2} y={s / 2} R={s * 0.34} n={ch.charCodeAt(0) - 64} done font={s * 0.4} /> : null);
  // A bridge between two cells: n planks, inset from the islands.
  const br = (a: [number, number], b: [number, number], n: number, s: number, bad?: boolean) => {
    const [r1, c1] = a, [r2, c2] = b, horiz = r1 === r2, off = n === 2 ? s * 0.09 : 0;
    const x1 = c1 * s + s / 2, y1 = r1 * s + s / 2, x2 = c2 * s + s / 2, y2 = r2 * s + s / 2;
    const ins = s * 0.36;
    const lines = (n === 2 ? [-off, off] : [0]).map((o, k) => horiz
      ? <Plank key={k} x1={Math.min(x1, x2) + ins} x2={Math.max(x1, x2) - ins} y1={y1 + o} y2={y1 + o} w={s * 0.42} wrong={bad} />
      : <Plank key={k} y1={Math.min(y1, y2) + ins} y2={Math.max(y1, y2) - ins} x1={x1 + o} x2={x1 + o} w={s * 0.42} wrong={bad} />);
    return <g key={`${r1}${c1}${r2}${c2}`}>{lines}</g>;
  };
  const G = '3.2/.../1..';
  return (
    <HowTo
      goal="Join all the islands into one group with bridges, giving each island exactly its number of bridges."
      rules={[
        { show: <Scene bare bed="var(--br-sea)" draw={draw} cell={42} frames={[G, G, '3.B/.../1..', 'C.B/.../A..']} under={(k, s) => <g>{k >= 1 && br([0, 0], [0, 2], k >= 2 ? 2 : 1, s)}{k >= 3 && br([0, 0], [2, 0], 1, s)}</g>} />, text: 'Each number says how many bridges leave that island.' },
        { show: <Pair good={<Scene bare bed="var(--br-sea)" draw={draw} cell={30} frames={['2.2/.../2.2']} under={(_k, s) => <g>{br([0, 0], [0, 2], 1, s)}{br([0, 2], [2, 2], 1, s)}{br([2, 2], [2, 0], 1, s)}{br([2, 0], [0, 0], 1, s)}</g>} />} bad={<Scene bare bed="var(--br-sea)" draw={draw} cell={30} frames={[{ g: '.1./1.1/.1.', m: '.../.r./...' }]} under={(_k, s) => <g>{br([0, 1], [2, 1], 1, s, true)}{br([1, 0], [1, 2], 1, s, true)}</g>} />} />, text: 'Bridges run straight across or down, at most two between the same pair. They never cross.' },
        { show: <Pair good={<Scene bare bed="var(--br-sea)" draw={draw} cell={30} frames={['1.2/.../..1']} under={(_k, s) => <g>{br([0, 0], [0, 2], 1, s)}{br([0, 2], [2, 2], 1, s)}</g>} />} bad={<Scene bare bed="var(--br-sea)" draw={draw} cell={30} frames={['1.1/.../1.1']} under={(_k, s) => <g>{br([0, 0], [0, 2], 1, s, true)}{br([2, 0], [2, 2], 1, s, true)}</g>} />} />, text: 'In the end every island is connected to every other one.' },
      ]}
      controls={[['drag', 'Drag from an island to a neighbour for a bridge'], ['tap', 'Or tap the water between them. Again for two, once more to remove.']]}
      notes={['An island turns green when it has just enough bridges, and red if it has too many.', 'Once every island is green, any island not joined to the rest gets a red ring.']}
    />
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
  const I = ({ x, y, n }: { x: number; y: number; n: number }) => <Island x={x} y={y} R={19} n={n} font={18} seed={x * 0.3 + y} />;
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--bridges-sky)" />
      {[0, 1, 2, 3].map((k) => (
        <path key={k} d={`M${-20 + (k % 2) * 30} ${168 + k * 14} q 16 -6 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0`} fill="none" stroke="var(--bridges)" strokeOpacity={0.18} strokeWidth="2" />
      ))}
      {[[118, 104], [226, 112], [320, 120], [40, 98]].map(([x, y], k) => <path key={k} d={wave(x, y, 6)} fill="none" stroke="var(--bridges-wave)" strokeWidth="2" strokeLinecap="round" />)}
      <Plank x1={70} y1={132} x2={170} y2={132} w={10} />
      <Plank x1={170} y1={75} x2={170} y2={132} w={10} />
      <Plank x1={170} y1={68} x2={276} y2={68} w={10} />
      <Plank x1={170} y1={82} x2={276} y2={82} w={10} />
      <Plank x1={276} y1={75} x2={276} y2={146} w={10} />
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
};
