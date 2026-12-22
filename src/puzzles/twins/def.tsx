import { useRef } from 'react';
import { drawRef } from '../fx';
import { boardPoint, Num } from '../frame';
import { BoardProps, cloneSt, holdMs, press, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Pair, Scene } from '../../app/HowTo';
import { CUT, deductions, JOIN, load, piecesMade, TECHNIQUES, Twins, TwinsData } from './engine';
import { useBig } from '../../app/layout';
import { haptic } from '../../app/sound';

const pack = lazyPack<TwinsData>('twins', () => import('../../packs/twins.json'));

/** One square of the bar, milk or dark, with its moulded edge. */
function Square({ s, dark, n, done, over }: { s: number; dark: boolean; n?: number; done?: boolean; over?: boolean }) {
  const k = dark ? 'dark' : 'milk', a = s * 0.14, b = s - a;
  return (
    <g pointerEvents="none">
      <rect width={s + 0.4} height={s + 0.4} fill={`var(--tc-${k})`} />
      <path d={`M0 0H${s}L${b} ${a}H${a}V${b}L0 ${s}Z`} fill={`var(--tc-${k}-hi)`} />
      <path d={`M${s} ${s}H0L${a} ${b}H${b}V${a}L${s} 0Z`} fill={`var(--tc-${k}-lo)`} />
      <rect x={a} y={a} width={b - a} height={b - a} rx={s * 0.05} fill={`var(--tc-${k}-top)`} />
      {done && <rect className="note-in" x={a} y={a} width={b - a} height={b - a} rx={s * 0.05} fill="var(--tc-gold)" opacity={0.22} />}
      {!!n && <Num x={s / 2} y={s / 2} size={s * 0.44} fill={over ? 'var(--tc-over)' : `var(--tc-${k}-ink)`} weight={700}>{n}</Num>}
    </g>
  );
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Twins>) {
  const R = p.rows, C = p.cols, pad = 10;
  const cell = Math.min(58 * useBig(), (width - 2 * pad) / C), W = C * cell + 2 * pad, H = R * cell + 2 * pad;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ base: St; next: St; e: number; mode: number | null; moved: boolean; x: number; y: number; held: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const across = R * (C - 1);
  /** The two ends of an edge. */
  const ends = (e: number) => {
    const i = p.edges[e][0], x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    return e < across ? [x + cell, y, x + cell, y + cell] : [x, y + cell, x + cell, y + cell];
  };
  /** The edge under a point. While dragging it has to be closer, so that crossing a corner doesn't catch side edges. */
  const edgeAt = (x: number, y: number, tight: boolean) => {
    const fx = (x - pad) / cell, fy = (y - pad) / cell, c = Math.round(fx), r = Math.round(fy), dx = Math.abs(fx - c), dy = Math.abs(fy - r);
    const most = tight ? 0.24 : 0.46, clear = tight ? 0.16 : 0;
    if (dx < dy) { const rr = Math.floor(fy); return dx < most && dy > clear && c > 0 && c < C && rr >= 0 && rr < R ? rr * (C - 1) + c - 1 : -1; }
    const cc = Math.floor(fx);
    return dy < most && dx > clear && r > 0 && r < R && cc >= 0 && cc < C ? across + (r - 1) * C + cc : -1;
  };
  const down = (ev: React.PointerEvent) => {
    if (readOnly) return;
    (ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
    const { x, y } = boardPoint(svg, ev, W, H), e = edgeAt(x, y, false);
    const cur: NonNullable<typeof g.current> = { base: st, next: cloneSt(st), e, mode: null, moved: false, x, y, held: false };
    g.current = cur;
    if (e >= 0) cur.timer = setTimeout(() => {
      if (g.current !== cur || cur.moved) return;
      cur.held = true;
      if (!press.alt) haptic(15);
      const next = cloneSt(st);
      next.v[e] = st.v[e] === JOIN ? 0 : JOIN;
      commit(next, 'soft');
    }, holdMs());
  };
  const move = (ev: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.held) return;
    const { x, y } = boardPoint(svg, ev, W, H);
    if (!cur.moved && Math.hypot(x - cur.x, y - cur.y) < cell * 0.2) return;
    if (!cur.moved) { cur.moved = true; clearTimeout(cur.timer); }
    // Walk the way the finger went, so quick strokes leave no gaps.
    const n = Math.max(1, Math.ceil(Math.hypot(x - cur.x, y - cur.y) / (cell * 0.15)));
    let hit = false;
    for (let k = 1; k <= n; k++) {
      const e = edgeAt(cur.x + ((x - cur.x) * k) / n, cur.y + ((y - cur.y) * k) / n, true);
      if (e < 0) continue;
      cur.mode ??= cur.next.v[e] === CUT ? 0 : CUT;
      if (cur.next.v[e] !== cur.mode && (cur.mode === CUT || cur.next.v[e] === CUT)) { cur.next.v[e] = cur.mode; hit = true; }
    }
    cur.x = x; cur.y = y;
    if (hit) preview(cloneSt(cur.next));
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.held) return;
    preview(null);
    if (cur.moved) { if (cur.mode !== null) commit(cur.next, cur.mode === CUT ? 'place' : 'soft'); return; }
    if (cur.e < 0) return;
    const next = cloneSt(st), v = st.v[cur.e];
    next.v[cur.e] = v === 0 ? CUT : v === CUT ? JOIN : 0;
    commit(next, v === 0 ? 'place' : 'soft');
  };
  const cancel = () => { clearTimeout(g.current?.timer); g.current = null; preview(null); };

  // A piece broken clean off, with two halves alike, takes on a golden sheen.
  const made = piecesMade(p, st.v), cells = new Map<number, number[]>();
  made.forEach((k, i) => cells.set(k, [...(cells.get(k) ?? []), i]));
  const loose = new Set<number>(p.edges.flatMap(([a, b], e) => (st.v[e] === CUT && made[a] === made[b] ? [made[a]] : [])));
  const whole = new Set([...cells].filter(([k, cs]) => !loose.has(k) && cs.length <= 2 * p.max && p.cover.byCell[cs[0]].some((o) => p.cover.opts[o].cells.length === cs.length && p.cover.opts[o].cells.every((x, j) => x === cs[j]))).map(([k]) => k));
  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
        role="group" aria-label={`Chocolate bar of ${R} by ${C} squares`} style={{ touchAction: 'none', borderRadius: 10 }}>
        <rect width={W} height={H} rx={10} fill="var(--tc-foil)" />
        <path d={`M0 ${H * 0.2}L${W * 0.16} 0M0 ${H * 0.62}L${W * 0.5} 0M${W * 0.3} ${H}L${W} ${H * 0.26}M${W * 0.78} ${H}L${W} ${H * 0.72}`} stroke="var(--tc-foil-hi)" strokeWidth={3} />
        {p.dark.map((d, i) => (
          <g key={i} transform={`translate(${pad + (i % C) * cell} ${pad + Math.floor(i / C) * cell})`}><Square s={cell} dark={!!d} n={p.nums[i]} done={whole.has(made[i])} /></g>
        ))}
        {p.edges.map((_, e) => {
          const v = st.v[e], hl = marks.hl.has(e), focus = marks.focus.has(e) && !hl;
          if (!v && !hl && !focus) return null;
          const [x1, y1, x2, y2] = ends(e), mx = (x1 + x2) / 2, my = (y1 + y2) / 2, wrong = marks.wrong.has(e), up2 = x1 === x2;
          return (
            <g key={e} pointerEvents="none" strokeLinecap="round">
              {v === CUT && <><line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--tc-crack)" strokeWidth={cell * 0.17} /><line ref={drawRef} pathLength={1} x1={x1} y1={y1} x2={x2} y2={y2} stroke={wrong ? 'var(--error)' : 'var(--tc-foil)'} strokeWidth={cell * 0.115} /></>}
              {v === JOIN && <g className="note-in"><circle cx={mx} cy={my} r={cell * 0.085} fill={wrong ? 'var(--error)' : 'var(--tc-join)'} stroke="var(--tc-crack)" strokeWidth={1} /></g>}
              {hl && <line className="hl" x1={x1 + (up2 ? 0 : 4)} y1={y1 + (up2 ? 4 : 0)} x2={x2 - (up2 ? 0 : 4)} y2={y2 - (up2 ? 4 : 0)} stroke="var(--tc-hint)" strokeWidth={cell * 0.13} />}
              {focus && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--tc-hint)" strokeWidth={3} strokeDasharray="4 6" />}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Scenes: "m" milk and "d" dark squares; breaks are drawn between different letters of the piece map. */
function Rules() {
  const S = ({ g, map, nums = {}, cell = 34 }: { g: string; map: string[]; nums?: Record<string, number>; cell?: number }) => (
    <Scene bare bed="var(--tc-foil)" gap={0} cell={cell} frames={map.map(() => g)}
      draw={(ch, s, i) => <Square s={s} dark={ch === 'd'} n={nums[i]} />}
      over={(k, s) => {
        const rows = map[k].split('/');
        let d = '';
        rows.forEach((row, r) => [...row].forEach((ch, c) => { if (row[c + 1] && row[c + 1] !== ch) d += `M${(c + 1) * s} ${r * s}v${s}`; if (rows[r + 1] && rows[r + 1][c] !== ch) d += `M${c * s} ${(r + 1) * s}h${s}`; }));
        return <g fill="none" strokeLinecap="round"><path d={d} stroke="var(--tc-crack)" strokeWidth={s * 0.17} /><path d={d} stroke="var(--tc-foil)" strokeWidth={s * 0.115} /></g>;
      }} />
  );
  return (
    <HowTo
      goal="Break the whole bar into pieces that are half milk, half dark."
      rules={[
        { show: <Pair good={<S g="mmd/mdd" map={['aaa/aaa']} />} bad={<S g="mmm/mdd" map={['aaa/aaa']} />} />, text: 'Each piece has one milk half and one dark half, and the two are exactly the same shape and size.' },
        { show: <S g="mmmd/mddd" map={['aaaa/aaaa']} />, text: 'One half may be turned or flipped to match the other.' },
        { show: <S g="mdmm/dmdd" nums={{ 0: 1, 6: 2 }} map={['aaaa/aaaa', 'aabb/ccbb']} />, text: 'A number is how many squares of its own colour are in its piece. Not every piece has one.' },
      ]}
      controls={[['line', 'Drag along the grooves to break the bar. Drag over breaks to mend them.'], ['tap', 'Tap a groove: break, joined, then clear'], ['hold', 'Mark a groove as joined']]}
    />
  );
}

function About() {
  return (
    <>
      <p>A recent Japanese puzzle, thought up in 2018 by a reader of a puzzle magazine and known as Double Choco. Every piece is a pair of twins: one light, one dark, sometimes turned or seen in a mirror.</p>
      <p>Look for a lone square of one colour hemmed in by the other. It can only be a whole half on its own, so its twin is a single square as well.</p>
    </>
  );
}

export const twins: PuzzleDef<TwinsData, Twins> = {
  id: 'twins',
  name: 'Twins',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  empty: (p) => ({ v: new Uint8Array(p.edges.length) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && (x === CUT) !== (sol[i] === CUT)) w.push(i); }); return w; },
  solved: (_p, st, sol) => sol.every((x, i) => (st.v[i] === CUT) === (x === CUT)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  creditMax: 14,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--twins)', tint: 'var(--twins-tint)', ink: 'var(--twins-ink)', sky: 'var(--twins-sky)', fade: 'var(--twins-fade)' },
  kicker: 'Japan · 2018',
  intro: 'Share out a chocolate bar. Every piece gets a milk half and a dark half, and the two are twins.',
};
