import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { ADJ, CENTRE, evaluate, initial, LINES, moves, outcome, play, same, ShMove, ShState, turn } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';
import { FromMark, Prompt } from '../marks';

/** Point k of the octagon, or the centre, on a board of radius R around (c, c). */
const pt = (i: number, c: number, R: number): [number, number] => {
  if (i === CENTRE) return [c, c];
  const a = -Math.PI / 2 + (i * Math.PI) / 4;
  return [c + R * Math.cos(a), c + R * Math.sin(a)];
};

/** Round pieces with a little water-bug sheen. */
const Piece = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.2} rx={r} ry={r * 0.9} fill="rgba(0,0,0,.25)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--sh-light)' : 'var(--sh-dark)'} stroke={side === 0 ? 'var(--sh-light-edge)' : 'var(--sh-dark-edge)'} strokeWidth={1.2} />
    <path d={`M${x - r * 0.55} ${y - r * 0.1}a${r * 0.6} ${r * 0.6} 0 0 1 ${r * 0.6} ${-r * 0.5}`} fill="none" stroke="#fff" strokeWidth={r * 0.16} strokeLinecap="round" opacity={side === 0 ? 0.75 : 0.3} />
  </g>
);

const Octagon = ({ c, R, w }: { c: number; R: number; w: number }) => (
  <g stroke="var(--sh-line)" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none">
    <path d={Array.from({ length: 8 }, (_, k) => { const [x, y] = pt(k, c, R); return `${k ? 'L' : 'M'}${x} ${y}`; }).join('') + 'Z'} />
    {LINES.map((l, k) => { const [x1, y1] = pt(l[0], c, R), [x2, y2] = pt(l[2], c, R); return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} />; })}
  </g>
);

function Board({ s, moves: legal, onMove, prevMove, you, width }: GameBoardProps<ShState, ShMove>) {
  const W = Math.min(width, 340 * useBig()), c = W / 2, R = W * 0.37;
  // Turn the board round so your own side is at the bottom.
  const at = (i: number) => pt(i === CENTRE || you === 0 ? i : (i + 4) % 8, c, R);
  const last = prevMove;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const from = new Set(legal.map((m) => m.f));
  const dests = new Map<number, ShMove>();
  for (const m of legal) if (m.f === sel) dests.set(m.t, m);
  const tap = (i: number) => {
    if (!legal.length) return;
    const m = dests.get(i);
    if (m) { onMove(m); return; }
    if (from.has(i)) setSel(i === sel ? null : i);
  };
  const win = LINES.find((l) => s.b[l[0]] && l.every((i) => s.b[i] === s.b[l[0]]));
  const r = W * 0.065;
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Shisima board" style={{ borderRadius: 28, boxShadow: 'var(--lift)', background: 'var(--sh-board)' }}>
        {[0.18, 0.3].map((f, k) => <circle key={k} cx={c} cy={c} r={W * f} fill="none" stroke="var(--sh-ripple)" strokeWidth={1.2} />)}
        <Octagon c={c} R={R} w={3} />
        {last && (() => { const [x1, y1] = at(last.f), [x2, y2] = at(last.t); return <g pointerEvents="none"><line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeWidth={5} strokeLinecap="round" opacity={0.35} />{!s.b[last.f] && <FromMark x={x1} y={y1} r={r + 4} />}</g>; })()}
        {win && (() => { const [x1, y1] = at(win[0]), [x2, y2] = at(win[2]); return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeWidth={r * 0.9} strokeLinecap="round" opacity={0.32} className="sh-win" />; })()}
        {Array.from({ length: 9 }, (_, i) => {
          const [x, y] = at(i), v = s.b[i], fresh = last?.t === i;
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <circle cx={x} cy={y} r={r * 1.7} fill="transparent" />
              <circle cx={x} cy={y} r={r * 0.4} fill="var(--sh-line)" />
              {v > 0 && <g key={fresh ? `m${s.n}` : 'p'} className={fresh ? 'sh-glide' : undefined}><Piece x={x} y={y - 1} r={r} side={(v - 1) as Side} /></g>}
              {sel === i && <circle cx={x} cy={y - 1} r={r + 6} fill="none" stroke="var(--accent)" strokeWidth={3} />}
              {sel === null && from.has(i) && <circle cx={x} cy={y - 1} r={r + 6} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} />}
              {dests.has(i) && <circle cx={x} cy={y} r={r * 0.36} fill="var(--accent)" />}
            </g>
          );
        })}
      </svg>
      <Prompt>{legal.length ? (sel === null ? 'Tap a ringed piece to move it.' : 'Now tap a dot to move it there.') : ''}</Prompt>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={9.5} r={7.6} side={side} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Get three of your pieces in a straight line through the centre."
      rules={[
        { text: "Each side starts with three pieces on its own side of the octagon. The centre and the two points between the sides are empty." },
        { show: <div className="ht-icon"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><Octagon c={15} R={12} w={1.6} /><circle cx="15" cy="15" r="3.5" fill="var(--accent)" /></svg></div>, text: "On your turn, move one piece along a line to the next point, if it is empty: round the octagon, or in or out of the centre. There is no jumping." },
        { text: "Three of your pieces in a straight line through the centre wins." },
      ]}
      controls={[["move", "Tap a piece, then where it goes"]]}
      notes={["If you have no move, you lose. If forty moves each pass without a row, the game is drawn."]}
    />
  );
}

function About() {
  return (
    <>
      <p>Shisima is played by children of the Tiriki people in western Kenya. The name means “body of water”, and the pieces are called imbalavali, the water bugs that dart about on its surface.</p>
      <p>It looks simple, but the centre is a trap as often as a prize: step in at the wrong moment and your opponent slides in behind you. Played perfectly from the start, it is a draw.</p>
    </>
  );
}

function Art() {
  const c = 150, R = 104;
  const st: [number, Side][] = [[3, 0], [8, 0], [6, 0], [7, 1], [0, 1], [2, 1]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--sh-sky)" />
      <g transform="translate(33 0)">
        <circle cx={c} cy={c} r={136} fill="var(--sh-board)" />
        {[50, 84].map((rr) => <circle key={rr} cx={c} cy={c} r={rr} fill="none" stroke="var(--sh-ripple)" strokeWidth="1.5" />)}
        <Octagon c={c} R={R} w={4} />
        {Array.from({ length: 9 }, (_, i) => { const [x, y] = pt(i, c, R); return <circle key={i} cx={x} cy={y} r="7" fill="var(--sh-line)" />; })}
        {st.map(([i, side]) => { const [x, y] = pt(i, c, R); return <Piece key={i} x={x} y={y - 1} r={19} side={side} />; })}
      </g>
    </svg>
  );
}

export const shisima: GameDef<ShState, ShMove> = {
  id: 'shisima',
  name: 'Shisima',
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
  sides: ['Pale', 'Dark'],
  status: (s, you) => {
    const line = (side: Side) => (s.b[CENTRE] === side + 1 ? 'Holds the centre' : `${ADJ[CENTRE].filter((i) => s.b[i] === side + 1).length} on the rim`);
    return { you: line(you), them: line((1 - you) as Side) };
  },
  theme: { accent: 'var(--shisima)', tint: 'var(--shisima-tint)', ink: 'var(--shisima-ink)', sky: 'var(--sh-sky)', fade: 'var(--shisima-fade)' },
  kicker: 'Kenya · traditional',
  intro: 'Three pieces each on an octagon. Slide them round and through the centre to make a line of three.',
  firstSide: 0,
};
