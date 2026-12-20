import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, cyc3, PuzzleDef, St } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std, SHADE_CONTROLS } from '../../app/HowTo';
import { deductions, EMPTY, load, runs, SHADED, TECHNIQUES, Wall, WallData } from './engine';
import { useBig } from '../../app/layout';
import { joinedCell, tuftPath } from '../theme';

const pack = lazyPack<WallData>('wall', () => import('../../packs/wall.json'));

/** A clue's numbers: one large, or two to four small ones in a tidy cluster. */
function ClueText({ x, y, s, nums, faded, fill = 'var(--wl-ink2)' }: { x: number; y: number; s: number; nums: number[]; faded: boolean; fill?: string }) {
  const spots = nums.length === 1 ? [[0, 0]] : nums.length === 2 ? [[-0.2, 0], [0.2, 0]] : nums.length === 3 ? [[-0.2, -0.17], [0.2, -0.17], [0, 0.2]] : [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.2], [0.2, 0.2]];
  const size = nums.length === 1 ? 0.48 : nums.length === 2 ? 0.36 : 0.28;
  return (
    <g opacity={faded ? 0.4 : 1} style={{ transition: 'opacity .25s' }}>
      {nums.map((n, k) => (
        <text key={k} x={x + s / 2 + spots[k][0] * s} y={y + s / 2 + spots[k][1] * s + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * size} fontWeight={650} fill={fill} className="num">{n}</text>
      ))}
    </g>
  );
}

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<Wall>) {
  const N = p.size;
  const pad = 5;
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

  const tiles: ReactElement[] = [], bricks: ReactElement[] = [], over: ReactElement[] = [], nums: ReactElement[] = [];
  const g = Math.max(1.5, cell * 0.055), rx = cell * 0.16;
  const sh = (r: number, c: number) => r >= 0 && c >= 0 && r < N && c < N && st.v[r * N + c] === SHADED && !marks.wrong.has(r * N + c);
  // Running bond: three courses per cell, bricks two-thirds of a cell long, every other course offset by half a brick.
  const ch = cell / 3, bl = (cell * 2) / 3, bg = Math.max(0.8, cell * 0.022);
  const brickRow = (i: number, x: number, y: number) => {
    const out: ReactElement[] = [];
    for (let m = 0; m < 3; m++) {
      const k = Math.floor(i / N) * 3 + m, by = y + m * ch, off = k % 2 ? bl / 2 : 0;
      const q0 = Math.floor((x - pad + off) / bl) - 1;
      for (let q = q0; q <= q0 + 3; q++) {
        const bx = pad - off + q * bl;
        if (bx > x + cell || bx + bl < x) continue;
        const tone = ((k * 7 + q * 13 + ((k * q) % 5)) % 5 + 5) % 5 + 1;
        out.push(<rect key={`${m}-${q}`} x={bx + bg} y={by + bg} width={bl - 2 * bg} height={ch - 2 * bg} rx={bg * 1.2} fill={`var(--wl-b${tone})`} />);
        out.push(<rect key={`s${m}-${q}`} x={bx + bg} y={by + ch - bg - ch * 0.16} width={bl - 2 * bg} height={ch * 0.16} fill="var(--wl-shade)" />);
      }
    }
    return out;
  };
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), c = i % N;
    const x = pad + c * cell, y = pad + r * cell, v = st.v[i];
    const wrong = marks.wrong.has(i);
    if (isClue(i)) {
      // Clues sit on dressed stone blocks: a lit top face over a darker lip.
      tiles.push(
        <g key={`b${i}`}>
          <rect x={x + g} y={y + g} width={cell - 2 * g} height={cell - 2 * g} rx={rx} fill="var(--wl-stone-lip)" />
          <rect x={x + g} y={y + g} width={cell - 2 * g} height={cell - 2 * g - cell * 0.07} rx={rx} fill="var(--wl-stone)" />
          <path d={`M${x + g + rx} ${y + g + cell * 0.07}H${x + cell - g - rx}`} stroke="var(--wl-stone-hi)" strokeWidth={Math.max(1, cell * 0.03)} strokeLinecap="round" />
          <circle cx={x + cell * 0.24} cy={y + cell * 0.72} r={cell * 0.025} fill="var(--wl-stone-lip)" opacity={0.6} />
          <circle cx={x + cell * 0.78} cy={y + cell * 0.3} r={cell * 0.02} fill="var(--wl-stone-lip)" opacity={0.5} />
        </g>,
      );
      let m = 0, grass = 0, open = false;
      p.ring[i].forEach((j, k) => { if (j >= 0 && st.v[j] === SHADED) m |= 1 << k; if (j >= 0 && st.v[j] === EMPTY) grass |= 1 << k; if (j >= 0 && !st.v[j] && !p.clues[j]) open = true; });
      // Red as soon as no way of finishing the cells around it can match its numbers.
      const dead = !solved && !(p.fits.get(i) ?? []).some((f) => (f & m) === m && !(f & grass));
      nums.push(<ClueText key={`n${i}`} x={x} y={y} s={cell} nums={p.clues[i]!} faded={!dead && !open && runs(m).join(',') === p.clues[i]!.join(',')} fill={dead ? 'var(--error)' : undefined} />);
    } else if (v === SHADED) {
      // Touching shaded cells join into one stretch of wall, bricks running across the joins.
      const d = joinedCell(x, y, cell, { l: sh(r, c - 1), r: sh(r, c + 1), t: sh(r - 1, c), b: sh(r + 1, c) }, g, rx);
      if (wrong) { bricks.push(<path key={`b${i}`} className="brick-in" d={joinedCell(x, y, cell, { l: false, r: false, t: false, b: false }, g, rx)} fill="var(--error)" />); continue; }
      bricks.push(
        <g key={`b${i}`} className="brick-in">
          <clipPath id={`wlc${i}`}><path d={d} /></clipPath>
          <g clipPath={`url(#wlc${i})`}><rect x={x - 1} y={y - 1} width={cell + 2} height={cell + 2} fill="var(--wl-mortar2)" />{brickRow(i, x, y)}</g>
        </g>,
      );
    } else if (v === EMPTY) {
      const k = (cell - 12) / 100, ox = x + 6, oy = y + 5;
      tiles.push(<rect key={`b${i}`} x={x + g} y={y + g} width={cell - 2 * g} height={cell - 2 * g} rx={rx} fill={wrong ? 'var(--error)' : 'var(--wl-grass)'} fillOpacity={wrong ? 0.25 : 1} />);
      tiles.push(<path key={`t${i}`} className={solved ? 'wl-sway' : 'th-pop th-piece'} style={solved ? { animationDelay: `${(r + c) * 40}ms` } : undefined} d={tuftPath(ox + 24 * k, oy + 62 * k, 1.6 * k) + tuftPath(ox + 80 * k, oy + 38 * k, 1.1 * k) + tuftPath(ox + 72 * k, oy + 90 * k, 0.8 * k)} fill="var(--wl-blade)" />);
    } else {
      tiles.push(<rect key={`b${i}`} x={x + g} y={y + g} width={cell - 2 * g} height={cell - 2 * g} rx={rx} fill="var(--wl-open)" />);
    }
    if (marks.hl.has(i)) over.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} />);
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
          <rect width={W} height={W} fill="var(--wl-board)" />{tiles}{bricks}{over}<g pointerEvents="none">{nums}</g>
        </svg>
      </div>
    </>
  );
}

function Rules() {
  const { draw, fill } = std({ shade: 'var(--wl-brick)', fillExtra: (ch) => (ch >= '0' && ch <= '9' ? 'var(--wl-clue)' : undefined) });
  return (
    <HowTo
      goal="Build one joined-up wall, with no 2×2 block of wall anywhere, so every clue sees exactly its runs of wall around it."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={38} frames={[{ g: '.../.3./...', m: 'aaa/a.a/aaa' }, '#../.3./...', '##./.3./...', '###/.3./...']} />, text: 'A clue gives the lengths of the runs of wall in the eight cells around it. Here one run of 3.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={30} frames={['##./.#./.##']} />} bad={<Scene draw={draw} fill={fill} cell={30} frames={[{ g: '##./.../.##', m: 'rr./.../.rr' }]} />} />, text: 'All the wall joins up side by side into one piece. Clue cells are never wall.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={30} frames={['##./#../...']} />} bad={<Scene draw={draw} fill={fill} cell={30} frames={[{ g: '##./##./...', m: 'rr./rr./...' }]} />} />, text: 'No 2×2 block is ever all wall, even when the clues around it would allow one. A full block shows in red.' },
      ]}
      controls={SHADE_CONTROLS('wall', 'grass')}
      notes={['A 0 means no wall around the clue. Runs are separated by at least one cell of grass.', 'A clue turns red as soon as the wall and grass around it can’t match its numbers any more.']}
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
      {rows.flatMap((row, r) => [...row].map((ch, c) => {
        const cl = clues[`${r},${c}`];
        return (
          <g key={`${r}-${c}`}>
            <rect x={ox + c * s + 1.5} y={oy + r * s + 1.5} width={s - 3} height={s - 3} rx="7" fill={cl ? 'var(--wl-clue)' : ch === '#' ? 'var(--wl-brick)' : 'var(--wl-tile)'} />
            {cl && <ClueText x={ox + c * s} y={oy + r * s} s={s} nums={cl} faded={false} />}
          </g>
        );
      }))}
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
