import { useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, DIRS, Fleet, FleetData, G_MID, G_SINGLE, G_WATER, load, SHIP, TECHNIQUES, WATER } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<FleetData>('fleet', () => import('../../packs/fleet.json'));

const BAND = 0.62;

/** Maximal straight runs of ship cells, and whether water closes them off. */
function sunk(N: number, ship: (i: number) => boolean, water: (i: number) => boolean): Map<number, number> {
  const seen = new Set<number>(), out = new Map<number, number>();
  const closed = (r: number, c: number) => r < 0 || c < 0 || r >= N || c >= N || water(r * N + c);
  for (let i = 0; i < N * N; i++) {
    if (!ship(i) || seen.has(i)) continue;
    const r = Math.floor(i / N), c = i % N;
    const cells = [i];
    if (c < N - 1 && ship(i + 1)) { let k = c + 1; while (k < N && ship(r * N + k)) cells.push(r * N + k++); }
    else if (r < N - 1 && ship(i + N)) { let k = r + 1; while (k < N && ship(k * N + c)) cells.push(k * N + c), k++; }
    cells.forEach((j) => seen.add(j));
    const last = cells[cells.length - 1], lr = Math.floor(last / N), lc = last % N;
    const horiz = cells.length > 1 && lr === r;
    const ok = cells.length === 1 ? closed(r - 1, c) && closed(r + 1, c) && closed(r, c - 1) && closed(r, c + 1)
      : horiz ? closed(r, c - 1) && closed(r, lc + 1) : closed(r - 1, c) && closed(lr + 1, c);
    if (ok) out.set(cells.length, (out.get(cells.length) ?? 0) + 1);
  }
  return out;
}

function Hull({ x, y, s, links, mid, fill }: { x: number; y: number; s: number; links: boolean[]; mid: boolean; fill: string }) {
  const cx = x + s / 2, cy = y + s / 2, r = s * 0.34;
  const parts: React.ReactElement[] = [];
  // A given middle piece always stays square, whatever is placed beside it, so it
  // never reads as a rounded end (a round side means the ship stops there).
  if (mid) parts.push(<rect key="m" x={cx - r} y={cy - r} width={2 * r} height={2 * r} rx={r * 0.12} />);
  else parts.push(<circle key="c" cx={cx} cy={cy} r={r} />);
  // down, left, up, right
  if (links[0]) parts.push(<rect key="d" x={cx - r} y={cy} width={2 * r} height={s / 2 + 0.5} />);
  if (links[1]) parts.push(<rect key="l" x={x - 0.5} y={cy - r} width={s / 2 + 0.5} height={2 * r} />);
  if (links[2]) parts.push(<rect key="u" x={cx - r} y={y - 0.5} width={2 * r} height={s / 2 + 0.5} />);
  if (links[3]) parts.push(<rect key="r" x={cx} y={cy - r} width={s / 2 + 0.5} height={2 * r} />);
  return <g fill={fill}>{parts}</g>;
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Fleet>) {
  const N = p.size;
  const [mode, setMode] = useState<1 | 2>(1);
  const pad = 6;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / (N + BAND));
  const band = cell * BAND;
  const W = N * cell + band + pad * 2;
  const ox = pad + band, oy = pad + band;
  const isShip = (i: number) => (p.givens[i] ? p.givens[i] !== G_WATER : st.v[i] === SHIP);
  const isWater = (i: number) => (p.givens[i] ? p.givens[i] === G_WATER : st.v[i] === WATER);
  const nb = (i: number, k: number) => { const r = Math.floor(i / N) + DIRS[k][0], c = (i % N) + DIRS[k][1]; return r >= 0 && c >= 0 && r < N && c < N ? r * N + c : -1; };

  const tap = (i: number) => {
    if (readOnly || p.givens[i]) return;
    const next = cloneSt(st);
    // A right-click (or Shift) places the other mark.
    const want = (mode === 1) !== press.alt ? SHIP : WATER;
    next.v[i] = st.v[i] === want ? 0 : want;
    commit(next, want === SHIP && next.v[i] ? 'place' : 'soft');
  };

  const els: React.ReactElement[] = [];
  els.push(<rect key="bg" x={ox - 2} y={oy - 2} width={N * cell + 4} height={N * cell + 4} rx={cell * 0.2} fill="var(--fl-bed)" />);
  for (let i = 0; i < N * N; i++) {
    const x = ox + (i % N) * cell, y = oy + Math.floor(i / N) * cell;
    const water = isWater(i);
    els.push(<rect key={`c${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.16}
      fill={water ? 'var(--fl-sea)' : 'var(--card)'} style={{ transition: 'fill 200ms ease', cursor: readOnly ? 'default' : 'pointer' }} onPointerDown={() => tap(i)} />);
    if (water) {
      const w = cell * 0.17, cx = x + cell / 2, cy = y + cell / 2;
      els.push(<path key={`w${i}`} className={p.givens[i] ? undefined : 'fl-wave'} d={`M${cx - w * 1.5} ${cy}q${w * 0.75} ${-w * 0.7} ${w * 1.5} 0t${w * 1.5} 0`} fill="none" stroke={p.givens[i] ? 'var(--fl-wave-given)' : 'var(--fl-wave)'} strokeWidth={2} strokeLinecap="round" pointerEvents="none" />);
    }
  }
  for (let i = 0; i < N * N; i++) {
    if (!isShip(i)) continue;
    const x = ox + (i % N) * cell, y = oy + Math.floor(i / N) * cell, g = p.givens[i];
    let links = [0, 1, 2, 3].map((k) => { const j = nb(i, k); return j >= 0 && isShip(j); });
    if (g >= 4) links = [0, 1, 2, 3].map((k) => k === g - 4);
    if (g === G_SINGLE) links = [false, false, false, false];
    els.push(<g key={`s${i}`} pointerEvents="none" className={g ? undefined : 'fl-hull'}><Hull x={x} y={y} s={cell} links={links} mid={g === G_MID} fill={g ? 'var(--fl-hull-given)' : 'var(--fl-hull)'} /></g>);
    if (g) els.push(<circle key={`g${i}`} cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.07} fill="var(--fl-rivet)" pointerEvents="none" />);
  }
  for (let i = 0; i < N * N; i++) {
    const x = ox + (i % N) * cell, y = oy + Math.floor(i / N) * cell;
    if (marks.wrong.has(i)) els.push(<rect key={`x${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="none" stroke="var(--error)" strokeWidth={2.5} pointerEvents="none" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
    else if (marks.focus.has(i)) els.push(<rect key={`f${i}`} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" pointerEvents="none" />);
  }
  const clue = (n: number, cells: number[], x: number, y: number, key: string) => {
    const f = cells.filter(isShip).length;
    const col = f > n ? 'var(--error)' : f === n ? 'var(--done)' : 'var(--ink)';
    els.push(<text key={key} x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.4} fontWeight={600} fill={col} className="num">{n}</text>);
  };
  for (let r = 0; r < N; r++) clue(p.rows[r], Array.from({ length: N }, (_, c) => r * N + c), pad + band / 2, oy + (r + 0.5) * cell, `r${r}`);
  for (let c = 0; c < N; c++) clue(p.cols[c], Array.from({ length: N }, (_, r) => r * N + c), ox + (c + 0.5) * cell, pad + band / 2, `k${c}`);

  // The fleet still to find, longest first. Finished ships sink into the tray.
  const done = sunk(N, isShip, isWater);
  const tray = p.fleet.slice().sort((a, b) => b - a);
  const used = new Map<number, number>();
  const ts = 12;
  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} sea`}>{els}</svg>
      </div>
      <div className="fl-tray" aria-label="Ships to find" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px 10px', marginTop: 14, maxWidth: W }}>
        {tray.map((L, k) => {
          const n = (used.get(L) ?? 0) + 1;
          used.set(L, n);
          const found = (done.get(L) ?? 0) >= n;
          return (
            <svg key={k} width={L * ts + 2} height={ts + 2} viewBox={`0 0 ${L * ts + 2} ${ts + 2}`} className={found ? 'fl-found' : undefined} aria-label={`${L}-cell ship${found ? ', found' : ''}`}>
              <rect x={1} y={1} width={L * ts} height={ts} rx={ts / 2} fill={found ? 'var(--fl-hull)' : 'none'} stroke="var(--fl-hull)" strokeWidth={1.4} opacity={found ? 0.9 : 0.55} />
              {Array.from({ length: L - 1 }, (_, q) => <line key={q} x1={1 + (q + 1) * ts} y1={3} x2={1 + (q + 1) * ts} y2={ts - 1} stroke={found ? 'var(--card)' : 'var(--fl-hull)'} strokeOpacity={0.5} strokeWidth={1} />)}
            </svg>
          );
        })}
      </div>
      {!readOnly && (
        <div className="seg" role="group" aria-label="What a tap does" style={{ width: 220, marginTop: 16 }}>
          <button aria-pressed={mode === 1} onClick={() => setMode(1)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <svg width="18" height="16" viewBox="0 0 18 16" aria-hidden="true"><rect x="1" y="4" width="16" height="8" rx="4" fill="var(--fl-hull)" /></svg>Ship
          </button>
          <button aria-pressed={mode === 2} onClick={() => setMode(2)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <svg width="18" height="16" viewBox="0 0 18 16" aria-hidden="true"><path d="M2 9q3.5-3.5 7 0t7 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>Water
          </button>
        </div>
      )}
    </>
  );
}

const MiniShip = ({ L }: { L: number }) => {
  const s = 14;
  return (
    <svg width={L * s + 4} height={s + 4} viewBox={`0 0 ${L * s + 4} ${s + 4}`} aria-hidden="true">
      <rect x={2} y={2} width={L * s} height={s} rx={s / 2} fill="var(--fl-hull)" />
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><MiniShip L={3} /></span>A fleet of straight ships is hidden in the sea. The tray under the grid lists them, from the longest down to the little one-cell boats.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--fleet-ink)' }}>3</span>The numbers beside each row and above each column say how many of its cells are ship.</li>
        <li><span className="ic"><svg width="26" height="18" viewBox="0 0 26 18" aria-hidden="true"><circle cx="6" cy="9" r="5" fill="var(--fl-hull)" /><circle cx="20" cy="9" r="5" fill="var(--fl-hull)" /><path d="M11 4l4 10" stroke="var(--error)" strokeWidth="1.6" strokeLinecap="round" opacity=".7" /></svg></span>Ships never touch each other, not side by side and not at a corner.</li>
        <li><span className="ic"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="var(--card)" stroke="var(--line)" /><circle cx="12" cy="12" r="7" fill="var(--fl-hull-given)" /><rect x="12" y="5" width="10" height="14" fill="var(--fl-hull-given)" /></svg></span>Some cells are revealed. A round side means the ship stops there and a square side means it carries on: an end piece is round on one side, a middle piece is square all round, and a round dot is a whole one-cell ship. Every puzzle has one answer.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A number fades once its line has that many ship cells, and turns red if it has too many. When a ship is closed off by water or the edge, its shape fills in on the tray.</p>
      <h3>Controls</h3>
      <p>Pick Ship or Water, then tap cells. Tap a cell again to clear it. You don’t have to mark the water; it just helps.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>The hidden-ships puzzle grew out of the old pencil-and-paper guessing game played by two people with secret grids. In the early 1980s it was turned into a solo logic puzzle, with counts on the edges instead of guesses, and it has appeared in puzzle magazines and contests ever since.</p>
      <p>Where the guessing game is luck, this one is pure deduction: the counts, the no-touching rule and the list of ships always leave exactly one way to lay out the fleet.</p>
    </>
  );
}

function Art() {
  const s = 44, ox = 14, oy = 4;
  const ships: [number, number, number, boolean][] = [[0, 0, 4, true], [2, 0, 1, true], [2, 2, 3, false], [0, 5, 2, false], [3, 4, 3, true], [4, 0, 2, true], [1, 7, 1, true], [3, 7, 2, false]];
  const waves: [number, number][] = [[1, 1], [0, 4], [1, 4], [3, 0], [2, 5], [4, 3], [0, 7], [2, 7], [4, 5], [1, 2]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--fleet-sky)" />
      {waves.map(([r, c], k) => <path key={k} d={`M${ox + c * s + 12} ${oy + r * s + 22}q5 -5 10 0t10 0`} fill="none" stroke="var(--fl-wave)" strokeWidth="2.4" strokeLinecap="round" />)}
      {ships.map(([r, c, L, h], k) => (
        <rect key={k} x={ox + c * s + 7} y={oy + r * s + 7} width={h ? L * s - 14 : s - 14} height={h ? s - 14 : L * s - 14} rx={(s - 14) / 2} fill={k % 3 ? 'var(--fl-hull)' : 'var(--fl-hull-given)'} />
      ))}
    </svg>
  );
}

export const fleet: PuzzleDef<FleetData, Fleet> = {
  id: 'fleet',
  name: 'Fleet',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${st.v.filter((x, i) => x === SHIP && !p.givens[i]).length + p.givens.filter((g) => g >= G_SINGLE).length} of ${p.rows.reduce((a, x) => a + x, 0)} ship cells`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.givens[i] && (x === SHIP) !== (sol[i] === SHIP)) w.push(i); }); return w; },
  solved: (p, st, sol) => st.v.every((x, i) => p.givens[i] || (x === SHIP) === (sol[i] === SHIP)),
  finish: (p, _st, sol) => ({ v: Uint8Array.from(sol, (x, i) => (p.givens[i] ? 0 : x === SHIP ? SHIP : WATER)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 6,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--fleet)', tint: 'var(--fleet-tint)', ink: 'var(--fleet-ink)', sky: 'var(--fleet-sky)', fade: 'var(--fleet-fade)' },
  kicker: 'Europe · 1980s',
  intro: 'Find the hidden fleet from the counts on the edges. Ships are straight and never touch, not even at a corner.',
  howTo: 'Pick Ship or Water, then tap cells.',
};
