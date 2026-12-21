import type { GameDef, Side } from '../kit';
import { Knot, makeBoard, Piece } from '../tafl/ui';
import { A, D, evaluate, initial, K, moves, N, order, outcome, play, HNEFATAFL, TaflMove, TaflState, THRONE } from './rules';
import { HowTo } from '../../app/HowTo';

const Board = makeBoard(HNEFATAFL, 'Hnefatafl board');

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={9.5} r={8} kind={side === 0 ? A : K} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Defenders: get the king to a corner. Attackers: capture the king first."
      rules={[
        { text: "The king starts on the throne with twelve defenders in a diamond around him. Twenty-four attackers wait in groups at the four edges." },
        { show: <div className="ht-icon"><svg width="34" height="20" viewBox="0 0 34 20" aria-hidden="true"><Piece x={7} y={10} r={6} kind={A} /><path d="M15 10h16M27 6l4 4-4 4" fill="none" stroke="var(--hnefatafl-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></div>, text: "Every piece moves any distance in a straight line, like a rook, without jumping. Only the king may stop on the throne or a corner, and only he may cross the throne." },
        { show: <div className="ht-icon"><svg width="44" height="20" viewBox="0 0 44 20" aria-hidden="true"><Piece x={8} y={10} r={6} kind={A} /><Piece x={22} y={10} r={6} kind={D} /><Piece x={36} y={10} r={6} kind={A} /></svg></div>, text: "Trap an enemy piece between two of yours, across or down, to take it. A corner, or the empty throne, can stand in for one of yours. The king helps capture." },
        { text: "The defenders win if the king reaches any of the four corners. The attackers win by capturing the king: two attackers on opposite sides out in the open, three beside the throne, or all four around it on the throne. A side with no move loses." },
      ]}
      controls={[["move", "Tap a piece, then where it goes. Larger dots capture."]]}
      notes={[
        "Only the move that closes a trap takes, and only next to the piece that moved, so you can safely move in between two enemy pieces.",
        "Corners are hostile to the king too: beside a corner, one attacker on his other side captures him.",
        "A gold line marks a clear run for the king to a corner: the defenders win next move unless the attackers block it.",
        "After 150 moves each with no result, the game is a draw.",
      ]}
    />
  );
}

function About() {
  return (
    <>
      <p>Hnefatafl, “the king’s table”, was the board game of the Viking world, played from Scandinavia to Ireland and Iceland long before chess arrived. Boards and pieces turn up in graves and the sagas mention it often, but no full rulebook survives.</p>
      <p>The 11×11 board with a corner escape is the size most tafl players use today, rebuilt from the archaeology and from Linnaeus’s account of its Sámi cousin, Tablut. These rules keep Tablut’s simpler king capture, two attackers out in the open; most modern rule sets, such as Copenhagen and Fetlar, ask for all four sides.</p>
    </>
  );
}

function Art() {
  const sq = 32, ox = 7, oy = -30;
  const T = HNEFATAFL;
  const start = T.initial();
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--hn-sky)" />
      {start.b.map((v, i) => {
        const r = Math.floor(i / N), c = i % N;
        const x = ox + c * sq, y = oy + r * sq;
        return (
          <g key={i}>
            <rect x={x + 1.5} y={y + 1.5} width={sq - 3} height={sq - 3} rx="5" fill={i === THRONE || [0, N - 1, N * (N - 1), N * N - 1].includes(i) ? 'var(--bd-special)' : (r + c) % 2 ? 'var(--bd-sq)' : 'var(--bd-sq-2)'} />
            {(i === THRONE || [0, N - 1, N * (N - 1), N * N - 1].includes(i)) && <Knot x={x} y={y} s={sq} />}
            {v > 0 && <Piece x={x + sq / 2} y={y + sq / 2} r={11} kind={v} />}
          </g>
        );
      })}
    </svg>
  );
}

export const hnefatafl: GameDef<TaflState, TaflMove> = {
  id: 'hnefatafl',
  name: 'Hnefatafl',
  initial,
  turn: (s) => s.turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  same: (a, b) => a.f === b.f && a.t === b.t,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['Attackers', 'Defenders'],
  status: (s, you) => {
    const a = s.b.filter((x) => x === A).length, d = s.b.filter((x) => x === D).length;
    const att = `${a} attacker${a === 1 ? '' : 's'}`, def = `King and ${d} defender${d === 1 ? '' : 's'}`;
    return you === 0 ? { you: att, them: def } : { you: def, them: att };
  },
  theme: { accent: 'var(--hnefatafl)', tint: 'var(--hnefatafl-tint)', ink: 'var(--hnefatafl-ink)', sky: 'var(--hn-sky)', fade: 'var(--hnefatafl-fade)' },
  kicker: 'Scandinavia · Viking age',
  intro: 'Twenty-four attackers against a king and twelve defenders on the great 11×11 board. Get the king to a corner, or wall him in and take him.',
  firstSide: 0,
};
