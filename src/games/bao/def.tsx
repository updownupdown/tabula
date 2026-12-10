import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { BaoMove, BaoState, capturing, evaluate, initial, INNER, moves, order, outcome, play, RING, same, total } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';

function seedSpots(n: number, k: number, max = 14): [number, number][] {
  const out: [number, number][] = [];
  for (let j = 0; j < Math.min(n, max); j++) {
    const a = j * 2.399963 + k * 0.9;
    const r = 0.19 * Math.sqrt(j + 0.5);
    out.push([Math.cos(a) * Math.min(r, 0.62), Math.sin(a) * Math.min(r, 0.62)]);
  }
  return out;
}

const Seed = ({ x, y, r, j }: { x: number; y: number; r: number; j: number }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={`var(--bao-seed-${j % 3})`} stroke="rgba(0,0,0,.2)" strokeWidth={0.6} />
    <circle cx={x - r * 0.3} cy={y - r * 0.32} r={r * 0.3} fill="rgba(255,255,255,.35)" />
  </g>
);

/** Display row and column of a side's ring position: you sit at the bottom. */
function place(side: Side, k: number, you: Side): [number, number] {
  if (side === you) return k < INNER ? [2, k] : [3, RING - 1 - k];
  return k < INNER ? [1, INNER - 1 - k] : [0, k - INNER];
}

function Board({ s, moves: legal, onMove, last, you, width }: GameBoardProps<BaoState, BaoMove>) {
  const W = Math.min(width, 440 * useBig());
  const pad = 10, mid = 12;
  const d = (W - pad * 2) / 8;
  const H = pad * 2 + d * 4 + mid;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const cx = (c: number) => pad + c * d + d / 2;
  const cy = (r: number) => pad + r * d + d / 2 + (r >= 2 ? mid : 0);
  const movesFor = (k: number) => legal.filter((m) => m.pit === k);
  const tap = (k: number) => {
    const ms = movesFor(k);
    if (!ms.length) { setSel(null); return; }
    if (ms.length === 1) { onMove(ms[0]); return; }
    setSel(sel === k ? null : k);
  };
  const pits: React.ReactElement[] = [];
  const marks: React.ReactElement[] = [];
  for (const side of [0, 1] as Side[]) for (let k = 0; k < RING; k++) {
    const [r, c] = place(side, k, you);
    const x = cx(c), y = cy(r), n = s.b[side][k];
    const mine = side === s.turn && movesFor(k).length > 0;
    const caps = mine && movesFor(k).some((m) => capturing(s, m));
    const wasLast = last && side !== s.turn && last.pit === k;
    pits.push(
      <g key={`${side}-${k}`} onClick={mine ? () => tap(k) : undefined} style={{ cursor: mine ? 'pointer' : 'default' }}
        role={mine ? 'button' : undefined} aria-label={`${side === you ? 'Your' : 'Their'} ${k < INNER ? 'inner' : 'outer'} pit, ${n} seeds${mine ? ', tap to sow' : ''}`}>
        <rect x={x - d / 2} y={y - d / 2} width={d} height={d} fill="transparent" />
        <circle cx={x} cy={y} r={d * 0.42} fill="var(--bao-pit)" />
        <circle cx={x} cy={y + 1.5} r={d * 0.42 - 2.5} fill="var(--bao-pit-deep)" />
        {seedSpots(n, k + side * 16).map(([sx, sy], j) => <Seed key={j} x={x + sx * d * 0.5} y={y + sy * d * 0.5} r={d * 0.075} j={j} />)}
        {n > 0 && <text x={x + d * 0.36} y={y + d * 0.36} textAnchor="middle" dominantBaseline="central" fontSize={Math.max(10, d * 0.24)} fontWeight={700} fill="var(--bao-count)" className="num">{n}</text>}
        {mine && <circle cx={x} cy={y} r={d * 0.42 - 1} fill="none" stroke={caps ? 'var(--error)' : 'var(--accent)'} strokeWidth={2.4} />}
        {wasLast && <circle cx={x} cy={y} r={d * 0.42 - 1} fill="none" stroke="var(--bao-last)" strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }
  if (sel !== null) {
    const [r, c] = place(s.turn, sel, you);
    const x = cx(c), y = cy(r);
    for (const m of movesFor(sel)) {
      // Rightward on screen is +1 along the inner row and -1 along the outer row.
      const right = (sel < INNER) === (m.dir === 1);
      const ax = x + (right ? 1 : -1) * d * 0.62;
      marks.push(
        <g key={`a${m.dir}`} onClick={() => { setSel(null); onMove(m); }} style={{ cursor: 'pointer' }} role="button" aria-label={`Sow ${right ? 'right' : 'left'}`}>
          <circle cx={ax} cy={y} r={d * 0.3} fill="var(--accent)" stroke="var(--card)" strokeWidth={2} />
          <path d={right ? `M${ax - d * 0.07} ${y - d * 0.12}L${ax + d * 0.08} ${y}L${ax - d * 0.07} ${y + d * 0.12}` : `M${ax + d * 0.07} ${y - d * 0.12}L${ax - d * 0.08} ${y}L${ax + d * 0.07} ${y + d * 0.12}`}
            stroke="#fff" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>,
      );
    }
  }
  const anyLegal = legal.length > 0;
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Bao board" style={{ borderRadius: 22, background: 'var(--bao-wood)', boxShadow: 'var(--lift)', overflow: 'visible' }}>
        <line x1={pad} x2={W - pad} y1={pad + d * 2 + mid / 2} y2={pad + d * 2 + mid / 2} stroke="var(--bao-line)" strokeWidth={2} strokeLinecap="round" />
        {pits}
        {marks}
      </svg>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>
        {!anyLegal ? '' : sel !== null ? 'Choose a direction to sow.' : legal.some((m) => capturing(s, m)) ? 'You must capture: tap a pit ringed in red.' : 'Tap one of your pits to sow it.'}
      </div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
    <rect x="1" y={side ? 1 : 10} width="18" height="9" rx="4.5" fill="var(--bao-wood)" />
    <circle cx="6" cy={side ? 5.5 : 14.5} r="3.2" fill="var(--bao-pit-deep)" />
    <circle cx="14" cy={side ? 5.5 : 14.5} r="3.2" fill="var(--bao-pit-deep)" />
    <circle cx="6" cy={side ? 5.5 : 14.5} r="1.6" fill="var(--bao-seed-0)" />
    <circle cx="14" cy={side ? 5.5 : 14.5} r="1.6" fill="var(--bao-seed-1)" />
  </svg>
);

const Ic = ({ children }: { children: string }) => <span className="ic num" style={{ fontWeight: 700, color: 'var(--bao-ink)' }}>{children}</span>;

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Empty your rival’s inner row, or leave them no pit with two or more seeds."
      rules={[
        { text: "Your sixteen pits are the two rows nearest you: the inner row facing your rival and the outer row behind it. Together they make a loop, and you only ever sow round your own loop." },
        { text: <><Ic>⇄</Ic>Pick up a pit of two or more seeds and sow them one per pit, either way round.</> },
        { text: <><Ic>✕</Ic>Last seed in an occupied pit of your inner row, facing seeds on their side? Capture them, and sow them into your inner row from the nearer end. Then carry on from where they end.</> },
        { text: <><Ic>↻</Ic>Last seed in any other occupied pit? Pick up everything there and keep sowing. Your turn ends when a last seed falls into an empty pit.</> },
        { text: <><Ic>!</Ic>If you can capture, you must.</> },
        { text: "Win when your rival’s inner row is empty, or when they have no pit with two or more seeds." },
      ]}
      controls={[["tap", "Tap a ringed pit"], ["move", "Then tap the arrow for the way to sow"]]}
    />
  );
}

function About() {
  return (
    <>
      <p>Bao is the great sowing game of the Swahili coast of East Africa, played on carved wooden boards in Zanzibar, Tanzania and Kenya. Its full form, with seeds held in hand and a square house pit, is one of the deepest games of the mancala family, and has national championships.</p>
      <p>This is the learners’ version, bao la kujifunza, which starts with every seed on the board. It keeps the heart of the game: long chains of relay sowing, captures sown back from the ends, and turns that sweep round the board.</p>
    </>
  );
}

function Art() {
  const counts = [[2, 0, 3, 1, 2, 4, 0, 2], [1, 3, 0, 5, 2, 0, 3, 1], [4, 0, 2, 2, 6, 1, 0, 3], [2, 1, 2, 0, 1, 3, 2, 2]];
  const d = 38, ox = 31, oy = 22;
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--bao-sky)" />
      <g transform="rotate(-3 183 110)">
        <rect x={ox - 10} y={oy - 10} width={d * 8 + 20} height={d * 4 + 30} rx="22" fill="var(--bao-wood)" />
        <line x1={ox} x2={ox + d * 8} y1={oy + d * 2 + 5} y2={oy + d * 2 + 5} stroke="var(--bao-line)" strokeWidth="2" />
        {counts.map((row, r) => row.map((n, c) => {
          const x = ox + c * d + d / 2, y = oy + r * d + d / 2 + (r >= 2 ? 10 : 0);
          return (
            <g key={`${r}${c}`}>
              <circle cx={x} cy={y} r={d * 0.42} fill="var(--bao-pit-deep)" />
              {seedSpots(n, c + r * 8).map(([sx, sy], j) => <Seed key={j} x={x + sx * d * 0.5} y={y + sy * d * 0.5} r={2.9} j={j} />)}
            </g>
          );
        }))}
      </g>
    </svg>
  );
}

export const bao: GameDef<BaoState, BaoMove> = {
  id: 'bao',
  name: 'Bao',
  initial,
  turn: (s) => s.turn,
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
  Swatch,
  sides: ['South', 'North'],
  status: (s, you) => ({ you: `${total(s.b[you])} seeds`, them: `${total(s.b[1 - you])} seeds` }),
  theme: { accent: 'var(--bao)', tint: 'var(--bao-tint)', ink: 'var(--bao-ink)', sky: 'var(--bao-sky)', fade: 'var(--bao-fade)' },
  kicker: 'Swahili coast · traditional',
  intro: 'Sow round your two rows, relay from full pits, and capture across the middle. Empty their front row to win.',
  firstSide: 0,
};
