import type { GameDef, Side } from '../kit';
import { makeBoard, Stone } from '../morris/ui';
import { count, evaluate, initial, MorrisMove, MorrisState, moves, order, outcome, play, POINTS, TWELVE } from './rules';
import { HowTo } from '../../app/HowTo';

const Board = makeBoard(TWELVE, true);

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Stone x={10} y={9.5} r={8} side={side} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Form mills to take stones until your opponent is down to two, or leave them no move."
      rules={[
        { text: "Take turns placing your twelve stones on the points. Then take turns moving one stone along a line to the next empty point." },
        { show: <div className="ht-icon"><svg width="34" height="14" viewBox="0 0 34 14" aria-hidden="true"><path d="M5 7H29" stroke="var(--morris-line)" strokeWidth="2" /><circle cx="5" cy="7" r="5" fill="var(--morris-black)" /><circle cx="17" cy="7" r="5" fill="var(--morris-black)" /><circle cx="29" cy="7" r="5" fill="var(--morris-black)" /></svg></div>, text: "Three in a row along any line, the diagonals included, is a mill. Each new mill takes one of the other side’s stones, though not one in a mill unless they all are." },
        { text: "Bring them down to two stones, or leave them no move, to win. There is no flying: stones always move along a line." },
      ]}
      controls={[["tap", "Placing: tap an empty point"], ["move", "Moving: tap your stone, then a highlighted point"], ["tap", "Made a mill? Tap the stone to take, or tap your own stone again to change the move."]]}
      notes={["Making two mills with one move still takes only one stone. Opening and closing the same mill, moving a stone out and back, takes a stone every second turn. Build one early. If all 24 points fill up while placing, the game is a draw, and so is fifty moves each without a mill."]}
    />
  );
}

function About() {
  return (
    <>
      <p>Twelve Men's Morris adds four diagonal lines to the familiar board and three more stones a side. It was played across medieval England, and the same board travelled with settlers and traders: in southern Africa a close relative called morabaraba is still a popular game, with its own leagues and championships.</p>
      <p>With twenty-four stones and twenty-four points, the board can fill up completely during placing. Then nobody can move and the game is a draw, so the placing phase is a fight to make mills early.</p>
    </>
  );
}

function Art() {
  const pad = 70, u = 37;
  const P = (p: number) => [pad + POINTS[p][0] * u, 24 + POINTS[p][1] * u];
  const stones: [number, number][] = [[0, 1], [3, 1], [6, 1], [4, 0], [10, 0], [7, 0], [12, 1], [13, 0], [2, 0], [18, 1]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--twelve-sky)" />
      <g stroke="var(--morris-line)" strokeOpacity="0.55" strokeWidth="3" fill="none">
        {[0, 1, 2].map((k) => <rect key={k} x={pad + k * u} y={24 + k * u} width={(6 - 2 * k) * u} height={(6 - 2 * k) * u} rx="2" />)}
        <path d={`M${pad + 3 * u} 24V${24 + 2 * u}M${pad + 3 * u} ${24 + 4 * u}V${24 + 6 * u}M${pad} ${24 + 3 * u}H${pad + 2 * u}M${pad + 4 * u} ${24 + 3 * u}H${pad + 6 * u}`} />
        <path d={`M${pad} 24L${pad + 2 * u} ${24 + 2 * u}M${pad + 6 * u} 24L${pad + 4 * u} ${24 + 2 * u}M${pad} ${24 + 6 * u}L${pad + 2 * u} ${24 + 4 * u}M${pad + 6 * u} ${24 + 6 * u}L${pad + 4 * u} ${24 + 4 * u}`} />
      </g>
      {stones.map(([p, side]) => { const [x, y] = P(p); return <Stone key={p} x={x} y={y} r={13} side={side} />; })}
    </svg>
  );
}

export const twelve: GameDef<MorrisState, MorrisMove> = {
  id: 'twelve-morris',
  name: "Twelve Men's Morris",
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
  theme: { accent: 'var(--twelve)', tint: 'var(--twelve-tint)', ink: 'var(--twelve-ink)', sky: 'var(--twelve-sky)', fade: 'var(--twelve-fade)' },
  kicker: 'England · Middle Ages',
  intro: 'Morris with twelve stones a side and diagonal lines. More mills, no flying, and a board that can fill up completely.',
  firstSide: 0,
};

