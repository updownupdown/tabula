import type { GameBoardProps, GameDef, Side } from '../kit';
import { evaluate, initial, MancalaState, moves, order, outcome, pitsOf, play, sow, STORE } from './rules';
import { Ghost, Prompt } from '../marks';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';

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

/**
 * Upright board so the pits can be big on a phone: your pits run down the
 * left into your store at the bottom; theirs run up the right into their
 * store at the top. Sowing goes round anticlockwise.
 */
function Board({ s, moves: legal, onMove, prev, prevMove, you, width }: GameBoardProps<MancalaState, number>) {
  const W = Math.min(width, 380 * useBig());
  const d = Math.min(56, (W - 96) / 2.2, (window.innerHeight - 330) / 7.84);
  const gap = 8, pad = 12;
  const storeH = d * 0.92;
  const H = pad * 2 + storeH * 2 + gap * 2 + d * 6 + gap * 5;
  const lx = W / 2 - d / 2 - 7, rx = W / 2 + d / 2 + 7;
  const mine = pitsOf(you as Side), theirs = pitsOf((1 - you) as Side).slice().reverse();
  const rowY = (k: number) => pad + storeH + gap + k * (d + gap) + d / 2;
  // The last sowing, replayed from the position it was played from: where it
  // ended, and what it captured (with how many seeds each pit held just before).
  const r = prev && prevMove !== null ? sow(prev, prevMove) : null;
  const mover = prev ? prev.turn : 0;
  const before = (i: number) => (i === prevMove ? 0 : prev!.b[i]) + r!.path.filter((p) => p === i).length;
  const ghost = new Map<number, number>(r ? r.captured.map((i) => [i, before(i)]) : []);
  const took = r && r.captured.length ? before(r.captured[0]) + before(r.captured[1]) : 0;
  const pit = (i: number, cx: number, cy: number, labelLeft: boolean) => {
    const n = s.b[i];
    const can = legal.includes(i);
    return (
      <g key={i} onClick={can ? () => onMove(i) : undefined} style={{ cursor: can ? 'pointer' : 'default' }} role={can ? 'button' : undefined} aria-label={`Pit with ${n} seeds${can ? ', tap to sow' : ''}`}>
        <circle cx={cx} cy={cy} r={d / 2} fill="var(--mancala-pit)" />
        <circle cx={cx} cy={cy + 2} r={d / 2 - 3} fill="var(--mancala-pit-deep)" />
        {can && <circle cx={cx} cy={cy} r={d / 2 - 1.5} fill="none" stroke="var(--accent)" strokeWidth={2.5} />}
        {r?.last === i && <circle cx={cx} cy={cy + 1} r={d / 2 - 6} fill="var(--mancala-last)" fillOpacity={0.22} stroke="var(--mancala-last)" strokeWidth={1.5} strokeOpacity={0.8} />}
        {prevMove === i && <circle cx={cx} cy={cy} r={d / 2 - 1.5} fill="none" stroke="var(--mancala-last)" strokeWidth={2} strokeDasharray="4 4" />}
        {seedSpots(n, i).map(([x, y], j) => <Seed key={j} x={cx + x * d * 0.6} y={cy + y * d * 0.6} r={d * 0.085} j={j} />)}
        {!n && ghost.get(i) ? <Ghost x={cx} y={cy} r={d / 2}>{seedSpots(ghost.get(i)!, i).map(([x, y], j) => <Seed key={j} x={cx + x * d * 0.6} y={cy + y * d * 0.6} r={d * 0.085} j={j} />)}</Ghost> : null}
        <text x={labelLeft ? cx - d / 2 - 14 : cx + d / 2 + 14} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={14} fontWeight={600} fill="var(--mancala-count)" className="num">{n}</text>
      </g>
    );
  };
  const store = (side: Side) => {
    const bottom = side === you;
    const w = rx - lx + d;
    const x = W / 2 - w / 2, y = bottom ? H - pad - storeH : pad;
    const n = s.b[STORE[side]];
    const spots: [number, number][] = [];
    for (let j = 0; j < Math.min(n, 48); j++) {
      const a = j * 2.399963 + side;
      const r = Math.min(0.78, 0.11 * Math.sqrt(j + 0.6));
      spots.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return (
      <g key={`st${side}`} aria-label={`${bottom ? 'Your' : 'Their'} store: ${n}`}>
        <rect x={x} y={y} width={w} height={storeH} rx={storeH / 2} fill="var(--mancala-pit)" />
        <rect x={x + 4} y={y + 4} width={w - 8} height={storeH - 6} rx={storeH / 2 - 4} fill="var(--mancala-pit-deep)" />
        {r?.last === STORE[side] && <rect x={x + 7} y={y + 7} width={w - 14} height={storeH - 12} rx={storeH / 2 - 7} fill="var(--mancala-last)" fillOpacity={0.22} stroke="var(--mancala-last)" strokeWidth={1.5} strokeOpacity={0.8} />}
        {spots.map(([sx, sy], j) => <Seed key={j} x={W / 2 + sx * w * 0.4} y={y + storeH / 2 + sy * storeH * 0.36} r={d * 0.08} j={j} />)}
        <text x={x - 14 + (bottom ? 0 : w + 28)} y={y + storeH / 2} textAnchor="middle" dominantBaseline="central" fontSize={18} fontWeight={700} fill="var(--mancala-count)" className="num">{n}</text>
      </g>
    );
  };
  let say = '';
  if (r && took) say = mover === you ? `You captured ${took}.` : `They captured ${took}.`;
  else if (r?.again && !outcome(s)) say = mover === you ? 'Last seed in your store: go again.' : 'Their last seed reached their store: they go again.';
  else if (legal.length) say = 'Tap one of your ringed pits to sow it.';
  return (
    <>
    <div style={{ width: W, borderRadius: 34, background: 'var(--mancala-wood)', boxShadow: 'var(--lift), inset 0 0 0 1px rgba(0,0,0,.08)' }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Mancala board">
        {store(0)}
        {store(1)}
        {mine.map((i, k) => pit(i, lx, rowY(k), true))}
        {theirs.map((i, k) => pit(i, rx, rowY(k), false))}
      </svg>
    </div>
    <Prompt>{say}</Prompt>
    </>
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
    <HowTo
      puzzle={false}
      goal="Finish with more seeds in your store than your opponent."
      rules={[
        { text: "Your six pits run down the left side. Pick one and sow its seeds one by one anticlockwise: down your side, into your store at the bottom, then up the other side (skipping their store at the top)." },
        { text: "Last seed in your store? Take another turn." },
        { text: "Last seed in an empty pit on your side, with seeds in the pit straight across? Capture both pits into your store. If the pit across is empty, nothing is captured." },
        { text: "When one row is empty the game ends and the other side puts the seeds left on its side into its store. Most seeds in store wins; equal stores are a draw." },
      ]}
      controls={[["tap", "Tap one of your ringed pits to sow it"]]}
    />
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
