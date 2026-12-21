import type { GameDef, Side } from '../kit';
import { makeBoard, Stone } from './ui';
import { count, evaluate, initial, MorrisMove, MorrisState, moves, NINE, order, outcome, play, POINTS } from './rules';
import { HowTo } from '../../app/HowTo';

const Board = makeBoard(NINE, false);

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Stone x={10} y={9.5} r={8} side={side} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Form mills to take stones until your opponent is down to two, or leave them no move."
      rules={[
        { text: "Take turns placing your nine stones on the points. Then take turns moving one stone along a line to the next empty point." },
        { show: <div className="ht-icon"><svg width="34" height="14" viewBox="0 0 34 14" aria-hidden="true"><path d="M5 7H29" stroke="var(--morris-line)" strokeWidth="2" /><circle cx="5" cy="7" r="5" fill="var(--morris-black)" /><circle cx="17" cy="7" r="5" fill="var(--morris-black)" /><circle cx="29" cy="7" r="5" fill="var(--morris-black)" /></svg></div>, text: "Three in a row along a line is a mill. Each new mill takes one of the other side’s stones, though not one in a mill unless they all are." },
        { text: "Bring them down to two stones, or leave them no move, to win. With three left, a side may fly to any empty point." },
      ]}
      controls={[["tap", "Placing: tap an empty point"], ["move", "Moving: tap your stone, then a highlighted point"], ["tap", "Made a mill? Tap the stone to take, or tap your own stone again to change the move."]]}
      notes={["Making two mills with one move still takes only one stone. Opening and closing the same mill, moving a stone out and back, takes a stone every second turn. Build one early. Fifty moves each without a mill is a draw."]}
    />
  );
}

function About() {
  return (
    <>
      <p>Morris boards are scratched into Roman steps and roof tiles, carved into the cloister benches of English cathedrals, and painted in medieval manuscripts. The game was everywhere in Europe by the Middle Ages, and the Romans may well have played it.</p>
      <p>The name probably comes from the old word merels, meaning coins or counters. Shakespeare mentions a “nine men’s morris” filled up with mud in A Midsummer Night’s Dream: outdoor boards were cut into village greens.</p>
      <p>It is a solved game: with perfect play it is a draw. Getting there is the hard part.</p>
    </>
  );
}

function Art() {
  const pad = 70, u = 37;
  const P = (p: number) => [pad + POINTS[p][0] * u, 24 + POINTS[p][1] * u];
  const stones: [number, number][] = [[0, 1], [1, 1], [4, 0], [10, 0], [7, 1], [12, 0], [13, 1]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--morris-sky)" />
      <g stroke="var(--morris-line)" strokeOpacity="0.55" strokeWidth="3" fill="none">
        {[0, 1, 2].map((k) => <rect key={k} x={pad + k * u} y={24 + k * u} width={(6 - 2 * k) * u} height={(6 - 2 * k) * u} rx="2" />)}
        <path d={`M${pad + 3 * u} 24V${24 + 2 * u}M${pad + 3 * u} ${24 + 4 * u}V${24 + 6 * u}M${pad} ${24 + 3 * u}H${pad + 2 * u}M${pad + 4 * u} ${24 + 3 * u}H${pad + 6 * u}`} />
      </g>
      {stones.map(([p, side]) => { const [x, y] = P(p); return <Stone key={p} x={x} y={y} r={13} side={side} />; })}
    </svg>
  );
}

export const morris: GameDef<MorrisState, MorrisMove> = {
  id: 'morris',
  name: "Nine Men's Morris",
  initial,
  turn: (s) => s.turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  same: (a, b) => a.from === b.from && a.to === b.to && a.take === b.take,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['White', 'Black'],
  status: (s, you) => {
    const line = (side: Side) => (s.hand[side] ? `${s.hand[side]} in hand · ${count(s, side)} on board` : `${count(s, side)} stones`);
    return { you: line(you), them: line((1 - you) as Side) };
  },
  theme: { accent: 'var(--morris)', tint: 'var(--morris-tint)', ink: 'var(--morris-ink)', sky: 'var(--morris-sky)', fade: 'var(--morris-fade)' },
  kicker: 'Roman Empire · 1st century',
  intro: 'Place your nine stones, then slide them along the lines. Every row of three takes one of theirs.',
  firstSide: 0,
};

