import type { GameBoardProps, GameDef, Side } from '../kit';
import { evaluate, initial, MancalaState, moves, order, outcome, pitsOf, play, STORE } from './rules';

/** Scatter n seeds inside an oval in a stable, natural-looking way. */
function seedSpots(n: number, k: number, max = 18): [number, number][] {
  const out: [number, number][] = [];
  const shown = Math.min(n, max);
  for (let j = 0; j < shown; j++) {
    const a = j * 2.399963 + k * 0.7;
    const r = 0.17 * Math.sqrt(j + 0.6);
    out.push([Math.cos(a) * Math.min(r, 0.66), Math.sin(a) * Math.min(r, 0.66)]);
  }
  return out;
}

const Seed = ({ x, y, r, j }: { x: number; y: number; r: number; j: number }) => (
  <ellipse cx={x} cy={y} rx={r} ry={r * 0.84} fill={`var(--mancala-seed-${j % 3})`} stroke="rgba(0,0,0,.16)" strokeWidth={0.6} />
);

function Board({ s, moves: legal, onMove, last, you, width }: GameBoardProps<MancalaState, number>) {
  const W = Math.min(width, 460);
  const pad = 10, gap = 5;
  const storeW = (W - pad * 2) * 0.13;
  const d = (W - pad * 2 - storeW * 2 - gap * 7) / 6;
  const H = pad * 2 + d * 2 + 40;
  // Your row along the bottom running left to right; your store on the right.
  const bottom = pitsOf(you as Side);
  const top = pitsOf((1 - you) as Side);
  const x0 = pad + storeW + gap;
  const pit = (i: number, col: number, row: number) => {
    const cx = x0 + col * (d + gap) + d / 2;
    const cy = pad + (row === 0 ? d / 2 + 2 : d * 1.5 + 38);
    const n = s.b[i];
    const can = legal.includes(i);
    return (
      <g key={i} onClick={can ? () => onMove(i) : undefined} style={{ cursor: can ? 'pointer' : 'default' }} role={can ? 'button' : undefined} aria-label={`Pit with ${n} seeds${can ? ', tap to sow' : ''}`}>
        <ellipse cx={cx} cy={cy} rx={d / 2} ry={d / 2} fill="var(--mancala-pit)" />
        <ellipse cx={cx} cy={cy + 2} rx={d / 2 - 3} ry={d / 2 - 3} fill="var(--mancala-pit-deep)" />
        {can && <circle cx={cx} cy={cy} r={d / 2 - 1.5} fill="none" stroke="var(--accent)" strokeWidth={2.5} />}
        {last === i && <circle cx={cx} cy={cy} r={d / 2 - 1.5} fill="none" stroke="var(--mancala-last)" strokeWidth={2} strokeDasharray="4 4" />}
        {seedSpots(n, i).map(([x, y], j) => <Seed key={j} x={cx + x * d * 0.62} y={cy + y * d * 0.62} r={d * 0.075} j={j} />)}
        <text x={cx} y={row === 0 ? cy + d / 2 + 13 : cy - d / 2 - 10} textAnchor="middle" dominantBaseline="central" fontSize={13} fontWeight={600} fill="var(--mancala-count)" className="num">{n}</text>
      </g>
    );
  };
  const store = (side: Side) => {
    const right = side === you;
    const x = right ? W - pad - storeW : pad;
    const y = pad, h = H - pad * 2;
    const n = s.b[STORE[side]];
    // Store seeds in a tall oval.
    const spots: [number, number][] = [];
    for (let j = 0; j < Math.min(n, 40); j++) {
      const a = j * 2.399963 + side;
      const r = Math.min(0.7, 0.12 * Math.sqrt(j + 0.6));
      spots.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return (
      <g key={`st${side}`} aria-label={`${side === you ? 'Your' : 'Their'} store: ${n}`}>
        <rect x={x} y={y} width={storeW} height={h} rx={storeW / 2} fill="var(--mancala-pit)" />
        <rect x={x + 3} y={y + 5} width={storeW - 6} height={h - 8} rx={storeW / 2 - 3} fill="var(--mancala-pit-deep)" />
        {spots.map(([sx, sy], j) => <Seed key={j} x={x + storeW / 2 + sx * storeW * 0.42} y={y + h / 2 + sy * h * 0.36} r={d * 0.07} j={j} />)}
        <text x={x + storeW / 2} y={y + h / 2} textAnchor="middle" dominantBaseline="central" fontSize={17} fontWeight={700} fill="var(--mancala-count)" className="num" style={{ paintOrder: 'stroke', stroke: 'var(--mancala-pit-deep)', strokeWidth: 4 }}>{n}</text>
      </g>
    );
  };
  return (
    <div style={{ width: W, borderRadius: 30, background: 'var(--mancala-wood)', boxShadow: 'var(--lift), inset 0 0 0 1px rgba(0,0,0,.08)' }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Mancala board">
        {store(0)}
        {store(1)}
        {top.slice().reverse().map((i, c) => pit(i, c, 0))}
        {bottom.map((i, c) => pit(i, c, 1))}
      </svg>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="9" fill="var(--mancala-wood)" />
    <ellipse cx={side ? 8 : 12} cy="9" rx="3.2" ry="2.7" fill="var(--mancala-seed-0)" />
    <ellipse cx={side ? 12 : 8} cy="12" rx="3.2" ry="2.7" fill="var(--mancala-seed-1)" />
  </svg>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Swatch side={0} size={30} /></span>Pick one of your six pits and sow its seeds one by one anticlockwise, including into your own store on the right (but never the other player’s).</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--mancala-ink)' }}>+1</span>Last seed in your store? Take another turn.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--mancala-ink)' }}>⤒</span>Last seed in an empty pit on your side? Capture it along with everything in the pit straight across.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--mancala-ink)' }}>25</span>When one row is empty the game ends and the other side keeps its seeds. Most seeds in store wins.</li>
      </ul>
      <h3>Controls</h3>
      <p>Tap one of your pits that has a ring to sow it.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Mancala is a whole family of sowing games, played across Africa and Asia for well over a thousand years. This version, with a store at each end and extra turns, became the household mancala of North America in the mid 20th century.</p>
      <p>It is quick and very tactical: a good turn often chains two or three extra moves before a capture.</p>
    </>
  );
}

function Art() {
  const counts = [[4, 0, 6, 2, 5, 3], [1, 5, 0, 7, 3, 4]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--mancala-sky)" />
      <g transform="rotate(3 183 110)">
        <rect x="18" y="52" width="330" height="124" rx="56" fill="var(--mancala-wood)" />
        <rect x="30" y="64" width="34" height="100" rx="17" fill="var(--mancala-pit-deep)" />
        <rect x="302" y="64" width="34" height="100" rx="17" fill="var(--mancala-pit-deep)" />
        {counts.map((row, r) => row.map((n, c) => {
          const cx = 92 + c * 37, cy = 90 + r * 50;
          return (
            <g key={`${r}${c}`}>
              <circle cx={cx} cy={cy} r="15.5" fill="var(--mancala-pit-deep)" />
              {seedSpots(n, c + r * 6).map(([x, y], j) => <Seed key={j} x={cx + x * 19} y={cy + y * 19} r={2.8} j={j} />)}
            </g>
          );
        }))}
        {seedSpots(9, 3).map(([x, y], j) => <Seed key={`s${j}`} x={319 + x * 18} y={114 + y * 50} r={3} j={j} />)}
      </g>
    </svg>
  );
}

export const mancala: GameDef<MancalaState, number> = {
  id: 'mancala',
  name: 'Mancala',
  initial,
  turn: (s) => s.turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  same: (a, b) => a === b,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['South', 'North'],
  status: (s, you) => ({ you: `${s.b[STORE[you]]} in store`, them: `${s.b[STORE[1 - you]]} in store` }),
  theme: { accent: 'var(--mancala)', tint: 'var(--mancala-tint)', ink: 'var(--mancala-ink)', sky: 'var(--mancala-sky)', fade: 'var(--mancala-fade)' },
  kicker: 'North America · 1940s',
  intro: 'Sow seeds toward your store. Land in it for another turn, land in an empty pit to capture. Most seeds wins.',
  firstSide: 0,
};
