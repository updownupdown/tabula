import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { candidates, evaluate, GomokuState, initial, moves, N, outcome, play } from './rules';
import { useBig } from '../../app/layout';
import { HowTo, Scene } from '../../app/HowTo';
import { Prompt } from '../marks';

const Stone = ({ cx, cy, r, side, ghost }: { cx: number; cy: number; r: number; side: number; ghost?: boolean }) => (
  <g opacity={ghost ? 0.5 : 1} pointerEvents="none">
    <circle cx={cx} cy={cy + r * 0.12} r={r} fill="rgba(0,0,0,.22)" />
    <circle cx={cx} cy={cy} r={r} fill={side === 0 ? 'var(--gomoku-black)' : 'var(--gomoku-white)'} />
    <circle cx={cx - r * 0.3} cy={cy - r * 0.32} r={r * 0.42} fill={side === 0 ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.7)'} />
  </g>
);

/**
 * Stones sit on the crossings. On a phone the crossings are close together,
 * so the first tap shows where the stone would go and a second tap plays it.
 */
function Board({ s, moves: legal, onMove, last, width }: GameBoardProps<GomokuState, number>) {
  const W = Math.min(width, 460 * useBig());
  const m = W / (N + 0.6);
  const off = m * 0.8;
  const [ghost, setGhost] = useState<number | null>(null);
  useEffect(() => setGhost(null), [s]);
  const turn = s.turn;
  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!legal.length) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width, y = ((e.clientY - r.top) * W) / r.height;
    const c = Math.round((x - off) / m), rr = Math.round((y - off) / m);
    if (c < 0 || rr < 0 || c >= N || rr >= N) return;
    const i = rr * N + c;
    if (s.b[i]) return;
    if (ghost === i) { setGhost(null); onMove(i); } else setGhost(i);
  };
  const pos = (i: number) => [off + (i % N) * m, off + Math.floor(i / N) * m];
  const stars = [3, 7, 11].flatMap((r) => [3, 7, 11].map((c) => r * N + c));
  const winSet = new Set(s.win ?? []);
  // Crossings where the other side would make five next turn (not shown when you can win at once).
  const fives = (side: Side) => legal.filter((i) => play({ ...s, turn: side }, i).win).length;
  const threat = legal.length > 0 && ghost == null && s.n >= 7 && !fives(turn) ? fives((1 - turn) as Side) : 0;
  const say = !legal.length ? '' : ghost != null ? 'Tap again to play there, or tap another crossing.' : threat > 1 ? 'They threaten five in two places.' : threat ? 'They threaten five in a row: block it.' : 'Tap a crossing to place a stone.';
  return (
    <>
    <div style={{ width: W, borderRadius: 18, background: 'var(--gomoku-wood)', boxShadow: 'var(--lift), inset 0 0 0 1px rgba(0,0,0,.08)' }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerUp={tap} role="group" aria-label="Five in a row board" style={{ touchAction: 'manipulation' }}>
        {Array.from({ length: N }, (_, k) => (
          <g key={k} stroke="var(--gomoku-line)" strokeWidth={1}>
            <path d={`M${off} ${off + k * m}H${off + (N - 1) * m}`} />
            <path d={`M${off + k * m} ${off}V${off + (N - 1) * m}`} />
          </g>
        ))}
        {stars.map((i) => { const [x, y] = pos(i); return <circle key={`p${i}`} cx={x} cy={y} r={m * 0.1} fill="var(--gomoku-line)" />; })}
        {s.b.map((v, i) => {
          if (!v) return null;
          const [x, y] = pos(i);
          return <g key={i} className={i === last ? 'gomoku-drop' : undefined}><Stone cx={x} cy={y} r={m * 0.44} side={v - 1} /></g>;
        })}
        {last != null && s.b[last] && (() => { const [x, y] = pos(last); return <circle cx={x} cy={y} r={m * 0.12} fill="var(--gomoku-mark)" pointerEvents="none" />; })()}
        {[...winSet].map((i) => { const [x, y] = pos(i); return <circle key={`w${i}`} cx={x} cy={y} r={m * 0.5} fill="none" stroke="var(--accent)" strokeWidth={2.4} className="gomoku-win" pointerEvents="none" />; })}
        {ghost != null && (() => { const [x, y] = pos(ghost); return <><Stone cx={x} cy={y} r={m * 0.44} side={turn} ghost /><circle cx={x} cy={y} r={m * 0.56} fill="none" stroke="var(--accent)" strokeWidth={2} strokeDasharray="3 3" pointerEvents="none" /></>; })()}
      </svg>
    </div>
    <Prompt>{say}</Prompt>
    </>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Stone cx={10} cy={9.5} r={8} side={side} /></svg>
);

function Rules() {
  // Stones sit on the crossings of a wooden board.
  const draw = (ch: string, s: number) => <Stone cx={s / 2} cy={s / 2} r={s * 0.4} side={ch === 'b' ? 0 : 1} />;
  const lines = (n: number) => (_k: number, s: number) => (
    <g><rect x={-3} y={-3} width={n * s + 6} height={n * s + 6} rx={s * 0.24} fill="var(--gomoku-wood)" /><g stroke="var(--gomoku-line)" strokeWidth={1}>{Array.from({ length: n }, (_, k) => <g key={k}><line x1={s / 2} x2={n * s - s / 2} y1={k * s + s / 2} y2={k * s + s / 2} /><line y1={s / 2} y2={n * s - s / 2} x1={k * s + s / 2} x2={k * s + s / 2} /></g>)}</g></g>
  );
  const F = ['...../...../...../...../.....', 'b..../...../...../...../.....', 'bw.../...../...../...../.....', 'bw.../.b.../...../...../.....', 'bw.../.bw../...../...../.....', 'bw.../.bw../..b../...../.....', 'bw.../.bw../.wb../...../.....', 'bw.../.bw../.wb../...b./.....', 'bw.../.bw../.wb../..wb./.....', { g: 'bw.../.bw../.wb../..wb./....b', m: 'g..../.g.../..g../...g./....g' }];
  return (
    <HowTo
      puzzle={false}
      goal="Be the first to get five stones in an unbroken line."
      rules={[
        { show: <Scene bare draw={draw} cell={34} step={700} frames={F} under={lines(5)} />, text: 'Take turns placing a stone on any empty crossing. Black goes first. Five or more in an unbroken line wins: across, down or diagonally.' },
        { text: 'If the board fills up with no line of five, it’s a draw.' },
      ]}
      controls={[['tap', 'Tap a crossing to try your stone there'], ['tap', 'Tap it again to play. Tap elsewhere to change your mind.']]}
    />
  );
}

function About() {
  return (
    <>
      <p>Five in a row has been played in Japan since at least the 1800s, on the same boards and with the same stones as much older games. Its Japanese name, gomoku, simply means “five pieces”.</p>
      <p>The game is all about double threats: build two lines at once so your opponent can only block one.</p>
    </>
  );
}

function Art() {
  const g = 26, ox = 14, oy = 4;
  const black = [[3, 5], [4, 6], [5, 7], [6, 8], [4, 4], [6, 6]];
  const white = [[3, 6], [5, 5], [4, 7], [7, 9], [5, 6]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--gomoku-sky)" />
      <rect x={ox - 10} y={oy - 10} width={g * 13 + 20} height={g * 9 + 20} rx="12" fill="var(--gomoku-wood)" />
      {Array.from({ length: 14 }, (_, k) => <path key={`v${k}`} d={`M${ox + k * g} ${oy}V${oy + 9 * g}`} stroke="var(--gomoku-line)" />)}
      {Array.from({ length: 10 }, (_, k) => <path key={`h${k}`} d={`M${ox} ${oy + k * g}H${ox + 13 * g}`} stroke="var(--gomoku-line)" />)}
      {black.map(([r, c]) => <Stone key={`b${r}${c}`} cx={ox + c * g} cy={oy + r * g} r={11} side={0} />)}
      {white.map(([r, c]) => <Stone key={`w${r}${c}`} cx={ox + c * g} cy={oy + r * g} r={11} side={1} />)}
    </svg>
  );
}

export const gomoku: GameDef<GomokuState, number> = {
  id: 'gomoku',
  name: 'Five in a Row',
  initial,
  turn: (s) => s.turn,
  moves,
  play,
  outcome,
  evaluate,
  candidates,
  same: (a, b) => a === b,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['Black', 'White'],
  theme: { accent: 'var(--gomoku)', tint: 'var(--gomoku-tint)', ink: 'var(--gomoku-ink)', sky: 'var(--gomoku-sky)', fade: 'var(--gomoku-fade)' },
  kicker: 'Japan · 1800s',
  intro: 'Place stones in turn. The first to make an unbroken line of five wins, so watch both your threats and theirs.',
  firstSide: 0,
};
