import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { deductions, lit, load, Network, NetworkData, TECHNIQUES, turn } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<NetworkData>('network', () => import('../../packs/network.json'));

/** Pipes for one mask, drawn in a tile of size s centred at (0, 0). */
function Pipes({ mask, s, on, source }: { mask: number; s: number; on: boolean; source?: boolean }) {
  const colour = on ? 'var(--network)' : 'var(--nw-pipe)';
  const arms = [0, 1, 2, 3].filter((d) => mask & (1 << d));
  const w = Math.max(3, s * 0.16);
  return (
    <g>
      {arms.map((d) => {
        const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][d];
        return <line key={d} x1={0} y1={0} x2={(dx * s) / 2} y2={(dy * s) / 2} stroke={colour} strokeWidth={w} strokeLinecap={arms.length === 1 ? 'round' : 'butt'} style={{ transition: 'stroke .2s' }} />;
      })}
      <circle r={w / 2} fill={colour} />
      {source && <circle r={s * 0.2} fill="var(--network)" stroke="var(--nw-tile)" strokeWidth={2} />}
      {!source && arms.length === 1 && <rect x={-s * 0.15} y={-s * 0.15} width={s * 0.3} height={s * 0.3} rx={s * 0.06} fill={on ? 'var(--network)' : 'var(--nw-tile)'} stroke={colour} strokeWidth={2} style={{ transition: 'fill .2s' }} />}
    </g>
  );
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Network>) {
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
        <rect x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.16}
          fill={wrong ? 'color-mix(in srgb, var(--error) 16%, var(--nw-tile))' : p.locked[i] ? 'var(--nw-locked)' : 'var(--nw-tile)'} />
        <g transform={`translate(${x + cell / 2} ${y + cell / 2})`}>
          <g style={{ transform: `rotate(${ang}deg)`, transition: 'transform .18s ease-out' }}>
            <Pipes mask={p.tiles[i]} s={cell} on={!!on[i]} source={i === src} />
          </g>
        </g>
        {marks.hl.has(i) && <rect className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {marks.focus.has(i) && !marks.hl.has(i) && <rect x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} network puzzle`}>{els}</svg>
    </div>
  );
}

function Rules() {
  // A tile by the ends it joins: letter = 96 + (1 up | 2 right | 4 down | 8 left). Capitals are lit (joined to the source).
  const SRC = 0;
  const draw = (ch: string, s: number, i: number) => {
    const m = ch.toLowerCase().charCodeAt(0) - 96, lit = ch !== ch.toLowerCase();
    const col = lit ? 'var(--accent)' : 'var(--muted)';
    const c = s / 2, n = [1, 2, 4, 8].filter((b) => m & b).length;
    const arm = (b: number) => {
      const [dx, dy] = b === 1 ? [0, -1] : b === 2 ? [1, 0] : b === 4 ? [0, 1] : [-1, 0];
      return <line key={b} x1={c} y1={c} x2={c + dx * c} y2={c + dy * c} />;
    };
    return (
      <g stroke={col} strokeWidth={s * 0.16} strokeLinecap="butt">
        {[1, 2, 4, 8].filter((b) => m & b).map(arm)}
        {i === SRC ? <circle cx={c} cy={c} r={s * 0.2} fill="var(--card)" stroke={col} strokeWidth={s * 0.08} /> : n === 1 ? <rect x={c - s * 0.15} y={c - s * 0.15} width={s * 0.3} height={s * 0.3} rx={3} fill="var(--card)" stroke={col} strokeWidth={s * 0.07} /> : <circle cx={c} cy={c} r={s * 0.08} fill={col} stroke="none" />}
      </g>
    );
  };
  return (
    <HowTo
      rules={[
        { show: <Scene draw={draw} cell={46} frames={['Fd/ld', 'FH/ld', 'FH/id', 'FH/Cd', 'FH/CH']} />, text: 'Turn the tiles so every pipe joins into one network, spreading out from the source.' },
        { show: <Pair good={<Scene draw={draw} cell={34} frames={['FH/CH']} />} bad={<Scene draw={draw} cell={34} frames={[{ g: 'FH/Cd', m: '../.r' }]} />} />, text: 'No pipe end is left open or points off the board. Small boxes are dead ends.' },
        { show: <Pair good={<Scene draw={draw} cell={34} frames={['FH/CH']} />} bad={<Scene draw={draw} cell={34} frames={[{ g: 'FL/CI', m: 'rr/rr' }]} />} />, text: 'No loops: there is exactly one way between any two tiles.' },
      ]}
      controls={[['turn', 'Tap a tile to turn it a quarter turn']]}
      notes={['Pipes joined to the source light up. Darker tiles are already turned the right way.']}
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
          <Pipes mask={m} s={s} on={!!on[i]} source={i === 12} />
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
  intro: 'Turn the tiles so all the pipes join into one network from the source, with no open ends and no loops.',
  howTo: 'Tap a tile to turn it.',
};
