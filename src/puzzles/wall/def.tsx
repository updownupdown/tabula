import { useId, useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, cyc3, PuzzleDef, St } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, SHADE_CONTROLS } from '../../app/HowTo';
import { deductions, EMPTY, load, runs, SHADED, TECHNIQUES, Wall, WallData } from './engine';
import { useBig } from '../../app/layout';
import { outline } from '../shapes';
import { HintRing, tuftPath } from '../theme';

const pack = lazyPack<WallData>('wall', () => import('../../packs/wall.json'));

/** A clue's numbers: one large, or two to four small ones in a tidy cluster. */
function ClueText({ x, y, s, nums, fill }: { x: number; y: number; s: number; nums: number[]; fill: string }) {
  const spots = nums.length === 1 ? [[0, 0]] : nums.length === 2 ? [[-0.19, 0], [0.19, 0]] : nums.length === 3 ? [[-0.19, -0.18], [0.19, -0.18], [0, 0.2]] : [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.2], [0.19, 0.2]];
  const size = nums.length === 1 ? 0.54 : nums.length === 2 ? 0.46 : 0.37;
  return (
    <g style={{ fill, transition: 'fill .25s' }}>
      {nums.map((n, k) => (
        <text key={k} x={x + s / 2 + spots[k][0] * s} y={y + s / 2 + spots[k][1] * s + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * size} fontWeight={700} className="num">{n}</text>
      ))}
    </g>
  );
}

/** A clue on its stone: cream while there is work left around it, lawn green once it is settled. */
function Stone({ x, y, s, nums, state }: { x: number; y: number; s: number; nums: number[]; state: 'open' | 'done' | 'dead' }) {
  const g = s * 0.08, w = s - 2 * g, done = state === 'done', ease = { transition: 'fill .25s' };
  return (
    <g>
      <rect x={x + g} y={y + g + s * 0.05} width={w} height={w} rx={s * 0.18} style={{ ...ease, fill: done ? 'var(--wl-done-lip)' : 'var(--wl-stone-lip)' }} />
      <rect x={x + g} y={y + g} width={w} height={w} rx={s * 0.18} style={{ ...ease, fill: done ? 'var(--wl-done)' : 'var(--wl-stone)' }} />
      <ClueText x={x} y={y} s={s} nums={nums} fill={state === 'dead' ? 'var(--error)' : done ? 'var(--wl-done-ink)' : 'var(--wl-ink)'} />
    </g>
  );
}

/** Garden wall over a set of cells: touching cells join into one run of brick, edged with pale coping stones. */
function Bricks({ cells, cols, ox, oy, s }: { cells: number[]; cols: number; ox: number; oy: number; s: number }) {
  const id = useId();
  if (!cells.length) return null;
  const on = new Set(cells), d = outline(cells, cols, s, ox, oy, s * 0.03, s * 0.12);
  // Four courses to a cell and two bricks along it. Every other course is moved on by half a brick, so bricks cross the joins.
  const h = s / 4, w = s / 2, m = s * 0.013;
  const brick = (i: number) => {
    const r = Math.floor(i / cols), c = i % cols, out: ReactElement[] = [];
    for (let k = 0; k < 4; k++) {
      // A brick across a join belongs to the cell on its left, when that is wall too.
      const from = k % 2 ? (c && on.has(i - 1) ? 0.5 : -0.5) : 0;
      for (let q = from; q < 2; q++) {
        const row = r * 4 + k, at = c * 2 + Math.floor(q);
        const tone = (((row * 7 + at * 13 + ((row * at) % 5)) % 5) + 5) % 5 + 1;
        out.push(<rect key={`${k}${q}`} x={ox + c * s + q * w + m} y={oy + r * s + k * h + m} width={w - 2 * m} height={h - 2 * m} rx={s * 0.025} fill={`var(--wl-b${tone})`} />);
      }
    }
    return out;
  };
  return (
    <g>
      <path d={d} transform={`translate(${s * 0.07} ${s * 0.13})`} fill="var(--wl-shadow)" />
      <path d={d} fill="var(--wl-mortar2)" />
      <clipPath id={id}><path d={d} /></clipPath>
      <g clipPath={`url(#${id})`}>{cells.map((i) => <g key={i} className="brick-in">{brick(i)}</g>)}</g>
      <path d={outline(cells, cols, s, ox, oy, s * 0.07, s * 0.09)} fill="none" stroke="var(--wl-coping)" strokeWidth={s * 0.072} strokeLinejoin="round" />
      <path d={d} fill="none" stroke="var(--wl-mortar2)" strokeWidth={Math.max(0.8, s * 0.02)} />
    </g>
  );
}

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<Wall>) {
  const N = p.size;
  const pad = 8;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const isClue = (i: number) => !!p.clues[i];

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * W) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  // One control, as in the other shading puzzles: a tap cycles wall, grass, unknown; hold for grass; drag to paint.
  const gr = useRef<{ start: number; val: number; painting: boolean; long: boolean; timer?: ReturnType<typeof setTimeout>; next: St } | null>(null);
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0 || isClue(i)) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const cur = { start: i, val: cyc3(st.v[i], SHADED, EMPTY), painting: false, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined, next: cloneSt(st) };
    cur.timer = holdMark(() => gr.current === cur && !cur.painting, () => { cur.long = true; cur.painting = true; cur.val = st.v[i] === EMPTY ? 0 : EMPTY; cur.next.v[i] = cur.val; preview(cloneSt(cur.next)); });
    gr.current = cur;
  };
  const move = (e: React.PointerEvent) => {
    const cur = gr.current;
    if (!cur) return;
    const i = cellAt(e);
    if (i < 0 || isClue(i) || (i === cur.start && !cur.painting)) return;
    if (!cur.painting) { cur.painting = true; clearTimeout(cur.timer); cur.next.v[cur.start] = cur.val; }
    if (cur.next.v[i] !== cur.val) { cur.next.v[i] = cur.val; preview(cloneSt(cur.next)); }
  };
  const up = () => {
    const cur = gr.current;
    gr.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (!cur.painting) cur.next.v[cur.start] = cur.val;
    commit(cur.next, cur.val === SHADED ? 'place' : 'soft');
  };
  const handlers = { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: () => { if (gr.current) clearTimeout(gr.current.timer); gr.current = null; preview(null); } };

  const tiles: ReactElement[] = [], wrongs: ReactElement[] = [], over: ReactElement[] = [], nums: ReactElement[] = [];
  const g = Math.max(1.2, cell * 0.03), rx = cell * 0.13, wallCells: number[] = [];
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), c = i % N;
    const x = pad + c * cell, y = pad + r * cell, v = st.v[i];
    const wrong = marks.wrong.has(i);
    if (isClue(i)) {
      let m = 0, grass = 0, open = false;
      p.ring[i].forEach((j, k) => { if (j >= 0 && st.v[j] === SHADED) m |= 1 << k; if (j >= 0 && st.v[j] === EMPTY) grass |= 1 << k; if (j >= 0 && !st.v[j] && !p.clues[j]) open = true; });
      // Red as soon as no way of finishing the cells around it can match its numbers.
      const dead = !solved && !(p.fits.get(i) ?? []).some((f) => (f & m) === m && !(f & grass));
      const done = !dead && !open && runs(m).join(',') === p.clues[i]!.join(',');
      nums.push(<Stone key={`n${i}`} x={x} y={y} s={cell} nums={p.clues[i]!} state={dead ? 'dead' : done ? 'done' : 'open'} />);
    } else if (v === SHADED) {
      if (wrong) wrongs.push(<rect key={`b${i}`} className="brick-in" x={x + g} y={y + g} width={cell - 2 * g} height={cell - 2 * g} rx={rx} fill="var(--error)" />);
      else wallCells.push(i);
    } else if (v === EMPTY) {
      // Settled as grass: the lawn itself, with a few blades and a daisy.
      const k = cell / 100, dx = ((i * 37) % 11) / 11 - 0.5, dy = ((i * 53) % 7) / 7 - 0.5;
      if (wrong) wrongs.push(<rect key={`b${i}`} x={x + g} y={y + g} width={cell - 2 * g} height={cell - 2 * g} rx={rx} fill="var(--error)" fillOpacity={0.35} />);
      tiles.push(
        <g key={`t${i}`} className={solved ? 'wl-sway' : 'th-pop th-piece'} style={solved ? { animationDelay: `${(r + c) * 40}ms` } : undefined}>
          <path d={tuftPath(x + (42 + dx * 16) * k, y + (62 + dy * 14) * k, 1.05 * k) + tuftPath(x + (66 - dx * 14) * k, y + (44 - dy * 10) * k, 0.7 * k)} fill="var(--wl-blade)" />
          <circle cx={x + (74 + dx * 10) * k} cy={y + (70 + dy * 8) * k} r={3.4 * k} fill="var(--wl-daisy)" />
        </g>,
      );
    } else {
      tiles.push(<rect key={`b${i}`} x={x + g} y={y + g} width={cell - 2 * g} height={cell - 2 * g} rx={rx} fill="var(--wl-open)" />);
    }
    if (marks.hl.has(i)) over.push(<HintRing key={`h${i}`} x={x} y={y} s={cell} />);
    else if (marks.focus.has(i)) over.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="var(--accent)" fillOpacity={0.14} />);
  }

  // A 2×2 block that is all wall breaks a rule, so ring it in red as soon as it appears.
  for (let r = 0; r + 1 < N; r++) for (let c = 0; c + 1 < N; c++) {
    const i = r * N + c;
    if (st.v[i] !== SHADED || st.v[i + 1] !== SHADED || st.v[i + N] !== SHADED || st.v[i + N + 1] !== SHADED) continue;
    over.push(<rect key={`q${i}`} className="th-pop th-piece" pointerEvents="none" x={pad + c * cell + 2} y={pad + r * cell + 2} width={cell * 2 - 4} height={cell * 2 - 4} rx={cell * 0.2} fill="var(--error)" fillOpacity={0.18} stroke="var(--error)" strokeWidth={3} />);
  }

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--wl-board)', overflow: 'hidden' }}>
        <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} {...handlers}
          role="group" aria-label={`${N} by ${N} wall puzzle`} style={{ touchAction: 'none' }}>
          <rect width={W} height={W} rx={12} fill="var(--wl-board)" />
          <rect x={pad} y={pad} width={N * cell} height={N * cell} rx={rx} fill="var(--wl-lawn)" />
          {tiles}{wrongs}<Bricks cells={wallCells} cols={N} ox={pad} oy={pad} s={cell} />{over}<g pointerEvents="none">{nums}</g>
        </svg>
      </div>
    </>
  );
}

function Rules() {
  const draw = (ch: string, s: number) => (ch >= '0' && ch <= '9' ? <Stone x={0} y={0} s={s} nums={[Number(ch)]} state="open" /> : null);
  const fill = (ch: string) => (ch === '.' ? 'var(--wl-open)' : 'transparent');
  // One board from the rules, its wall cells drawn as the real board draws them.
  const show = (cell: number, frames: (string | { g: string; m?: string })[]) => (
    <Scene draw={draw} fill={fill} cell={cell} bed="var(--wl-lawn)" frames={frames} under={(k, s) => {
      const f = frames[k], rows = (typeof f === 'string' ? f : f.g).split('/'), cols = rows[0].length;
      return <Bricks cells={[...rows.join('')].flatMap((ch, i) => (ch === '#' ? [i] : []))} cols={cols} ox={0} oy={0} s={s} />;
    }} />
  );
  return (
    <HowTo
      goal="Build one joined-up wall, with no 2×2 block of wall anywhere, so every clue sees exactly its runs of wall around it."
      rules={[
        { show: show(38, [{ g: '.../.3./...', m: 'aaa/a.a/aaa' }, '#../.3./...', '##./.3./...', '###/.3./...']), text: 'A clue gives the lengths of the runs of wall in the eight cells around it. Here one run of 3.' },
        { show: <Pair good={show(30, ['##./.#./.##'])} bad={show(30, [{ g: '##./.../.##', m: 'rr./.../.rr' }])} />, text: 'All the wall joins up side by side into one piece. Clue cells are never wall.' },
        { show: <Pair good={show(30, ['##./#../...'])} bad={show(30, [{ g: '##./##./...', m: 'rr./rr./...' }])} />, text: 'No 2×2 block is ever all wall, even when the clues around it would allow one. A full block shows in red.' },
      ]}
      controls={SHADE_CONTROLS('wall', 'grass')}
      notes={['A clue’s stone turns green once everything around it is settled and right for its numbers.', 'A 0 means no wall around the clue. Runs are separated by at least one cell of grass.', 'A clue turns red as soon as the wall and grass around it can’t match its numbers any more.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This shading puzzle appeared in puzzle contests in the 2000s and spread quickly, with whole books of variations. Each clue is a tiny picture of what surrounds it.</p>
      <p>Big numbers are generous: a 7 or an 8 shades almost everything around it. Watch for walls that are about to be cut in two, and 2×2 blocks one cell away from full.</p>
    </>
  );
}

function Art() {
  // A solved 6×6 board from the pack.
  const s = 40, N = 6, ox = (366 - N * s) / 2, oy = 10;
  const rows = ['##.###', '.##.#.', '..####', '..#.#.', '..####', '.##.#.'];
  const clues: Record<string, number[]> = { '0,2': [3, 1], '1,0': [3], '1,5': [5], '3,1': [3], '3,3': [8], '4,1': [4], '5,5': [3] };
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--wl-board)" />
      <rect x={ox} y={oy} width={N * s} height={N * s} rx="6" fill="var(--wl-lawn)" />
      <Bricks cells={[...rows.join('')].flatMap((ch, i) => (ch === '#' ? [i] : []))} cols={N} ox={ox} oy={oy} s={s} />
      {Object.entries(clues).map(([at, nums]) => {
        const [r, c] = at.split(',').map(Number);
        return <Stone key={at} x={ox + c * s} y={oy + r * s} s={s} nums={nums} state="open" />;
      })}
    </svg>
  );
}

export const wall: PuzzleDef<WallData, Wall> = {
  id: 'wall',
  name: 'Wall',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.clues[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (p, st, sol) => st.v.every((x, i) => !!p.clues[i] || (x === SHADED) === (sol[i] === SHADED)),
  finish: (p, _st, sol) => ({ v: Uint8Array.from(sol, (x, i) => (p.clues[i] ? 0 : x)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--wall)', tint: 'var(--wall-tint)', ink: 'var(--wall-ink)', sky: 'var(--wall-sky)', fade: 'var(--wall-fade)' },
  kicker: 'Puzzle contests · 2000s',
  intro: 'Shade one joined wall with no 2×2 blocks. Each clue lists the runs of shaded cells around it.',
};
