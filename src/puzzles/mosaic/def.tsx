import { useRef, type ReactElement } from 'react';
import { BoardProps, PuzzleDef } from '../kit';
import { PaintToggle, usePaintMode } from '../paintMode';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, PAINT_CONTROLS } from '../../app/HowTo';
import { deductions, EMPTY, load, Mosaic, MosaicData, SHADED, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { outline } from '../shapes';
import { Cover, HintRing } from '../theme';

const pack = lazyPack<MosaicData>('mosaic', () => import('../../packs/mosaic.json'));

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Mosaic>) {
  const N = p.size;
  const pad = 7;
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
  const all = Array.from({ length: N * N }, (_, i) => i);
  for (const [v, col] of [[EMPTY, 'var(--mz-empty)'], [SHADED, 'var(--mz-ink)']] as const) {
    const cs = all.filter((i) => st.v[i] === v);
    if (cs.length) tiles.push(<path key={`all${v}`} d={outline(cs, N, cell, pad, pad, 0, cell * 0.2)} fill={col} />);
  }
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell, v = st.v[i];
    const wrong = marks.wrong.has(i);
    const ins = 1;
    if (!v) tiles.push(<rect key={`b${i}`} x={x + ins} y={y + ins} width={cell - 2 * ins} height={cell - 2 * ins} rx={cell * 0.1} fill="var(--mz-tile)" />);
    else tiles.push(<Cover key={`v${i}-${v}`} x={x} y={y} s={cell} inset={ins} rx={cell * 0.1} fill="var(--mz-tile)" />);
    if (wrong) tiles.push(<rect key={`w${i}`} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.1} fill="var(--error)" fillOpacity={v === SHADED ? 1 : 0.15} stroke="var(--error)" strokeWidth={2.5} />);
    const k = p.clues[i];
    if (k >= 0) {
      let shaded = 0, open = 0;
      for (const j of p.area[i]) { if (st.v[j] === SHADED) shaded++; else if (!st.v[j]) open++; }
      const overCount = shaded > k, done = !open && shaded === k;
      nums.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.6} fontWeight={700} className="num"
        fill={overCount && v !== SHADED ? 'var(--error)' : overCount ? '#ffb3a6' : v === SHADED ? 'var(--mz-on-ink)' : v === EMPTY ? 'var(--mz-empty-ink)' : 'var(--mz-open-ink)'} opacity={done ? (v === SHADED ? 0.5 : 0.38) : 1} style={{ transition: 'opacity .25s, fill .2s' }}>{k}</text>);
    }
    if (marks.hl.has(i)) over.push(<HintRing key={`h${i}`} x={x} y={y} s={cell} inset={2} />);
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
          emptyIcon={<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="3" fill="var(--mz-empty)" stroke="var(--mz-ink)" strokeWidth="1.2" /></svg>} />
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
      notes={['A number fades once the cells around it are settled and the count is right, and turns red if too many are shaded.']}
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
