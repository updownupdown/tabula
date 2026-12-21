import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { CENTRE, evaluate, initial, moves, MTMove, MTState, outcome, play, same, turn } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';
import { FromMark, Prompt } from '../marks';

const Piece = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.2} rx={r} ry={r * 0.9} fill="rgba(0,0,0,.28)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--mt-red)' : 'var(--mt-black)'} stroke={side === 0 ? 'var(--mt-red-edge)' : 'var(--mt-black-edge)'} strokeWidth={1.2} />
    <path d={`M${x - r * 0.45} ${y + r * 0.1}q${r * 0.45} ${-r * 0.75} ${r * 0.9} 0`} fill="none" stroke={side === 0 ? 'var(--mt-red-edge)' : 'var(--mt-black-edge)'} strokeWidth={1.3} strokeLinecap="round" opacity={0.7} />
  </g>
);

/** The star: eight arms, tips in a ring, joined round the outside. */
export function starPoints(cx: number, cy: number, R: number) {
  return Array.from({ length: 9 }, (_, i) => (i === CENTRE ? { x: cx, y: cy } : { x: cx + R * Math.sin((i * Math.PI) / 4), y: cy - R * Math.cos((i * Math.PI) / 4) }));
}

function Star({ cx, cy, R, w }: { cx: number; cy: number; R: number; w: number }) {
  const P = starPoints(cx, cy, R);
  // Each arm is a slim diamond from the centre to the tip.
  const arm = (i: number) => {
    const a = (i * Math.PI) / 4, n = { x: Math.cos(a), y: Math.sin(a) }, m = { x: cx + R * 0.5 * Math.sin(a), y: cy - R * 0.5 * Math.cos(a) };
    return `M${cx} ${cy}L${m.x + n.x * w} ${m.y + n.y * w}L${P[i].x} ${P[i].y}L${m.x - n.x * w} ${m.y - n.y * w}Z`;
  };
  return (
    <g>
      <polygon points={P.slice(0, 8).map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="var(--mt-line)" strokeWidth={2} strokeLinejoin="round" />
      {P.slice(0, 8).map((_, i) => <path key={i} d={arm(i)} fill="var(--mt-arm)" stroke="var(--mt-line)" strokeWidth={1.4} strokeLinejoin="round" />)}
    </g>
  );
}

function Board({ s, moves: legal, onMove, prevMove: last, width }: GameBoardProps<MTState, MTMove>) {
  const W = Math.min(width, 380 * useBig()), cx = W / 2, cy = W / 2, R = W * 0.38;
  const P = starPoints(cx, cy, R);
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const from = new Set(legal.map((m) => m.f));
  const active = sel ?? (from.size === 1 ? [...from][0] : null);
  const dest = legal.find((m) => m.f === active);
  const tap = (i: number) => {
    if (!legal.length) return;
    if (dest && dest.t === i) { onMove(dest); return; }
    if (from.has(i)) {
      // Only ever one move per piece: a tap on a piece you just picked plays it.
      if (sel === i) { onMove(legal.find((m) => m.f === i)!); return; }
      setSel(i);
    }
  };
  const r = W * 0.068;
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Mū Tōrere board" style={{ borderRadius: '50%', boxShadow: 'var(--lift)', background: 'var(--mt-board)' }}>
        <circle cx={cx} cy={cy} r={W * 0.47} fill="none" stroke="var(--mt-ring)" strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" />
        <Star cx={cx} cy={cy} R={R} w={W * 0.05} />
        <circle cx={cx} cy={cy} r={W * 0.075} fill="var(--mt-arm)" stroke="var(--mt-line)" strokeWidth={1.6} />
        {last && <line x1={P[last.f].x} y1={P[last.f].y} x2={P[last.t].x} y2={P[last.t].y} stroke="var(--accent)" strokeOpacity={0.35} strokeWidth={5} strokeLinecap="round" pointerEvents="none" />}
        {last && !s.b[last.f] && !(active !== null && dest && dest.t === last.f) && <FromMark x={P[last.f].x} y={P[last.f].y} r={r + 3} />}
        {P.map((p, i) => (
          <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
            <circle cx={p.x} cy={p.y} r={r * 1.5} fill="transparent" />
            {s.b[i] > 0 && <g key={last?.t === i ? `m${s.n}` : 'p'} className={last?.t === i ? 'mt-glide' : undefined}><Piece x={p.x} y={p.y - 1} r={r} side={(s.b[i] - 1) as Side} /></g>}
            {active === i && <circle cx={p.x} cy={p.y - 1} r={r + 5} fill="none" stroke="var(--accent)" strokeWidth={3} />}
            {active === null && from.has(i) && <circle cx={p.x} cy={p.y - 1} r={r + 5} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} />}
            {dest && dest.t === i && <circle cx={p.x} cy={p.y} r={r * 0.4} fill="var(--accent)" className="mt-dot" />}
          </g>
        ))}
      </svg>
      <Prompt>{legal.length ? (active === null ? 'Tap a piece to move it.' : 'Tap the marked point, or the piece again.') : ''}</Prompt>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={9.5} r={8} side={side} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Block your opponent so they have no move."
      rules={[
        { text: "The board is an eight-pointed star. Each player has four pieces, starting on four neighbouring points. Only one spot is ever empty." },
        { show: <div className="ht-icon"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="5" fill="var(--mt-arm)" stroke="var(--mt-line)" strokeWidth="1.4" /><path d="M15 3v7M15 20v7M3 15h7M20 15h7" stroke="var(--mt-line)" strokeWidth="1.4" /></svg></div>, text: "On your turn, move a piece into the empty spot: to the next point round the star, out from the centre, or into the centre." },
        { text: "A piece may only move into the centre if one of the points beside it holds an enemy piece." },
        { text: "Block your opponent so they have no move. If sixty moves each pass without a block, it’s a draw." },
      ]}
      controls={[["move", "Tap a piece that can move, then the marked spot"], ["tap", "Or tap the same piece twice"]]}
    />
  );
}

function About() {
  return (
    <>
      <p>Mū Tōrere is a game of the Ngāti Porou people of the East Coast of Aotearoa New Zealand. Boards were carved into wood or drawn on the ground, and it was still widely played in the 1800s.</p>
      <p>It looks almost too small to be a game, but there is a real fight in it: every move hands the empty spot to your opponent, and a careless step lets them trap your whole side. With best play it is a draw, so every win comes from a slip.</p>
    </>
  );
}

function Art() {
  const P = starPoints(183, 150, 115);
  const pieces: [number, Side][] = [[0, 0], [1, 0], [2, 0], [7, 0], [3, 1], [4, 1], [5, 1], [6, 1]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--mt-sky)" />
      <Star cx={183} cy={150} R={115} w={18} />
      <circle cx={183} cy={150} r={26} fill="var(--mt-arm)" stroke="var(--mt-line)" strokeWidth="1.6" />
      {pieces.map(([i, side]) => <Piece key={i} x={P[i].x} y={P[i].y} r={19} side={side} />)}
    </svg>
  );
}

export const muTorere: GameDef<MTState, MTMove> = {
  id: 'mu-torere',
  name: 'Mū Tōrere',
  initial,
  turn,
  moves,
  play,
  outcome,
  evaluate,
  same,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['Whero', 'Pango'],
  theme: { accent: 'var(--mutorere)', tint: 'var(--mutorere-tint)', ink: 'var(--mutorere-ink)', sky: 'var(--mt-sky)', fade: 'var(--mutorere-fade)' },
  kicker: 'Aotearoa · 1800s',
  intro: 'Four pieces each on an eight-pointed star, and only one empty spot. Take turns moving into it until someone is boxed in.',
  firstSide: 0,
};
