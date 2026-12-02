import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { count, evaluate, initial, moves, N, order, outcome, play, same, SKMove, SKState, turn } from './rules';
import { useBig } from '../../app/layout';

const Piece = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => side === 0 ? (
  <g>
    <ellipse cx={x} cy={y + r * 0.2} rx={r} ry={r * 0.9} fill="rgba(0,0,0,.25)" />
    <ellipse cx={x} cy={y} rx={r * 0.86} ry={r} fill="var(--sk-cowrie)" stroke="var(--sk-cowrie-edge)" strokeWidth={1.1} />
    <path d={`M${x} ${y - r * 0.62}q${-r * 0.16} ${r * 0.62} 0 ${r * 1.24}`} fill="none" stroke="var(--sk-cowrie-edge)" strokeWidth={1.3} strokeLinecap="round" />
    {[-0.4, -0.12, 0.16, 0.44].map((k) => <path key={k} d={`M${x - r * 0.12} ${y + r * k}h${r * 0.24}`} stroke="var(--sk-cowrie-edge)" strokeWidth={0.9} strokeLinecap="round" />)}
  </g>
) : (
  <g>
    <ellipse cx={x} cy={y + r * 0.2} rx={r} ry={r * 0.9} fill="rgba(0,0,0,.28)" />
    <circle cx={x} cy={y} r={r * 0.95} fill="var(--sk-stone)" stroke="var(--sk-stone-edge)" strokeWidth={1.1} />
    <ellipse cx={x - r * 0.3} cy={y - r * 0.32} rx={r * 0.3} ry={r * 0.18} fill="#fff" opacity={0.16} transform={`rotate(-30 ${x - r * 0.3} ${y - r * 0.32})`} />
  </g>
);

/** The grid lines and the eight corner loops; the inner circuit and the outer one each get their own colour. */
function Lines({ ox, oy, sp, hi }: { ox: number; oy: number; sp: number; hi?: number }) {
  const x = (c: number) => ox + c * sp, y = (r: number) => oy + r * sp;
  const els: React.ReactElement[] = [];
  for (let k = 0; k < N; k++) {
    const circ = k === 1 || k === 4 ? 0 : k === 2 || k === 3 ? 1 : -1;
    const col = circ === 0 ? 'var(--sk-inner)' : circ === 1 ? 'var(--sk-outer)' : 'var(--sk-line)';
    const w = circ < 0 ? 1.4 : hi === circ ? 3.4 : 2.2;
    els.push(<line key={`h${k}`} x1={x(0)} y1={y(k)} x2={x(N - 1)} y2={y(k)} stroke={col} strokeWidth={w} strokeLinecap="round" />);
    els.push(<line key={`v${k}`} x1={x(k)} y1={y(0)} x2={x(k)} y2={y(N - 1)} stroke={col} strokeWidth={w} strokeLinecap="round" />);
  }
  for (const [ci, a] of [[0, 1], [1, 2]] as const) {
    const col = ci === 0 ? 'var(--sk-inner)' : 'var(--sk-outer)', R = a * sp, w = hi === ci ? 3.4 : 2.2, b = N - 1 - a;
    const arcs = [
      `M${x(b)} ${y(0)}A${R} ${R} 0 1 1 ${x(N - 1)} ${y(a)}`,
      `M${x(N - 1)} ${y(b)}A${R} ${R} 0 1 1 ${x(b)} ${y(N - 1)}`,
      `M${x(a)} ${y(N - 1)}A${R} ${R} 0 1 1 ${x(0)} ${y(b)}`,
      `M${x(0)} ${y(a)}A${R} ${R} 0 1 1 ${x(a)} ${y(0)}`,
    ];
    arcs.forEach((d, k) => els.push(<path key={`a${ci}${k}`} d={d} fill="none" stroke={col} strokeWidth={w} strokeLinecap="round" />));
  }
  return <g>{els}</g>;
}

function Board({ s, moves: legal, onMove, last, width }: GameBoardProps<SKState, SKMove>) {
  const W = Math.min(width, 390 * useBig()), sp = W / (N - 1 + 4 + 0.6), ox = sp * 2.3, oy = ox;
  const px = (i: number) => ox + (i % N) * sp, py = (i: number) => oy + Math.floor(i / N) * sp;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const from = new Set(legal.map((m) => m.f));
  const active = sel ?? (from.size === 1 ? [...from][0] : null);
  const dests = new Map<number, SKMove>();
  if (active !== null) for (const m of legal) if (m.f === active && (!dests.has(m.t) || m.cap)) dests.set(m.t, m);
  const tap = (i: number) => {
    if (!legal.length) return;
    const m = dests.get(i);
    if (m && (m.cap || !from.has(i))) { onMove(m); return; }
    if (from.has(i)) setSel(i === sel ? null : i);
  };
  const runs = [...dests.values()].filter((m) => m.cap);
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Surakarta board" style={{ borderRadius: 26, boxShadow: 'var(--lift)', background: 'var(--sk-board)' }}>
        <Lines ox={ox} oy={oy} sp={sp} hi={last?.cap ? last.circ : undefined} />
        {runs.map((m, k) => <polyline key={k} points={m.path!.map((i) => `${px(i)},${py(i)}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth={3} strokeOpacity={0.35} strokeDasharray="2 6" strokeLinecap="round" />)}
        {Array.from({ length: N * N }, (_, i) => {
          const x = px(i), y = py(i), v = s.b[i];
          const landed = last && last.t === i;
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <circle cx={x} cy={y} r={sp * 0.48} fill="transparent" />
              <circle cx={x} cy={y} r={sp * 0.07} fill="var(--sk-line)" />
              {v > 0 && <g key={landed ? `m${s.ply}` : 'p'} className={landed ? (last!.cap ? 'sk-strike' : 'sk-land') : undefined}><Piece x={x} y={y - 1} r={sp * 0.32} side={(v - 1) as Side} /></g>}
              {last && last.f === i && !v && <circle cx={x} cy={y} r={sp * 0.18} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} />}
              {active === i && <circle cx={x} cy={y - 1} r={sp * 0.42} fill="none" stroke="var(--accent)" strokeWidth={2.8} />}
              {dests.has(i) && (dests.get(i)!.cap
                ? <circle className="sk-dot" cx={x} cy={y - 1} r={sp * 0.42} fill="none" stroke="var(--error)" strokeWidth={2.6} />
                : <circle className="sk-dot" cx={x} cy={y} r={sp * 0.12} fill="var(--accent)" />)}
            </g>
          );
        })}
      </svg>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>
        {legal.length ? (active === null ? 'Tap a piece to move it.' : runs.length ? 'Step to a dot, or ride a loop to take a ringed piece.' : 'Tap where it goes.') : ''}
      </div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={9.5} r={8.2} side={side} /></svg>
);

const LoopIcon = () => (
  <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
    <path d="M14 26V8M4 18h18" stroke="var(--sk-inner)" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    <path d="M14 8A6 6 0 1 0 8 14" stroke="var(--sk-inner)" strokeWidth="1.8" fill="none" transform="translate(0 4)" />
  </svg>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Swatch side={0} size={24} /></span>Twelve pieces each start on the two back rows. Cowries move first.</li>
        <li><span className="ic"><Swatch side={1} size={24} /></span>A piece steps one point in any direction, straight or diagonal, to an empty point. A step never takes anything.</li>
        <li><span className="ic"><LoopIcon /></span>To take, a piece rides along one of the two coloured circuits, round at least one corner loop, over empty points only, and lands on the first enemy piece it meets.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--surakarta-ink)' }}>!</span>Take every enemy piece to win. After thirty moves each without a capture, or a very long game, whoever has more pieces wins.</li>
      </ul>
      <h3>Good to know</h3>
      <p>Taking is never forced. A piece may pass over the point it started from. Attacks can come from across the board, so watch the circuits your pieces sit on.</p>
      <h3>Controls</h3>
      <p>Tap a piece. Dots show steps; ringed pieces can be taken, with the route drawn faintly. Tap one to play it.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Surakarta is named after the royal city of Surakarta (Solo) in central Java, where it has been played for generations, often scratched on the ground with stones and shells.</p>
      <p>Its looping capture is found in no other traditional game: an attack can sweep round a corner and strike from the far side of the board.</p>
    </>
  );
}

function Art() {
  const sp = 36, ox = 93, oy = 66;
  const s = initial();
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--sk-sky)" />
      <rect x={ox - 2.4 * sp} y={oy - 2.4 * sp} width={9.8 * sp} height={9.8 * sp} rx="30" fill="var(--sk-board)" />
      <Lines ox={ox} oy={oy} sp={sp} />
      {s.b.map((v, i) => v > 0 && <Piece key={i} x={ox + (i % N) * sp} y={oy + Math.floor(i / N) * sp - 1} r={11} side={(v - 1) as Side} />)}
    </svg>
  );
}

export const surakarta: GameDef<SKState, SKMove> = {
  id: 'surakarta',
  name: 'Surakarta',
  initial,
  turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  same,
  Board,
  Rules,
  About,
  Art,
  sides: ['Cowries', 'Stones'],
  Swatch,
  status: (s, you) => ({ you: `${count(s.b, you)} pieces`, them: `${count(s.b, (1 - you) as Side)} pieces` }),
  theme: { accent: 'var(--surakarta)', tint: 'var(--surakarta-tint)', ink: 'var(--surakarta-ink)', sky: 'var(--sk-sky)', fade: 'var(--surakarta-fade)' },
  kicker: 'Java · 1800s',
  intro: 'Capture by riding the looping circuits round the corners of the board.',
  firstSide: 0,
};

