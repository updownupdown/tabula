import { useRef, type ReactElement } from 'react';
import { BoardProps, PuzzleDef } from '../kit';
import { PaintToggle, usePaintMode } from '../paintMode';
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
  const isClue = (i: number) => !!p.clues[i];

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * W) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const { mode, setMode, handlers } = usePaintMode({ st, shaded: SHADED, empty: EMPTY, readOnly, cellAt, skip: isClue, commit, preview });

  const tiles: ReactElement[] = [], bricks: ReactElement[] = [], mortar: ReactElement[] = [], over: ReactElement[] = [], nums: ReactElement[] = [];
  const g = 1.5, rx = cell * 0.18, lw = Math.max(1, cell * 0.045);
  const sh = (r: number, c: number) => r >= 0 && c >= 0 && r < N && c < N && st.v[r * N + c] === SHADED;
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), c = i % N;
    const x = pad + c * cell, y = pad + r * cell, v = st.v[i];
    const wrong = marks.wrong.has(i);
    if (isClue(i)) {
      tiles.push(<rect key={`b${i}`} x={x + g} y={y + g} width={cell - 2 * g} height={cell - 2 * g} rx={rx} fill="var(--wl-clue)" />);
      let m = 0, open = false;
      p.ring[i].forEach((j, k) => { if (j >= 0 && st.v[j] === SHADED) m |= 1 << k; if (j >= 0 && !st.v[j] && !p.clues[j]) open = true; });
      nums.push(<ClueText key={`n${i}`} x={x} y={y} s={cell} nums={p.clues[i]!} faded={!open && runs(m).join(',') === p.clues[i]!.join(',')} />);
    } else if (v === SHADED) {
      // Bricks: neighbouring shaded cells join into one stretch of wall, laid in running bond.
      const R = sh(r, c + 1), D = sh(r + 1, c), U = sh(r - 1, c);
      const fill = wrong ? 'var(--error)' : 'var(--wl-brick)';
      bricks.push(<rect key={`b${i}`} className="brick-in" x={x + g} y={y + g} width={cell - 2 * g} height={cell - 2 * g} rx={rx} fill={fill} />);
      if (R && !marks.wrong.has(i + 1)) bricks.push(<rect key={`r${i}`} x={x + cell - g - rx} y={y + g} width={2 * (g + rx)} height={cell - 2 * g} fill={fill} />);
      if (D && !marks.wrong.has(i + N)) bricks.push(<rect key={`d${i}`} x={x + g} y={y + cell - g - rx} width={cell - 2 * g} height={2 * (g + rx)} fill={fill} />);
      if (wrong) continue;
      const L = x + g + (sh(r, c - 1) ? -g : rx * 0.4), Rx = x + cell - g + (R ? g : -rx * 0.4);
      const ln = (k: string, x1: number, y1: number, x2: number, y2: number) =>
        mortar.push(<line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--wl-mortar)" strokeWidth={lw} strokeLinecap="round" />);
      ln(`m${i}`, L, y + cell / 2, Rx, y + cell / 2);
      ln(`t${i}`, x + cell / 2, y + (U ? 0 : g + rx * 0.5), x + cell / 2, y + cell / 2);
      if (R) ln(`j${i}`, x + cell, y + cell / 2, x + cell, y + cell - (D || sh(r + 1, c + 1) ? 0 : g + rx * 0.5));
      if (D) ln(`h${i}`, L, y + cell, Rx, y + cell);
    } else {
      tiles.push(<rect key={`b${i}`} x={x + g} y={y + g} width={cell - 2 * g} height={cell - 2 * g} rx={rx} fill="var(--wl-tile)" />);
      if (v === EMPTY) tiles.push(<circle key={`d${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2, cell * 0.07)} fill={wrong ? 'var(--error)' : 'var(--muted)'} opacity={0.7} />);
    }
    if (marks.hl.has(i)) over.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    else if (marks.focus.has(i)) over.push(<rect key={`f${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="var(--accent)" fillOpacity={0.14} />);
  }

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} {...handlers}
          role="group" aria-label={`${N} by ${N} wall puzzle`} style={{ touchAction: 'none' }}>
          {tiles}{bricks}<g pointerEvents="none">{mortar}</g>{over}<g pointerEvents="none">{nums}</g>
        </svg>
      </div>
      {!readOnly && (
        <PaintToggle width={W} mode={mode} setMode={setMode} shaded={SHADED} empty={EMPTY}
          shadeIcon={<svg width="18" height="16" viewBox="0 0 18 16" aria-hidden="true"><rect x="1" y="2" width="16" height="12" rx="3" fill="var(--wl-brick)" /><path d="M1.5 8h15M9 2.5v5.5M5 8v5.5M13 8v5.5" stroke="var(--wl-mortar)" strokeWidth="1.2" /></svg>}
          emptyIcon={<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="4" fill="var(--wl-tile)" stroke="var(--faint)" /><circle cx="8" cy="8" r="1.8" fill="currentColor" /></svg>} />
      )}
    </>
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
      <p>Pick Shade or Empty under the board, then tap a cell to set that mark, or tap again to clear it. Drag to paint several cells. Hold a cell (or right-click) to put down the other mark.</p>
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
  howTo: 'Tap to set the mark chosen below the board. Drag to paint, hold for the other mark.',
};
