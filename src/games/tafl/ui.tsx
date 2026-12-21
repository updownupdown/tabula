import { useEffect, useState } from 'react';
import type { GameBoardProps } from '../kit';
import { A, K, Tafl, TaflMove, TaflState } from './core';
import { useBig } from '../../app/layout';
import { Ghost, Prompt } from '../marks';

export const Piece = ({ x, y, r, kind }: { x: number; y: number; r: number; kind: number }) => {
  const dark = kind === A;
  return (
    <g>
      <ellipse cx={x} cy={y + r * 0.22} rx={r} ry={r * 0.9} fill="rgba(0,0,0,.28)" />
      <circle cx={x} cy={y} r={r} fill={dark ? 'var(--bd-dark)' : 'var(--bd-light)'} stroke={dark ? 'var(--bd-dark-edge)' : 'var(--bd-light-edge)'} strokeWidth={1.2} />
      <circle cx={x} cy={y} r={r * 0.62} fill="none" stroke={dark ? 'var(--bd-dark-edge)' : 'var(--bd-light-edge)'} strokeOpacity={0.6} strokeWidth={1} />
      {kind === K && <path d={`M${x - r * 0.48} ${y + r * 0.28}L${x - r * 0.52} ${y - r * 0.3}L${x - r * 0.2} ${y - r * 0.04}L${x} ${y - r * 0.44}L${x + r * 0.2} ${y - r * 0.04}L${x + r * 0.52} ${y - r * 0.3}L${x + r * 0.48} ${y + r * 0.28}Z`} fill="var(--bd-gold)" stroke="var(--bd-gold-edge)" strokeWidth={0.9} strokeLinejoin="round" />}
    </g>
  );
};

/** A small knotwork square for the throne and the corners. */
export const Knot = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g stroke="var(--bd-mark)" strokeWidth={1.4} fill="none" opacity={0.8}>
    <rect x={x + s * 0.16} y={y + s * 0.16} width={s * 0.68} height={s * 0.68} rx={s * 0.12} />
    {[[0.5, 0.33], [0.67, 0.5], [0.5, 0.67], [0.33, 0.5]].map(([a, b], k) => <circle key={k} cx={x + s * a} cy={y + s * b} r={s * 0.12} />)}
  </g>
);

export function makeBoard(T: Tafl, name: string) {
  const { N, THRONE, CORNERS, captures, isGoal, kingRuns, outcome } = T;
  const goal = CORNERS.length ? 'a corner' : 'the edge';
  // In edge games the whole rim is the goal: tint it a little.
  const rim = (i: number) => !CORNERS.length && isGoal(i);
  const special = (i: number) => i === THRONE || CORNERS.includes(i);
  return function Board({ s, moves: legal, onMove, last, prev, prevMove, you, width }: GameBoardProps<TaflState, TaflMove>) {
  const W = Math.min(width, 440 * useBig());
  const pad = 10, sq = (W - pad * 2) / N;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const from = new Set(legal.map((m) => m.f));
  const dests = new Map<number, TaflMove>();
  if (sel !== null) for (const m of legal) if (m.f === sel) dests.set(m.t, m);
  const tap = (i: number) => {
    if (!legal.length) return;
    if (from.has(i)) { setSel(i === sel ? null : i); return; }
    const m = dests.get(i);
    if (m) onMove(m);
  };
  const x0 = (i: number) => pad + (i % N) * sq, y0 = (i: number) => pad + Math.floor(i / N) * sq;
  const cx = (i: number) => x0(i) + sq / 2, cy = (i: number) => y0(i) + sq / 2;
  // The last move and what it took, kept until the next move.
  const pm = prevMove;
  const gone: { i: number; kind: number }[] = [];
  if (prev && pm) for (let i = 0; i < N * N; i++) if (prev.b[i] && !s.b[i] && i !== pm.f) gone.push({ i, kind: prev.b[i] });
  const over = outcome(s);
  const king = s.b.indexOf(K);
  // A clear run for the king to a goal square: the defenders win next move unless it's blocked.
  const runs = over ? [] : kingRuns(s.b);
  const dot = Math.max(sq * 0.13, 5), bigDot = Math.max(sq * 0.17, 6.5);

  let hint = '';
  if (legal.length) {
    const took = prev && pm && gone.length && prev.turn !== you ? `They took ${gone.length === 1 ? 'a piece' : `${gone.length} pieces`}. ` : '';
    if (sel !== null) hint = 'Now tap where it goes, in a straight line.';
    else if (runs.length) hint = you === 1 ? `The king has a clear run to ${goal}.` : `The king has ${runs.length > 1 ? 'two clear runs' : 'a clear run'} to ${goal}: block it.`;
    else hint = `${took}Tap a piece to move it.`;
  } else if (!over && runs.length) hint = `The king has a clear run to ${goal}.`;
  else if (prev && pm && gone.length) hint = `${prev.turn === you ? 'You' : 'They'} took ${gone.length === 1 ? 'a piece' : `${gone.length} pieces`}.`;
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={name} style={{ borderRadius: 20, boxShadow: 'var(--lift)', background: 'var(--bd-frame)' }}>
        {Array.from({ length: N * N }, (_, i) => {
          const x = x0(i), y = y0(i), v = s.b[i];
          const sp = special(i);
          const isDest = dests.has(i);
          const take = isDest && captures(s.b, dests.get(i)!).length > 0;
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <rect x={x + 1} y={y + 1} width={sq - 2} height={sq - 2} rx={sq * 0.14} fill={sp ? 'var(--bd-special)' : (Math.floor(i / N) + (i % N)) % 2 ? 'var(--bd-sq)' : 'var(--bd-sq-2)'} />
              {sp && <Knot x={x} y={y} s={sq} />}
              {rim(i) && <rect x={x + 1} y={y + 1} width={sq - 2} height={sq - 2} rx={sq * 0.14} fill="var(--accent)" opacity={0.1} />}
              {pm && (i === pm.f || i === pm.t) && <rect x={x + 1} y={y + 1} width={sq - 2} height={sq - 2} rx={sq * 0.14} fill="var(--accent)" opacity={0.18} />}
              {v > 0 && <g key={last && last.t === i ? `m${s.n}` : 'p'} className={last && last.t === i ? 'bd-slide' : undefined}><Piece x={x + sq / 2} y={y + sq / 2 - 1} r={sq * 0.34} kind={v} /></g>}
              {sel === i && <circle cx={x + sq / 2} cy={y + sq / 2 - 1} r={sq * 0.42} fill="none" stroke="var(--accent)" strokeWidth={3} />}
              {sel === null && from.has(i) && s.b[i] === K && <circle cx={x + sq / 2} cy={y + sq / 2 - 1} r={sq * 0.42} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} />}
              {isDest && <circle cx={x + sq / 2} cy={y + sq / 2} r={take ? bigDot : dot} fill={take ? 'var(--bd-take)' : 'var(--accent)'} opacity={0.9} />}
            </g>
          );
        })}
        {runs.map((line, k) => {
          const end = line[line.length - 1];
          // Start just outside the king, towards the goal.
          const dx = Math.sign(cx(line[0]) - cx(king)), dy = Math.sign(cy(line[0]) - cy(king));
          return (
            <g key={`run${k}`} pointerEvents="none">
              <line x1={cx(king) + dx * sq * 0.46} y1={cy(king) + dy * sq * 0.46} x2={cx(end)} y2={cy(end)} stroke="var(--bd-gold)" strokeWidth={Math.max(3, sq * 0.1)} strokeLinecap="round" opacity={0.45} />
              <circle cx={cx(end)} cy={cy(end)} r={sq * 0.36} fill="none" stroke="var(--bd-gold)" strokeWidth={2} opacity={0.7} />
            </g>
          );
        })}
        {gone.map((g) => <Ghost key={`${g.i}-${s.n}`} x={cx(g.i)} y={cy(g.i) - 1} r={sq * 0.34}><Piece x={cx(g.i)} y={cy(g.i) - 1} r={sq * 0.34} kind={g.kind} /></Ghost>)}
        {s.kingTaken && king >= 0 && <circle cx={cx(king)} cy={cy(king) - 1} r={sq * 0.44} fill="none" stroke="var(--error)" strokeWidth={2.4} pointerEvents="none" />}
      </svg>
      <Prompt>{hint}</Prompt>
    </div>
  );
  };
}
