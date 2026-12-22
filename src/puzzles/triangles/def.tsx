import { useId, useRef } from 'react';
import { BoardProps, cloneSt, holdMs, press, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene } from '../../app/HowTo';
import { haptic } from '../../app/sound';
import { deductions, DOT, load, Triangles, TrianglesData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { HintRing } from '../theme';

const pack = lazyPack<TrianglesData>('triangles', () => import('../../packs/triangles.json'));

/** The three corners of a triangle with its square corner at v (1 TL, 2 TR, 3 BR, 4 BL). */
function corners(x: number, y: number, s: number, v: number): string {
  const p = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
  const k = v - 1;
  return [p[k], p[(k + 1) % 4], p[(k + 3) % 4]].map(([a, b]) => `${a},${b}`).join(' ');
}

/** A walnut triangle with its grain running across the cell. */
function Wood({ x, y, s, v, wrong }: { x: number; y: number; s: number; v: number; wrong?: boolean }) {
  // Grain lines run along the triangle's long side, clipped by hand so each stops at its edges.
  const k = v - 1, at = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
  const o = at[k], a = at[(k + 1) % 4], b = at[(k + 3) % 4];
  const grain = [0.2, 0.36, 0.55, 0.7, 0.86].map((t, j) => t + ((v * 3 + j * 5) % 4) * 0.012)
    .map((t) => `M${o[0] + (a[0] - o[0]) * t} ${o[1] + (a[1] - o[1]) * t}L${o[0] + (b[0] - o[0]) * t} ${o[1] + (b[1] - o[1]) * t}`).join('');
  return (
    <>
      <polygon points={corners(x, y, s, v)} fill={wrong ? 'var(--error)' : `var(--tg-tri-${v})`} stroke="var(--tg-grain)" strokeWidth={0.8} strokeLinejoin="round" />
      <path d={grain} stroke="var(--tg-grain)" strokeOpacity={0.35} strokeWidth={0.9} fill="none" />
    </>
  );
}

/** A dark block with a fine inlaid line round its edge. */
const Block = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <>
    <rect x={x} y={y} width={s} height={s} fill="var(--tg-black)" />
    <rect x={x + s * 0.08} y={y + s * 0.08} width={s * 0.84} height={s * 0.84} rx={1} fill="none" stroke="var(--tg-score)" strokeWidth={1.1} />
  </>
);

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Triangles>) {
  const R = p.rows, C = p.cols;
  const pad = 6;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ i: number; v: number; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);

  const spot = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    if (c < 0 || rr < 0 || c >= C || rr >= R) return { i: -1, v: 0 };
    // The corner nearest the touch is where the triangle's square corner goes.
    const fx = x / cell - c, fy = y / cell - rr;
    return { i: rr * C + c, v: fy < 0.5 ? (fx < 0.5 ? 1 : 2) : fx < 0.5 ? 4 : 3 };
  };
  const set = (i: number, val: number) => {
    if (st.v[i] === val) return;
    const next = cloneSt(st);
    next.v[i] = val;
    commit(next, val >= 1 && val <= 4 ? 'place' : 'soft');
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const s = spot(e);
    if (s.i < 0 || p.black[s.i]) return;
    const cur = { ...s, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    cur.timer = setTimeout(() => {
      if (g.current !== cur) return;
      cur.long = true;
      if (!press.alt) haptic(15);
      set(s.i, st.v[s.i] === DOT ? 0 : DOT);
    }, holdMs(400));
    g.current = cur;
  };
  const up = (e: React.PointerEvent) => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long || spot(e).i !== cur.i) return;
    set(cur.i, st.v[cur.i] === cur.v ? 0 : cur.v);
  };

  const id = useId().replace(/:/g, '');
  const seams = Array.from({ length: C - 1 }, (_, k) => `M${pad + (k + 1) * cell} ${pad}v${R * cell}`).join('') + Array.from({ length: R - 1 }, (_, k) => `M${pad} ${pad + (k + 1) * cell}h${C * cell}`).join('');
  const els: React.ReactNode[] = [];
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell, v = st.v[i];
    if (p.black[i]) {
      els.push(<Block key={`b${i}`} x={x} y={y} s={cell} />);
      const n = p.nums[i];
      if (n >= 0) {
        const got = p.nbrs[i].filter((j) => st.v[j] >= 1 && st.v[j] <= 4).length;
        const open = p.nbrs[i].some((j) => !p.black[j] && !st.v[j]);
        const col = got > n ? 'var(--tg-num-over)' : got === n && !open ? 'var(--tg-num-done)' : 'var(--tg-num)';
        els.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.54} fontWeight={700} fill={col} className="num" pointerEvents="none" style={{ transition: 'fill 250ms ease' }}>{n}</text>);
      }
      continue;
    }
    const wrong = marks.wrong.has(i);
    if (v >= 1 && v <= 4) {
      els.push(<g key={`t${i}-${v}`} className="ink-drop"><Wood x={x} y={y} s={cell} v={v} wrong={wrong} /></g>);
    }
    else if (v === DOT) els.push(<circle key={`d${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2.6, cell * 0.085)} fill={wrong ? 'var(--error)' : 'var(--tg-dot)'} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={5} fill="none" stroke="var(--accent)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) els.push(<HintRing key={`h${i}`} x={x} y={y} s={cell} />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" data-grid={`${pad},${pad},${cell},${C},${R}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`}
        onPointerDown={down} onPointerUp={up} onPointerCancel={() => { g.current = null; }} role="group" aria-label={`${R} by ${C} triangles puzzle`} style={{ touchAction: 'none' }}>
        <defs><clipPath id={id}><rect x={pad} y={pad} width={C * cell} height={R * cell} rx={5} /></clipPath></defs>
        <rect width={W} height={H} rx={10} fill="var(--tg-frame)" />
        <g clipPath={`url(#${id})`}>
          <rect x={pad} y={pad} width={C * cell} height={R * cell} fill="var(--tg-white)" />
          <path d={seams} stroke="var(--tg-grid)" strokeWidth={1.1} />
          {els}
        </g>
      </svg>
    </div>
  );
}

/** Scenes: "w" white, "#" black, "0"–"4" a numbered black cell, "a"–"d" a triangle (TL, TR, BR, BL), "+" a dot. */
function Rules() {
  const draw = (ch: string, s: number) => {
    const dark = ch === '#' || (ch >= '0' && ch <= '4');
    const v = ch >= 'a' && ch <= 'd' ? ch.charCodeAt(0) - 96 : 0;
    return (
      <>
        {dark ? <Block x={0} y={0} s={s} /> : <rect width={s} height={s} fill="var(--tg-white)" stroke="var(--tg-grid)" strokeWidth={1.1} />}
        {ch >= '0' && ch <= '4' && <text x={s / 2} y={s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.54} fontWeight={700} fill="var(--tg-num)" className="num">{ch}</text>}
        {v > 0 && <Wood x={0} y={0} s={s} v={v} />}
        {ch === '+' && <circle cx={s / 2} cy={s / 2} r={Math.max(2.6, s * 0.085)} fill="var(--tg-dot)" />}
      </>
    );
  };
  return (
    <HowTo
      goal="Lay walnut triangles so every pale area left is a rectangle and every number counts its triangles."
      rules={[
        { show: <Scene bare bed="var(--tg-frame)" draw={draw} cell={38} gap={0} frames={['wwww/wwww/wwww/wwww', 'awww/wwww/wwww/wwww', 'abww/wwww/wwww/wwww', 'abww/dcww/wwww/wwww']} />, text: 'Lay walnut triangles in some of the pale cells. Each fills half a cell, with its square corner in one corner of the cell.' },
        { show: <Scene bare bed="var(--tg-frame)" draw={draw} cell={38} gap={0} frames={['www/www/+++', 'aww/www/+++', 'abw/www/+++', 'ab#/dc#/+++']} />, text: 'Every pale area left must be a rectangle. It can stand upright, or be tilted 45° like the diamond made by these four triangles.' },
        { show: <Scene bare bed="var(--tg-frame)" draw={draw} cell={38} gap={0} frames={['www/w2w/www', 'www/w2w/waw', 'www/c2w/waw']} />, text: 'A number counts the triangles in the cells next to it, above, below and to the sides.' },
      ]}
      controls={[['tap', 'Tap near a corner of a cell to put a triangle’s square corner there; tap it again to clear'], ['hold', 'Mark a cell that stays pale']]}
      notes={['A number fades when it has its triangles, and turns red if it has too many triangles.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This shading puzzle was invented in Japan in the 2000s and appeared in puzzle magazines under the name Shakashaka. Its rule is unusual: instead of shading whole cells, you shade half-cells, and what you are really drawing is the white space.</p>
      <p>Most of the logic happens round the corners of cells. A white area can only turn by a right angle, so a corner with three settled cells often fixes the fourth.</p>
    </>
  );
}

export const triangles: PuzzleDef<TrianglesData, Triangles> = {
  id: 'triangles',
  name: 'Triangles',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (p, st, sol) => p.whites.filter((i) => st.v[i] && (st.v[i] === DOT ? sol[i] !== 0 : st.v[i] !== sol[i])),
  solved: (p, st, sol) => p.whites.every((i) => (sol[i] ? st.v[i] === sol[i] : st.v[i] === 0 || st.v[i] === DOT)),
  finish: (p, st, sol) => { const next = cloneSt(st); for (const i of p.whites) if (!sol[i]) next.v[i] = DOT; return next; },
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--triangles)', tint: 'var(--triangles-tint)', ink: 'var(--triangles-ink)', sky: 'var(--triangles-sky)', fade: 'var(--triangles-fade)' },
  kicker: 'Japan · 2000s',
  intro: 'Fill half-cells with walnut triangles so every pale space left over is a rectangle, upright or tilted. Numbers count the triangles beside them.',
};
