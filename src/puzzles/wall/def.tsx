import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, EMPTY, load, runs, SHADED, TECHNIQUES, Wall, WallData } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<WallData>('wall', () => import('../../packs/wall.json'));

/** A clue's numbers: one large, or two to four small ones in a tidy cluster. */
function ClueText({ x, y, s, nums, faded }: { x: number; y: number; s: number; nums: number[]; faded: boolean }) {
  const spots = nums.length === 1 ? [[0, 0]] : nums.length === 2 ? [[-0.2, 0], [0.2, 0]] : nums.length === 3 ? [[-0.2, -0.17], [0.2, -0.17], [0, 0.2]] : [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.2], [0.2, 0.2]];
  const size = nums.length === 1 ? 0.48 : nums.length === 2 ? 0.36 : 0.28;
  return (
    <g opacity={faded ? 0.35 : 1} style={{ transition: 'opacity .25s' }}>
      {nums.map((n, k) => (
        <text key={k} x={x + s / 2 + spots[k][0] * s} y={y + s / 2 + spots[k][1] * s + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * size} fontWeight={650} fill="var(--wall-ink)" className="num">{n}</text>
      ))}
    </g>
  );
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Wall>) {
  const N = p.size;
  const pad = 5;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ start: number; val: number; painting: boolean; next: St } | null>(null);
  const isClue = (i: number) => !!p.clues[i];

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * W) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const cycle = (v: number) => cyc3(v, SHADED, EMPTY);
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0 || isClue(i)) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    g.current = { start: i, val: cycle(st.v[i]), painting: false, next: cloneSt(st) };
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur) return;
    const i = cellAt(e);
    if (i < 0 || isClue(i) || (i === cur.start && !cur.painting)) return;
    if (!cur.painting) { cur.painting = true; cur.next.v[cur.start] = cur.val; }
    if (cur.next.v[i] !== cur.val) { cur.next.v[i] = cur.val; preview(cloneSt(cur.next)); }
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    if (!cur.painting) cur.next.v[cur.start] = cur.val;
    commit(cur.next, cur.val === SHADED ? 'place' : 'soft');
  };

  const tiles: ReactElement[] = [], over: ReactElement[] = [], nums: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell, v = st.v[i];
    const wrong = marks.wrong.has(i);
    if (isClue(i)) {
      tiles.push(<rect key={`b${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill="var(--wl-clue)" />);
      let m = 0, open = false;
      p.ring[i].forEach((j, k) => { if (j >= 0 && st.v[j] === SHADED) m |= 1 << k; if (j >= 0 && !st.v[j] && !p.clues[j]) open = true; });
      nums.push(<ClueText key={`n${i}`} x={x} y={y} s={cell} nums={p.clues[i]!} faded={!open && runs(m).join(',') === p.clues[i]!.join(',')} />);
    } else {
      tiles.push(<rect key={`b${i}`} className={v === SHADED ? 'shade-in' : undefined} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18}
        fill={v === SHADED ? (wrong ? 'var(--error)' : 'var(--wl-brick)') : 'var(--wl-tile)'} />);
      if (v === EMPTY) tiles.push(<circle key={`d${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2, cell * 0.07)} fill={wrong ? 'var(--error)' : 'var(--muted)'} opacity={0.7} />);
    }
    if (marks.hl.has(i)) over.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    else if (marks.focus.has(i)) over.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="var(--accent)" fillOpacity={0.14} />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${N} by ${N} wall puzzle`} style={{ touchAction: 'none' }}>
        {tiles}{over}<g pointerEvents="none">{nums}</g>
      </svg>
    </div>
  );
}

/** A 3×3 block around a clue, for the rules. */
function Ring({ cells, nums }: { cells: string; nums: number[] }) {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      {[...cells].map((ch, k) => <rect key={k} x={(k % 3) * 9 + 0.5} y={Math.floor(k / 3) * 9 + 0.5} width="8" height="8" rx="2" fill={k === 4 ? 'var(--wl-clue)' : ch === '#' ? 'var(--wl-brick)' : 'var(--wl-tile)'} />)}
      <text x="14" y="14.5" textAnchor="middle" dominantBaseline="central" fontSize={nums.length > 1 ? 5 : 7.5} fontWeight="700" fill="var(--wall-ink)">{nums.join(' ')}</text>
    </svg>
  );
}

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Ring cells="##..#..##" nums={[3, 1]} /></span>A clue's numbers are the lengths of the unbroken runs of shaded cells in the eight cells around it, in any order. Different runs are separated by at least one unshaded cell.</li>
        <li><span className="ic"><Ring cells="###...###" nums={[3, 3]} /></span>All shaded cells join into one wall, side by side. Clue cells are never shaded.</li>
        <li><span className="ic"><Ring cells="##.##...." nums={[4]} /></span>No 2×2 block is fully shaded.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A 0 means nothing around the clue is shaded. A clue fades once the cells around it are decided and match. Every puzzle has one answer, reached by logic alone.</p>
      <h3>Controls</h3>
      <p>Tap a cell to shade it, again to mark it empty with a dot, once more to clear. Drag to paint several cells the same way.</p>
    </div>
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
      <rect width="366" height="300" fill="var(--wall-sky)" />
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
  count: (p, st) => `${st.v.filter((x, i) => x && !p.clues[i]).length} of ${p.clues.filter((x) => !x).length} cells decided`,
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
  howTo: 'Tap to shade, again for a dot. Drag to paint several cells.',
};
