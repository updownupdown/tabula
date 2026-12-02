import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { ADJ, evaluate, HHMove, HHState, initial, LINES, moves, outcome, play, POS, same, turn } from './rules';
import { useBig } from '../../app/layout';

/** Hound: a russet disc with a pair of floppy ears. Hare: a pale disc with tall ears. */
const Piece = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.22} rx={r} ry={r * 0.88} fill="rgba(0,0,0,.26)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--hh-hound)' : 'var(--hh-hare)'} stroke={side === 0 ? 'var(--hh-hound-edge)' : 'var(--hh-hare-edge)'} strokeWidth={1.2} />
    {side === 0 ? (
      <g fill="var(--hh-hound-edge)" opacity={0.72}>
        <ellipse cx={x} cy={y + r * 0.22} rx={r * 0.3} ry={r * 0.24} />
        <ellipse cx={x - r * 0.36} cy={y - r * 0.12} rx={r * 0.12} ry={r * 0.15} />
        <ellipse cx={x} cy={y - r * 0.3} rx={r * 0.12} ry={r * 0.15} />
        <ellipse cx={x + r * 0.36} cy={y - r * 0.12} rx={r * 0.12} ry={r * 0.15} />
      </g>
    ) : (
      <g fill="var(--hh-hare-edge)" opacity={0.6}>
        <ellipse cx={x - r * 0.17} cy={y - r * 0.18} rx={r * 0.11} ry={r * 0.42} transform={`rotate(-12 ${x - r * 0.17} ${y - r * 0.18})`} />
        <ellipse cx={x + r * 0.17} cy={y - r * 0.18} rx={r * 0.11} ry={r * 0.42} transform={`rotate(12 ${x + r * 0.17} ${y - r * 0.18})`} />
        <ellipse cx={x} cy={y + r * 0.38} rx={r * 0.3} ry={r * 0.2} />
      </g>
    )}
  </g>
);

function Board({ s, moves: legal, onMove, last, width }: GameBoardProps<HHState, HHMove>) {
  const W = Math.min(width, 400 * useBig()), sp = (W * 0.84) / 4, ox = W * 0.08, H = sp * 2 + ox * 2 + 8, oy = ox + 4;
  const px = (i: number) => ox + POS[i].x * sp, py = (i: number) => oy + POS[i].y * sp;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const from = new Set(legal.map((m) => m.f));
  const active = sel ?? (from.size === 1 ? [...from][0] : null);
  const dests = new Map(legal.filter((m) => m.f === active).map((m) => [m.t, m]));
  const tap = (i: number) => {
    if (!legal.length) return;
    if (from.has(i)) { setSel(i === sel ? null : i); return; }
    const m = dests.get(i);
    if (m) onMove(m);
  };
  const who = (i: number): Side | -1 => (s.hare === i ? 1 : s.hounds.includes(i) ? 0 : -1);
  const hint = !legal.length ? '' : s.turn === 0
    ? (active === null ? 'Tap a hound. Hounds never step back to the left.' : 'Tap where it goes.')
    : 'Tap where the hare goes.';
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Hare and Hounds board" style={{ borderRadius: 24, boxShadow: 'var(--lift)', background: 'var(--hh-board)' }}>
        <path d={`M${px(0)} ${py(0)}L${px(1)} ${py(1)}L${px(7)} ${py(7)}L${px(10)} ${py(10)}L${px(9)} ${py(9)}L${px(3)} ${py(3)}Z`} fill="var(--hh-field)" stroke="none" />
        {LINES.map(([a, b]) => <line key={`${a}-${b}`} x1={px(a)} y1={py(a)} x2={px(b)} y2={py(b)} stroke="var(--hh-line)" strokeWidth={2} strokeLinecap="round" />)}
        {last && <line x1={px(last.f)} y1={py(last.f)} x2={px(last.t)} y2={py(last.t)} stroke="var(--accent)" strokeWidth={4} strokeOpacity={0.4} strokeLinecap="round" />}
        {POS.map((_, i) => {
          const w = who(i);
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <circle cx={px(i)} cy={py(i)} r={sp * 0.34} fill="transparent" />
              <circle cx={px(i)} cy={py(i)} r={sp * 0.09} fill="var(--hh-line)" />
              {w >= 0 && <g key={last && last.t === i ? `m${s.ply}` : 'p'} className={last && last.t === i ? 'hh-hop' : undefined}><Piece x={px(i)} y={py(i) - 1} r={sp * 0.25} side={w as Side} /></g>}
              {active === i && <circle cx={px(i)} cy={py(i) - 1} r={sp * 0.31} fill="none" stroke="var(--accent)" strokeWidth={3} />}
              {active === null && from.has(i) && <circle cx={px(i)} cy={py(i) - 1} r={sp * 0.31} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} />}
              {dests.has(i) && <circle className="hh-dot" cx={px(i)} cy={py(i)} r={sp * 0.1} fill="var(--accent)" />}
            </g>
          );
        })}
      </svg>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>{hint}</div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={9.5} r={8} side={side} /></svg>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Swatch side={0} size={24} /></span>Three hounds start at the left and move first. A hound steps along a line to an empty point, forwards or up and down, but never back to the left.</li>
        <li><span className="ic"><Swatch side={1} size={24} /></span>The hare starts at the far right and steps along a line in any direction. Nobody jumps and nobody is taken.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--harehounds-ink)' }}>✓</span>The hounds win by trapping the hare so it cannot move.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--harehounds-ink)' }}>→</span>The hare wins by getting to the left of every hound, or if the hounds stall with ten up-and-down moves in a row.</li>
      </ul>
      <h3>Good to know</h3>
      <p>With perfect play the hounds always win, but it takes care: one loose step and the hare is through. Try both sides.</p>
      <h3>Controls</h3>
      <p>Tap a piece, then where it goes.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Hunt games, where a lone animal tries to escape a pack, are played all over the world. This little board of eleven points was a favourite in 19th-century France, where it was played in army barracks, and it was written up by the mathematician Édouard Lucas.</p>
      <p>It is small enough to be solved completely, and the hounds can always force a win. Finding how is the fun.</p>
    </>
  );
}

function Art() {
  const sp = 74, ox = 35, oy = 60;
  const px = (i: number) => ox + POS[i].x * sp, py = (i: number) => oy + POS[i].y * sp;
  const s = initial();
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--hh-sky)" />
      <rect x={ox - 24} y={oy - 30} width={4 * sp + 48} height={2 * sp + 60} rx="24" fill="var(--hh-board)" />
      <path d={`M${px(0)} ${py(0)}L${px(1)} ${py(1)}L${px(7)} ${py(7)}L${px(10)} ${py(10)}L${px(9)} ${py(9)}L${px(3)} ${py(3)}Z`} fill="var(--hh-field)" />
      {LINES.map(([a, b]) => <line key={`${a}-${b}`} x1={px(a)} y1={py(a)} x2={px(b)} y2={py(b)} stroke="var(--hh-line)" strokeWidth={2.2} strokeLinecap="round" />)}
      {POS.map((_, i) => <circle key={i} cx={px(i)} cy={py(i)} r={5} fill="var(--hh-line)" />)}
      {s.hounds.map((h) => <Piece key={h} x={px(h)} y={py(h) - 1} r={17} side={0} />)}
      <Piece x={px(8)} y={py(8) - 1} r={17} side={1} />
    </svg>
  );
}

export const hareHounds: GameDef<HHState, HHMove> = {
  id: 'hare-and-hounds',
  name: 'Hare and Hounds',
  initial,
  turn,
  moves,
  play,
  outcome,
  evaluate,
  order: (s, ms) => ms.slice().sort((a, b) => (s.turn === 0 ? ADJ[b.t].length - ADJ[a.t].length : ADJ[b.t].length - ADJ[a.t].length)),
  same,
  Board,
  Rules,
  About,
  Art,
  sides: ['Hounds', 'Hare'],
  Swatch,
  status: (s, you) => {
    const moved = s.stall ? `${s.stall} of 10 stalling moves` : '';
    return you === 0 ? { you: moved, them: '' } : { you: '', them: moved };
  },
  theme: { accent: 'var(--harehounds)', tint: 'var(--harehounds-tint)', ink: 'var(--harehounds-ink)', sky: 'var(--hh-sky)', fade: 'var(--harehounds-fade)' },
  kicker: 'France · 1800s',
  intro: 'Three hounds try to corner a hare that only has to slip past them once.',
  firstSide: 0,
};
