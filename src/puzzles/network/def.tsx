import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { deductions, lit, load, Network, NetworkData, TECHNIQUES, turn } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<NetworkData>('network', () => import('../../packs/network.json'));

/** Conduits for one mask, drawn in a tile of size s centred at (0, 0): grey when dead, glowing teal once connected to the core. */
function Pipes({ mask, s, on }: { mask: number; s: number; on: boolean; source?: boolean }) {
  const arms = [0, 1, 2, 3].filter((d) => mask & (1 << d));
  const w = Math.max(3, s * 0.135);
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const col = on ? 'var(--nw-on)' : 'var(--nw-line)';
  return (
    <g>
      {on && arms.map((d) => { const [dx, dy] = dirs[d]; return <line key={`g${d}`} x1={0} y1={0} x2={(dx * s) / 2} y2={(dy * s) / 2} stroke="var(--nw-on)" strokeOpacity={0.18} strokeWidth={w * 2.1} strokeLinecap="round" />; })}
      {arms.map((d) => { const [dx, dy] = dirs[d]; return <line key={`i${d}`} x1={0} y1={0} x2={(dx * s) / 2} y2={(dy * s) / 2} stroke={col} strokeWidth={w} strokeLinecap="round" style={{ transition: 'stroke .25s' }} />; })}
      <circle r={w * 0.75} fill={col} style={{ transition: 'fill .25s' }} />
    </g>
  );
}

/** The radiation mark: three blades round a dot. */
function Trefoil({ R }: { R: number }) {
  const ri = R * 0.32, pt = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  return (
    <g fill="var(--nw-core-ink)">
      {[0, 1, 2].map((k) => {
        const a = ((-90 + 120 * k) * Math.PI) / 180, a0 = a - Math.PI / 6, a1 = a + Math.PI / 6;
        return <path key={k} d={`M${pt(ri, a0)}L${pt(R, a0)}A${R} ${R} 0 0 1 ${pt(R, a1)}L${pt(ri, a1)}A${ri} ${ri} 0 0 0 ${pt(ri, a0)}Z`} />;
      })}
      <circle r={R * 0.2} />
    </g>
  );
}

/** The reactor core: a bright yellow disc with the radiation mark and a faint ring. Drawn upright, outside the turning tile. */
function Core({ s }: { s: number }) {
  return (
    <g pointerEvents="none">
      <circle r={s * 0.46} fill="none" stroke="var(--nw-core)" strokeOpacity={0.35} strokeWidth={Math.max(2, s * 0.05)} />
      <circle r={s * 0.4} fill="var(--nw-core)" />
      <Trefoil R={s * 0.3} />
    </g>
  );
}

/** A dead end is an indicator light that comes on once power reaches it. */
function House({ s, on }: { s: number; on: boolean }) {
  const R = s * 0.2;
  return (
    <g pointerEvents="none">
      {on && <circle r={R * 2} fill="var(--nw-on)" opacity={0.18} />}
      <circle r={R} fill={on ? 'var(--nw-end-on)' : 'var(--nw-end)'} stroke={on ? 'var(--nw-on)' : 'var(--nw-line)'} strokeWidth={Math.max(2, s * 0.05)} style={{ transition: 'fill .3s, stroke .3s' }} />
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
          {i === src && <Core s={cell} />}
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
    return <g transform={`translate(${s / 2} ${s / 2})`}><Pipes mask={m} s={s} on={lit} />{i === SRC && <Core s={s} />}{end && <House s={s} on={lit} />}</g>;
  };
  const fill = () => 'var(--nw-tile)';
  return (
    <HowTo
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={46} frames={['Fd/ld', 'FH/ld', 'FH/id', 'FH/Cd', 'FH/CH']} />, text: 'Turn the tiles so every conduit joins into one network, spreading out from the core.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={34} frames={['FH/CH']} />} bad={<Scene draw={draw} fill={fill} cell={34} frames={[{ g: 'FH/Cd', m: '../.r' }]} />} />, text: 'No conduit end is left open or points off the board. Lights are dead ends, joined by exactly one conduit.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={34} frames={['FH/CH']} />} bad={<Scene draw={draw} fill={fill} cell={34} frames={[{ g: 'FL/CI', m: 'rr/rr' }]} />} />, text: 'No loops: there is exactly one way between any two tiles.' },
      ]}
      controls={[['turn', 'Tap a tile to turn it a quarter turn']]}
      notes={['Power flows through conduits joined to the core, and each end lights up once it is reached.', 'Lighter tiles are already turned the right way.']}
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
          {i === 12 && <Core s={s} />}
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
  intro: 'Turn the tiles so all the conduits join into one network from the core, with no open ends and no loops.',
  howTo: 'Tap a tile to turn it.',
};
