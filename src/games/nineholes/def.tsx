import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { evaluate, initial, LINES, moves, NHMove, NHState, outcome, play, same, turn } from './rules';
import { useBig } from '../../app/layout';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { FromMark, Prompt } from '../marks';

const Stone = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.2} rx={r} ry={r * 0.9} fill="rgba(0,0,0,.28)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--nh-light)' : 'var(--nh-dark)'} stroke={side === 0 ? 'var(--nh-light-edge)' : 'var(--nh-dark-edge)'} strokeWidth={1.2} />
    <ellipse cx={x - r * 0.3} cy={y - r * 0.35} rx={r * 0.32} ry={r * 0.18} transform={`rotate(-30 ${x - r * 0.3} ${y - r * 0.35})`} fill="#fff" opacity={side === 0 ? 0.7 : 0.18} />
  </g>
);

function Board({ s, moves: legal, onMove, last, width }: GameBoardProps<NHState, NHMove>) {
  const W = Math.min(width, 340 * useBig()), pad = W * 0.17, sp = (W - pad * 2) / 2;
  const px = (i: number) => pad + (i % 3) * sp, py = (i: number) => pad + Math.floor(i / 3) * sp;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const placing = legal.length > 0 && legal[0].f === -1;
  const from = new Set(legal.map((m) => m.f));
  const dests = new Map<number, NHMove>();
  for (const m of legal) if (placing || m.f === sel) dests.set(m.t, m);
  const tap = (i: number) => {
    if (!legal.length) return;
    const m = dests.get(i);
    if (m) { onMove(m); return; }
    if (from.has(i)) setSel(i === sel ? null : i);
  };
  const win = LINES.find((l) => s.b[l[0]] && l.every((i) => s.b[i] === s.b[l[0]]));
  const r = sp * 0.27;
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Nine Holes board" style={{ borderRadius: 28, boxShadow: 'var(--lift)', background: 'var(--nh-board)' }}>
        {[0, 1, 2].map((k) => <g key={k}><line x1={pad} x2={W - pad} y1={pad + k * sp} y2={pad + k * sp} stroke="var(--nh-line)" strokeWidth={3} strokeLinecap="round" /><line y1={pad} y2={W - pad} x1={pad + k * sp} x2={pad + k * sp} stroke="var(--nh-line)" strokeWidth={3} strokeLinecap="round" /></g>)}
        {last && last.f >= 0 && <line x1={px(last.f)} y1={py(last.f)} x2={px(last.t)} y2={py(last.t)} stroke="var(--accent)" strokeWidth={5} strokeLinecap="round" opacity={0.35} pointerEvents="none" />}
        {win && <line x1={px(win[0])} y1={py(win[0])} x2={px(win[2])} y2={py(win[2])} stroke="var(--accent)" strokeWidth={r * 0.9} strokeLinecap="round" opacity={0.3} className="nh-win" />}
        {Array.from({ length: 9 }, (_, i) => {
          const v = s.b[i], fresh = last?.t === i;
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <circle cx={px(i)} cy={py(i)} r={sp * 0.42} fill="transparent" />
              <circle cx={px(i)} cy={py(i)} r={r * 1.08} fill="var(--nh-hole)" />
              {v > 0 && <g key={fresh ? `m${s.n}` : 'p'} className={fresh ? 'nh-drop' : undefined}><Stone x={px(i)} y={py(i) - 1} r={r} side={(v - 1) as Side} /></g>}
              {fresh && v > 0 && <circle cx={px(i)} cy={py(i) - 1} r={r * 0.2} fill="var(--accent)" stroke="var(--card)" strokeWidth={1.2} pointerEvents="none" />}
              {last && last.f === i && !v && !dests.has(i) && <FromMark x={px(i)} y={py(i)} r={r * 0.9} />}
              {sel === i && <circle cx={px(i)} cy={py(i) - 1} r={r + 6} fill="none" stroke="var(--accent)" strokeWidth={3} />}
              {!placing && sel === null && from.has(i) && <circle cx={px(i)} cy={py(i) - 1} r={r + 6} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} />}
              {dests.has(i) && <circle cx={px(i)} cy={py(i)} r={r * 0.3} fill="var(--accent)" opacity={placing ? 0.45 : 0.9} />}
            </g>
          );
        })}
      </svg>
      <Prompt>{legal.length ? (placing ? 'Tap an empty hole to place a stone.' : sel === null ? 'Tap a ringed stone to move it.' : 'Now tap the hole it moves to.') : ''}</Prompt>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Stone x={10} y={9.5} r={8} side={side} /></svg>
);

function Rules() {
  const draw = (ch: string, s: number) => <Stone x={s / 2} y={s / 2} r={s * 0.3} side={ch === 'l' ? 0 : 1} />;
  const under = (_k: number, s: number) => (
    <g>
      <g stroke="var(--nh-line)" strokeWidth={2}>{[0, 1, 2].map((k) => <g key={k}><line x1={s / 2} x2={2.5 * s} y1={k * s + s / 2} y2={k * s + s / 2} /><line y1={s / 2} y2={2.5 * s} x1={k * s + s / 2} x2={k * s + s / 2} /></g>)}</g>
      {Array.from({ length: 9 }, (_, i) => <circle key={i} cx={(i % 3) * s + s / 2} cy={Math.floor(i / 3) * s + s / 2} r={s * 0.18} fill="var(--nh-hole)" />)}
    </g>
  );
  const nh = { bare: true, draw, under };
  return (
    <HowTo
      puzzle={false}
      goal="Get your three stones in a row, across or down."
      rules={[
        { show: <Scene {...nh} cell={40} step={900} frames={['.../.../...', 'l../.../...', 'l../.../d..', 'l.l/.../d..', 'l.l/.../d.d', 'l.l/.l./d.d', 'l.l/.ld/d.d']} />, text: 'Each player has three stones. Take turns placing them on empty holes.' },
        { show: <Scene {...nh} cell={40} step={1300} frames={['l.l/.ld/d.d', { g: 'lll/..d/d.d', m: 'ggg/.../...' }]} />, text: 'Then a turn moves one of your stones to an empty hole next to it, across or up and down.' },
        { show: <Pair good={<Scene {...nh} cell={30} frames={[{ g: 'lll/..d/d.d', m: 'ggg/.../...' }]} />} bad={<Scene {...nh} cell={30} frames={[{ g: 'l.d/dl./d.l', m: 'r../.r./..r' }]} />} />, text: 'Three in a row, across or down, wins. Diagonals don’t count.' },
      ]}
      controls={[['tap', 'Tap a hole to place a stone'], ['move', 'Then tap a stone, then the hole to move to']]}
      notes={['If none of your stones can move, you lose. If forty moves each pass without a row, the game is drawn.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Nine Holes is one of the smallest members of the morris family. Boards for it are scratched into the stone benches of medieval English churches and cathedrals, and it was played across Europe for centuries.</p>
      <p>It is quick, but not trivial: the placing phase sets the trap, and the moving phase springs it. The first player has an edge, so take turns going first.</p>
    </>
  );
}

function Art() {
  const sp = 86, ox = 97, oy = 64;
  const st: [number, Side][] = [[0, 0], [4, 0], [5, 1], [6, 1], [2, 1], [7, 0]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--nh-sky)" />
      {[0, 1, 2].map((k) => <g key={k}><line x1={ox} x2={ox + 2 * sp} y1={oy + k * sp} y2={oy + k * sp} stroke="var(--nh-line)" strokeWidth="4" strokeLinecap="round" /><line y1={oy} y2={oy + 2 * sp} x1={ox + k * sp} x2={ox + k * sp} stroke="var(--nh-line)" strokeWidth="4" strokeLinecap="round" /></g>)}
      {Array.from({ length: 9 }, (_, i) => <circle key={i} cx={ox + (i % 3) * sp} cy={oy + Math.floor(i / 3) * sp} r="22" fill="var(--nh-hole)" />)}
      {st.map(([i, side]) => <Stone key={i} x={ox + (i % 3) * sp} y={oy + Math.floor(i / 3) * sp - 1} r={20} side={side} />)}
    </svg>
  );
}

export const nineHoles: GameDef<NHState, NHMove> = {
  id: 'nine-holes',
  name: 'Nine Holes',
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
    const left = (side: Side) => 3 - s.b.filter((x) => x === side + 1).length;
    const line = (side: Side) => (left(side) ? `${left(side)} to place` : 'All placed');
    return { you: line(you), them: line((1 - you) as Side) };
  },
  theme: { accent: 'var(--nineholes)', tint: 'var(--nineholes-tint)', ink: 'var(--nineholes-ink)', sky: 'var(--nh-sky)', fade: 'var(--nineholes-fade)' },
  kicker: 'England · medieval',
  intro: 'Three stones each on a three-by-three board. Place them, then slide them, until someone gets three in a row.',
  firstSide: 0,
};
