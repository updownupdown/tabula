import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { deductions, lit, load, Network, NetworkData, TECHNIQUES, turn } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<NetworkData>('network', () => import('../../packs/network.json'));

/** Pipes for one mask, drawn in a tile of size s centred at (0, 0): a plain pipe with a darker wall, empty and pale until water from the tower reaches it, then blue. Arms run to the tile edge so neighbouring pipes meet without a seam. */
function Pipes({ mask, s, on }: { mask: number; s: number; on: boolean }) {
  const arms = [0, 1, 2, 3].filter((d) => mask & (1 << d));
  const w = Math.max(4, s * 0.17), rim = Math.max(1.5, s * 0.03);
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const wall = on ? 'var(--nw-water-wall)' : 'var(--nw-wall)';
  const fill = on ? 'var(--nw-water)' : 'var(--nw-pipe)';
  const t = { transition: 'stroke .3s, fill .3s' };
  // The water runs a hair past the tile edge, under the next tile's pipe wall, so joins show no seam.
  const arm = (d: number, sw: number, col: string, k: string, over = 0) => {
    const [dx, dy] = dirs[d];
    return <line key={k + d} x1={0} y1={0} x2={(dx * (s / 2 + over))} y2={(dy * (s / 2 + over))} stroke={col} strokeWidth={sw} style={t} />;
  };
  return (
    <g>
      {arms.map((d) => arm(d, w + rim * 2, wall, 'w'))}
      <circle r={w / 2 + rim} fill={wall} style={t} />
      {arms.map((d) => arm(d, w, fill, 'f', 1))}
      <circle r={w / 2} fill={fill} style={t} />
    </g>
  );
}

/** The water tower everything is fed from: a blue tank with a slate cap on four legs. Drawn upright, outside the turning tile. */
function Tower({ s }: { s: number }) {
  const u = s / 100, lw = Math.max(2, 4.5 * u);
  return (
    <g pointerEvents="none" strokeLinecap="round">
      <path d={`M${-17 * u} ${35 * u}L${-12 * u} ${6 * u}M${17 * u} ${35 * u}L${12 * u} ${6 * u}M${-14 * u} ${22 * u}L${14 * u} ${22 * u}`} stroke="var(--nw-leg)" strokeWidth={lw} fill="none" />
      <rect x={-24 * u} y={-17 * u} width={48 * u} height={28 * u} rx={6 * u} fill="var(--nw-tank)" stroke="var(--nw-tile)" strokeWidth={3 * u} paintOrder="stroke" />
      <rect x={-24 * u} y={-4 * u} width={48 * u} height={9 * u} fill="var(--nw-water)" />
      <path d={`M${-29 * u} ${-14 * u}Q0 ${-44 * u} ${29 * u} ${-14 * u}Z`} fill="var(--nw-cap)" stroke="var(--nw-tile)" strokeWidth={3 * u} paintOrder="stroke" />
      <circle cy={-31 * u} r={3 * u} fill="var(--nw-cap)" />
    </g>
  );
}

/** A dead end is a cottage; its windows glow once water reaches it. Drawn upright, outside the turning tile. */
function House({ s, on }: { s: number; on: boolean }) {
  const u = s / 100;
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
      <rect x={10 * u} y={-30 * u} width={8 * u} height={16 * u} rx={1.5 * u} fill="var(--nw-chimney)" />
      <rect x={-21 * u} y={-7 * u} width={42 * u} height={36 * u} rx={2.5 * u} fill="var(--nw-house)" />
      <rect x={-21 * u} y={-7 * u} width={42 * u} height={5 * u} fill="var(--nw-eave)" />
      <path d={`M${-28 * u} ${-4 * u}L${-3 * u} ${-28 * u}Q0 ${-30.5 * u} ${3 * u} ${-28 * u}L${28 * u} ${-4 * u}Z`} fill="var(--nw-roof)" />
      {pane(-16)}{pane(5)}
      <path d={`M${-5 * u} ${29 * u}V${22 * u}a${5 * u} ${5 * u} 0 0 1 ${10 * u} 0V${29 * u}Z`} fill="var(--nw-door)" />
    </g>
  );
}

function Board({ p, st, commit, marks, width, readOnly, solved }: BoardProps<Network>) {
  const N = p.size;
  const pad = 5;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const src = Math.floor(N / 2) * N + Math.floor(N / 2);
  // Running angles so a tile always turns forwards, even from three turns back to none.
  const angles = useRef<number[]>([]);
  const on = lit(p, st.v);

  const tap = (i: number) => {
    if (readOnly || p.locked[i]) return;
    const next = cloneSt(st);
    next.v[i] = (st.v[i] + (press.alt ? 3 : 1)) & 3;
    commit(next, 'place');
  };

  const els: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    const target = st.v[i] * 90, cur = angles.current[i] ?? target;
    const diff = ((((target - cur) % 360) + 540) % 360) - 180;
    const ang = cur + (diff === -180 ? 180 : diff);
    angles.current[i] = ang;
    const wrong = marks.wrong.has(i);
    els.push(
      <g key={i} onPointerDown={() => tap(i)} style={{ cursor: readOnly || p.locked[i] ? 'default' : 'pointer' }}>
        <rect x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.12}
          fill={wrong ? 'color-mix(in srgb, var(--error) 16%, var(--nw-tile))' : p.locked[i] ? 'var(--nw-locked)' : 'var(--nw-tile)'} />
        <g transform={`translate(${x + cell / 2} ${y + cell / 2})`}>
          <g style={{ transform: `rotate(${ang}deg)`, transition: 'transform .18s ease-out' }}>
            <Pipes mask={p.tiles[i]} s={cell} on={!!on[i]} />
          </g>
          {i === src && <Tower s={cell} />}
          {i !== src && [1, 2, 4, 8].includes(p.tiles[i]) && <g className={solved ? 'th-piece th-wave' : undefined} style={solved ? { animationDelay: `${(Math.floor(i / N) + (i % N)) * 60}ms` } : undefined}><House s={cell} on={!!on[i]} /></g>}
        </g>
        {marks.hl.has(i) && <rect className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} network puzzle`}><rect width={W} height={W} rx={12} fill="var(--nw-room)" />{els}</svg>
    </div>
  );
}

function Rules() {
  // A tile by the ends it joins: letter = 96 + (1 up | 2 right | 4 down | 8 left). Capitals are lit (joined to the source).
  const SRC = 0;
  const draw = (ch: string, s: number, i: number) => {
    const m = ch.toLowerCase().charCodeAt(0) - 96, lit = ch !== ch.toLowerCase();
    const end = [1, 2, 4, 8].includes(m) && i !== SRC;
    return <g transform={`translate(${s / 2} ${s / 2})`}><Pipes mask={m} s={s} on={lit} />{i === SRC && <Tower s={s} />}{end && <House s={s} on={lit} />}</g>;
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
      notes={['Water runs through pipes joined to the tower, and a house lights up once it is reached.', 'Lighter tiles are already turned the right way.']}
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
          <rect x={-s / 2 + 2} y={-s / 2 + 2} width={s - 4} height={s - 4} rx="9" fill="var(--nw-tile)" />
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
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${lit(p, st.v).reduce((a, b) => a + b, 0)} of ${p.size * p.size} tiles connected`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  // Only tiles you have turned count as mistakes; the scrambled start is not yours.
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && turn(p.tiles[i], x) !== turn(p.tiles[i], sol[i])) w.push(i); }); return w; },
  solved: (p, st, sol) => st.v.every((x, i) => turn(p.tiles[i], x) === turn(p.tiles[i], sol[i])),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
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
  howTo: 'Tap a tile to turn it.',
};
