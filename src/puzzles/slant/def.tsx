import { useMemo, useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, cyc3 } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { BACK, deductions, FWD, load, loopCells, Slant, SlantData, TECHNIQUES, touching } from './engine';
import { fill } from './generator';
import { makeRng } from '../../engine/rng';
import { useBig } from '../../app/layout';

const pack = lazyPack<SlantData>('slant', () => import('../../packs/slant.json'));

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Slant>) {
  const R = p.rows, C = p.cols;
  const pad = 20;
  const cell = Math.min(52 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const down = useRef<number>(-1);
  // A closed loop breaks the rules for everyone to see, like an over-full number.
  const loop = useMemo(() => loopCells(p, st.v), [p, st]);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= C || rr >= R ? -1 : rr * C + c;
  };
  const onDown = (e: React.PointerEvent) => { if (!readOnly) down.current = cellAt(e); };
  const onUp = (e: React.PointerEvent) => {
    const i = down.current;
    down.current = -1;
    if (i < 0 || cellAt(e) !== i) return;
    const next = cloneSt(st);
    next.v[i] = cyc3(st.v[i], BACK, FWD);
    commit(next, next.v[i] ? 'place' : 'soft');
  };

  const els: React.ReactNode[] = [], lines: React.ReactNode[] = [], grid: React.ReactNode[] = [], clues: React.ReactNode[] = [];
  // Each tree of joined threads gets its own colour, keyed to its lowest corner so it holds steady while you play.
  const root = Array.from({ length: (R + 1) * (C + 1) }, (_, k) => k);
  const find = (k: number): number => (root[k] === k ? k : (root[k] = find(root[k])));
  const ends = (i: number, v: number) => { const c = i % C, r = Math.floor(i / C), a = r * (C + 1) + c; return v === BACK ? [a, a + C + 2] : [a + 1, a + C + 1]; };
  for (let i = 0; i < R * C; i++) if (st.v[i]) { const [a, b] = ends(i, st.v[i]).map(find); if (a !== b) root[Math.max(a, b)] = Math.min(a, b); }
  const tw = Math.max(3, cell * 0.075), sh = Math.max(1, cell * 0.03);
  for (let i = 0; i < R * C; i++) {
    const c = i % C, r = Math.floor(i / C);
    const x = pad + c * cell, y = pad + r * cell;
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={6} fill="var(--accent)" fillOpacity={0.14} />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={6} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    const v = st.v[i];
    if (v) {
      const bad = marks.wrong.has(i) || loop.has(i);
      const d = v === BACK ? `M${x} ${y}L${x + cell} ${y + cell}` : `M${x + cell} ${y}L${x} ${y + cell}`;
      const col = bad ? 'var(--error)' : `var(--sl-t${(find(ends(i, v)[0]) * 5) % 7})`;
      lines.push(<g key={`l${i}`} className="ink-drop"><path d={d} transform={`translate(0 ${sh})`} stroke="var(--sl-shadow)" strokeWidth={tw} strokeLinecap="round" />
        <path d={d} stroke={col} strokeWidth={tw} strokeLinecap="round" style={{ transition: 'stroke 250ms ease' }} /></g>);
    }
  }
  for (let k = 1; k < C; k++) grid.push(<path key={`gv${k}`} d={`M${pad + k * cell} ${pad}V${pad + R * cell}`} stroke="var(--sl-weave)" strokeWidth={1} />);
  for (let k = 1; k < R; k++) grid.push(<path key={`gh${k}`} d={`M${pad} ${pad + k * cell}H${pad + C * cell}`} stroke="var(--sl-weave)" strokeWidth={1} />);
  const rad = Math.min(pad - 3, Math.max(10, cell * 0.29));
  p.clues.forEach((n, k) => {
    const x = pad + (k % (C + 1)) * cell, y = pad + Math.floor(k / (C + 1)) * cell;
    if (n < 0) { clues.push(<circle key={`n${k}`} cx={x} cy={y} r={Math.max(2.2, cell * 0.065)} fill="var(--sl-nail)" pointerEvents="none" />); return; }
    const { on, open } = touching(p, st.v, k);
    const over = on > n, done = !over && on === n && !open;
    clues.push(
      <g key={`c${k}`} pointerEvents="none">
        <circle cx={x} cy={y} r={rad} fill={over ? 'var(--sl-peg-over)' : done ? 'var(--sl-peg-done)' : 'var(--sl-peg)'} style={{ transition: 'fill 250ms ease' }} />
        <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={rad * 1.27} fontWeight={700} fill={over ? '#fff' : done ? 'var(--sl-peg-done-ink)' : 'var(--sl-peg-ink)'} className="num">{n}</text>
      </g>,
    );
  });

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--sl-linen)' }}>
      <svg ref={svg} className="pz-svg" data-grid={`${pad},${pad},${cell},${C},${R}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={onDown} onPointerUp={onUp}
        onPointerCancel={() => { down.current = -1; }} role="group" aria-label={`${R} by ${C} slant puzzle`} style={{ touchAction: 'none', overflow: 'visible' }}>
        <rect width={W} height={H} rx={cell * 0.24} fill="var(--sl-linen)" />
        {grid}{els}{lines}{clues}
      </svg>
    </div>
  );
}

function Rules() {
  // "l" runs top left to bottom right, "r" the other way.
  const slash = (ch: string, s: number, bad?: boolean) => {
    const p = s * 0.12;
    const d = ch === 'l' ? `M${p} ${p}L${s - p} ${s - p}` : `M${s - p} ${p}L${p} ${s - p}`;
    return <path d={d} stroke={bad ? 'var(--error)' : 'var(--slant-ink)'} strokeWidth={3} strokeLinecap="round" />;
  };
  const draw = (ch: string, s: number) => (ch === 'l' || ch === 'r' ? slash(ch, s) : ch === 'L' || ch === 'R' ? slash(ch.toLowerCase(), s, true) : null);
  const corners = (pts: [number, number, number][]) => (_k: number, s: number) => (
    <g>{pts.map(([r, c, n]) => (
      <g key={`${r}${c}`}>
        <circle cx={c * s} cy={r * s} r={s * 0.2} fill="var(--card)" stroke="var(--slant-ink)" strokeWidth={1.6} />
        <text x={c * s} y={r * s + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.24} fontWeight={700} fill="var(--slant-ink)" className="num">{n}</text>
      </g>
    ))}</g>
  );
  return (
    <HowTo
      goal="Draw a diagonal in every cell so every corner number is right and the lines never close a loop."
      rules={[
        { show: <Scene draw={draw} cell={46} frames={['../..', 'l./..', 'lr/..', 'lr/r.', 'lr/rr']} over={corners([[1, 1, 3], [0, 1, 0], [2, 2, 0]])} />, text: 'Draw a diagonal in every cell. A number on a corner says how many lines touch it.' },
        { show: <Pair good={<Scene draw={draw} cell={34} frames={['ll/ll']} />} bad={<Scene draw={draw} cell={34} frames={[{ g: 'RL/LR', m: 'rr/rr' }]} />} />, text: 'The lines never close into a loop, of any size.' },
      ]}
      controls={[['tap', 'A line one way, then the other, then clear']]}
      notes={['A number fades once it is finished, and turns red if too many lines touch it.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This diagonal puzzle comes from Japan, where its name is a playful pun built on the word for diagonal. It reached a wider audience through puzzle collections and apps, where it usually goes by its plain English name.</p>
      <p>It is a puzzle about corners: every number constrains the four cells around it, and the no-loop rule ties distant lines together, so a single small 1 can settle a long chain of cells.</p>
    </>
  );
}

// A fixed loop-free scene for the art, with a few true corner numbers.
const ART = (() => {
  const v = fill(6, 7, makeRng(11));
  const p = load({ rows: 6, cols: 7, clues: [] });
  const nums = [[1, 1], [1, 4], [2, 2], [3, 5], [4, 1], [5, 4], [2, 6]].map(([r, c]) => [r, c, touching(p, v, r * 8 + c).on]);
  return { v, nums };
})();

function Art() {
  const s = 40, ox = 43, oy = 14;
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--sl-sky)" />
      <rect x={ox} y={oy} width={7 * s} height={6 * s} rx="12" fill="var(--sl-tile)" stroke="var(--sl-grid)" strokeWidth="1.4" />
      {Array.from({ length: 6 }, (_, k) => <path key={`v${k}`} d={`M${ox + (k + 1) * s} ${oy}v${6 * s}`} stroke="var(--sl-grid)" />)}
      {Array.from({ length: 5 }, (_, k) => <path key={`h${k}`} d={`M${ox} ${oy + (k + 1) * s}h${7 * s}`} stroke="var(--sl-grid)" />)}
      {Array.from(ART.v, (g, i) => {
        const x = ox + (i % 7) * s, y = oy + Math.floor(i / 7) * s;
        return <path key={i} d={g === BACK ? `M${x + 5} ${y + 5}L${x + s - 5} ${y + s - 5}` : `M${x + s - 5} ${y + 5}L${x + 5} ${y + s - 5}`} stroke="var(--sl-line)" strokeWidth="3.4" strokeLinecap="round" />;
      })}
      {ART.nums.map(([r, c, n]) => (
        <g key={`${r},${c}`}>
          <circle cx={ox + c * s} cy={oy + r * s} r="9" fill="var(--sl-tile)" stroke="var(--sl-dot)" strokeWidth="1.4" />
          <text x={ox + c * s} y={oy + r * s + 0.5} textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="700" fill="var(--slant-ink)" style={{ fontFamily: 'var(--font)' }}>{n}</text>
        </g>
      ))}
    </svg>
  );
}

export const slant: PuzzleDef<SlantData, Slant> = {
  id: 'slant',
  name: 'Slant',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (p, st) => `${st.v.filter((x) => x > 0).length} of ${p.rows * p.cols} cells filled`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 4,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--slant)', tint: 'var(--slant-tint)', ink: 'var(--slant-ink)', sky: 'var(--sl-sky)', fade: 'var(--slant-fade)' },
  kicker: 'Japan · modern',
  intro: 'Draw a diagonal in every cell. Corner numbers count the lines that touch them, and no lines may close a loop.',
  howTo: 'Tap a cell to draw a line, again to turn it, once more to clear it.',
};
