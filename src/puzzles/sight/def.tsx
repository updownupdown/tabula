import { useRef } from 'react';
import { haptic } from '../../app/sound';
import { BoardProps, cloneSt, PuzzleDef, holdMs } from '../kit';
import { cutOff } from '../joined';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std } from '../../app/HowTo';
import { deductions, load, SHADED, Sight, SightData, TECHNIQUES, WHITE } from './engine';
import { useBig } from '../../app/layout';
import { tuftPath } from '../theme';

const pack = lazyPack<SightData>('sight', () => import('../../packs/sight.json'));

/** White cells a number already sees for sure (its own cell included). */
function seen(p: Sight, v: ArrayLike<number>, i: number) {
  let n = 1;
  for (const ray of p.rays[i]) for (const x of ray) { if (v[x] !== WHITE && !p.clues[x]) break; n++; }
  return n;
}

/** Whether every line of sight from i is closed off by a tree or the edge. */
function closed(p: Sight, v: ArrayLike<number>, i: number) {
  for (const ray of p.rays[i]) for (const x of ray) { if (v[x] === SHADED) break; if (v[x] !== WHITE && !p.clues[x]) return false; }
  return true;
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

  const els: React.ReactNode[] = [], tops: React.ReactNode[] = [];
  const u = cell / 54;
  for (let i = 0; i < R * C; i++) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell, cx = x + cell / 2, cy = y + cell / 2;
    const v = st.v[i], k = p.clues[i];
    const wrong = marks.wrong.has(i);
    const r = cell * 0.15;
    els.push(<rect key={`b${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={r} fill="var(--sg-cell)" />);
    if (wrong) els.push(<rect key={`w${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={r} fill="var(--error)" fillOpacity={0.22} stroke="var(--error)" strokeWidth={2} />);
    if (v === SHADED) {
      tops.push(<g key={`t${i}`} className="shade-in">
        <ellipse cx={cx} cy={cy + 18 * u} rx={14 * u} ry={3.5 * u} fill="#000" opacity={0.14} />
        <rect x={cx - 2.5 * u} y={cy + 11 * u} width={5 * u} height={7 * u} fill="var(--sg-trunk)" />
        <path d={`M${cx} ${cy - 21 * u}L${cx + 14 * u} ${cy + 2 * u}L${cx - 14 * u} ${cy + 2 * u}Z`} fill="var(--sg-tree-a)" />
        <path d={`M${cx} ${cy - 12 * u}L${cx + 17 * u} ${cy + 13 * u}L${cx - 17 * u} ${cy + 13 * u}Z`} fill="var(--sg-tree-b)" />
      </g>);
    }
    if (v === WHITE && !k) {
      const q = (cell - 12) / 100, ox = x + 6, oy = y + 6;
      els.push(<path key={`g${i}`} className="th-pop th-piece" d={tuftPath(ox + 24 * q, oy + 62 * q, 1.6 * q) + tuftPath(ox + 80 * q, oy + 38 * q, 1.1 * q) + tuftPath(ox + 72 * q, oy + 90 * q, 0.8 * q)} fill="var(--sg-grass)" />);
    }
    if (marks.focus.has(i) && !marks.hl.has(i)) tops.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={r * 0.8} fill="none" stroke="var(--accent)" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) tops.push(<rect key={`h${i}`} className="hl" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={r * 0.8} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    if (k) {
      // A lookout platform: dark while counting, pale once it sees exactly its number, burnt orange if it sees too many.
      const n = seen(p, st.v, i), state = n > k ? 'over' : n === k && closed(p, st.v, i) ? 'done' : 'open';
      const h = cell * 0.7;
      tops.push(<g key={`n${i}`} pointerEvents="none">
        <rect x={cx - h / 2} y={cy - h / 2 + 2 * u} width={h} height={h} rx={cell * 0.18} fill="#000" opacity={0.16} />
        <rect x={cx - h / 2} y={cy - h / 2} width={h} height={h} rx={cell * 0.18} fill={state === 'over' ? 'var(--sg-plat-over)' : state === 'done' ? 'var(--sg-plat-done)' : 'var(--sg-plat)'} style={{ transition: 'fill 250ms ease' }} />
        <text x={cx} y={cy + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.43} fontWeight={700}
          fill={state === 'over' ? '#fff' : state === 'done' ? 'var(--sg-plat-done-ink)' : 'var(--sg-plat-ink)'} className="num">{k}</text>
      </g>);
    }
  }
  els.push(...tops);

  // Open cells walled off from the rest break the "joins up" rule, so they show red as soon as they are cut off.
  for (const i of cutOff(R, C, (i) => st.v[i] === 1, (i) => st.v[i] === 2 || p.clues[i] > 0)) {
    const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
    tops.push(<rect key={`cut${i}`} className="th-pop th-piece" pointerEvents="none" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--error)" fillOpacity={0.18} stroke="var(--error)" strokeWidth={2.5} />);
  }
  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--sg-bg)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerUp={up}
        onPointerCancel={() => { if (g.current) clearTimeout(g.current.timer); g.current = null; }} role="group" aria-label={`${R} by ${C} sightlines puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={H} rx={cell * 0.24} fill="var(--sg-bg)" />
        {els}
      </svg>
    </div>
  );
}

function Rules() {
  const { draw, fill } = std({ shade: 'var(--sg-shade)' });
  const sc = (g: string, m?: string) => <Scene draw={draw} fill={fill} cell={30} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Plant trees so every number sees exactly that many open cells, and the open ground stays in one piece."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={38} step={1000} frames={[{ g: '.#./.4./...', m: '.../.a./...' }, { g: '.#./.4./...', m: '.../gag/.g.' }]} />, text: 'A number counts the open cells it sees up, down, left and right, itself included. Trees and the edge block the view.' },
        { show: <Pair good={sc('#.#/.#.')} bad={sc('##./...', 'rr./...')} />, text: 'Trees never touch side by side, and never grow on a number.' },
        { show: <Pair good={sc('#../..#')} bad={sc('.#./#..', 'r../...')} />, text: 'All the open cells stay joined in one piece.' },
      ]}
      controls={[['tap', 'A tree, then grass (open), then clear'], ['hold', 'Grass straight away']]}
      notes={['Grass walled off from the rest shows red.']}
    />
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
};
