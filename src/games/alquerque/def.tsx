import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { AlqMove, AlqState, count, evaluate, initial, LINKS, moves, N, order, outcome, play } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';

const Piece = ({ x, y, r, side }: { x: number; y: number; r: number; side: number }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.2} rx={r} ry={r * 0.9} fill="rgba(0,0,0,.25)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--alq-red)' : 'var(--alq-blue)'} stroke={side === 0 ? 'var(--alq-red-edge)' : 'var(--alq-blue-edge)'} strokeWidth={1.2} />
    <path d={`M${x} ${y - r * 0.52}l${r * 0.52} ${r * 0.52}l${-r * 0.52} ${r * 0.52}l${-r * 0.52} ${-r * 0.52}z`} fill="none" stroke="#fff" strokeOpacity={0.4} strokeWidth={1.2} />
  </g>
);

function Board({ s, moves: legal, onMove, last, width }: GameBoardProps<AlqState, AlqMove>) {
  const W = Math.min(width, 400 * useBig());
  const pad = W * 0.1, sp = (W - pad * 2) / (N - 1);
  const px = (i: number) => pad + (i % N) * sp, py = (i: number) => pad + Math.floor(i / N) * sp;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const from = new Set(legal.map((m) => m.path[0]));
  const active = sel ?? (from.size === 1 ? [...from][0] : null);
  const dests = new Map<number, AlqMove>();
  if (active !== null) for (const m of legal) {
    if (m.path[0] !== active) continue;
    const to = m.path[m.path.length - 1];
    const prev = dests.get(to);
    if (!prev || m.caps.length > prev.caps.length) dests.set(to, m);
  }
  const tap = (i: number) => {
    if (!legal.length) return;
    if (from.has(i)) { setSel(i === sel ? null : i); return; }
    const m = dests.get(i);
    if (m) onMove(m);
  };
  const lines: React.ReactElement[] = [];
  for (let i = 0; i < N * N; i++) for (const { j } of LINKS[i]) if (j > i) lines.push(<line key={`${i}-${j}`} x1={px(i)} y1={py(i)} x2={px(j)} y2={py(j)} stroke="var(--alq-line)" strokeWidth={2.2} strokeLinecap="round" />);
  const lastTo = last ? last.path[last.path.length - 1] : -1;
  // Pieces just taken, from the previous position, fade out where they stood.
  const [gone, setGone] = useState<{ i: number; side: number; k: string }[]>([]);
  const [prev, setPrev] = useState(s);
  if (prev !== s) {
    setPrev(s);
    setGone(last && last.caps.length ? last.caps.map((i) => ({ i, side: prev.b[i] - 1, k: `${i}-${Math.random()}` })).filter((g) => g.side >= 0) : []);
  }
  const mustTake = legal.some((m) => m.caps.length);
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Alquerque board" style={{ borderRadius: 24, boxShadow: 'var(--lift)', background: 'var(--alq-board)' }}>
        <rect x={pad - sp * 0.42} y={pad - sp * 0.42} width={sp * 4.84} height={sp * 4.84} rx={sp * 0.3} fill="none" stroke="var(--alq-line)" strokeOpacity={0.35} strokeWidth={1.5} />
        {lines}
        {last && last.path.length > 1 && <polyline points={last.path.map((i) => `${px(i)},${py(i)}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth={3} strokeOpacity={0.4} strokeLinecap="round" strokeLinejoin="round" />}
        {Array.from({ length: N * N }, (_, i) => {
          const x = px(i), y = py(i), v = s.b[i];
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <circle cx={x} cy={y} r={sp * 0.45} fill="transparent" />
              <circle cx={x} cy={y} r={sp * 0.07} fill="var(--alq-line)" />
              {v > 0 && <g key={lastTo === i ? `m${s.quiet}-${s.turn}` : 'p'} className={lastTo === i ? 'alq-land' : undefined}><Piece x={x} y={y - 1} r={sp * 0.3} side={v - 1} /></g>}
              {active === i && <circle cx={x} cy={y - 1} r={sp * 0.38} fill="none" stroke="var(--accent)" strokeWidth={3} />}
              {active === null && from.has(i) && <circle cx={x} cy={y - 1} r={sp * 0.38} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} />}
              {dests.has(i) && <circle cx={x} cy={y} r={sp * 0.12} fill="var(--accent)" />}
            </g>
          );
        })}
        {gone.map((g) => <g key={g.k} className="alq-gone" pointerEvents="none"><Piece x={px(g.i)} y={py(g.i) - 1} r={sp * 0.3} side={g.side} /></g>)}
      </svg>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>
        {legal.length ? (mustTake ? 'You must take: a jump is available.' : active === null ? 'Tap a piece to move.' : 'Now tap where it goes. Never backwards.') : ''}
      </div>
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
      goal="Take every enemy piece, or leave your opponent with no move."
      rules={[
        { text: "Twelve pieces each fill the board, leaving only the centre point empty. Red moves first." },
        { show: <div className="ht-icon"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M3 15h24M15 3v24M6 6l18 18M24 6L6 24" stroke="var(--alq-line)" strokeWidth="1.6" strokeLinecap="round" /></svg></div>, text: "A piece steps to the next empty point along a line, forwards or sideways, never back." },
        { show: <div className="ht-icon"><svg width="44" height="20" viewBox="0 0 44 20" aria-hidden="true"><Piece x={8} y={10} r={6} side={0} /><Piece x={22} y={10} r={6} side={1} /><circle cx={36} cy={10} r={3} fill="var(--accent)" /></svg></div>, text: "Jump an enemy piece along a line to the empty point beyond to take it, in any direction. Taking is compulsory, and you keep jumping while you can." },
        { text: "Take every enemy piece, or leave them with no move. Thirty moves each without a capture is a draw." },
      ]}
      controls={[["move", "Tap a piece, then a highlighted point"], ["tap", "For a chain of jumps, tap where it ends"]]}
    />
  );
}

function About() {
  return (
    <>
      <p>Alquerque came to Spain with the Moors; its name is from the Arabic al-qirkat. It is described in the Book of Games commissioned by Alfonso X of Castile in 1283, and boards of the same pattern are cut into the roof slabs of the temple at Kurna in Egypt.</p>
      <p>It is the ancestor of draughts: when someone moved the pieces onto a chessboard, the jumping game we know as checkers was born.</p>
    </>
  );
}

function Art() {
  const sp = 70, ox = 43, oy = 10;
  const px = (i: number) => ox + (i % N) * sp, py = (i: number) => oy + Math.floor(i / N) * sp;
  const s = initial();
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--alq-sky)" />
      {Array.from({ length: N * N }, (_, i) => LINKS[i].filter(({ j }) => j > i).map(({ j }) => <line key={`${i}-${j}`} x1={px(i)} y1={py(i)} x2={px(j)} y2={py(j)} stroke="var(--alq-line)" strokeWidth="2.6" strokeLinecap="round" opacity="0.6" />))}
      {s.b.map((v, i) => (v ? <Piece key={i} x={px(i)} y={py(i)} r={19} side={v - 1} /> : null))}
    </svg>
  );
}

export const alquerque: GameDef<AlqState, AlqMove> = {
  id: 'alquerque',
  name: 'Alquerque',
  initial,
  turn: (s) => s.turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  same: (a, b) => a.path.join() === b.path.join() && a.caps.join() === b.caps.join(),
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['Red', 'Blue'],
  status: (s, you) => {
    const n = (side: Side) => `${count(s.b, side)} pieces`;
    return { you: n(you), them: n((1 - you) as Side) };
  },
  theme: { accent: 'var(--alquerque)', tint: 'var(--alquerque-tint)', ink: 'var(--alquerque-ink)', sky: 'var(--alq-sky)', fade: 'var(--alquerque-fade)' },
  kicker: 'Moorish Spain · 1283',
  intro: 'The ancestor of draughts: twelve pieces each on a board of lines, compulsory jumps, and no stepping back.',
  firstSide: 0,
};
