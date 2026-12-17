import { useId, useMemo, useRef } from 'react';
import { BoardProps, PuzzleDef } from '../kit';
import { useMarkGesture } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std, Walls, starD } from '../../app/HowTo';
import { deductions, DOT, load, STAR, Stars, StarsData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { UnitSweeps, useFreshDone } from '../fx';

const pack = lazyPack<StarsData>('stars', () => import('../../packs/stars.json'));

/** A five-pointed star centred at (cx, cy). */
export function starPath(cx: number, cy: number, R: number, inner = 0.45) {
  const r = R * inner;
  let d = '';
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rad = k % 2 ? r : R;
    d += `${k ? 'L' : 'M'}${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`;
  }
  return d + 'Z';
}

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<Stars>) {
  const N = p.size;
  // The board runs to the card edge; the card's own rounded corners clip it.
  const pad = 0;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * W) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const gesture = useMarkGesture({ st, commit, preview, readOnly, cellAt, editable: () => true, thing: STAR, out: DOT });

  const uid = `st${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // A star clashes when its row, column or region holds too many, or it touches another star.
  const clash = useMemo(() => {
    const out = new Set<number>(), rows = new Map<number, number[]>(), cols = new Map<number, number[]>(), regs = new Map<number, number[]>();
    const add = (m: Map<number, number[]>, k: number, i: number) => { const a = m.get(k) ?? []; a.push(i); m.set(k, a); };
    for (let i = 0; i < N * N; i++) if (st.v[i] === STAR) {
      add(rows, Math.floor(i / N), i); add(cols, i % N, i); add(regs, p.region[i], i);
      const r = Math.floor(i / N), c = i % N;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if ((dr || dc) && rr >= 0 && cc >= 0 && rr < N && cc < N && st.v[rr * N + cc] === STAR) out.add(i);
      }
    }
    for (const m of [rows, cols, regs]) for (const a of m.values()) if (a.length > p.k) a.forEach((i) => out.add(i));
    return out;
  }, [st, p, N]);
  // Faint stardust, placed the same way every time.
  const dust = useMemo(() => {
    const out: [number, number, number, number][] = [];
    let h = N * 7919;
    const rnd = () => { h = (h * 1103515245 + 12345) & 0x7fffffff; return h / 0x7fffffff; };
    for (let k = 0; k < N * N * 2; k++) out.push([rnd(), rnd(), 0.5 + rnd() * 0.6, 0.2 + rnd() * 0.4]);
    return out;
  }, [N]);

  // Rows, columns and regions that hold their full count of stars, none of them clashing.
  const done = useMemo(() => {
    const cnt = new Map<string, number>(), bad = new Set<string>();
    for (let i = 0; i < N * N; i++) if (st.v[i] === STAR) {
      for (const u of [`r${Math.floor(i / N)}`, `c${i % N}`, `g${p.region[i]}`]) { cnt.set(u, (cnt.get(u) ?? 0) + 1); if (clash.has(i)) bad.add(u); }
    }
    return [...cnt].filter(([u, n]) => n === p.k && !bad.has(u)).map(([u]) => u);
  }, [st, p, N, clash]);
  const fresh = useFreshDone(solved ? [] : done);
  const unitCells = (u: string) => {
    const k = Number(u.slice(1)), out: number[] = [];
    for (let i = 0; i < N * N; i++) if (u[0] === 'r' ? Math.floor(i / N) === k : u[0] === 'c' ? i % N === k : p.region[i] === k) out.push(i);
    return out;
  };
  // Once solved, a faint line joins the stars like a chart's constellation, nearest star to nearest star.
  const constellation = useMemo(() => {
    if (!solved) return '';
    const left = [];
    for (let i = 0; i < N * N; i++) if (st.v[i] === STAR) left.push(i);
    if (left.length < 2) return '';
    const at = (i: number) => [pad + (i % N) * cell + cell / 2, pad + Math.floor(i / N) * cell + cell / 2];
    let cur = left.shift()!, d = `M${at(cur).join(' ')}`;
    while (left.length) {
      const [x, y] = at(cur);
      let best = 0, bd = Infinity;
      left.forEach((j, k) => { const [a, b] = at(j), dd = (a - x) ** 2 + (b - y) ** 2; if (dd < bd) { bd = dd; best = k; } });
      cur = left.splice(best, 1)[0];
      d += `L${at(cur).join(' ')}`;
    }
    return d;
  }, [solved, st, N, cell]);

  const els = [];
  const lines = [];
  els.push(<rect key="sky" x={pad} y={pad} width={N * cell} height={N * cell} fill="var(--st-cell)" />);
  dust.forEach(([dx, dy, r, o], k) => els.push(<circle key={`u${k}`} cx={pad + dx * N * cell} cy={pad + dy * N * cell} r={r} fill="var(--st-dust)" opacity={o} />));
  els.push(<UnitSweeps key="sweep" fresh={fresh} cells={unitCells} cellBox={(i) => [pad + (i % N) * cell, pad + Math.floor(i / N) * cell, cell, cell]} color="var(--st-glow)" inset={1.5} radius={4} step={34} />);
  if (constellation) els.push(<path key="const" className="st-const" d={constellation} pathLength={1} fill="none" stroke="var(--st-core)" strokeWidth={Math.max(1, cell * 0.02)} strokeLinejoin="round" strokeLinecap="round" pointerEvents="none" />);
  for (let i = 0; i < N * N; i++) {
    const c = i % N, r = Math.floor(i / N);
    const x = pad + c * cell, y = pad + r * cell;
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={6} fill="var(--accent)" fillOpacity={0.25} />);
    const v = st.v[i];
    if (v === STAR) {
      const bad = marks.wrong.has(i) || clash.has(i), cx = x + cell / 2, cy = y + cell / 2;
      els.push(
        <g key={`s${i}`} className={solved ? 'st-twinkle' : undefined} style={solved ? { animationDelay: `${(r + c) * 70 + 250}ms` } : undefined}>
          <circle className="st-halo" cx={cx} cy={cy} r={cell * 0.42} fill={`url(#${uid}${bad ? 'e' : 'g'})`} />
          <path className="st-core" d={starPath(cx, cy + cell * 0.025, cell * 0.29, 0.42)} fill={bad ? 'var(--st-clash)' : `url(#${uid}f)`}
            stroke={bad ? 'var(--st-clash)' : 'var(--st-star)'} strokeWidth={cell * 0.035} strokeLinejoin="round" />
          <path className="st-glint" d={`M${cx + cell * 0.2} ${cy - cell * 0.36}v${cell * 0.24}M${cx + cell * 0.08} ${cy - cell * 0.24}h${cell * 0.24}`}
            stroke="var(--st-core)" strokeWidth={cell * 0.028} strokeLinecap="round" />
        </g>,
      );
    }
    if (v === DOT) { const d = Math.max(4, cell * 0.1); els.push(<path key={`d${i}`} className="mark-in" d={`M${x + cell / 2 - d} ${y + cell / 2}h${2 * d}M${x + cell / 2} ${y + cell / 2 - d}v${2 * d}`} stroke="var(--st-no)" strokeWidth={Math.max(2.2, cell * 0.0368)} strokeLinecap="round" />); }
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={6} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    // A faint chart grid inside a region, pale-blue lines between regions.
    if (c + 1 < N) {
      const thick = p.region[i] !== p.region[i + 1];
      lines.push(<path key={`v${i}`} d={`M${x + cell} ${y}V${y + cell}`} stroke={thick ? 'var(--st-edge)' : 'var(--st-grid)'} strokeWidth={thick ? 2.4 : 1} strokeLinecap="round" />);
    }
    if (r + 1 < N) {
      const thick = p.region[i] !== p.region[i + N];
      lines.push(<path key={`h${i}`} d={`M${x} ${y + cell}H${x + cell}`} stroke={thick ? 'var(--st-edge)' : 'var(--st-grid)'} strokeWidth={thick ? 2.4 : 1} strokeLinecap="round" />);
    }
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--st-sky)', overflow: 'hidden' }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} {...gesture} role="group" aria-label={`${N} by ${N} star puzzle, ${p.k} per line`} style={{ touchAction: 'none' }}>
        <defs>
          <radialGradient id={`${uid}g`}><stop offset="0" stopColor="var(--st-glow)" stopOpacity="0.38" /><stop offset="1" stopColor="var(--st-glow)" stopOpacity="0" /></radialGradient>
          <linearGradient id={`${uid}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--st-core)" /><stop offset="1" stopColor="var(--st-star)" /></linearGradient>
          <radialGradient id={`${uid}e`}><stop offset="0" stopColor="var(--st-clash)" stopOpacity="0.6" /><stop offset="1" stopColor="var(--st-clash)" stopOpacity="0" /></radialGradient>
        </defs>
        {els}{lines}
      </svg>
    </div>
  );
}

function Rules() {
  const star = (ch: string, s: number) => (ch === '*' ? <path d={starD(s / 2, s / 2 + s * 0.02, s * 0.36)} fill="var(--stars-star)" stroke="var(--stars-star-edge)" strokeWidth={1.2} strokeLinejoin="round" /> : undefined);
  const { draw } = std({ extra: star });
  const walls = (_: number, s: number) => <Walls map="aabb/cabb/ccdd/ccdd" s={s} color="var(--stars-wall)" />;
  return (
    <HowTo
      goal="Place stars so every row, column and region has its number of stars, and no two stars touch."
      rules={[
        { show: <Scene draw={draw} cell={34} over={walls} frames={['..../..../..../....', '.*../..../..../....', '.*../...*/..../....', '.*../...*/*.../....', '.*../...*/*.../..*.']} />, text: 'Every row, every column and every outlined region holds the same number of stars: one, or two on the biggest boards.' },
        { show: <Pair good={<Scene draw={draw} cell={30} frames={['*../..*/...']} />} bad={<Scene draw={draw} cell={30} frames={[{ g: '*../.*./...', m: 'r../.r./...' }]} />} />, text: 'Stars never touch, not even at a corner.' },
      ]}
      controls={[['tap', 'Star, then a plus (no star), then clear'], ['hold', 'A plus straight away'], ['drag', 'Plus several cells. Start on a plus to clear.']]}
    />
  );
}

function About() {
  return (
    <>
      <p>This puzzle was first published in 2003 at the World Puzzle Championship in the Netherlands, and it quickly became a favourite in contests because the rules fit in one sentence.</p>
      <p>Most of the reasoning is about room: which regions are squeezed into which rows, and where a star would leave somebody with nowhere to go.</p>
    </>
  );
}

function Art() {
  const s = 46, ox = 22, oy = 8, n = 7;
  const reg = [
    0, 0, 1, 1, 1, 2, 2,
    0, 3, 3, 1, 2, 2, 4,
    0, 3, 5, 5, 5, 4, 4,
    6, 6, 5, 0, 5, 4, 1,
    6, 2, 2, 0, 3, 3, 1,
    6, 6, 2, 4, 4, 3, 5,
  ];
  const stars = [1, 10, 19, 35, 26];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--stars-sky)" />
      {reg.map((g, i) => <rect key={i} x={ox + (i % n) * s} y={oy + Math.floor(i / n) * s} width={s} height={s} fill={`var(--stars-r${g % 6})`} stroke="var(--stars-grid)" strokeWidth="1" />)}
      {stars.map((i) => <path key={i} d={starPath(ox + (i % n) * s + s / 2, oy + Math.floor(i / n) * s + s / 2 + 1, s * 0.36)} fill="var(--stars-star)" stroke="var(--stars-star-edge)" strokeWidth="1.2" strokeLinejoin="round" />)}
    </svg>
  );
}

export const stars: PuzzleDef<StarsData, Stars> = {
  id: 'stars',
  name: 'Stars',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size} · ${p.k === 1 ? 'one' : 'two'} per line`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === STAR) === (sol[i] === STAR)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === STAR ? STAR : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--stars)', tint: 'var(--stars-tint)', ink: 'var(--stars-ink)', sky: 'var(--stars-sky)', fade: 'var(--stars-fade)' },
  kicker: 'Netherlands · 2003',
  intro: 'One star in every row, column and region (two on the big boards), and no two stars touching. Simple to say, satisfying to crack.',
};
