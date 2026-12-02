import { useRef } from 'react';
import { haptic } from '../../app/sound';
import { BoardProps, cloneSt, PuzzleDef, holdMs } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, load, SHADED, Sight, SightData, TECHNIQUES, WHITE } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<SightData>('sight', () => import('../../packs/sight.json'));

/** White cells a number already sees for sure (its own cell included). */
function seen(p: Sight, v: ArrayLike<number>, i: number) {
  let n = 1;
  for (const ray of p.rays[i]) for (const x of ray) { if (v[x] !== WHITE && !p.clues[x]) break; n++; }
  return n;
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Sight>) {
  const R = p.rows, C = p.cols;
  const pad = 8;
  const cell = Math.min(56 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ i: number; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= C || rr >= R ? -1 : rr * C + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0 || p.clues[i]) return;
    const cur = { i, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    // Holding marks a cell as white (or clears that mark).
    cur.timer = setTimeout(() => {
      if (g.current !== cur) return;
      cur.long = true;
      const next = cloneSt(st);
      next.v[i] = st.v[i] === WHITE ? 0 : WHITE;
      haptic(15);
      commit(next, 'soft');
    }, holdMs(420));
    g.current = cur;
  };
  const up = (e: React.PointerEvent) => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long || cellAt(e) !== cur.i) return;
    const next = cloneSt(st);
    next.v[cur.i] = st.v[cur.i] === 0 ? SHADED : st.v[cur.i] === SHADED ? WHITE : 0;
    commit(next, next.v[cur.i] === SHADED ? 'place' : 'soft');
  };

  const els = [];
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    const v = st.v[i], k = p.clues[i];
    const wrong = marks.wrong.has(i);
    const r = cell * 0.18;
    els.push(<rect key={`b${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={r} fill={v === SHADED ? (wrong ? 'var(--error)' : 'var(--sg-shade)') : k ? 'var(--sg-clue)' : 'var(--card)'} className={v === SHADED ? 'shade-in' : undefined} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={r * 0.8} fill="none" stroke="var(--accent)" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={r * 0.8} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    if (v === WHITE && !k) els.push(<circle key={`k${i}`} cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.1} fill={wrong ? 'var(--error)' : 'var(--accent)'} />);
    if (k) {
      const over = seen(p, st.v, i) > k;
      els.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.46} fontWeight={650}
        fill={over ? 'var(--error)' : 'var(--sight-ink)'} className="num" pointerEvents="none">{k}</text>);
    }
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerUp={up}
        onPointerCancel={() => { if (g.current) clearTimeout(g.current.timer); g.current = null; }} role="group" aria-label={`${R} by ${C} sightlines puzzle`} style={{ touchAction: 'none' }}>
        <rect x={pad} y={pad} width={C * cell} height={R * cell} rx={cell * 0.2} fill="var(--line)" opacity={0.45} />
        {els}
      </svg>
    </div>
  );
}

const Strip = () => {
  const cells = ['', '', 'n', '', 's', ''];
  return (
    <svg width="84" height="20" viewBox="0 0 84 20" aria-hidden="true">
      {cells.map((k, j) => <rect key={j} x={1 + j * 14} y={2} width={12} height={16} rx={3} fill={k === 's' ? 'var(--sg-shade)' : k === 'n' ? 'var(--sg-clue)' : 'var(--card)'} stroke="var(--line)" strokeWidth={0.8} />)}
      <text x={1 + 2 * 14 + 6} y={10.5} textAnchor="middle" dominantBaseline="central" fontSize="9" fontWeight="700" fill="var(--sight-ink)">4</text>
      <path d="M4 10h20M40 10h10" stroke="var(--accent)" strokeWidth="1.2" strokeDasharray="2 2" />
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Strip /></span>Shade some cells. Each number counts the white cells it can see in straight lines up, down, left and right, itself included. A shaded cell or the edge blocks the view.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--sight-ink)' }}>□</span>Numbered cells are never shaded, and shaded cells never touch side by side (corners are fine).</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--sight-ink)' }}>∞</span>All the white cells stay joined in one piece. Every puzzle has one answer, reached by logic alone.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A number turns red if it already sees more cells than it should.</p>
      <h3>Controls</h3>
      <p>Tap a cell to shade it, again to dot it as white, and once more to clear it. Press and hold to dot it straight away.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>This line-of-sight puzzle first appeared in a Japanese puzzle magazine in the early 1990s, under a name that roughly means “where black blocks the view”.</p>
      <p>Big numbers in small spaces force cells open; small numbers wall themselves in. In between, the rule that shaded cells may not touch and the whites must stay connected does the rest.</p>
    </>
  );
}

function Art() {
  const s = 44, ox = 30, oy = 10;
  const shaded = new Set(['0,2', '1,5', '2,0', '2,3', '3,6', '4,1', '4,4', '0,6']);
  const nums: Record<string, number> = { '0,0': 4, '1,2': 8, '2,5': 6, '3,1': 5, '3,3': 9, '1,6': 3, '4,6': 2 };
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--sg-sky)" />
      <path d={`M${ox + 3.5 * s} ${oy + 3 * s + 2}V${oy + 5 * s - 2}M${ox + 2 * s + 2} ${oy + 3.5 * s}H${ox + 6 * s - 2}M${ox + 3.5 * s} ${oy + 2 * s + 2}V${oy + 3 * s - 2}`} stroke="var(--sight)" strokeWidth="5" strokeLinecap="round" opacity="0.25" />
      {Array.from({ length: 35 }, (_, k) => {
        const r = Math.floor(k / 7), c = k % 7, key = `${r},${c}`, on = shaded.has(key), n = nums[key];
        return (
          <g key={key}>
            <rect x={ox + c * s + 2} y={oy + r * s + 2} width={s - 4} height={s - 4} rx="9" fill={on ? 'var(--sg-shade)' : n ? 'var(--sg-clue)' : 'var(--sg-tile)'} opacity={on ? 1 : 0.92} />
            {n && <text x={ox + (c + 0.5) * s} y={oy + (r + 0.5) * s + 1} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight="650" fill="var(--sight-ink)" style={{ fontFamily: 'var(--font)' }}>{n}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export const sight: PuzzleDef<SightData, Sight> = {
  id: 'sight',
  name: 'Sightlines',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (p, st) => { const ks = p.clues.map((k, i) => [k, i]).filter(([k]) => k > 0); const sees = (i: number) => 1 + p.rays[i].reduce((a, ray) => { let n = 0; for (const j of ray) { if (st.v[j] === SHADED) break; n++; } return a + n; }, 0); return `${ks.filter(([k, i]) => sees(i) === k).length} of ${ks.length} numbers met`; },
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (!p.clues[i] && ((x === SHADED && sol[i] !== SHADED) || (x === WHITE && sol[i] === SHADED))) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === SHADED) === (sol[i] === SHADED)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === SHADED ? SHADED : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 6,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--sight)', tint: 'var(--sight-tint)', ink: 'var(--sight-ink)', sky: 'var(--sg-sky)', fade: 'var(--sight-fade)' },
  kicker: 'Japan · 1990s',
  intro: 'Shade cells so every number sees exactly that many white cells in its four straight lines.',
  howTo: 'Tap to shade, again to dot as white. Hold to dot straight away.',
};
