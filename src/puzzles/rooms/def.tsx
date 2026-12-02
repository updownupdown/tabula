import { useMemo, useRef } from 'react';
import { haptic } from '../../app/sound';
import { BoardProps, cloneSt, PuzzleDef, holdMs } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, load, Rooms, RoomsData, SHADED, TECHNIQUES, WHITE } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<RoomsData>('rooms', () => import('../../packs/rooms.json'));

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Rooms>) {
  const R = p.rows, C = p.cols;
  const pad = 8;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ i: number; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
  // A room's number turns red once it has more shaded cells than it says.
  const over = useMemo(() => p.cells.map((cs, k) => p.clues[k] >= 0 && cs.filter((x) => st.v[x] === SHADED).length > p.clues[k]), [p, st]);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= C || rr >= R ? -1 : rr * C + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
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

  const els = [], lines = [], nums = [];
  for (let i = 0; i < R * C; i++) {
    const c = i % C, r = Math.floor(i / C);
    const x = pad + c * cell, y = pad + r * cell;
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    els.push(<rect key={`b${i}`} x={x} y={y} width={cell} height={cell} fill="var(--card)" />);
    if (v === SHADED) els.push(<rect key={`s${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.14} fill={wrong ? 'var(--error)' : 'var(--rm-shade)'} className="shade-in" />);
    if (v === WHITE) els.push(<circle key={`k${i}`} cx={x + cell / 2} cy={y + cell / 2} r={Math.max(2.4, cell * 0.07)} fill={wrong ? 'var(--error)' : 'var(--rm-dot)'} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={6} fill="var(--accent)" fillOpacity={0.14} />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={6} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    if (c + 1 < C) {
      const thick = p.room[i] !== p.room[i + 1];
      lines.push(<path key={`v${i}`} d={`M${x + cell} ${y}V${y + cell}`} stroke={thick ? 'var(--rm-wall)' : 'var(--rm-grid)'} strokeWidth={thick ? 2.6 : 1} strokeLinecap="round" />);
    }
    if (r + 1 < R) {
      const thick = p.room[i] !== p.room[i + C];
      lines.push(<path key={`h${i}`} d={`M${x} ${y + cell}H${x + cell}`} stroke={thick ? 'var(--rm-wall)' : 'var(--rm-grid)'} strokeWidth={thick ? 2.6 : 1} strokeLinecap="round" />);
    }
    // Each room's number sits in its top-left cell.
    const k = p.room[i];
    if (p.cells[k][0] === i && p.clues[k] >= 0) {
      const on = v === SHADED;
      nums.push(<text key={`n${i}`} x={x + cell * 0.2} y={y + cell * 0.25} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.3} fontWeight={700}
        fill={over[k] ? 'var(--error)' : on ? 'var(--card)' : 'var(--rooms-ink)'} className="num" pointerEvents="none">{p.clues[k]}</text>);
    }
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerUp={up}
        onPointerCancel={() => { if (g.current) clearTimeout(g.current.timer); g.current = null; }} role="group" aria-label={`${R} by ${C} rooms puzzle`} style={{ touchAction: 'none' }}>
        <defs><clipPath id="rm-clip"><rect x={pad} y={pad} width={C * cell} height={R * cell} rx={cell * 0.16} /></clipPath></defs>
        <g clipPath="url(#rm-clip)">{els}{lines}{nums}</g>
        <rect x={pad} y={pad} width={C * cell} height={R * cell} rx={cell * 0.16} fill="none" stroke="var(--rm-wall)" strokeWidth={2.6} />
      </svg>
    </div>
  );
}

/** A run of white cells crossing two walls: not allowed. */
const RunIcon = () => (
  <svg width="58" height="20" viewBox="0 0 58 20" aria-hidden="true">
    {[0, 1, 2, 3].map((j) => <rect key={j} x={1 + j * 14} y={3} width={14} height={14} fill="var(--card)" stroke="var(--rm-grid)" strokeWidth={0.8} />)}
    <path d="M15 1v18M43 1v18" stroke="var(--rm-wall)" strokeWidth={2} strokeLinecap="round" />
    <path d="M6 10h46" stroke="var(--error)" strokeWidth={1.6} strokeDasharray="3 2" />
  </svg>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--rooms-ink)' }}>2</span>The grid is split into rooms. Shade some cells. A number in a room says exactly how many of its cells are shaded; rooms without a number can have any amount.</li>
        <li><span className="ic"><svg width="30" height="20" viewBox="0 0 30 20" aria-hidden="true"><rect x="1" y="3" width="13" height="13" rx="3" fill="var(--rm-shade)" /><rect x="16" y="3" width="13" height="13" rx="3" fill="var(--rm-shade)" opacity="0.35" /></svg></span>Shaded cells never touch side by side (corners are fine).</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--rooms-ink)' }}>∞</span>All the white cells stay joined in one piece.</li>
        <li><span className="ic"><RunIcon /></span>A straight line of white cells, across or down, never passes through more than two rooms: it may cross one wall, but not two.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A room’s number turns red if it has more shaded cells than it says. Every puzzle has one answer, reached by logic alone.</p>
      <h3>Controls</h3>
      <p>Tap a cell to shade it, again to dot it as white, and once more to clear it. Press and hold to dot it straight away.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>This shading puzzle was first published in Japan in the early 1990s, under a name that simply means “room division”.</p>
      <p>Its two-wall rule is what makes it unusual: long white corridors are forbidden, so shaded cells are forced in where three rooms line up, often far from any number.</p>
    </>
  );
}

function Art() {
  const s = 40, ox = 43, oy = 14;
  // A 7×6 scene: rooms as rectangles, a few shaded cells and numbers.
  const rects: [number, number, number, number][] = [[0, 0, 2, 3], [0, 3, 2, 2], [0, 5, 3, 2], [2, 0, 2, 2], [2, 2, 2, 3], [3, 5, 3, 2], [4, 0, 2, 3], [4, 3, 2, 2]];
  const shaded = ['0,1', '1,4', '2,6', '3,2', '5,0', '5,3', '4,6', '3,4'];
  const nums: [number, number, number][] = [[0, 0, 1], [0, 3, 1], [2, 2, 2], [4, 0, 1]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--rm-sky)" />
      {rects.map(([r, c, h, w], k) => (
        <rect key={k} x={ox + c * s + 3} y={oy + r * s + 3} width={w * s - 6} height={h * s - 6} rx="10" fill="var(--rm-tile)" stroke="var(--rm-wall)" strokeWidth="2.4" />
      ))}
      {shaded.map((key) => { const [r, c] = key.split(',').map(Number); return <rect key={key} x={ox + c * s + 8} y={oy + r * s + 8} width={s - 16} height={s - 16} rx="6" fill="var(--rm-shade)" />; })}
      {nums.map(([r, c, n]) => <text key={`${r},${c}`} x={ox + c * s + 13} y={oy + r * s + 16} textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="700" fill="var(--rooms-ink)" style={{ fontFamily: 'var(--font)' }}>{n}</text>)}
    </svg>
  );
}

export const rooms: PuzzleDef<RoomsData, Rooms> = {
  id: 'rooms',
  name: 'Rooms',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (p, st) => { const ks = p.clues.map((k, g) => [k, g]).filter(([k]) => k > 0); return `${ks.filter(([k, g]) => p.cells[g].filter((i) => st.v[i] === SHADED).length === k).length} of ${ks.length} numbered rooms done`; },
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x === SHADED && sol[i] !== SHADED) || (x === WHITE && sol[i] === SHADED)) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === SHADED) === (sol[i] === SHADED)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === SHADED ? SHADED : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 6,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--rooms)', tint: 'var(--rooms-tint)', ink: 'var(--rooms-ink)', sky: 'var(--rm-sky)', fade: 'var(--rooms-fade)' },
  kicker: 'Japan · 1990s',
  intro: 'Shade cells room by room. No white line may run through three rooms.',
  howTo: 'Tap to shade, again to dot as white. Hold to dot straight away.',
};
