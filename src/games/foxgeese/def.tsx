import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { evaluate, FGMove, FGState, FOX_TAKES, GEESE, initial, LINKS, moves, N, order, outcome, play, POINTS } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';

const Goose = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.2} rx={r} ry={r * 0.9} fill="rgba(0,0,0,.22)" />
    <circle cx={x} cy={y} r={r} fill="var(--fg-goose)" stroke="var(--fg-goose-edge)" strokeWidth={1.2} />
    <path d={`M${x + r * 0.05} ${y - r * 0.12}l${r * 0.5} ${r * 0.14}l${-r * 0.5} ${r * 0.14}z`} fill="var(--fg-beak)" />
    <circle cx={x - r * 0.18} cy={y - r * 0.2} r={r * 0.09} fill="var(--fg-eye)" />
  </g>
);
const Fox = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.22} rx={r} ry={r * 0.9} fill="rgba(0,0,0,.26)" />
    <path d={`M${x - r * 0.78} ${y - r * 0.35}L${x - r * 0.62} ${y - r * 1.08}L${x - r * 0.18} ${y - r * 0.72}Z M${x + r * 0.78} ${y - r * 0.35}L${x + r * 0.62} ${y - r * 1.08}L${x + r * 0.18} ${y - r * 0.72}Z`} fill="var(--fg-fox-dark)" />
    <circle cx={x} cy={y} r={r} fill="var(--fg-fox)" />
    <path d={`M${x - r * 0.62} ${y + r * 0.1}Q${x} ${y + r * 1.15} ${x + r * 0.62} ${y + r * 0.1}Q${x} ${y + r * 0.42} ${x - r * 0.62} ${y + r * 0.1}Z`} fill="var(--fg-fox-light)" />
    <circle cx={x - r * 0.32} cy={y - r * 0.15} r={r * 0.1} fill="var(--fg-eye)" />
    <circle cx={x + r * 0.32} cy={y - r * 0.15} r={r * 0.1} fill="var(--fg-eye)" />
    <circle cx={x} cy={y + r * 0.42} r={r * 0.11} fill="var(--fg-eye)" />
  </g>
);

function Board({ s, moves: legal, onMove, last, width }: GameBoardProps<FGState, FGMove>) {
  const W = Math.min(width, 420 * useBig());
  const pad = W * 0.08, sp = (W - pad * 2) / (N - 1);
  const px = (i: number) => pad + (i % N) * sp, py = (i: number) => pad + Math.floor(i / N) * sp;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const from = new Set(legal.map((m) => m.path[0]));
  const active = sel ?? (from.size === 1 ? [...from][0] : null);
  const dests = new Map<number, FGMove>();
  if (active !== null) for (const m of legal) {
    if (m.path[0] !== active) continue;
    const to = m.path[m.path.length - 1];
    const prev = dests.get(to);
    if (!prev || m.caps.length > prev.caps.length) dests.set(to, m);
  }
  const tap = (i: number) => {
    if (!legal.length) return;
    if (from.has(i) && !dests.has(i)) { setSel(i === sel ? null : i); return; }
    const m = dests.get(i);
    if (m) onMove(m);
  };
  const lines: React.ReactElement[] = [];
  for (const i of POINTS) for (const { j } of LINKS[i]) if (j > i) lines.push(<line key={`${i}-${j}`} x1={px(i)} y1={py(i)} x2={px(j)} y2={py(j)} stroke="var(--fg-line)" strokeWidth={2} strokeLinecap="round" />);
  const lastTo = last ? last.path[last.path.length - 1] : -1;
  const mustLook = legal.some((m) => m.caps.length);
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Fox and Geese board" style={{ borderRadius: 24, boxShadow: 'var(--lift)', background: 'var(--fg-board)' }}>
        <path d={`M${px(2) - sp * 0.5} ${pad - sp * 0.5}h${sp * 3}v${sp * 2}h${sp * 2}v${sp * 3}h${-sp * 2}v${sp * 2}h${-sp * 3}v${-sp * 2}h${-sp * 2}v${-sp * 3}h${sp * 2}z`} fill="var(--fg-field)" stroke="var(--fg-field-edge)" strokeWidth={1} strokeLinejoin="round" />
        {lines}
        {last && last.path.length > 1 && <polyline points={last.path.map((i) => `${px(i)},${py(i)}`).join(' ')} fill="none" stroke="var(--foxgeese)" strokeWidth={3} strokeOpacity={0.45} strokeLinecap="round" strokeLinejoin="round" />}
        {POINTS.map((i) => {
          const x = px(i), y = py(i), v = s.b[i];
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <circle cx={x} cy={y} r={sp * 0.45} fill="transparent" />
              <circle cx={x} cy={y} r={sp * 0.09} fill="var(--fg-line)" />
              {v === 1 && <g key={`g${lastTo === i ? s.n : ''}`} className={lastTo === i ? 'fg-step' : undefined}><Goose x={x} y={y - 1} r={sp * 0.34} /></g>}
              {v === 2 && <g key={`f${lastTo === i ? s.n : ''}`} className={lastTo === i ? 'fg-step' : undefined}><Fox x={x} y={y} r={sp * 0.36} /></g>}
              {active === i && <circle cx={x} cy={y} r={sp * 0.44} fill="none" stroke="var(--foxgeese)" strokeWidth={3} />}
              {active === null && from.has(i) && <circle cx={x} cy={y} r={sp * 0.44} fill="none" stroke="var(--foxgeese)" strokeOpacity={0.5} strokeWidth={1.6} />}
              {dests.has(i) && <circle cx={x} cy={y} r={sp * 0.14} fill={dests.get(i)!.caps.length ? 'var(--fg-fox)' : 'var(--foxgeese)'} />}
            </g>
          );
        })}
        {last?.caps.map((c) => <g key={`c${c}-${s.n}`} className="fg-gone" pointerEvents="none"><Goose x={px(c)} y={py(c) - 1} r={sp * 0.34} /></g>)}
      </svg>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>
        {legal.length ? (s.turn === 1 ? (mustLook ? 'A jump is open: take a goose, or step away.' : 'Tap where the fox goes.') : active === null ? 'Tap a goose to move it.' : 'Now tap where it goes. Never backwards.') : ''}
      </div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">{side === 0 ? <Goose x={10} y={10} r={8} /> : <Fox x={10} y={11.5} r={7} />}</svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal={`Geese: hem the fox in so it can’t move. Fox: take ${FOX_TAKES} geese.`}
      rules={[
        { text: "Thirteen geese start along the top and move first. A goose steps one point along a line, forwards or sideways, never back. Geese cannot jump." },
        { text: "The fox steps one point along a line in any direction, or jumps a goose to the empty point straight beyond it and takes it. It may chain jumps in one move." },
        { show: <div className="ht-icon"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M3 15h24M15 3v24M6 6l18 18M24 6L6 24" stroke="var(--fg-line)" strokeWidth="1.6" strokeLinecap="round" /></svg></div>, text: "Every point joins its neighbours across and down; half the points also have diagonal lines." },
        { text: <>The geese win by hemming the fox in so it cannot move. The fox wins by taking {FOX_TAKES} geese, if the geese get stuck, or if it is still free after 120 moves each.</> },
      ]}
      controls={[["move", "Tap a piece, then a highlighted point"], ["tap", "For a chain of jumps, tap where it ends"]]}
    />
  );
}

function About() {
  return (
    <>
      <p>Fox and Geese is one of the oldest hunt games in northern Europe. It is mentioned in an account from the court of Edward IV of England in the 1400s, and it grew out of the Norse family of games called hnefatafl, where a smaller side faces a larger one.</p>
      <p>It is a game of two characters. The fox is quick and dangerous; the geese are slow but many, and win by keeping a tight wall with no gaps to jump through.</p>
    </>
  );
}

function Art() {
  const sp = 48, ox = 39, oy = -22;
  const px = (i: number) => ox + (i % N) * sp, py = (i: number) => oy + Math.floor(i / N) * sp;
  const geese = [16, 17, 18, 21, 22, 23, 24, 26, 27, 29, 33, 37, 39];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--fg-sky)" />
      {POINTS.flatMap((i) => LINKS[i].filter(({ j }) => j > i).map(({ j }) => <line key={`${i}-${j}`} x1={px(i)} y1={py(i)} x2={px(j)} y2={py(j)} stroke="var(--fg-line)" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />))}
      {geese.map((i) => <Goose key={i} x={px(i)} y={py(i)} r={15} />)}
      <Fox x={px(31)} y={py(31)} r={17} />
    </svg>
  );
}

export const foxGeese: GameDef<FGState, FGMove> = {
  id: 'fox-and-geese',
  name: 'Fox and Geese',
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
  sides: ['Geese', 'Fox'],
  status: (s, you) => {
    const geese = `${GEESE - s.taken} geese`, fox = `${s.taken} of ${FOX_TAKES} taken`;
    return you === 0 ? { you: geese, them: fox } : { you: fox, them: geese };
  },
  theme: { accent: 'var(--foxgeese)', tint: 'var(--foxgeese-tint)', ink: 'var(--foxgeese-ink)', sky: 'var(--fg-sky)', fade: 'var(--foxgeese-fade)' },
  kicker: 'Northern Europe · 1400s',
  intro: 'One fox, thirteen geese. The geese close in as a wall; the fox looks for a gap to jump through.',
  firstSide: 0,
};
