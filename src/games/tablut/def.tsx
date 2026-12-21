import type { GameDef, Side } from '../kit';
import { Knot, makeBoard, Piece } from '../tafl/ui';
import { A, D, evaluate, initial, K, moves, N, order, outcome, play, TABLUT, TaflMove, TaflState, THRONE } from './rules';
import { HowTo } from '../../app/HowTo';

const Board = makeBoard(TABLUT, 'Tablut board');

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={9.5} r={8} kind={side === 0 ? A : K} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Defenders: get the king to the edge of the board. Attackers: capture the king first."
      rules={[
        { text: "The king starts on the throne in the middle with eight defenders in a cross. Sixteen attackers wait at the edges." },
        { show: <div className="ht-icon"><svg width="34" height="20" viewBox="0 0 34 20" aria-hidden="true"><Piece x={7} y={10} r={6} kind={A} /><path d="M15 10h16M27 6l4 4-4 4" fill="none" stroke="var(--tablut-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></div>, text: "Every piece moves any distance in a straight line, like a rook, without jumping. Only the king may stop on the throne, and only he may cross it." },
        { show: <div className="ht-icon"><svg width="44" height="20" viewBox="0 0 44 20" aria-hidden="true"><Piece x={8} y={10} r={6} kind={A} /><Piece x={22} y={10} r={6} kind={D} /><Piece x={36} y={10} r={6} kind={A} /></svg></div>, text: "Trap an enemy piece between two of yours, across or down, to take it. The empty throne can stand in for one of yours. The king helps capture." },
        { text: "The defenders win if the king reaches any square on the edge of the board. The attackers win by capturing the king: two attackers on opposite sides out in the open, three beside the throne, or all four around it on the throne. A side with no move loses." },
      ]}
      controls={[["move", "Tap a piece, then where it goes. Larger dots capture."]]}
      notes={[
        "Only the move that closes a trap takes, and only next to the piece that moved, so you can safely move in between two enemy pieces.",
        "A gold line marks a clear run for the king to the edge: the defenders win next move unless the attackers block it.",
        "After 120 moves each with no result, the game is a draw.",
      ]}
    />
  );
}

function About() {
  return (
    <>
      <p>In 1732 the young Carl Linnaeus travelled through Lapland and wrote down a board game he saw the Sámi playing: Tablut, a king and his Swedes against Muscovite attackers. His diary is the only full description of a tafl game written while the old games were still being played.</p>
      <p>His notes are short and in Latin, so details have been argued over since. This is the version most players use today: the king escapes to any edge square, and the attackers have to build a wall to stop him.</p>
    </>
  );
}

function Art() {
  const sq = 38, ox = 12, oy = -20;
  const T = TABLUT;
  const start = T.initial();
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--tb-sky)" />
      {start.b.map((v, i) => {
        const r = Math.floor(i / N), c = i % N;
        const x = ox + c * sq, y = oy + r * sq;
        return (
          <g key={i}>
            <rect x={x + 1.5} y={y + 1.5} width={sq - 3} height={sq - 3} rx="6" fill={i === THRONE ? 'var(--bd-special)' : (r + c) % 2 ? 'var(--bd-sq)' : 'var(--bd-sq-2)'} />
            {i === THRONE && <Knot x={x} y={y} s={sq} />}
            {v > 0 && <Piece x={x + sq / 2} y={y + sq / 2} r={13} kind={v} />}
          </g>
        );
      })}
    </svg>
  );
}

export const tablut: GameDef<TaflState, TaflMove> = {
  id: 'tablut',
  name: 'Tablut',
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
  theme: { accent: 'var(--tablut)', tint: 'var(--tablut-tint)', ink: 'var(--tablut-ink)', sky: 'var(--tb-sky)', fade: 'var(--tablut-fade)' },
  kicker: 'Lapland · 1732',
  intro: 'Sixteen attackers against a king and eight defenders on a 9×9 board. The king only has to reach the edge; the attackers must wall him in.',
  firstSide: 0,
};
