import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { deductions, lit, load, Network, NetworkData, TECHNIQUES, turn } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<NetworkData>('network', () => import('../../packs/network.json'));

/** The pipe's centre line for one mask, in a tile of size s centred at (0, 0). Two arms at right angles join in a smooth bend; arms run to the tile edge so neighbouring pipes meet without a seam. */
function pipePath(mask: number, s: number, over = 0) {
  const h = s / 2 + over, r = s * 0.24;
  const end = [[0, -h], [h, 0], [0, h], [-h, 0]];
  const arms = [0, 1, 2, 3].filter((d) => mask & (1 << d));
  if (arms.length === 2 && (arms[1] - arms[0]) % 2 === 1) {
    const [a, c] = arms[0] === 0 && arms[1] === 3 ? [3, 0] : arms;
    const p = (d: number, k: number) => `${end[d][0] && Math.sign(end[d][0]) * k} ${end[d][1] && Math.sign(end[d][1]) * k}`;
    return `M${p(a, h)}L${p(a, r)}Q0 0 ${p(c, r)}L${p(c, h)}`;
  }
  return arms.map((d) => `M0 0L${end[d][0]} ${end[d][1]}`).join('');
}

/** Pipes for one mask, drawn in a tile of size s centred at (0, 0): a plain pipe with a darker wall on a soft shadow, pale until water from the tower reaches it, then blue. */
function Pipes({ mask, s, on }: { mask: number; s: number; on: boolean }) {
  const w = Math.max(4, s * 0.16), rim = Math.max(1.2, s * 0.028);
  const t = { transition: 'stroke .35s' };
  // The water runs a hair past the tile edge, under the next tile's pipe wall, so joins show no seam.
  return (
    <g fill="none" strokeLinecap="butt" strokeLinejoin="round">
      <path d={pipePath(mask, s)} stroke="var(--nw-shadow)" strokeWidth={w + rim * 2 + s * 0.035} />
      <path d={pipePath(mask, s)} stroke={on ? 'var(--nw-water-wall)' : 'var(--nw-wall)'} strokeWidth={w + rim * 2} style={t} />
      <path d={pipePath(mask, s, 1)} stroke={on ? 'var(--nw-water)' : 'var(--nw-pipe)'} strokeWidth={w} style={t} />
    </g>
  );
}

/** The water tower everything is fed from: a wooden tank with iron hoops under a conical roof, on four splayed legs with a cross brace. Drawn upright, outside the turning tile. */
function Tower({ s }: { s: number }) {
  const u = s / 100, lw = Math.max(1.6, 3.6 * u);
  return (
    <g pointerEvents="none" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cy={36 * u} rx={24 * u} ry={4.5 * u} fill="var(--nw-shadow)" />
      <path d={`M${-19 * u} ${36 * u}L${-12 * u} ${8 * u}M${19 * u} ${36 * u}L${12 * u} ${8 * u}M${-6 * u} ${36 * u}L${-4 * u} ${8 * u}M${6 * u} ${36 * u}L${4 * u} ${8 * u}M${-16 * u} ${22 * u}L${16 * u} ${22 * u}M${-14 * u} ${22 * u}L${-6 * u} ${33 * u}M${14 * u} ${22 * u}L${6 * u} ${33 * u}`} stroke="var(--nw-leg)" strokeWidth={lw} fill="none" />
      <path d={`M${-22 * u} ${-12 * u}H${22 * u}V${4 * u}Q${22 * u} ${11 * u} ${15 * u} ${11 * u}H${-15 * u}Q${-22 * u} ${11 * u} ${-22 * u} ${4 * u}Z`} fill="var(--nw-tank)" />
      <path d={`M${-22 * u} ${-5 * u}H${22 * u}M${-22 * u} ${3 * u}H${22 * u}`} stroke="var(--nw-tank-band)" strokeWidth={1.6 * u} />
      <path d={`M${-11 * u} ${-12 * u}V${11 * u}M0 ${-12 * u}V${11 * u}M${11 * u} ${-12 * u}V${11 * u}`} stroke="var(--nw-tank-band)" strokeWidth={0.8 * u} opacity={0.45} />
      <path d={`M${-26 * u} ${-11 * u}L${-2 * u} ${-33 * u}Q0 ${-34.5 * u} ${2 * u} ${-33 * u}L${26 * u} ${-11 * u}Q${26 * u} ${-9 * u} ${24 * u} ${-9 * u}H${-24 * u}Q${-26 * u} ${-9 * u} ${-26 * u} ${-11 * u}Z`} fill="var(--nw-cap)" />
      <circle cy={-36 * u} r={2.6 * u} fill="var(--nw-cap)" />
    </g>
  );
}

/** A dead end is a cottage; its windows glow once water reaches it. Drawn upright, outside the turning tile. */
function House({ s, on, k = 0 }: { s: number; on: boolean; k?: number }) {
  const u = s / 100;
  // Roofs take turns through Detour's four colours, fixed by the house's cell.
  const roof = `var(--de-r${k % 4})`;
  const win = on ? 'var(--nw-window-on)' : 'var(--nw-window)';
  const t = { transition: 'fill .3s' };
  const pane = (x: number) => (
    <g key={x}>
      <rect x={x * u} y={3 * u} width={11 * u} height={11 * u} rx={2 * u} fill={win} style={t} />
      <path d={`M${(x + 5.5) * u} ${3 * u}v${11 * u}M${x * u} ${8.5 * u}h${11 * u}`} stroke="var(--nw-house)" strokeWidth={1.6 * u} />
    </g>
  );
  return (
    <g pointerEvents="none">
      <ellipse cx={0} cy={30 * u} rx={28 * u} ry={5 * u} fill="var(--nw-shadow)" />
      <rect x={10 * u} y={-30 * u} width={8 * u} height={16 * u} rx={1.5 * u} fill={`color-mix(in srgb, ${roof} 80%, #000)`} />
      <rect x={-21 * u} y={-7 * u} width={42 * u} height={36 * u} rx={2.5 * u} fill="var(--nw-house)" />
      <rect x={-21 * u} y={-7 * u} width={42 * u} height={5 * u} fill="var(--nw-eave)" />
      <path d={`M${-28 * u} ${-4 * u}L${-3 * u} ${-28 * u}Q0 ${-30.5 * u} ${3 * u} ${-28 * u}L${28 * u} ${-4 * u}Z`} fill={roof} />
      {pane(-16)}{pane(5)}
      <path d={`M${-5 * u} ${29 * u}V${22 * u}a${5 * u} ${5 * u} 0 0 1 ${10 * u} 0V${29 * u}Z`} fill="var(--nw-door)" />
    </g>
  );
}

/** The quarter turn (in degrees) to show for a tile going to `target` turns: the shortest turn to any orientation that looks the same, so a straight pipe never spins half way round to land where it started. */
function showAngle(mask: number, target: number, cur: number | undefined, back: boolean) {
  if (cur === undefined) return target * 90;
  const want = turn(mask, target);
  let best = 0, bestAbs = 999;
  for (let r = 0; r < 4; r++) {
    if (turn(mask, r) !== want) continue;
    const d = ((((r * 90 - cur) % 360) + 540) % 360) - 180;
    const dd = d === -180 && !back ? 180 : d;
    if (Math.abs(dd) < bestAbs || (Math.abs(dd) === bestAbs && (back ? dd < 0 : dd > 0))) { best = dd; bestAbs = Math.abs(dd); }
  }
  return cur + best;
}

function Board({ p, st, commit, marks, width, readOnly, solved }: BoardProps<Network>) {
  const N = p.size;
  const cell = Math.min(56 * useBig(), width / N);
  const W = N * cell;
  const src = Math.floor(N / 2) * N + Math.floor(N / 2);
  // Running angles, so each tile turns the short way to where it is going.
  const angles = useRef<number[]>([]);
  const last = useRef<Uint8Array | null>(null);
  const on = lit(p, st.v);

  const tap = (i: number) => {
    if (readOnly || p.locked[i]) return;
    const next = cloneSt(st);
    next.v[i] = (st.v[i] + (press.alt ? 3 : 1)) & 3;
    commit(next, 'place');
  };

  const ground: ReactElement[] = [];
  const els: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const c = i % N, r = Math.floor(i / N), x = c * cell, y = r * cell;
    const prev = last.current?.[i];
    const back = prev !== undefined && ((prev - st.v[i]) & 3) === 1;
    const ang = showAngle(p.tiles[i], st.v[i], angles.current[i], back);
    angles.current[i] = ang;
    const wrong = marks.wrong.has(i);
    if (p.locked[i] || wrong) ground.push(<rect key={'g' + i} x={x} y={y} width={cell} height={cell} fill={wrong ? 'var(--nw-wrong)' : 'var(--nw-locked)'} />);
    els.push(
      <g key={i} onPointerDown={() => tap(i)} style={{ cursor: readOnly || p.locked[i] ? 'default' : 'pointer' }}>
        <rect x={x} y={y} width={cell} height={cell} fill="transparent" />
        <g transform={`translate(${x + cell / 2} ${y + cell / 2})`}>
          <g style={{ transform: `rotate(${ang}deg)`, transition: 'transform .2s cubic-bezier(.3, 1.25, .5, 1)' }}>
            <Pipes mask={p.tiles[i]} s={cell} on={!!on[i]} />
          </g>
          {i === src && <Tower s={cell} />}
          {i !== src && [1, 2, 4, 8].includes(p.tiles[i]) && <g className={solved ? 'th-piece th-wave' : undefined} style={solved ? { animationDelay: `${(r + c) * 60}ms` } : undefined}><House s={cell} on={!!on[i]} k={r + c * 3} /></g>}
        </g>
      </g>,
    );
  }
  last.current = Uint8Array.from(st.v);
  const rings: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = (i % N) * cell, y = Math.floor(i / N) * cell;
    if (marks.hl.has(i)) rings.push(<rect key={'h' + i} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    else if (marks.focus.has(i)) rings.push(<rect key={'f' + i} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />);
  }
  const seams = Array.from({ length: N - 1 }, (_, k) => `M${(k + 1) * cell} 0V${W}M0 ${(k + 1) * cell}H${W}`).join('');

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--nw-room)' }}>
      <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} network puzzle`}>
        <defs><clipPath id="nw-clip"><rect width={W} height={W} rx={12} /></clipPath></defs>
        <g clipPath="url(#nw-clip)">
          <rect width={W} height={W} fill="var(--nw-room)" />
          {ground}
          <path d={seams} stroke="var(--nw-seam)" strokeWidth={1} />
          {els}
          {rings}
        </g>
        {/* A board that wraps round has open edges: a dashed border, with a notch wherever a pipe runs off. */}
        {p.wrap && <g pointerEvents="none">
          <rect x={1.5} y={1.5} width={W - 3} height={W - 3} rx={12} fill="none" stroke="var(--nw-pipe)" strokeOpacity={0.75} strokeWidth={3} strokeDasharray="6 6" />
          {Array.from({ length: N }, (_, k) => [
            [k, 0, 0], [k * N + N - 1, 1, 0], [(N - 1) * N + k, 2, 0], [k * N, 3, 0],
          ].map(([i, d]) => {
            if (!(turn(p.tiles[i], st.v[i]) & (1 << d))) return null;
            const r = Math.floor(i / N), c = i % N, cx = (c + 0.5) * cell, cy = (r + 0.5) * cell;
            const x = d === 1 ? W : d === 3 ? 0 : cx, y = d === 0 ? 0 : d === 2 ? W : cy;
            return <circle key={`wr${i}-${d}`} cx={x} cy={y} r={cell * 0.09} fill={on[i] ? 'var(--nw-water)' : 'var(--nw-pipe)'} />;
          })).flat()}
        </g>}
      </svg>
    </div>
  );
}

function Rules() {
  // A tile by the ends it joins: letter = 96 + (1 up | 2 right | 4 down | 8 left). Capitals are lit (joined to the source).
  const SRC = 0;
  const draw = (ch: string, s: number, i: number) => {
    const m = ch.toLowerCase().charCodeAt(0) - 96, lit = ch !== ch.toLowerCase();
    const end = [1, 2, 4, 8].includes(m) && i !== SRC;
    return <g transform={`translate(${s / 2} ${s / 2})`}><Pipes mask={m} s={s} on={lit} />{i === SRC && <Tower s={s} />}{end && <House s={s} on={lit} k={i * 3} />}</g>;
  };
  const fill = () => 'var(--nw-tile)';
  return (
    <HowTo
      goal="Turn the tiles until every pipe joins one network from the water tower, with no open ends and no loops."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={46} frames={['Fd/ld', 'FH/ld', 'FH/id', 'FH/Cd', 'FH/CH']} />, text: 'Turn the tiles so every pipe joins into one network, spreading out from the water tower.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={34} frames={['FH/CH']} />} bad={<Scene draw={draw} fill={fill} cell={34} frames={[{ g: 'FH/Cd', m: '../.r' }]} />} />, text: 'No pipe end is left open or points off the board. Houses are dead ends, joined by exactly one pipe.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={34} frames={['FH/CH']} />} bad={<Scene draw={draw} fill={fill} cell={34} frames={[{ g: 'FL/CI', m: 'rr/rr' }]} />} />, text: 'No loops: there is exactly one way between any two tiles.' },
      ]}
      controls={[['turn', 'Tap a tile to turn it a quarter turn']]}
      notes={['Water runs through pipes joined to the tower, and a house lights up once it is reached.', 'Lighter tiles are already turned the right way.', 'Boards marked “wraps” have no edges: a pipe that runs off one side comes back in on the opposite side, and the dashed border shows it.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Pipe-turning puzzles were popular on early home computers and in puzzle collections from the 1990s on. This version asks for a single network with no loops, which makes it a real logic puzzle rather than a race.</p>
      <p>Start at the edges and corners: a pipe can never point off the board, so tiles there have few ways to sit. Straight pipes along an edge must run along it.</p>
    </>
  );
}

function Art() {
  const s = 44, N = 5, ox = (366 - N * s) / 2, oy = 10;
  // A solved 5×5 board from the pack.
  const ms = [4,  6,  10,  8,  4,  3,  11,  14,  14,  9,  2,  10,  13,  7,  8,  2,  12,  5,  1,  4,  2,  11,  11,  10,  9];
  const p = load({ size: N, tiles: ms, locked: new Array(N * N).fill(0) });
  const on = lit(p, new Array(N * N).fill(0));
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--network-sky)" />
      {ms.map((m, i) => (
        <g key={i} transform={`translate(${ox + (i % N) * s + s / 2} ${oy + Math.floor(i / N) * s + s / 2})`}>
          <rect x={-s / 2} y={-s / 2} width={s} height={s} fill="var(--nw-room)" stroke="var(--nw-seam)" strokeWidth={1} />
          <Pipes mask={m} s={s} on={!!on[i]} />
          {i === 12 && <Tower s={s} />}
        </g>
      ))}
    </svg>
  );
}

export const network: PuzzleDef<NetworkData, Network> = {
  id: 'network',
  name: 'Network',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}${p.wrap ? ' · wraps' : ''}`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  // Only tiles you have turned count as mistakes; the scrambled start is not yours.
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && turn(p.tiles[i], x) !== turn(p.tiles[i], sol[i])) w.push(i); }); return w; },
  solved: (p, st, sol) => st.v.every((x, i) => turn(p.tiles[i], x) === turn(p.tiles[i], sol[i])),
  // Keep a tile that already looks right where it is, so finishing never spins a straight pipe half way round.
  finish: (p, st, sol) => ({ v: Uint8Array.from(sol, (x, i) => (turn(p.tiles[i], st.v[i]) === turn(p.tiles[i], x) ? st.v[i] : x)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--network)', tint: 'var(--network-tint)', ink: 'var(--network-ink)', sky: 'var(--network-sky)', fade: 'var(--network-fade)' },
  kicker: 'Home computers · 1990s',
  intro: 'Turn the tiles so all the pipes join into one network from the water tower, with no open ends and no loops.',
};
