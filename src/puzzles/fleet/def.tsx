import { useRef } from 'react';
import { BoardProps, PuzzleDef } from '../kit';
import { useMarkGesture } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std } from '../../app/HowTo';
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

/**
 * One cell of a ship, as plain shapes. There are only two looks for a side:
 * round where the ship stops, square and running to the cell's edge where it
 * carries on. A given middle piece carries on both ways, so before its
 * direction is known it fills its cell as a square; once a neighbour joins,
 * it runs straight through.
 */
function hullShape(x: number, y: number, s: number, links: boolean[], mid: boolean, r: number, ext: number, bow?: 'up' | 'right' | null, short?: boolean) {
  const cx = x + s / 2, cy = y + s / 2;
  const parts: React.ReactElement[] = [];
  if (mid && !links.some(Boolean)) {
    const m = s * 0.07 - (s * 0.3 - r);
    parts.push(<rect key="m" x={x + m} y={y + m} width={s - 2 * m} height={s - 2 * m} rx={s * 0.05} />);
    return parts;
  }
  if (mid) parts.push(<rect key="m" x={cx - r} y={cy - r} width={2 * r} height={2 * r} />);
  else if (bow) {
    // The front of a ship: a gentle point, softer on a two-square ship.
    const tip = r * (short ? 1.2 : 1.4);
    const d = `M${cx - r} ${cy}V${cy - r * 0.15}C${cx - r} ${cy - r * 0.85} ${cx - r * 0.6} ${cy - tip * 0.85} ${cx} ${cy - tip}C${cx + r * 0.6} ${cy - tip * 0.85} ${cx + r} ${cy - r * 0.85} ${cx + r} ${cy - r * 0.15}V${cy}Z`;
    parts.push(<path key="b" d={d} transform={bow === 'right' ? `rotate(90 ${cx} ${cy})` : undefined} />);
  } else parts.push(<circle key="c" cx={cx} cy={cy} r={r} />);
  // down, left, up, right
  if (links[0]) parts.push(<rect key="d" x={cx - r} y={cy} width={2 * r} height={s / 2 + ext} />);
  if (links[1]) parts.push(<rect key="l" x={x - ext} y={cy - r} width={s / 2 + ext} height={2 * r} />);
  if (links[2]) parts.push(<rect key="u" x={cx - r} y={y - ext} width={2 * r} height={s / 2 + ext} />);
  if (links[3]) parts.push(<rect key="r" x={cx} y={cy - r} width={s / 2 + ext} height={2 * r} />);
  return parts;
}

/** Which end of a ship gets the bow: the top of an upright ship, the right of a lying one. */
function bowOf(links: boolean[], mid: boolean): 'up' | 'right' | null {
  if (mid || links.filter(Boolean).length !== 1) return null;
  return links[0] ? 'up' : links[1] ? 'right' : null;
}

/** Rivets on a piece that was given at the start: given ships are riveted steel, placed ones are wood. */
function rivets(x: number, y: number, s: number, vertical: boolean, single: boolean, key: string) {
  const pts = single ? [[0.5, 0.36], [0.37, 0.6], [0.63, 0.6]] : vertical ? [[0.39, 0.3], [0.61, 0.3], [0.39, 0.7], [0.61, 0.7]] : [[0.3, 0.39], [0.3, 0.61], [0.7, 0.39], [0.7, 0.61]];
  return (
    <g key={key} pointerEvents="none">
      {pts.map(([a, b], j) => <g key={j}><circle cx={x + a * s} cy={y + b * s} r={Math.max(1.1, s * 0.034)} fill="var(--fl-given-rivet)" /><circle cx={x + a * s - 0.4} cy={y + b * s - 0.4} r={Math.max(0.5, s * 0.015)} fill="var(--fl-given-glint)" /></g>)}
    </g>
  );
}

/** One ship cell on its own, for the How to play pictures. */
function Hull({ x, y, s, links, mid, given }: { x: number; y: number; s: number; links: boolean[]; mid: boolean; given: boolean }) {
  const r = s * 0.3, k = Math.max(2, s * 0.06), bow = bowOf(links, mid);
  return (
    <g>
      <g fill="rgba(0,0,0,0.28)" transform={`translate(0 ${Math.max(1.5, s * 0.05)})`}>{hullShape(x, y, s, links, mid, r, 0.5, bow)}</g>
      <g fill={given ? 'var(--fl-given)' : 'var(--fl-ship)'}>{hullShape(x, y, s, links, mid, r, 0.5, bow)}</g>
      <g fill={given ? 'var(--fl-given-hi)' : 'var(--fl-ship-hi)'}>{hullShape(x, y, s, links, mid, r - k, 0.5, bow)}</g>
      {given && rivets(x, y, s, links[0] || links[2], !links.some(Boolean), 'r')}
    </g>
  );
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Fleet>) {
  const N = p.size;
  const pad = 6;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / (N + BAND));
  const band = cell * BAND;
  const W = N * cell + band + pad * 2;
  const ox = pad + band, oy = pad + band;
  const svg = useRef<SVGSVGElement>(null);
  const isShip = (i: number) => (p.givens[i] ? p.givens[i] !== G_WATER : st.v[i] === SHIP);
  const isWater = (i: number) => (p.givens[i] ? p.givens[i] === G_WATER : st.v[i] === WATER);
  const nb = (i: number, k: number) => { const r = Math.floor(i / N) + DIRS[k][0], c = (i % N) + DIRS[k][1]; return r >= 0 && c >= 0 && r < N && c < N ? r * N + c : -1; };
  /** Whether a given piece carries on towards side k (down, left, up, right). */
  const opens = (j: number, k: number) => { const g = p.givens[j]; return g === G_MID || (g >= 4 && g - 4 === k); };

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - ox, y = ((e.clientY - r.top) * W) / r.height - oy;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const gesture = useMarkGesture({ st, commit, preview, readOnly, cellAt, editable: (i) => !p.givens[i], thing: SHIP, out: WATER });

  const els: React.ReactElement[] = [];
  els.push(<rect key="bg" x={0} y={0} width={W} height={W} rx={cell * 0.3} fill="var(--fl-board)" />);
  for (let i = 0; i < N * N; i++) {
    const x = ox + (i % N) * cell, y = oy + Math.floor(i / N) * cell;
    const water = isWater(i), fixed = !!p.givens[i];
    // Given cells are square and set in a deeper tone; yours are rounded.
    // Given sea is a lighter, steel-rimmed plate, like the given ship pieces, so it reads as fixed.
    const fixedSea = fixed && water;
    els.push(<rect key={`c${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.16}
      fill={fixedSea ? 'var(--fl-sea-given)' : 'var(--fl-cell)'} />);
    if (fixedSea) els.push(<rect key={`r${i}`} x={x + 3.5} y={y + 3.5} width={cell - 7} height={cell - 7} rx={cell * 0.13} fill="none" stroke="var(--fl-given-rim)" strokeWidth={Math.max(1.6, cell * 0.04)} />);
    if (water) {
      const w = cell * 0.17, cx = x + cell / 2, cy = y + cell / 2;
      const wave = (dy: number, k: string) => <path key={k} className={fixed ? undefined : 'fl-wave'} d={`M${cx - w * 1.5} ${cy + dy}q${w * 0.75} ${-w * 0.7} ${w * 1.5} 0t${w * 1.5} 0`} fill="none" stroke={fixed ? 'var(--fl-wave-given)' : 'var(--fl-wave)'} strokeWidth={fixed ? 2.2 : 2} strokeLinecap="round" pointerEvents="none" />;
      if (fixed) { els.push(wave(-w * 0.55, `w${i}`)); els.push(wave(w * 0.6, `v${i}`)); }
      else els.push(wave(0, `w${i}`));
    }
  }
  // Ships in three passes (shadow, hull, deck) so joined cells meet without seams.
  const shade: React.ReactElement[] = [], hull: React.ReactElement[] = [], deck: React.ReactElement[] = [], trim: React.ReactElement[] = [];
  const hr = cell * 0.3, rim = Math.max(2, cell * 0.06);
  const linksOf = (i: number) => {
    const g = p.givens[i];
    let links = [0, 1, 2, 3].map((k) => { const j = nb(i, k); return j >= 0 && isShip(j) && (!p.givens[j] || opens(j, (k + 2) % 4)); });
    if (g >= 4) links = [0, 1, 2, 3].map((k) => k === g - 4);
    if (g === G_SINGLE) links = [false, false, false, false];
    if (g === G_MID) links = links.map((l, k) => l || links[(k + 2) % 4]);
    return links;
  };
  for (let i = 0; i < N * N; i++) {
    if (!isShip(i)) continue;
    const x = ox + (i % N) * cell, y = oy + Math.floor(i / N) * cell, g = p.givens[i];
    const links = linksOf(i);
    const mid = g === G_MID, cls = g ? undefined : 'fl-hull';
    const bow = bowOf(links, mid);
    // A two-square ship gets a softer point.
    const k = links.findIndex(Boolean), j = k >= 0 ? nb(i, k) : -1;
    const short = !!bow && j >= 0 && linksOf(j).filter(Boolean).length === 1;
    shade.push(<g key={`a${i}`} className={cls}>{hullShape(x, y, cell, links, mid, hr, 0.5, bow, short)}</g>);
    hull.push(<g key={`b${i}`} className={cls} fill={g ? 'var(--fl-given)' : 'var(--fl-ship)'}>{hullShape(x, y, cell, links, mid, hr, 0.5, bow, short)}</g>);
    deck.push(<g key={`c${i}`} className={cls} fill={g ? 'var(--fl-given-hi)' : 'var(--fl-ship-hi)'}>{hullShape(x, y, cell, links, mid, hr - rim, 0.5, bow, short)}</g>);
    // A keel line along the deck of longer ships.
    const vert = links[0] || links[2], flat = links[1] || links[3];
    if (vert || flat) {
      const cx = x + cell / 2, cy = y + cell / 2, col = g ? 'var(--fl-given-rivet)' : 'var(--fl-ship-line)';
      const d = vert ? `M${cx} ${bow === 'up' ? cy - cell * 0.12 : links[2] ? y : cy}V${links[0] ? y + cell : cy}`
        : `M${links[3] ? x + cell : cx} ${cy}H${bow === 'right' ? cx + cell * 0.12 : links[1] ? x : cx}`;
      trim.push(<path key={`k${i}`} className={cls} d={d} stroke={col} strokeWidth={1} />);
    }
    if (g) trim.push(rivets(x, y, cell, !!vert, !vert && !flat, `r${i}`));
  }
  els.push(
    <g key="ships" pointerEvents="none">
      <g fill="rgba(0,0,0,0.28)" transform={`translate(0 ${Math.max(1.5, cell * 0.05)})`}>{shade}</g>
      {hull}{deck}{trim}
    </g>,
  );
  for (let i = 0; i < N * N; i++) {
    const x = ox + (i % N) * cell, y = oy + Math.floor(i / N) * cell;
    if (marks.wrong.has(i)) els.push(<rect key={`x${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="none" stroke="var(--error)" strokeWidth={2.5} pointerEvents="none" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
    else if (marks.focus.has(i)) els.push(<rect key={`f${i}`} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" pointerEvents="none" />);
  }
  const clue = (n: number, cells: number[], x: number, y: number, key: string) => {
    const f = cells.filter(isShip).length;
    const col = f > n ? 'var(--fl-clue-over)' : f === n ? 'var(--fl-clue-done)' : 'var(--fl-clue)';
    els.push(<text key={key} x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.42} fontWeight={700} fill={col} className="num">{n}</text>);
  };
  for (let r = 0; r < N; r++) clue(p.rows[r], Array.from({ length: N }, (_, c) => r * N + c), pad + band / 2, oy + (r + 0.5) * cell, `r${r}`);
  for (let c = 0; c < N; c++) clue(p.cols[c], Array.from({ length: N }, (_, r) => r * N + c), ox + (c + 0.5) * cell, pad + band / 2, `k${c}`);

  // The fleet still to find, longest first. Finished ships fill in on the tray.
  const done = sunk(N, isShip, isWater);
  const tray = p.fleet.slice().sort((a, b) => b - a);
  const used = new Map<number, number>();
  const ts = Math.round(Math.min(20, Math.max(14, cell * 0.36)));
  const left = tray.length - tray.filter((L, k) => (done.get(L) ?? 0) > tray.slice(0, k).filter((x) => x === L).length).length;
  return (
    <>
      <div className="fl-tray" aria-label={`Ships to find: ${left} left`} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '10px 12px', marginBottom: 14, maxWidth: W }}>
        {tray.map((L, k) => {
          const n = (used.get(L) ?? 0) + 1;
          used.set(L, n);
          const found = (done.get(L) ?? 0) >= n;
          const w = L * ts + 2;
          return (
            <svg key={k} width={w} height={ts + 2} viewBox={`0 0 ${w} ${ts + 2}`} className={found ? 'fl-found' : undefined} aria-label={`${L}-cell ship${found ? ', found' : ''}`}>
              <rect x={1} y={1} width={L * ts} height={ts} rx={ts / 2} fill={found ? 'var(--fl-tray)' : 'none'} stroke="var(--fl-tray)" strokeWidth={1.5} opacity={found ? 1 : 0.55} strokeDasharray={found ? undefined : '3 2.5'} />
            </svg>
          );
        })}
      </div>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} sea`}
          style={{ touchAction: 'none', cursor: readOnly ? 'default' : 'pointer' }} {...gesture}>{els}</svg>
      </div>
    </>
  );
}

function Rules() {
  // Ships: "o" a one-cell boat, "<" ">" "=" ends and middles across, "A" "V" "|" down. "G" a given end piece. "~" water.
  const ship = (ch: string, s: number) => {
    const map: Record<string, boolean[]> = { o: [false, false, false, false], '<': [false, false, false, true], '>': [false, true, false, false], '=': [false, true, false, true], A: [true, false, false, false], V: [false, false, true, false], '|': [true, false, true, false], G: [false, false, false, true] };
    const links = map[ch];
    if (ch === '~') return <path d={`M${s * 0.25} ${s / 2}q${s * 0.125} ${-s * 0.12} ${s * 0.25} 0t${s * 0.25} 0`} fill="none" stroke="var(--fl-wave)" strokeWidth={2} strokeLinecap="round" />;
    if (!links) return undefined;
    return <Hull x={0} y={0} s={s} links={links} mid={false} given={ch === 'G'} />;
  };
  const { draw, fill } = std({ extra: ship, fillExtra: () => 'var(--fl-cell)' });
  const sc = (g: string, m?: string) => <Scene bed="var(--fl-board)" draw={draw} fill={fill} cell={28} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Find every ship of the fleet hidden in the sea, matching the counts beside each row and column."
      rules={[
        { show: <Scene bed="var(--fl-board)" draw={draw} fill={fill} cell={34} top={[1, 1, 1, 1]} left={[3, 0, 1]} frames={['..../..../....', '<=>./..../....', '<=>./..../...o']} />, text: 'A fleet of straight ships is hidden in the sea; the tray above the grid lists them. The numbers count the ship cells in each row and column.' },
        { show: <Pair good={sc('<>../...o/A.../V...')} bad={sc('<>./..o/.o./...', '.../..r/.r./...')} />, text: 'Ships never touch each other, not side by side and not at a corner.' },
        { show: <Scene bed="var(--fl-board)" draw={draw} fill={fill} cell={36} frames={['G...', 'G=..', 'G=>.', 'G=>~']} />, text: 'Some pieces are given: they’re riveted steel, and the ships you place are wood. A round side means the ship stops there; a square side means it carries on.' },
      ]}
      controls={[['tap', 'Ship, then water, then clear'], ['hold', 'Water straight away'], ['drag', 'Water on several. Start on water to clear.']]}
      notes={['You don’t have to mark the water; it just helps.', 'A ship closed off by water or the edge fills in on the tray.']}
    />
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
};
