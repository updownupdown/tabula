import { useRef, type ReactElement } from 'react';
import { BoardProps, PuzzleDef } from '../kit';
import { jitter, PaintToggle, usePaintMode } from '../paintMode';
import { lazyPack } from '../lazyPack';
import { deductions, EMPTY, load, Mosaic, MosaicData, SHADED, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<MosaicData>('mosaic', () => import('../../packs/mosaic.json'));

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Mosaic>) {
  const N = p.size;
  const pad = 5;
  const cell = Math.min(48 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * W) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const { mode, setMode, handlers } = usePaintMode({ st, shaded: SHADED, empty: EMPTY, readOnly, cellAt, commit, preview });

  const tiles: ReactElement[] = [], nums: ReactElement[] = [], over: ReactElement[] = [];
  const gap = cell > 34 ? 1.5 : 1;
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell, v = st.v[i];
    const wrong = marks.wrong.has(i);
    if (v === SHADED) {
      // A glazed tessera, set by hand: each sits a touch askew, with its own shade and a glint of glaze.
      const ins = gap + cell * 0.045, s = cell - 2 * ins, tint = jitter(i, 1);
      tiles.push(
        <g key={`b${i}`} transform={`rotate(${(jitter(i) * 3.2).toFixed(2)} ${x + cell / 2} ${y + cell / 2})`}>
          <g className="tile-set">
            <rect x={x + ins} y={y + ins} width={s} height={s} rx={cell * 0.13} fill={wrong ? 'var(--error)' : 'var(--mz-ink)'} />
            {!wrong && <rect x={x + ins} y={y + ins} width={s} height={s} rx={cell * 0.13} fill={tint > 0 ? '#fff' : '#000'} opacity={Math.abs(tint) * 0.09} />}
            <rect x={x + ins + s * 0.16} y={y + ins + s * 0.1} width={s * 0.34} height={Math.max(1.5, s * 0.075)} rx={s * 0.04} fill="#fff" opacity={0.26} />
            <rect x={x + ins} y={y + ins + s * 0.82} width={s} height={s * 0.18} rx={cell * 0.13} fill="#000" opacity={0.1} />
          </g>
        </g>,
      );
    } else {
      tiles.push(<rect key={`b${i}`} x={x + gap} y={y + gap} width={cell - 2 * gap} height={cell - 2 * gap} rx={cell * 0.16} fill="var(--mz-tile)" />);
      if (v === EMPTY) tiles.push(<circle key={`d${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2, cell * 0.07)} fill={wrong ? 'var(--error)' : 'var(--muted)'} opacity={0.7} />);
    }
    const k = p.clues[i];
    if (k >= 0) {
      let shaded = 0, open = 0;
      for (const j of p.area[i]) { if (st.v[j] === SHADED) shaded++; else if (!st.v[j]) open++; }
      const overCount = shaded > k, done = !open && shaded === k;
      nums.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5} fontWeight={600} className="num"
        fill={overCount ? 'var(--error)' : v === SHADED ? 'var(--mz-on-ink)' : 'var(--mosaic-ink)'} opacity={done ? 0.5 : 1} style={{ transition: 'opacity .25s, fill .2s' }}>{k}</text>);
    }
    if (marks.hl.has(i)) over.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    else if (marks.focus.has(i)) over.push(<rect key={`f${i}`} x={x + 1} y={y + 1} width={cell - 2} height={cell - 2} fill="var(--accent)" fillOpacity={0.14} />);
  }

  return (
    <>
      <div className="pz-board mz-board" style={{ width: W, padding: 0 }}>
        <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} {...handlers}
          role="group" aria-label={`${N} by ${N} mosaic puzzle`} style={{ touchAction: 'none' }}>
          <rect x={pad} y={pad} width={N * cell} height={N * cell} rx={cell * 0.2} fill="var(--mz-grout)" />
          {tiles}{over}<g pointerEvents="none">{nums}</g>
        </svg>
      </div>
      {!readOnly && (
        <PaintToggle width={W} mode={mode} setMode={setMode} shaded={SHADED} empty={EMPTY}
          shadeIcon={<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="3.5" fill="var(--mz-ink)" transform="rotate(-6 8 8)" /><rect x="4.5" y="3.8" width="4.5" height="1.3" rx=".6" fill="#fff" opacity=".35" transform="rotate(-6 8 8)" /></svg>}
          emptyIcon={<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="4" fill="var(--mz-tile)" stroke="var(--faint)" /><circle cx="8" cy="8" r="1.8" fill="currentColor" /></svg>} />
      )}
    </>
  );
}

/** A 3×3 block with its centre number, for the rules. */
function Block({ cells, n }: { cells: string; n: number }) {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      {[...cells].map((ch, k) => <rect key={k} x={(k % 3) * 9 + 0.5} y={Math.floor(k / 3) * 9 + 0.5} width="8" height="8" rx="2" fill={ch === '#' ? 'var(--mz-ink)' : 'var(--mz-tile)'} />)}
      <text x="14" y="14.5" textAnchor="middle" dominantBaseline="central" fontSize="7.5" fontWeight="700" fill={cells[4] === '#' ? 'var(--mz-on-ink)' : 'var(--mosaic-ink)'}>{n}</text>
    </svg>
  );
}

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Block cells="##..#.##." n={5} /></span>Shade cells to reveal a picture. A number counts the shaded cells in the 3×3 block around it, its own cell included.</li>
        <li><span className="ic"><Block cells="........." n={0} /></span>A 0 means nothing around it is shaded. Along the edges the block is smaller, so a 4 in a corner is full.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A number fades once its block is finished and correct, and turns red if it has too many shaded cells. Every puzzle has one answer, reached by logic alone.</p>
      <h3>Controls</h3>
      <p>Pick Shade or Empty under the board, then tap a cell to set that mark, or tap again to clear it. Drag to paint several cells. Hold a cell (or right-click) to put down the other mark.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Picture puzzles built from counting clues became popular in puzzle magazines in the 2000s, alongside the row-and-column picture grids. Here every clue looks at a small square of the picture instead of a whole line.</p>
      <p>Hunt for the extremes first: 0s, 9s, and 4s in corners or 6s along an edge. Then look where two blocks overlap and compare what each one still needs.</p>
    </>
  );
}

function Art() {
  const s = 20, N = 10, ox = (366 - N * s) / 2, oy = 8;
  // A little sailing boat.
  const rows = ['..........', '....#.....', '....##....', '....###...', '....####..', '....#####.', '....#.....', '.########.', '..######..', '..........'];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--mosaic-sky)" />
      {rows.flatMap((row, r) => [...row].map((ch, c) => (
        <rect key={`${r}-${c}`} x={ox + c * s + 1} y={oy + r * s + 1} width={s - 2} height={s - 2} rx="4" fill={ch === "#" ? "var(--mz-ink)" : "var(--mz-tile)"} opacity={ch === '#' ? 1 : 0.8} />
      )))}
      {[[1, 1, 0], [3, 7, 3], [6, 2, 3], [7, 6, 6]].map(([r, c, n]) => (
        <text key={`${r}-${c}`} x={ox + c * s + s / 2} y={oy + r * s + s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="700"
          fill={rows[r][c] === '#' ? 'var(--mz-on-ink)' : 'var(--mosaic-ink)'} style={{ fontFamily: 'var(--font)' }}>{n}</text>
      ))}
    </svg>
  );
}

export const mosaic: PuzzleDef<MosaicData, Mosaic> = {
  id: 'mosaic',
  name: 'Mosaic',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${st.v.filter((x) => x).length} of ${p.size * p.size} cells decided`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === SHADED) === (sol[i] === SHADED)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--mosaic)', tint: 'var(--mosaic-tint)', ink: 'var(--mosaic-ink)', sky: 'var(--mosaic-sky)', fade: 'var(--mosaic-fade)' },
  kicker: 'Puzzle magazines · 2000s',
  intro: 'Shade cells to reveal a picture. Each number counts the shaded cells in the 3×3 block around it.',
  howTo: 'Tap to set the mark chosen below the board. Drag to paint, hold for the other mark.',
};
