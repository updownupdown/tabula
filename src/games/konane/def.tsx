import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { evaluate, initial, KonaneMove, KonaneState, moves, N, order, outcome, play, taken } from './rules';
import { useBig } from '../../app/layout';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { FromMark, Ghost, Prompt, who } from '../marks';

/** A basalt or coral stone, lit from the top left. */
const Stone = ({ x, y, r, side, className }: { x: number; y: number; r: number; side: number; className?: string }) => (
  <g className={className}>
    <ellipse cx={x} cy={y + r * 0.2} rx={r} ry={r * 0.92} fill="rgba(0,0,0,.3)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--konane-black)' : 'var(--konane-white)'} />
    <ellipse cx={x - r * 0.32} cy={y - r * 0.38} rx={r * 0.38} ry={r * 0.22} fill="#fff" opacity={side === 0 ? 0.16 : 0.6} transform={`rotate(-30 ${x - r * 0.32} ${y - r * 0.38})`} />
  </g>
);

function Board({ s, moves: legal, onMove, last, prev, prevMove, you, width }: GameBoardProps<KonaneState, KonaneMove>) {
  const W = Math.min(width, 440 * useBig());
  const pad = 12, sq = (W - pad * 2) / N;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const lifting = s.n < 2;
  const from = new Set(legal.map((m) => m.f));
  const active = lifting ? null : sel ?? (from.size === 1 ? [...from][0] : null);
  const dests = new Map<number, KonaneMove>();
  if (active !== null) for (const m of legal) if (m.f === active) dests.set(m.t, m);
  // What the last move took (or lifted), drawn faded until the next move.
  const gone = prev && prevMove ? (prevMove.f === prevMove.t ? [prevMove.f] : taken(prevMove)).filter((i) => prev.b[i] && !s.b[i]) : [];
  const goneSide = (i: number) => (((i >> 3) + (i & 7)) % 2 === 0 ? 0 : 1);
  // Stones the selected stone would jump, on its way to any of its landings.
  const threatened = new Set<number>();
  for (const m of dests.values()) for (const i of taken(m)) threatened.add(i);
  const tap = (i: number) => {
    if (!legal.length) return;
    if (lifting) { const m = legal.find((x) => x.f === i); if (m) onMove(m); return; }
    if (from.has(i)) { setSel(i === sel ? null : i); return; }
    const m = dests.get(i);
    if (m) onMove(m);
  };
  const cx = (i: number) => pad + ((i & 7) + 0.5) * sq, cy = (i: number) => pad + ((i >> 3) + 0.5) * sq;

  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Kōnane board" style={{ borderRadius: 22, boxShadow: 'var(--lift)', background: 'var(--konane-slab)' }}>
        <defs>
          <radialGradient id="kn-pit" cx="50%" cy="38%" r="60%"><stop offset="0" stopColor="var(--konane-pit-deep)" /><stop offset="1" stopColor="var(--konane-pit)" /></radialGradient>
        </defs>
        {prevMove && prevMove.f !== prevMove.t && <line x1={cx(prevMove.f)} y1={cy(prevMove.f)} x2={cx(prevMove.t)} y2={cy(prevMove.t)} stroke="var(--konane)" strokeWidth={4} strokeOpacity={0.35} strokeLinecap="round" pointerEvents="none" />}
        {Array.from({ length: N * N }, (_, i) => {
          const x = cx(i), y = cy(i), v = s.b[i];
          const isDest = dests.has(i);
          const can = lifting ? from.has(i) : from.has(i) && active === null;
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <rect x={x - sq / 2} y={y - sq / 2} width={sq} height={sq} fill="transparent" />
              <circle cx={x} cy={y} r={sq * 0.3} fill="url(#kn-pit)" />
              {prevMove && prevMove.f !== prevMove.t && i === prevMove.f && !v && !isDest && <FromMark x={x} y={y} r={sq * 0.3} />}
              {v > 0 && <Stone key={`${i}-${s.n}-${last && last.t === i ? 'in' : ''}`} x={x} y={y - 1} r={sq * 0.36} side={v - 1} className={last && last.t === i && last.f !== last.t ? 'kn-land' : undefined} />}
              {active === i && <circle cx={x} cy={y - 1} r={sq * 0.44} fill="none" stroke="var(--konane)" strokeWidth={3} />}
              {can && <circle cx={x} cy={y - 1} r={sq * 0.44} fill="none" stroke="var(--konane)" strokeOpacity={0.55} strokeWidth={1.6} />}
              {isDest && <circle cx={x} cy={y} r={sq * 0.14} fill="var(--konane)" />}
              {threatened.has(i) && <circle cx={x} cy={y - 1} r={sq * 0.42} fill="none" stroke="var(--error)" strokeOpacity={0.6} strokeWidth={1.6} strokeDasharray="3 3" pointerEvents="none" />}
            </g>
          );
        })}
        {gone.map((i) => <Ghost key={`g${i}`} x={cx(i)} y={cy(i) - 1} r={sq * 0.36}><Stone x={cx(i)} y={cy(i) - 1} r={sq * 0.36} side={goneSide(i)} /></Ghost>)}
      </svg>
      <Prompt>
        {legal.length ? (lifting ? (s.n === 0 ? 'Lift one of your stones from the centre or a corner.' : 'Lift one of your stones next to the gap.') : active === null ? (prev && prevMove && gone.length > 1 && prevMove.f !== prevMove.t ? `${who(prev.turn, you)} took ${gone.length} in one jump. Tap a ringed stone.` : 'Tap a ringed stone that can jump.') : 'Now tap where it lands.') : ''}
      </Prompt>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Stone x={10} y={9.5} r={8} side={side} /></svg>
);

function Rules() {
  const draw = (ch: string, s: number) => <Stone x={s / 2} y={s / 2} r={s * 0.36} side={ch === 'b' ? 0 : 1} />;
  const fill = () => 'var(--konane-slab)';
  return (
    <HowTo
      puzzle={false}
      goal="Make the last jump: the first player who can’t jump loses."
      rules={[
        { text: 'The board starts full, black and white in a checker pattern. Black lifts one stone from the centre or a corner, then White lifts one next to the gap.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={34} step={1200} frames={['bw./.../...', '..b/.../...']} />} bad={<Scene draw={draw} fill={fill} cell={34} frames={[{ g: 'b../.w./...', m: 'r../.../..r' }]} />} />, text: 'Every move jumps a neighbouring enemy stone into an empty point, across or down, never diagonally. The jumped stone is taken.' },
        { show: <Scene draw={draw} fill={fill} cell={40} step={1200} frames={['bw.w.', '..bw.', '....b']} />, text: 'A stone may keep jumping, but only in a straight line. You choose where to stop.' },
        { text: 'The first player who cannot jump loses. There are no draws.' },
      ]}
      controls={[['move', 'Tap a stone that can jump, then where it lands'], ['tap', 'For a double jump, tap the farther point']]}
    />
  );
}

function About() {
  return (
    <>
      <p>Kōnane is a Hawaiian game, played long before Europeans reached the islands. Boards were carved straight into flat lava rock as rows of shallow pits, with black basalt and white coral for stones. Some of those stone boards can still be seen today.</p>
      <p>The story goes that Kamehameha I was a strong player. Because nothing is ever added to the board, every jump shrinks the game, and the art is to keep jumps for yourself while leaving your opponent none.</p>
    </>
  );
}

function Art() {
  const s = 42, ox = 15, oy = 8;
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--konane-sky)" />
      <rect x={ox - 8} y={oy - 8} width={8 * s + 16} height={300} rx="26" fill="var(--konane-slab)" />
      {Array.from({ length: 48 }, (_, i) => {
        const r = Math.floor(i / 8), c = i % 8;
        const x = ox + (c + 0.5) * s, y = oy + (r + 0.5) * s;
        const empty = [10, 19, 20, 27, 35, 13, 42].includes(i);
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={13} fill="var(--konane-pit)" />
            {!empty && <Stone x={x} y={y - 1} r={15} side={(r + c) % 2} />}
          </g>
        );
      })}
    </svg>
  );
}

export const konane: GameDef<KonaneState, KonaneMove> = {
  id: 'konane',
  name: 'Kōnane',
  initial,
  turn: (s) => s.turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  same: (a, b) => a.f === b.f && a.t === b.t,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['Black', 'White'],
  status: (s, you) => {
    const n = (side: Side) => s.b.filter((x) => x === side + 1).length;
    return { you: `${n(you)} stones`, them: `${n((1 - you) as Side)} stones` };
  },
  theme: { accent: 'var(--konane)', tint: 'var(--konane-tint)', ink: 'var(--konane-ink)', sky: 'var(--konane-sky)', fade: 'var(--konane-fade)' },
  kicker: 'Hawaiʻi · before 1778',
  intro: 'A full board of basalt and coral. Every move is a jump, nothing is ever added, and whoever runs out of jumps first loses.',
  firstSide: 0,
};
