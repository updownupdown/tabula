import { useRef, type ReactElement } from 'react';
import { BoardProps, PuzzleDef } from '../kit';
import { PaintToggle, usePaintMode } from '../paintMode';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, PAINT_CONTROLS } from '../../app/HowTo';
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
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell, v = st.v[i];
    const wrong = marks.wrong.has(i);
    // Square tiles: indigo when filled, plain cotton when empty, pale grey-blue while undecided.
    const ins = cell > 34 ? 1.5 : 1;
    tiles.push(<rect key={`b${i}`} className={v === SHADED ? 'tile-set' : undefined} x={x + ins} y={y + ins} width={cell - 2 * ins} height={cell - 2 * ins} rx={Math.max(2, cell * 0.06)}
      fill={v === SHADED ? (wrong ? 'var(--error)' : 'var(--mz-ink)') : v === EMPTY ? 'var(--mz-empty)' : 'var(--mz-tile)'}
      stroke={v === EMPTY && wrong ? 'var(--error)' : v ? 'none' : 'var(--mz-edge)'} strokeWidth={v === EMPTY ? 2.5 : 1} style={{ transition: 'fill 200ms ease' }} />);
    const k = p.clues[i];
    if (k >= 0) {
      let shaded = 0, open = 0;
      for (const j of p.area[i]) { if (st.v[j] === SHADED) shaded++; else if (!st.v[j]) open++; }
      const overCount = shaded > k, done = !open && shaded === k;
      nums.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.5} fontWeight={700} className="num"
        fill={overCount ? 'var(--error)' : v === SHADED ? 'var(--mz-on-ink)' : v === EMPTY ? 'var(--mz-empty-ink)' : 'var(--mz-open-ink)'} opacity={done ? 0.45 : 1} style={{ transition: 'opacity .25s, fill .2s' }}>{k}</text>);
    }
    if (marks.hl.has(i)) over.push(<rect key={`h${i}`} className="hl" x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    else if (marks.focus.has(i)) over.push(<rect key={`f${i}`} x={x + 1} y={y + 1} width={cell - 2} height={cell - 2} fill="var(--accent)" fillOpacity={0.14} />);
  }

  return (
    <>
      <div className="pz-board mz-board" style={{ width: W, padding: 0, background: 'var(--mz-grout)' }}>
        <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} {...handlers}
          role="group" aria-label={`${N} by ${N} mosaic puzzle`} style={{ touchAction: 'none' }}>
          <rect width={W} height={W} rx={cell * 0.16} fill="var(--mz-grout)" />
          {tiles}{over}<g pointerEvents="none">{nums}</g>
        </svg>
      </div>
      {!readOnly && (
        <PaintToggle width={W} mode={mode} setMode={setMode} shaded={SHADED} empty={EMPTY}
          shadeIcon={<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="3" fill="var(--mz-ink)" /></svg>}
          emptyIcon={<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="3" fill="var(--mz-empty)" /></svg>} />
      )}
    </>
  );
}

function Rules() {
  // "#" a filled tile, "+" a tile kept empty, a digit a clue; drawn as on the board.
  const fill = (ch: string) => (ch === '#' ? 'var(--mz-ink)' : ch === '+' ? 'var(--mz-empty)' : 'var(--mz-tile)');
  const draw = (ch: string, s: number) => (ch >= '0' && ch <= '9'
    ? <text x={s / 2} y={s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.5} fontWeight={700} fill="var(--mz-open-ink)" className="num">{ch}</text>
    : null);
  return (
    <HowTo
      goal="Shade cells to reveal the hidden picture, so every number counts the right shaded cells around it."
      rules={[
        { show: <Scene bed="var(--mz-grout)" draw={draw} fill={fill} cell={38} frames={[{ g: '.../.4./...', m: 'aaa/aaa/aaa' }, '#../.4./...', '#.#/.4./...', '#.#/.4./#..', '#.#/.4./#.#']} />, text: 'Shade cells to reveal a picture. A number counts the shaded cells in the 3×3 block around it, its own cell included.' },
        { show: <Scene bed="var(--mz-grout)" draw={draw} fill={fill} cell={38} frames={['0../.../...', '0+./++./...']} />, text: 'A 0 means nothing around it is shaded. At the edges the block is smaller.' },
      ]}
      controls={PAINT_CONTROLS}
    />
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
};
