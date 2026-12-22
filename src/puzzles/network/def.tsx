import { useRef, type ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { deductions, lit, load, Network, NetworkData, TECHNIQUES, turn } from './engine';
import { useBig } from '../../app/layout';
import { HintRing } from '../theme';

const pack = lazyPack<NetworkData>('network', () => import('../../packs/network.json'));

/** The channel's centre line for one mask, in a tile of size s centred at (0, 0). Two arms at right angles join in a smooth bend; arms run to the tile edge so neighbouring channels meet without a seam. */
function pipePath(mask: number, s: number, over = 0) {
  const h = s / 2 + over, r = s * 0.34;
  const end = [[0, -h], [h, 0], [0, h], [-h, 0]];
  const arms = [0, 1, 2, 3].filter((d) => mask & (1 << d));
  if (arms.length === 2 && (arms[1] - arms[0]) % 2 === 1) {
    const [a, c] = arms[0] === 0 && arms[1] === 3 ? [3, 0] : arms;
    const p = (d: number, k: number) => `${end[d][0] && Math.sign(end[d][0]) * k} ${end[d][1] && Math.sign(end[d][1]) * k}`;
    return `M${p(a, h)}L${p(a, r)}Q0 0 ${p(c, r)}L${p(c, h)}`;
  }
  return arms.map((d) => `M0 0L${end[d][0]} ${end[d][1]}`).join('');
}

/** Channels for one mask, drawn in a tile of size s centred at (0, 0): pale stone banks round a bed that is dry until water from the pool reaches it. */
function Channel({ mask, s, on }: { mask: number; s: number; on: boolean }) {
  const t = { transition: 'stroke .35s' };
  // The bed runs a hair past the tile edge, so joins show no seam.
  return (
    <g fill="none" strokeLinecap="butt" strokeLinejoin="round">
      <path d={pipePath(mask, s)} stroke="var(--nw-edge)" strokeWidth={s * 0.36} />
      <path d={pipePath(mask, s, 0.6)} stroke="var(--nw-stone)" strokeWidth={s * 0.315} />
      <path d={pipePath(mask, s, 0.6)} stroke={on ? 'var(--nw-water)' : 'var(--nw-dry)'} strokeWidth={s * 0.2} style={t} />
      <path d={pipePath(mask, s, 0.6)} stroke={on ? 'var(--nw-water-in)' : 'var(--nw-dry-in)'} strokeWidth={s * 0.125} style={t} />
    </g>
  );
}

/** The square pool everything is fed from. */
function Pool({ s }: { s: number }) {
  const h = s * 0.37, q = s * 0.285;
  return (
    <g pointerEvents="none">
      <rect x={-h} y={-h + s * 0.05} width={h * 2} height={h * 2} rx={s * 0.13} fill="var(--nw-shadow)" />
      <rect x={-h} y={-h} width={h * 2} height={h * 2} rx={s * 0.13} fill="var(--nw-pool)" />
      <rect x={-q} y={-q} width={q * 2} height={q * 2} rx={s * 0.08} fill="var(--nw-water-in)" />
      <circle r={s * 0.185} fill="none" stroke="var(--nw-ripple)" strokeWidth={s * 0.03} />
      <circle r={s * 0.093} fill="var(--nw-jet)" />
    </g>
  );
}

/** A dead end is a round fountain; it runs once water reaches it. */
function Fountain({ s, on }: { s: number; on: boolean }) {
  const t = { transition: 'fill .3s, opacity .3s' };
  return (
    <g pointerEvents="none">
      <circle cy={s * 0.045} r={s * 0.315} fill="var(--nw-shadow)" />
      <circle r={s * 0.315} fill="var(--nw-stone)" stroke="var(--nw-edge)" strokeWidth={Math.max(1, s * 0.023)} />
      <circle r={s * 0.24} fill={on ? 'var(--nw-water)' : 'var(--nw-dry)'} style={t} />
      <circle r={s * 0.193} fill={on ? 'var(--nw-water-in)' : 'var(--nw-dry-in)'} style={t} />
      <circle r={s * 0.123} fill="none" stroke="var(--nw-ripple)" strokeWidth={s * 0.027} opacity={on ? 1 : 0} style={t} />
      <circle r={s * 0.052} fill={on ? 'var(--nw-jet)' : 'var(--nw-dry-eye)'} style={t} />
    </g>
  );
}

/** The quarter turn (in degrees) to show for a tile going to `target` turns: the shortest turn to any orientation that looks the same, so a straight channel never spins half way round to land where it started. */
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
            <Channel mask={p.tiles[i]} s={cell} on={!!on[i]} />
          </g>
          {i === src && <Pool s={cell} />}
          {i !== src && [1, 2, 4, 8].includes(p.tiles[i]) && <g className={solved ? 'th-piece th-wave' : undefined} style={solved ? { animationDelay: `${(r + c) * 60}ms` } : undefined}><Fountain s={cell} on={!!on[i]} /></g>}
        </g>
      </g>,
    );
  }
  last.current = Uint8Array.from(st.v);
  const rings: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const x = (i % N) * cell, y = Math.floor(i / N) * cell;
    if (marks.hl.has(i)) rings.push(<HintRing key={'h' + i} x={x} y={y} s={cell} />);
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
          <path d={seams} stroke="var(--nw-seam)" strokeWidth={1.4} />
          {els}
          {rings}
        </g>
        {/* A board that wraps round has open edges: a dashed border, with a notch wherever a channel runs off. */}
        {p.wrap && <g pointerEvents="none">
          <rect x={1.5} y={1.5} width={W - 3} height={W - 3} rx={12} fill="none" stroke="var(--nw-edge)" strokeWidth={3} strokeDasharray="6 6" />
          {Array.from({ length: N }, (_, k) => [
            [k, 0, 0], [k * N + N - 1, 1, 0], [(N - 1) * N + k, 2, 0], [k * N, 3, 0],
          ].map(([i, d]) => {
            if (!(turn(p.tiles[i], st.v[i]) & (1 << d))) return null;
            const r = Math.floor(i / N), c = i % N, cx = (c + 0.5) * cell, cy = (r + 0.5) * cell;
            const x = d === 1 ? W : d === 3 ? 0 : cx, y = d === 0 ? 0 : d === 2 ? W : cy;
            return <circle key={`wr${i}-${d}`} cx={x} cy={y} r={cell * 0.09} fill={on[i] ? 'var(--nw-water)' : 'var(--nw-dry)'} stroke="var(--nw-stone)" strokeWidth={1.5} />;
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
    return <g transform={`translate(${s / 2} ${s / 2})`}><Channel mask={m} s={s} on={lit} />{i === SRC && <Pool s={s} />}{end && <Fountain s={s} on={lit} />}</g>;
  };
  return (
    <HowTo
      goal="Turn the tiles until every channel joins one network from the pool, with no open ends and no loops."
      rules={[
        { show: <Scene bare bed="var(--nw-tile)" lines="var(--nw-seam)" draw={draw} cell={46} frames={['Fd/ld', 'FH/ld', 'FH/id', 'FH/Cd', 'FH/CH']} />, text: 'Turn the tiles so every channel joins into one network, spreading out from the square pool.' },
        { show: <Pair good={<Scene bare bed="var(--nw-tile)" lines="var(--nw-seam)" draw={draw} cell={34} frames={['FH/CH']} />} bad={<Scene bare bed="var(--nw-tile)" lines="var(--nw-seam)" draw={draw} cell={34} frames={[{ g: 'FH/Cd', m: '../.r' }]} />} />, text: 'No channel is left open or points off the board. Fountains are dead ends, joined by exactly one channel.' },
        { show: <Pair good={<Scene bare bed="var(--nw-tile)" lines="var(--nw-seam)" draw={draw} cell={34} frames={['FH/CH']} />} bad={<Scene bare bed="var(--nw-tile)" lines="var(--nw-seam)" draw={draw} cell={34} frames={[{ g: 'FL/CI', m: 'rr/rr' }]} />} />, text: 'No loops: there is exactly one way between any two tiles.' },
      ]}
      controls={[['turn', 'Tap a tile to turn it a quarter turn']]}
      notes={['Water runs through channels joined to the pool, and a fountain starts up once it is reached.', 'Lighter tiles are already turned the right way.', 'Boards marked “wraps” have no edges: a channel that runs off one side comes back in on the opposite side, and the dashed border shows it.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Pipe-turning puzzles were popular on early home computers and in puzzle collections from the 1990s on. This version asks for a single network with no loops, which makes it a real logic puzzle rather than a race.</p>
      <p>Start at the edges and corners: a channel can never point off the board, so tiles there have few ways to sit. Straight channels along an edge must run along it.</p>
    </>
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
  // Keep a tile that already looks right where it is, so finishing never spins a straight channel half way round.
  finish: (p, st, sol) => ({ v: Uint8Array.from(sol, (x, i) => (turn(p.tiles[i], st.v[i]) === turn(p.tiles[i], x) ? st.v[i] : x)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--network)', tint: 'var(--network-tint)', ink: 'var(--network-ink)', sky: 'var(--network-sky)', fade: 'var(--network-fade)' },
  kicker: 'Home computers · 1990s',
  intro: 'Turn the tiles so all the channels join into one network from the pool, with no open ends and no loops.',
};
