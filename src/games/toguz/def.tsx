import type { GameBoardProps, GameDef, Side } from '../kit';
import { evaluate, H, initial, moves, outcome, play, same, TKState, turn } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';
import { Ghost, Prompt } from '../marks';

/** Replays the last sowing: where its last stone fell and how many lay there before any capture. */
export function replay(prev: TKState, m: number) {
  const n = prev.h[m];
  const at = n === 1 ? (m + 1) % (2 * H) : (m + n - 1) % (2 * H);
  let count = 0;
  if (n === 1) count = prev.h[at] + 1;
  else {
    // n-1 stones go round after the first drops back in: count the laps that pass the landing hole.
    const start = at === m ? 1 : prev.h[at];
    count = start + Math.floor((n - 1 - ((at - m + 2 * H) % (2 * H))) / (2 * H)) + (at === m ? 0 : 1);
  }
  return { at, count };
}

/** Up to 15 stones in a hole, arranged in a stable little heap. */
function stoneSpots(n: number, k: number): [number, number][] {
  const out: [number, number][] = [];
  for (let j = 0; j < Math.min(n, 15); j++) {
    const a = j * 2.399963 + k * 0.9, r = 0.2 * Math.sqrt(j + 0.5);
    out.push([Math.cos(a) * Math.min(r, 0.66), Math.sin(a) * Math.min(r, 0.66) * 1.25]);
  }
  return out;
}

function Board({ s, moves: legal, onMove, prev, prevMove, you, width }: GameBoardProps<TKState, number>) {
  const W = Math.min(width, 420 * useBig());
  const pad = 10, gap = 4;
  const d = (W - pad * 2 - gap * (H - 1)) / H, hh = d * 1.55;
  const mid = 80;
  const Ht = pad * 2 + hh * 2 + mid + 36;
  const mover = prev ? prev.turn : 0;
  const r = prev && prevMove !== null ? replay(prev, prevMove) : null;
  const madeTuz = prev && s.tuz[mover] >= 0 && prev.tuz[mover] < 0 ? s.tuz[mover] : -1;
  const took = r && (r.at < H ? 0 : 1) !== mover && r.count > 0 && r.count % 2 === 0 && s.h[r.at] === 0 && s.tuz[0] !== r.at && s.tuz[1] !== r.at ? r.count : 0;
  const bottom = Array.from({ length: H }, (_, k) => you * H + k);
  const top = Array.from({ length: H }, (_, k) => (1 - you) * H + (H - 1 - k));
  const hole = (i: number, col: number, row: number) => {
    const x = pad + col * (d + gap), y = row === 0 ? pad + 18 : pad + 18 + hh + mid;
    const n = s.h[i];
    const can = legal.includes(i);
    const tz = s.tuz[0] === i ? 0 : s.tuz[1] === i ? 1 : -1;
    const k = (i % H) + 1;
    return (
      <g key={i} onClick={can ? () => onMove(i) : undefined} style={{ cursor: can ? 'pointer' : 'default' }} role={can ? 'button' : undefined} aria-label={`Hole ${k} with ${n} stones${can ? ', tap to sow' : ''}`}>
        <rect x={x} y={y} width={d} height={hh} rx={d / 2} fill="var(--tk-hole)" />
        <rect x={x + 2} y={y + 3} width={d - 4} height={hh - 5} rx={d / 2 - 2} fill="var(--tk-hole-deep)" />
        {can && <rect x={x + 1} y={y + 1} width={d - 2} height={hh - 2} rx={d / 2 - 1} fill="none" stroke="var(--accent)" strokeWidth={3} />}
        {r?.at === i && <rect x={x + 4} y={y + 5} width={d - 8} height={hh - 9} rx={d / 2 - 4} fill="var(--tk-last)" fillOpacity={0.2} stroke="var(--tk-last)" strokeWidth={1.4} strokeOpacity={0.8} />}
        {prevMove === i && <rect x={x + 1} y={y + 1} width={d - 2} height={hh - 2} rx={d / 2 - 1} fill="none" stroke="var(--tk-last)" strokeWidth={1.8} strokeDasharray="3 4" />}
        {tz >= 0 && <g><path d={`M${x + d / 2} ${y + hh / 2 - d * 0.3}l${d * 0.09} ${d * 0.2}l${d * 0.21} ${d * 0.03}l${-d * 0.16} ${d * 0.14}l${d * 0.05} ${d * 0.21}l${-d * 0.19} ${-d * 0.11}l${-d * 0.19} ${d * 0.11}l${d * 0.05} ${-d * 0.21}l${-d * 0.16} ${-d * 0.14}l${d * 0.21} ${-d * 0.03}z`} fill={tz === you ? 'var(--accent)' : 'var(--tk-them)'} className="tk-star" /></g>}
        {stoneSpots(n, i).map(([sx, sy], j) => (
          <circle key={j} cx={x + d / 2 + sx * d / 2} cy={y + hh / 2 + sy * d / 2} r={d * 0.1} fill={j % 4 === 0 ? 'var(--tk-stone-2)' : 'var(--tk-stone)'} stroke="rgba(0,0,0,.2)" strokeWidth={0.5} />
        ))}
        {took && r?.at === i && !n ? <Ghost x={x + d / 2} y={y + hh / 2} r={d / 2}>{stoneSpots(took, i).map(([sx, sy], j) => <circle key={j} cx={x + d / 2 + sx * d / 2} cy={y + hh / 2 + sy * d / 2} r={d * 0.1} fill="var(--tk-stone)" />)}</Ghost> : null}
        <text x={x + d / 2} y={row === 0 ? y - 9 : y + hh + 11} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={600} fill="var(--tk-count)" className="num">{n}</text>
        <text x={x + d / 2} y={row === 0 ? y + hh + 8 : y - 8} textAnchor="middle" dominantBaseline="central" fontSize={9.5} fill="var(--tk-count)" opacity={0.55} className="num" aria-hidden="true">{k}</text>
      </g>
    );
  };
  // The two kazans (stores) run along the middle.
  const kazan = (side: Side, y: number) => {
    const n = s.store[side];
    return (
      <g key={`k${side}`}>
        <rect x={pad} y={y} width={W - pad * 2} height={16} rx={8} fill="var(--tk-hole-deep)" />
        <rect x={pad} y={y} width={Math.max(16, ((W - pad * 2) * Math.min(n, 82)) / 82)} height={16} rx={8} fill={side === you ? 'var(--accent)' : 'var(--tk-them)'} opacity={0.75} style={{ transition: 'width 400ms ease' }} />
        <text x={W - pad - 8} y={y + 8.5} textAnchor="end" dominantBaseline="central" fontSize={11} fontWeight={650} fill="var(--tk-count)" className="num">{n} / 82</text>
      </g>
    );
  };
  const they = mover === you ? 'You' : 'They';
  let say = '';
  if (madeTuz >= 0) say = `${they} made a tuzdyk of ${mover === you ? 'their' : 'your'} hole ${(madeTuz % H) + 1}.`;
  else if (took) say = `${they} took ${took}.`;
  else if (legal.length) say = 'Tap one of your ringed holes to sow it.';
  return (
    <>
    <div style={{ width: W, borderRadius: 24, background: 'var(--tk-wood)', boxShadow: 'var(--lift), inset 0 0 0 1px rgba(0,0,0,.08)' }}>
      <svg width={W} height={Ht} viewBox={`0 0 ${W} ${Ht}`} role="group" aria-label="Toguz korgool board">
        {top.map((i, c) => hole(i, c, 0))}
        {kazan((1 - you) as Side, pad + 18 + hh + 18)}
        {kazan(you, pad + 18 + hh + mid - 34)}
        {bottom.map((i, c) => hole(i, c, 1))}
      </svg>
    </div>
    <Prompt>{say}</Prompt>
    </>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
    <rect x="2" y="1" width="16" height="18" rx="8" fill="var(--tk-wood)" />
    <circle cx={side ? 8 : 12} cy="8" r="2.8" fill="var(--tk-stone)" />
    <circle cx={side ? 12 : 8} cy="12.5" r="2.8" fill="var(--tk-stone-2)" />
  </svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Collect 82 of the 162 stones."
      rules={[
        { text: "Each side owns nine holes with nine stones each. Pick up every stone in one of your holes and sow them one by one anticlockwise. The first stone goes back into the hole you emptied; a lone stone just moves on to the next hole." },
        { text: "If your last stone lands on the other side and leaves an even number there, you take them all." },
        { text: "If it leaves exactly three, that hole becomes your tuzdyk: you take the three, and every stone that later falls into it is yours. Each side gets one tuzdyk a game, never in the ninth hole, and never the twin of the other side’s (the hole with the same number). Holes are numbered 1 to 9 from each owner’s left." },
        { text: "Collect 82 of the 162 stones to win; 81 each is a draw." },
      ]}
      controls={[["tap", "Tap one of your ringed holes to sow it"]]}
      notes={["If a side has nothing left to sow, the game ends and the other side keeps the stones on its own side. After 200 moves each the game ends too: each side keeps the stones on its own side, and more stones wins."]}
    />
  );
}

function About() {
  return (
    <>
      <p>Toguz korgool, “nine sheep droppings” in Kyrgyz (toguz kumalak in Kazakh), is the great mancala of the Central Asian steppe. Shepherds played it on boards carved in wood or scooped in the ground, with sheep droppings or pebbles for stones.</p>
      <p>Its tuzdyk, a hole you claim in your opponent’s row that feeds you for the rest of the game, makes it unlike any other mancala. It is a national sport in Kazakhstan and Kyrgyzstan, with clubs, ratings and world championships.</p>
    </>
  );
}

function Art() {
  const counts = [[9, 12, 3, 0, 10, 9, 1, 14, 9], [7, 9, 11, 2, 9, 9, 16, 0, 5]];
  const d = 30, gap = 4, ox = 30;
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--tk-sky)" />
      <rect x={ox - 14} y={34} width={9 * (d + gap) + 24} height={190} rx="30" fill="var(--tk-wood)" />
      {counts.map((row, r) => row.map((n, c) => {
        const x = ox + c * (d + gap), y = r === 0 ? 50 : 152, hh = d * 1.55;
        return (
          <g key={`${r}${c}`}>
            <rect x={x} y={y} width={d} height={hh} rx={d / 2} fill="var(--tk-hole-deep)" />
            {r === 0 && c === 3 && <path d={`M${x + 15} ${y + 14}l3 6 6 1-5 4 2 6-6-3-6 3 2-6-5-4 6-1z`} fill="var(--toguz)" />}
            {stoneSpots(n, c + r * 9).map(([sx, sy], j) => <circle key={j} cx={x + d / 2 + sx * d / 2} cy={y + hh / 2 + sy * d / 2} r={3} fill={j % 4 ? 'var(--tk-stone)' : 'var(--tk-stone-2)'} />)}
          </g>
        );
      }))}
      <rect x={ox} y={124} width={9 * (d + gap) - gap} height={10} rx={5} fill="var(--tk-hole-deep)" />
      <rect x={ox} y={124} width={120} height={10} rx={5} fill="var(--toguz)" opacity={0.7} />
    </svg>
  );
}

export const toguz: GameDef<TKState, number> = {
  id: 'toguz',
  name: 'Toguz Korgool',
  initial,
  turn,
  moves,
  play,
  outcome,
  evaluate,
  order: (s, ms) => ms.slice().sort((a, b) => s.h[b] - s.h[a]),
  same,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['South', 'North'],
  status: (s, you) => ({ you: `${s.store[you]} stones${s.tuz[you] >= 0 ? ' · tuzdyk' : ''}`, them: `${s.store[1 - you]} stones${s.tuz[1 - you] >= 0 ? ' · tuzdyk' : ''}` }),
  theme: { accent: 'var(--toguz)', tint: 'var(--toguz-tint)', ink: 'var(--toguz-ink)', sky: 'var(--tk-sky)', fade: 'var(--toguz-fade)' },
  kicker: 'Central Asia · traditional',
  intro: 'Nine holes, nine stones each. Capture on even numbers, and claim a tuzdyk that feeds you all game.',
  firstSide: 0,
};
