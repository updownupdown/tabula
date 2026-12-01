import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { count, evaluate, initial, MorrisMove, MorrisState, moves, order, outcome, play, POINTS } from './rules';

const Stone = ({ x, y, r, side, dim }: { x: number; y: number; r: number; side: number; dim?: boolean }) => (
  <g opacity={dim ? 0.45 : 1}>
    <circle cx={x} cy={y + r * 0.12} r={r} fill="rgba(0,0,0,.22)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--morris-white)' : 'var(--morris-black)'} stroke={side === 0 ? 'var(--morris-white-edge)' : 'var(--morris-black-edge)'} strokeWidth={1.2} />
    <circle cx={x - r * 0.3} cy={y - r * 0.35} r={r * 0.32} fill="#fff" opacity={side === 0 ? 0.55 : 0.14} />
  </g>
);

function Board({ s, moves: legal, onMove, last, you, width }: GameBoardProps<MorrisState, MorrisMove>) {
  const W = Math.min(width, 420);
  const pad = W * 0.07, unit = (W - pad * 2) / 6;
  const X = (p: number) => pad + POINTS[p][0] * unit, Y = (p: number) => pad + POINTS[p][1] * unit;
  const [sel, setSel] = useState<number | null>(null);
  const [pending, setPending] = useState<{ from: number; to: number } | null>(null);
  useEffect(() => { setSel(null); setPending(null); }, [s]);

  const placing = s.hand[s.turn] > 0;
  const takes = pending ? legal.filter((m) => m.from === pending.from && m.to === pending.to && m.take >= 0) : [];
  const targets = new Set<number>();
  if (!pending) {
    if (placing) legal.forEach((m) => targets.add(m.to));
    else if (sel !== null) legal.filter((m) => m.from === sel).forEach((m) => targets.add(m.to));
  }
  const movable = new Set(!placing && !pending ? legal.map((m) => m.from) : []);

  const tap = (p: number) => {
    if (!legal.length) return;
    if (pending) {
      const m = takes.find((x) => x.take === p);
      if (m) onMove(m);
      return;
    }
    if (!placing && s.b[p] === s.turn) { setSel(sel === p ? null : p); return; }
    if (!targets.has(p)) return;
    const from = placing ? -1 : sel!;
    const options = legal.filter((m) => m.from === from && m.to === p);
    if (options.length === 1) onMove(options[0]);
    else setPending({ from, to: p });
  };

  // Show the pending stone in place while choosing what to take.
  const shown = s.b.slice();
  if (pending) { if (pending.from >= 0) shown[pending.from] = -1; shown[pending.to] = s.turn; }
  const takeSet = new Set(takes.map((m) => m.take));
  const lastMill = last && last.take >= 0;
  const r = unit * 0.36;

  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <div style={{ width: W, borderRadius: 26, background: 'var(--morris-board)', boxShadow: 'var(--lift)' }}>
        <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Morris board">
          <g stroke="var(--morris-line)" strokeWidth={2.2} fill="none" strokeLinecap="round">
            {[0, 1, 2].map((k) => <rect key={k} x={pad + k * unit} y={pad + k * unit} width={(6 - 2 * k) * unit} height={(6 - 2 * k) * unit} />)}
            <path d={`M${pad + 3 * unit} ${pad}V${pad + 2 * unit}M${pad + 3 * unit} ${pad + 4 * unit}V${pad + 6 * unit}M${pad} ${pad + 3 * unit}H${pad + 2 * unit}M${pad + 4 * unit} ${pad + 3 * unit}H${pad + 6 * unit}`} />
          </g>
          {POINTS.map((_, p) => (
            <g key={p} onClick={() => tap(p)} style={{ cursor: 'pointer' }}>
              <circle cx={X(p)} cy={Y(p)} r={unit * 0.48} fill="transparent" />
              <circle cx={X(p)} cy={Y(p)} r={unit * 0.09} fill="var(--morris-line)" />
              {targets.has(p) && <circle cx={X(p)} cy={Y(p)} r={unit * 0.2} fill="var(--accent)" opacity={0.75} />}
              {last && (last.to === p || last.from === p) && shown[p] < 0 && !targets.has(p) && <circle cx={X(p)} cy={Y(p)} r={unit * 0.22} fill="none" stroke="var(--morris-line)" strokeDasharray="3 3" />}
              {shown[p] >= 0 && <Stone x={X(p)} y={Y(p)} r={r} side={shown[p]} />}
              {last && last.to === p && shown[p] >= 0 && !pending && <circle cx={X(p)} cy={Y(p)} r={r * 0.28} fill={shown[p] === 0 ? 'var(--morris-black)' : 'var(--morris-white)'} opacity={0.5} />}
              {(sel === p || movable.has(p)) && shown[p] >= 0 && <circle cx={X(p)} cy={Y(p)} r={r + 3} fill="none" stroke="var(--accent)" strokeWidth={sel === p ? 3 : 1.6} opacity={sel === p ? 1 : 0.6} />}
              {takeSet.has(p) && <circle className="pz-svg-pulse" cx={X(p)} cy={Y(p)} r={r + 4} fill="none" stroke="var(--error)" strokeWidth={3} />}
            </g>
          ))}
          {lastMill && last.take >= 0 && shown[last.take] < 0 && <Stone x={X(last.take)} y={Y(last.take)} r={r * 0.7} side={s.turn} dim />}
        </svg>
      </div>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>
        {pending ? 'A mill! Tap a stone to take.' : legal.length ? (placing ? `Place a stone (${s.hand[you]} left in hand).` : sel === null ? (count(s, you) === 3 ? 'Three left: you may fly anywhere.' : 'Tap a stone to move.') : 'Now tap where it goes.') : ''}
      </div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Stone x={10} y={9.5} r={8} side={side} /></svg>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Swatch side={0} size={28} /></span>Take turns placing your nine stones on the points. Then take turns moving one stone along a line to the next empty point.</li>
        <li><span className="ic"><svg width="34" height="14" viewBox="0 0 34 14" aria-hidden="true"><path d="M5 7H29" stroke="var(--morris-line)" strokeWidth="2" /><circle cx="5" cy="7" r="5" fill="var(--morris-black)" /><circle cx="17" cy="7" r="5" fill="var(--morris-black)" /><circle cx="29" cy="7" r="5" fill="var(--morris-black)" /></svg></span>Three in a row along a line is a mill. Each new mill takes one of the other side’s stones, though not one in a mill unless they all are.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--morris-ink)' }}>2</span>Bring them down to two stones, or leave them no move, to win. With three left, a side may fly to any empty point.</li>
      </ul>
      <h3>Good to know</h3>
      <p>Opening and closing the same mill, moving a stone out and back, takes a stone every second turn. Build one early. Fifty moves each without a mill is a draw.</p>
      <h3>Controls</h3>
      <p>While placing, tap an empty point. While moving, tap your stone, then a highlighted point. When you make a mill, tap the stone you want to take.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Morris boards are scratched into Roman steps and roof tiles, carved into the cloister benches of English cathedrals, and painted in medieval manuscripts. The game was everywhere in Europe by the Middle Ages, and the Romans may well have played it.</p>
      <p>The name probably comes from the old word merels, meaning coins or counters. Shakespeare mentions a “nine men’s morris” filled up with mud in A Midsummer Night’s Dream: outdoor boards were cut into village greens.</p>
      <p>It is a solved game: with perfect play it is a draw. Getting there is the hard part.</p>
    </>
  );
}

function Art() {
  const pad = 70, u = 37;
  const P = (p: number) => [pad + POINTS[p][0] * u, 24 + POINTS[p][1] * u];
  const stones: [number, number][] = [[0, 1], [1, 1], [4, 0], [10, 0], [7, 1], [12, 0], [13, 1]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--morris-sky)" />
      <g stroke="var(--morris-line)" strokeOpacity="0.55" strokeWidth="3" fill="none">
        {[0, 1, 2].map((k) => <rect key={k} x={pad + k * u} y={24 + k * u} width={(6 - 2 * k) * u} height={(6 - 2 * k) * u} rx="2" />)}
        <path d={`M${pad + 3 * u} 24V${24 + 2 * u}M${pad + 3 * u} ${24 + 4 * u}V${24 + 6 * u}M${pad} ${24 + 3 * u}H${pad + 2 * u}M${pad + 4 * u} ${24 + 3 * u}H${pad + 6 * u}`} />
      </g>
      {stones.map(([p, side]) => { const [x, y] = P(p); return <Stone key={p} x={x} y={y} r={13} side={side} />; })}
    </svg>
  );
}

export const morris: GameDef<MorrisState, MorrisMove> = {
  id: 'morris',
  name: "Nine Men's Morris",
  initial,
  turn: (s) => s.turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  same: (a, b) => a.from === b.from && a.to === b.to && a.take === b.take,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['White', 'Black'],
  status: (s, you) => {
    const line = (side: Side) => (s.hand[side] ? `${s.hand[side]} in hand · ${count(s, side)} on board` : `${count(s, side)} stones`);
    return { you: line(you), them: line((1 - you) as Side) };
  },
  theme: { accent: 'var(--morris)', tint: 'var(--morris-tint)', ink: 'var(--morris-ink)', sky: 'var(--morris-sky)', fade: 'var(--morris-fade)' },
  kicker: 'Roman Empire · 1st century',
  intro: 'Place your nine stones, then slide them along the lines. Every row of three takes one of theirs.',
  firstSide: 0,
};

