import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { BaoMove, BaoState, capturing, evaluate, initial, INNER, moves, order, outcome, play, RING, same, sowTurn, total } from './rules';
import { Ghost, Prompt, who } from '../marks';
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

function Board({ s, moves: legal, onMove, prev, prevMove, you, width }: GameBoardProps<BaoState, BaoMove>) {
  const W = Math.min(width, 440 * useBig());
  const pad = 10, mid = 12;
  const d = (W - pad * 2) / 8;
  const H = pad * 2 + d * 4 + mid;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const cx = (c: number) => pad + c * d + d / 2;
  const cy = (r: number) => pad + r * d + d / 2 + (r >= 2 ? mid : 0);
  const at = (side: Side, k: number): [number, number] => { const [r, c] = place(side, k, you); return [cx(c), cy(r)]; };
  const movesFor = (k: number) => legal.filter((m) => m.pit === k);
  const tap = (k: number) => {
    const ms = movesFor(k);
    if (!ms.length) { setSel(null); return; }
    if (ms.length === 1) { onMove(ms[0]); return; }
    setSel(sel === k ? null : k);
  };
  // The last turn, from the position it was played in: which of the mover's
  // pits changed, where the last sowing ended, and what was captured.
  const mover = prev ? prev.turn : 0;
  const turnR = prev && prevMove ? sowTurn(prev, prevMove) : null;
  const end = turnR ? turnR.path[turnR.path.length - 1] : -1;
  const pits: React.ReactElement[] = [];
  const marks: React.ReactElement[] = [];
  for (const side of [0, 1] as Side[]) for (let k = 0; k < RING; k++) {
    const [x, y] = at(side, k), n = s.b[side][k];
    const mine = side === s.turn && movesFor(k).length > 0;
    const caps = mine && movesFor(k).some((m) => capturing(s, m));
    const moved = prev && prevMove && side === mover;
    const wasFrom = moved && prevMove!.pit === k;
    const changed = moved && !wasFrom && prev!.b[side][k] !== n;
    const taken = prev && side !== mover && n === 0 ? prev.b[side][k] : 0;
    pits.push(
      <g key={`${side}-${k}`} onClick={mine ? () => tap(k) : undefined} style={{ cursor: mine ? 'pointer' : 'default' }}
        role={mine ? 'button' : undefined} aria-label={`${side === you ? 'Your' : 'Their'} ${k < INNER ? 'inner' : 'outer'} pit, ${n} seeds${mine ? ', tap to sow' : ''}`}>
        <rect x={x - d / 2} y={y - d / 2} width={d} height={d} fill="transparent" />
        <circle cx={x} cy={y} r={d * 0.42} fill="var(--bao-pit)" />
        <circle cx={x} cy={y + 1.5} r={d * 0.42 - 2.5} fill="var(--bao-pit-deep)" />
        {changed && <circle cx={x} cy={y + 1} r={d * 0.42 - 4} fill="var(--bao-last)" fillOpacity={moved && end === k ? 0.26 : 0.13} stroke={end === k ? 'var(--bao-last)' : 'none'} strokeWidth={1.4} strokeOpacity={0.85} />}
        {seedSpots(n, k + side * 16).map(([sx, sy], j) => <Seed key={j} x={x + sx * d * 0.5} y={y + sy * d * 0.5} r={d * 0.075} j={j} />)}
        {taken > 0 && <Ghost x={x} y={y} r={d * 0.42}>{seedSpots(taken, k + side * 16).map(([sx, sy], j) => <Seed key={j} x={x + sx * d * 0.5} y={y + sy * d * 0.5} r={d * 0.075} j={j} />)}</Ghost>}
        {n > 0 && <text x={x + d * 0.36} y={y + d * 0.36} textAnchor="middle" dominantBaseline="central" fontSize={Math.max(10, d * 0.24)} fontWeight={700} fill="var(--bao-count)" className="num">{n}</text>}
        {mine && <circle cx={x} cy={y} r={d * 0.42 - 1} fill="none" stroke={caps ? 'var(--error)' : 'var(--accent)'} strokeWidth={2.4} />}
        {wasFrom && <circle cx={x} cy={y} r={d * 0.42 - 1} fill="none" stroke="var(--bao-last)" strokeWidth={2} strokeDasharray="4 4" />}
      </g>,
    );
  }
  // A small chevron from the pit the last turn started at towards the first pit it sowed into.
  if (prev && prevMove && !(sel !== null)) {
    const [x0, y0] = at(mover, prevMove.pit), [x1, y1] = at(mover, (prevMove.pit + prevMove.dir + RING) % RING);
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, ang = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI, a = d * 0.09;
    marks.push(<path key="dir" d={`M${-a} ${-a * 1.3}L${a} 0L${-a} ${a * 1.3}`} transform={`translate(${mx} ${my}) rotate(${ang})`} fill="none" stroke="var(--bao-last)" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />);
  }
  if (sel !== null) {
    const [x0, y0] = at(s.turn, sel);
    for (const m of movesFor(sel)) {
      // The arrow sits on the first pit the seeds would go into, pointing the way they go.
      const [ax, ay] = at(s.turn, (sel + m.dir + RING) % RING);
      const ang = (Math.atan2(ay - y0, ax - x0) * 180) / Math.PI;
      const way = m.dir === 1 ? 'clockwise' : 'anticlockwise';
      marks.push(
        <g key={`a${m.dir}`} onClick={() => { setSel(null); onMove(m); }} style={{ cursor: 'pointer' }} role="button" aria-label={`Sow ${way}`}>
          <rect x={ax - d / 2} y={ay - d / 2} width={d} height={d} fill="transparent" />
          <circle cx={ax} cy={ay} r={d * 0.42} fill="var(--accent)" stroke="var(--card)" strokeWidth={2} />
          <path d={`M${-d * 0.1} ${-d * 0.15}L${d * 0.1} 0L${-d * 0.1} ${d * 0.15}`} transform={`translate(${ax} ${ay}) rotate(${ang})`}
            stroke="#fff" strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>,
      );
    }
  }
  const anyLegal = legal.length > 0;
  let did = '';
  if (prev && prevMove && turnR) {
    const w = who(mover, you);
    did = turnR.captured ? `${w} captured ${turnR.captured}.` : `${w} sowed ${prevMove.dir === 1 ? 'clockwise' : 'anticlockwise'}.`;
  }
  const must = legal.some((m) => capturing(s, m));
  // Kept short so the line rarely wraps: the red rings say which pits can capture.
  const todo = !anyLegal ? '' : sel !== null ? 'Tap an arrow to choose the way to sow.' : must ? (did ? 'You must capture.' : 'You must capture: tap a pit ringed in red.') : did ? 'Your turn.' : 'Tap one of your ringed pits.';
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Bao board" style={{ borderRadius: 22, background: 'var(--bao-wood)', boxShadow: 'var(--lift)', overflow: 'visible' }}>
        <line x1={pad} x2={W - pad} y1={pad + d * 2 + mid / 2} y2={pad + d * 2 + mid / 2} stroke="var(--bao-line)" strokeWidth={2} strokeLinecap="round" />
        {pits}
        {marks}
      </svg>
      <Prompt>{sel !== null ? todo : [did, todo].filter(Boolean).join(' ')}</Prompt>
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
        { text: <><Ic>⇄</Ic>Pick up a pit of two or more seeds and sow them one per pit, either way round. If only one way is allowed, the pit sows that way at once.</> },
        { text: <><Ic>✕</Ic>Last seed in an occupied pit of your inner row, facing seeds on their side? Capture them, and sow them into your inner row from the nearer end. Then carry on from where they end.</> },
        { text: <><Ic>↻</Ic>Last seed in any other occupied pit? Pick up everything there and keep sowing. Your turn ends when a last seed falls into an empty pit.</> },
        { text: <><Ic>!</Ic>If any move captures with its first sowing, you must play one of those. Pits that can are ringed in red.</> },
        { text: "Win when your rival’s inner row is empty, or when they have no pit with two or more seeds." },
      ]}
      notes={["A turn that goes on for 120 sowings stops there, and any seeds in hand are put back.", "After 200 moves each the game ends, and the side with more seeds on its pits wins. Equal seeds is a draw."]}
      controls={[["tap", "Tap a ringed pit"], ["move", "Then tap the arrow on the pit the seeds should go into first"]]}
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
