import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { AchiMove, AchiState, evaluate, initial, LINES, moves, outcome, PIECES, play, same, turn } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';

/** Pale pebbles against dark seeds, as the game is played in the yard. */
const Piece = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => side === 0 ? (
  <g>
    <ellipse cx={x} cy={y + r * 0.22} rx={r} ry={r * 0.86} fill="rgba(0,0,0,.25)" />
    <ellipse cx={x} cy={y} rx={r} ry={r * 0.9} fill="var(--ac-pebble)" stroke="var(--ac-pebble-edge)" strokeWidth={1.2} />
    <ellipse cx={x - r * 0.3} cy={y - r * 0.32} rx={r * 0.34} ry={r * 0.18} transform={`rotate(-25 ${x - r * 0.3} ${y - r * 0.32})`} fill="#fff" opacity={0.6} />
  </g>
) : (
  <g>
    <ellipse cx={x} cy={y + r * 0.22} rx={r * 0.92} ry={r * 0.86} fill="rgba(0,0,0,.28)" />
    <ellipse cx={x} cy={y} rx={r * 0.92} ry={r} transform={`rotate(-28 ${x} ${y})`} fill="var(--ac-seed)" stroke="var(--ac-seed-edge)" strokeWidth={1.2} />
    <path d={`M${x - r * 0.18} ${y - r * 0.55}q${r * 0.32} ${r * 0.55} ${r * 0.05} ${r * 1.1}`} transform={`rotate(-28 ${x} ${y})`} fill="none" stroke="var(--ac-seed-edge)" strokeWidth={1.1} strokeLinecap="round" opacity={0.7} />
    <ellipse cx={x - r * 0.35} cy={y - r * 0.3} rx={r * 0.22} ry={r * 0.12} transform={`rotate(-40 ${x - r * 0.35} ${y - r * 0.3})`} fill="#fff" opacity={0.25} />
  </g>
);

const Lines = ({ px, py, w }: { px: (i: number) => number; py: (i: number) => number; w: number }) => (
  <g stroke="var(--ac-line)" strokeWidth={w} strokeLinecap="round">
    {LINES.map((l, k) => <line key={k} x1={px(l[0])} y1={py(l[0])} x2={px(l[2])} y2={py(l[2])} />)}
  </g>
);

function Board({ s, moves: legal, onMove, last, width }: GameBoardProps<AchiState, AchiMove>) {
  const W = Math.min(width, 340 * useBig()), pad = W * 0.15, sp = (W - pad * 2) / 2;
  const px = (i: number) => pad + (i % 3) * sp, py = (i: number) => pad + Math.floor(i / 3) * sp;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const placing = legal.length > 0 && legal[0].f === -1;
  const from = new Set(legal.map((m) => m.f));
  const dests = new Map<number, AchiMove>();
  for (const m of legal) if (placing || m.f === sel) dests.set(m.t, m);
  // With one movable piece, pick it up straight away.
  useEffect(() => { if (!placing && from.size === 1 && sel === null) setSel([...from][0]); });
  const tap = (i: number) => {
    if (!legal.length) return;
    const m = dests.get(i);
    if (m) { onMove(m); return; }
    if (from.has(i)) setSel(i === sel ? null : i);
  };
  const win = LINES.find((l) => s.b[l[0]] && l.every((i) => s.b[i] === s.b[l[0]]));
  const r = sp * 0.25;
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Achi board" style={{ borderRadius: 28, boxShadow: 'var(--lift)', background: 'var(--ac-board)' }}>
        <rect x={pad * 0.45} y={pad * 0.45} width={W - pad * 0.9} height={W - pad * 0.9} rx={18} fill="none" stroke="var(--ac-line)" strokeWidth={1.2} strokeDasharray="2 6" strokeLinecap="round" opacity={0.6} />
        <Lines px={px} py={py} w={3} />
        {last && last.f >= 0 && <line x1={px(last.f)} y1={py(last.f)} x2={px(last.t)} y2={py(last.t)} stroke="var(--accent)" strokeWidth={5} strokeLinecap="round" opacity={0.35} />}
        {win && <line x1={px(win[0])} y1={py(win[0])} x2={px(win[2])} y2={py(win[2])} stroke="var(--accent)" strokeWidth={r * 0.9} strokeLinecap="round" opacity={0.32} className="ac-win" />}
        {Array.from({ length: 9 }, (_, i) => {
          const v = s.b[i], fresh = last?.t === i;
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <circle cx={px(i)} cy={py(i)} r={sp * 0.42} fill="transparent" />
              <circle cx={px(i)} cy={py(i)} r={r * 0.42} fill="var(--ac-line)" />
              {v > 0 && <g key={fresh ? `m${s.n}` : 'p'} className={fresh ? 'ac-drop' : undefined}><Piece x={px(i)} y={py(i) - 1} r={r} side={(v - 1) as Side} /></g>}
              {fresh && v > 0 && <circle cx={px(i)} cy={py(i) - 1} r={r * 0.2} fill="var(--accent)" stroke="var(--card)" strokeWidth={1.2} pointerEvents="none" />}
              {sel === i && <circle cx={px(i)} cy={py(i) - 1} r={r + 6} fill="none" stroke="var(--accent)" strokeWidth={3} />}
              {!placing && sel === null && from.has(i) && <circle cx={px(i)} cy={py(i) - 1} r={r + 6} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} />}
              {dests.has(i) && <circle cx={px(i)} cy={py(i)} r={r * 0.34} fill="var(--accent)" opacity={placing ? 0.5 : 0.9} />}
            </g>
          );
        })}
      </svg>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>
        {legal.length ? (placing ? 'Tap an empty point to place a piece.' : sel === null ? 'Tap a ringed piece to move it.' : 'Now tap the empty point to slide it there.') : ''}
      </div>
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
      goal="Get three of your pieces in a row along any line."
      rules={[
        { text: "Each player has four pieces. Take turns placing them on the empty points of the board." },
        { show: <div className="ht-icon"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M4 4L26 26M26 4L4 26M4 15h22M15 4v22" stroke="var(--ac-line)" strokeWidth="2" strokeLinecap="round" /><circle cx="15" cy="15" r="4" fill="var(--accent)" /></svg></div>, text: "When all eight are down, one point is left empty. On your turn, slide one of your pieces along a line into it." },
        { text: "Three of your pieces in a row along any line wins, across, down or corner to corner." },
      ]}
      controls={[["tap", "Tap a point to place a piece"], ["move", "Then tap a piece, then the empty point"]]}
      notes={["If none of your pieces touches the empty point, you can’t move and you lose. If forty moves each pass without a row, the game is drawn."]}
    />
  );
}

function About() {
  return (
    <>
      <p>Achi is played by children and adults across Ghana, with the board scratched in the dirt or chalked on a step and bottle caps, pebbles or seeds for pieces.</p>
      <p>It is a cousin of noughts and crosses, but with only four pieces each the game doesn’t stop when the board fills. Everything then turns on the one empty point, and who can reach it.</p>
      <p>A computer search shows that the first player can always win by taking the centre with the first piece, so take turns going first.</p>
    </>
  );
}

function Art() {
  const sp = 86, ox = 97, oy = 64;
  const px = (i: number) => ox + (i % 3) * sp, py = (i: number) => oy + Math.floor(i / 3) * sp;
  const st: [number, Side][] = [[0, 0], [4, 0], [5, 1], [6, 1], [2, 1], [7, 0], [8, 1], [3, 0]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--ac-sky)" />
      <rect x={ox - 40} y={oy - 40} width={2 * sp + 80} height={2 * sp + 80} rx="30" fill="var(--ac-board)" />
      <Lines px={px} py={py} w={4} />
      {Array.from({ length: 9 }, (_, i) => <circle key={i} cx={px(i)} cy={py(i)} r="7" fill="var(--ac-line)" />)}
      {st.map(([i, side]) => <Piece key={i} x={px(i)} y={py(i) - 1} r={20} side={side} />)}
    </svg>
  );
}

export const achi: GameDef<AchiState, AchiMove> = {
  id: 'achi',
  name: 'Achi',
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
  sides: ['Pebbles', 'Seeds'],
  status: (s, you) => {
    const left = (side: Side) => PIECES - s.b.filter((x) => x === side + 1).length;
    const line = (side: Side) => (left(side) ? `${left(side)} to place` : 'All placed');
    return { you: line(you), them: line((1 - you) as Side) };
  },
  theme: { accent: 'var(--achi)', tint: 'var(--achi-tint)', ink: 'var(--achi-ink)', sky: 'var(--ac-sky)', fade: 'var(--achi-fade)' },
  kicker: 'Ghana · traditional',
  intro: 'Four pieces each on a board of nine points. Place them, then slide them into the one gap, until someone makes three in a row.',
  firstSide: 0,
};
