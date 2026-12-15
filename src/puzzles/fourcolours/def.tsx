import { useMemo, useRef, useState } from 'react';
import { BoardProps, cloneSt, holdMs, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene } from '../../app/HowTo';
import { haptic } from '../../app/sound';
import { deductions, FourColours, FourColoursData, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<FourColoursData>('fourcolours', () => import('../../packs/fourcolours.json'));
const INK = ['', 'var(--fc-1)', 'var(--fc-2)', 'var(--fc-3)', 'var(--fc-4)'];
const NAMES = ['', 'Tomato', 'Teal', 'Mustard', 'Slate'];

/** The cell nearest each region's middle, for its dot. */
function centres(p: FourColours): number[] {
  return p.cells.map((cs) => {
    const r = cs.reduce((a, i) => a + Math.floor(i / p.cols), 0) / cs.length, c = cs.reduce((a, i) => a + (i % p.cols), 0) / cs.length;
    return cs.reduce((b, i) => ((Math.floor(i / p.cols) - r) ** 2 + ((i % p.cols) - c) ** 2 < (Math.floor(b / p.cols) - r) ** 2 + ((b % p.cols) - c) ** 2 ? i : b), cs[0]);
  });
}

/**
 * Each region's outline as an SVG path, pulled in by d so that neighbours sit apart like cut paper.
 * Outlines are traced with the region on the right, so the inset follows each edge's inward normal.
 */
function regionPaths(p: FourColours, cell: number, pad: number, d: number): string[] {
  const R = p.rows, C = p.cols;
  const reg = (r: number, c: number) => (r < 0 || c < 0 || r >= R || c >= C ? -1 : p.region[r * C + c]);
  return Array.from({ length: p.n }, (_, k) => {
    const edges: [number, number, number, number][] = [];
    for (const i of p.cells[k]) {
      const r = Math.floor(i / C), c = i % C;
      if (reg(r - 1, c) !== k) edges.push([c, r, c + 1, r]);
      if (reg(r, c + 1) !== k) edges.push([c + 1, r, c + 1, r + 1]);
      if (reg(r + 1, c) !== k) edges.push([c + 1, r + 1, c, r + 1]);
      if (reg(r, c - 1) !== k) edges.push([c, r + 1, c, r]);
    }
    const used = edges.map(() => false);
    let out = '';
    for (let s0 = 0; s0 < edges.length; s0++) {
      if (used[s0]) continue;
      const pts: [number, number][] = [];
      let e = s0;
      while (e >= 0 && !used[e]) {
        used[e] = true;
        const [x1, y1, x2, y2] = edges[e];
        pts.push([x1, y1]);
        const dx = x2 - x1, dy = y2 - y1;
        let best = -1, bs = -9;
        edges.forEach((q, j) => {
          if (used[j] || q[0] !== x2 || q[1] !== y2) return;
          const turn = dx * (q[3] - q[1]) - dy * (q[2] - q[0]);
          if (turn > bs) { bs = turn; best = j; }
        });
        e = best;
      }
      const n0 = pts.length;
      const m = pts.filter((q, i) => { const a = pts[(i - 1 + n0) % n0], b = pts[(i + 1) % n0]; return !((a[0] === q[0] && q[0] === b[0]) || (a[1] === q[1] && q[1] === b[1])); });
      const n = m.length;
      out += 'M' + m.map((q, i) => {
        const a = m[(i - 1 + n) % n], b = m[(i + 1) % n];
        const d1 = [Math.sign(q[0] - a[0]), Math.sign(q[1] - a[1])], d2 = [Math.sign(b[0] - q[0]), Math.sign(b[1] - q[1])];
        const x = pad + q[0] * cell + (-d1[1] - d2[1]) * d, y = pad + q[1] * cell + (d1[0] + d2[0]) * d;
        return `${x.toFixed(1)} ${y.toFixed(1)}`;
      }).join('L') + 'Z';
    }
    return out;
  });
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<FourColours>) {
  const R = p.rows, C = p.cols;
  const pad = 6;
  const cell = Math.min(56 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const [pen, setPen] = useState(1);
  const g = useRef<{ k: number; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const col = (k: number) => p.givens[k] || st.v[k];

  const regionAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= C || rr >= R ? -1 : p.region[rr * C + c];
  };
  const set = (k: number, v: number) => {
    if (st.v[k] === v) return;
    const next = cloneSt(st);
    next.v[k] = v;
    commit(next, v ? 'place' : 'soft');
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const k = regionAt(e);
    if (k < 0 || p.givens[k]) return;
    const cur = { k, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    cur.timer = setTimeout(() => { if (g.current !== cur) return; cur.long = true; haptic(15); set(k, 0); }, holdMs(400));
    g.current = cur;
  };
  const up = (e: React.PointerEvent) => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long || regionAt(e) !== cur.k) return;
    // Tap paints with the chosen colour; tapping a region already that colour clears it.
    set(cur.k, st.v[cur.k] === pen ? 0 : pen);
  };

  const mid = centres(p);
  const clash = new Set<number>();
  for (let k = 0; k < p.n; k++) if (col(k)) for (const h of p.adj[k]) if (col(h) === col(k)) clash.add(k);
  const ins = cell * 0.14;
  const shapes = useMemo(() => regionPaths(p, cell, pad, ins), [p, cell, ins]);
  // A region just coloured settles in with a small lift.
  const prev = useRef<Uint8Array | null>(null);
  const fresh = new Set<number>();
  if (prev.current && prev.current !== st.v) for (let k = 0; k < p.n; k++) if (st.v[k] && st.v[k] !== prev.current[k]) fresh.add(k);
  prev.current = st.v;
  const shadows: React.ReactNode[] = [], els: React.ReactNode[] = [];
  for (let k = 0; k < p.n; k++) {
    const v = col(k), d = shapes[k];
    if (v) {
      const fill = marks.wrong.has(k) ? 'var(--error)' : INK[v];
      shadows.push(<path key={`s${k}`} d={d} transform={`translate(0 ${Math.max(1.5, cell * 0.05)})`} fill="var(--fc-shadow)" stroke="var(--fc-shadow)" strokeWidth={ins} strokeLinejoin="round" />);
      els.push(<path key={`r${k}-${v}`} className={fresh.has(k) ? 'fc-settle' : undefined} d={d} fill={fill} stroke={fill} strokeWidth={ins} strokeLinejoin="round" style={{ transition: 'fill 200ms ease, stroke 200ms ease' }} />);
    } else {
      els.push(<g key={`r${k}`}>
        <path d={d} fill="none" stroke={marks.wrong.has(k) ? 'var(--error)' : 'var(--fc-outline)'} strokeWidth={ins * 1.25} strokeLinejoin="round" />
        <path d={d} fill="var(--fc-paper)" stroke="var(--fc-paper)" strokeWidth={ins * 0.85} strokeLinejoin="round" />
      </g>);
    }
  }
  for (let k = 0; k < p.n; k++) {
    const i = mid[k], cx = pad + (i % C) * cell + cell / 2, cy = pad + Math.floor(i / C) * cell + cell / 2;
    if (p.givens[k]) els.push(<circle key={`p${k}`} cx={cx} cy={cy} r={Math.max(3.5, cell * 0.1)} fill="none" stroke="var(--fc-pin)" strokeWidth={1.6} pointerEvents="none" />);
    else if (clash.has(k)) els.push(<g key={`x${k}`} pointerEvents="none"><circle cx={cx} cy={cy} r={Math.max(4, cell * 0.14)} fill="none" stroke="var(--fc-paper)" strokeWidth={4.6} /><circle cx={cx} cy={cy} r={Math.max(4, cell * 0.14)} fill="none" stroke="var(--fc-clash)" strokeWidth={2.4} /></g>);
    const focus = marks.focus.has(k), hl = marks.hl.has(k);
    if (focus || hl) els.push(<path key={`f${k}`} className={hl ? 'hl' : undefined} d={shapes[k]} fill="var(--accent)" stroke="var(--accent)" strokeWidth={ins} strokeLinejoin="round" opacity={hl ? 0.32 : 0.16} pointerEvents="none" />);
  }

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { g.current = null; }}
          role="group" aria-label={`map of ${p.n} regions`} style={{ touchAction: 'none' }}>
          <rect width={W} height={H} rx={10} fill="var(--fc-bg)" />
          {shadows}
          {els}
        </svg>
      </div>
      {!readOnly && (
        // The colour picker sits under the board, outside its card, as wide as the board so each colour is a big target.
        <div role="radiogroup" aria-label="Colour" style={{ display: 'flex', gap: 10, width: W, marginTop: 22 }}>
          {[1, 2, 3, 4].map((k) => (
            <button key={k} type="button" role="radio" aria-checked={pen === k} aria-label={NAMES[k]} onClick={() => setPen(k)}
              style={{ flex: 1, minWidth: 0, height: 52, borderRadius: 14, border: 'none', background: INK[k], cursor: 'pointer', outline: pen === k ? '3px solid var(--fc-pick)' : '1px solid rgba(0,0,0,0.12)', outlineOffset: pen === k ? 2 : -1, transform: pen === k ? 'translateY(-2px)' : 'none', transition: 'transform 150ms ease' }} />
          ))}
        </div>
      )}
    </>
  );
}

/** Scenes: "0" blank, "1"–"4" a colour, capitals for a starting colour; each character is a whole region. */
function Rules() {
  // Each character is a whole region, drawn as on the board: rounded pieces on the map, with a ring on a starting colour.
  const draw = (ch: string, s: number) => {
    const v = ch === '0' ? 0 : '1234'.includes(ch) ? +ch : 'ABCD'.indexOf(ch) + 1;
    const g = s * 0.07, r = s * 0.16;
    return (
      <>
        <rect x={g} y={g + Math.max(1.5, s * 0.05)} width={s - 2 * g} height={s - 2 * g} rx={r} fill="var(--fc-shadow)" />
        <rect x={g} y={g} width={s - 2 * g} height={s - 2 * g} rx={r} fill={v ? INK[v] : 'var(--fc-paper)'} stroke={v ? INK[v] : 'var(--fc-outline)'} strokeWidth={v ? 0 : 1.6} style={{ transition: 'fill 200ms ease' }} />
        {'ABCD'.includes(ch) && <circle cx={s / 2} cy={s / 2} r={Math.max(3.5, s * 0.1)} fill="none" stroke="var(--fc-pin)" strokeWidth={1.6} />}
      </>
    );
  };
  return (
    <HowTo
      goal="Colour the whole map with four colours so no two neighbouring regions match."
      rules={[
        { show: <Scene bare bed="var(--fc-bg)" draw={draw} cell={40} gap={0} frames={['A00/0B0/00C', 'A30/0B0/00C', 'A30/4B0/00C', 'A32/4B1/24C']} />, text: 'Colour every region with one of the four colours. Regions with a white ring start coloured.' },
        { show: <Scene bare bed="var(--fc-bg)" draw={draw} cell={40} gap={0} frames={['A0/0B', 'A3/0B', 'A3/3B']} />, text: 'Two regions that share a border must be different colours. Touching only at a corner is fine.' },
      ]}
      controls={[['tap', 'Pick a colour below the map, then tap a region to paint it; tap again to clear'], ['hold', 'Clear a region']]}
      notes={['A region that matches a neighbour gets a red ring at its centre.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Any map can be coloured with four colours so that neighbours differ. Mapmakers knew it for centuries, but it took until 1976, and a computer, to prove it.</p>
      <p>As a puzzle, a few regions start coloured and there is only one way to finish. Look for regions surrounded by three different colours: they can only take the fourth.</p>
    </>
  );
}

export const fourcolours: PuzzleDef<FourColoursData, FourColours> = {
  id: 'fourcolours',
  name: 'Four Colours',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  empty: (p) => ({ v: new Uint8Array(p.n) }),
  wrong: (p, st, sol) => [...Array(p.n).keys()].filter((k) => !p.givens[k] && st.v[k] && st.v[k] !== sol[k]),
  solved: (p, st, sol) => sol.every((x, k) => (p.givens[k] || st.v[k]) === x),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--fourcolours)', tint: 'var(--fourcolours-tint)', ink: 'var(--fourcolours-ink)', sky: 'var(--fourcolours-sky)', fade: 'var(--fourcolours-fade)' },
  kicker: 'Mapmaking · 1852',
  intro: 'Colour the map with four colours so that no two neighbouring regions match. A few regions start coloured, and only one way finishes.',
};
