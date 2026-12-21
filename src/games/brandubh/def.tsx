import type { GameDef, Side } from '../kit';
import { Knot, makeBoard, Piece } from '../tafl/ui';
import { A, BRANDUBH, CORNERS, D, evaluate, initial, K, moves, N, order, outcome, play, TaflMove, TaflState, THRONE } from './rules';
import { HowTo, Scene } from '../../app/HowTo';

const Board = makeBoard(BRANDUBH, 'Brandubh board');

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={9.5} r={8} kind={side === 0 ? A : K} /></svg>
);

function Rules() {
  // "a" attacker, "d" defender, "k" king.
  const draw = (ch: string, s: number) => <Piece x={s / 2} y={s / 2} r={s * 0.34} kind={ch === 'a' ? A : ch === 'k' ? K : D} />;
  return (
    <HowTo
      puzzle={false}
      goal="Defenders: get the king to a corner. Attackers: capture the king first."
      rules={[
        { text: 'The king starts on the throne in the middle with four defenders. Eight attackers surround them.' },
        { show: <Scene draw={draw} cell={36} step={1200} frames={['a..../...../.....', '....a/...../.....']} />, text: 'Every piece moves any distance in a straight line, like a rook, without jumping. Only the king may stop on the throne or a corner, and only he may cross the throne.' },
        { show: <Scene draw={draw} cell={40} step={1300} frames={['ad./..a', 'ada/...', 'a.a/...']} />, text: 'Trap an enemy piece between two of yours, across or down, to take it. A corner or the empty throne can stand in for one of yours. The king helps capture.' },
        { text: 'The defenders win if the king reaches any corner. The attackers win by capturing the king: two attackers on opposite sides in the open, three beside the throne, or all four around it on the throne. A side with no move loses.' },
      ]}
      controls={[['move', 'Tap a piece, then where it goes. Larger dots capture.']]}
      notes={[
        'Only the move that closes a trap takes, and only next to the piece that moved, so you can safely move in between two enemy pieces.',
        'Corners are hostile to the king too: beside a corner, one attacker on his other side captures him.',
        'A gold line marks a clear run for the king to a corner: the defenders win next move unless the attackers block it.',
        'After 100 moves each with no result, the game is a draw.',
      ]}
    />
  );
}

function About() {
  return (
    <>
      <p>Tafl games were played across the Norse world for centuries before chess arrived. Brandubh, meaning roughly “black raven”, is the Irish one, played on a small seven by seven board. A wooden board found at Ballinderry in Ireland, from around the 10th century, may have been one.</p>
      <p>No full rulebook survived, so the rules here are a modern reconstruction, the version most players use today. The two sides are unequal on purpose: the attackers have numbers, the king has speed.</p>
    </>
  );
}

function Art() {
  const sq = 46, ox = 22, oy = -14;
  const pieces: [number, number, number][] = [[3, 0, A], [3, 1, A], [0, 3, A], [1, 3, A], [5, 3, A], [3, 5, A], [6, 3, A], [2, 3, D], [3, 2, D], [4, 2, D], [3, 4, D], [3, 3, K]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--bd-sky)" />
      {Array.from({ length: 49 }, (_, i) => {
        const r = Math.floor(i / N), c = i % N;
        const special = i === THRONE || CORNERS.includes(i);
        return <g key={i}><rect x={ox + c * sq + 1.5} y={oy + r * sq + 1.5} width={sq - 3} height={sq - 3} rx="7" fill={special ? 'var(--bd-special)' : (r + c) % 2 ? 'var(--bd-sq)' : 'var(--bd-sq-2)'} />{special && <Knot x={ox + c * sq} y={oy + r * sq} s={sq} />}</g>;
      })}
      {pieces.map(([r, c, k], n) => <Piece key={n} x={ox + (c + 0.5) * sq} y={oy + (r + 0.5) * sq} r={15} kind={k} />)}
    </svg>
  );
}

export const brandubh: GameDef<TaflState, TaflMove> = {
  id: 'brandubh',
  name: 'Brandubh',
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
  theme: { accent: 'var(--brandubh)', tint: 'var(--brandubh-tint)', ink: 'var(--brandubh-ink)', sky: 'var(--bd-sky)', fade: 'var(--brandubh-fade)' },
  kicker: 'Ireland · 10th century',
  intro: 'A king, four defenders, and eight attackers on a small Irish board. Get the king to a corner, or trap him before he does.',
  firstSide: 0,
};
