import { useEffect, useState } from 'react';
import type { GameBoardProps } from '../kit';
import type { Morris, MorrisMove, MorrisState } from './core';
import { useBig } from '../../app/layout';

export const Stone = ({ x, y, r, side, dim }: { x: number; y: number; r: number; side: number; dim?: boolean }) => (
  <g opacity={dim ? 0.45 : 1}>
    <circle cx={x} cy={y + r * 0.12} r={r} fill="rgba(0,0,0,.22)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--morris-white)' : 'var(--morris-black)'} stroke={side === 0 ? 'var(--morris-white-edge)' : 'var(--morris-black-edge)'} strokeWidth={1.2} />
    <circle cx={x - r * 0.3} cy={y - r * 0.35} r={r * 0.32} fill="#fff" opacity={side === 0 ? 0.55 : 0.14} />
  </g>
);

export function makeBoard(M: Morris, diagonals: boolean) {
  const { POINTS, count } = M;
  return function Board({ s, moves: legal, onMove, last, you, width }: GameBoardProps<MorrisState, MorrisMove>) {
  const W = Math.min(width, 420 * useBig());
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
            {diagonals && <path d={`M${pad} ${pad}L${pad + 2 * unit} ${pad + 2 * unit}M${pad + 6 * unit} ${pad}L${pad + 4 * unit} ${pad + 2 * unit}M${pad} ${pad + 6 * unit}L${pad + 2 * unit} ${pad + 4 * unit}M${pad + 6 * unit} ${pad + 6 * unit}L${pad + 4 * unit} ${pad + 4 * unit}`} />}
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
        {pending ? 'A mill! Tap a stone to take.' : legal.length ? (placing ? `Place a stone (${s.hand[you]} left in hand).` : sel === null ? (M.fly && count(s, you) === 3 ? 'Three left: you may fly anywhere.' : 'Tap a stone to move.') : 'Now tap where it goes.') : ''}
      </div>
    </div>
  );
  };
}
