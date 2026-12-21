import type { GameBoardProps, GameDef, Side } from '../kit';
import { DraughtsMove, DraughtsState, evaluate, initial, isKing, moves, order, outcome, play, sideOf } from './rules';
import { useBig } from '../../app/layout';
import { useRoute } from '../route';
import { Ghost } from '../marks';
import { HowTo, Scene } from '../../app/HowTo';

const Piece = ({ x, y, r, side, king }: { x: number; y: number; r: number; side: number; king: boolean }) => {
  const fill = side === 0 ? 'var(--draughts-red)' : 'var(--draughts-white)';
  const edge = side === 0 ? 'var(--draughts-red-edge)' : 'var(--draughts-white-edge)';
  return (
    <g>
      <circle cx={x} cy={y + r * 0.16} r={r} fill="rgba(0,0,0,.28)" />
      <circle cx={x} cy={y} r={r} fill={fill} stroke={edge} strokeWidth={1.4} />
      <circle cx={x} cy={y} r={r * 0.68} fill="none" stroke={edge} strokeOpacity={0.55} strokeWidth={1.2} />
      {king && <path d={`M${x - r * 0.42} ${y + r * 0.22}L${x - r * 0.46} ${y - r * 0.26}L${x - r * 0.18} ${y - r * 0.02}L${x} ${y - r * 0.36}L${x + r * 0.18} ${y - r * 0.02}L${x + r * 0.46} ${y - r * 0.26}L${x + r * 0.42} ${y + r * 0.22}Z`} fill={side === 0 ? '#ffd98a' : '#c89a3c'} stroke={edge} strokeWidth={0.8} />}
    </g>
  );
};

function Board({ s, moves: legal, onMove, last, prev, prevMove, you, width }: GameBoardProps<DraughtsState, DraughtsMove>) {
  const W = Math.min(width, 440 * useBig());
  const pad = 8, sq = (W - pad * 2) / 8;
  const flip = you === 1;
  const pos = (i: number) => {
    let r = i >> 3, c = i & 7;
    if (flip) { r = 7 - r; c = 7 - c; }
    return { x: pad + c * sq, y: pad + r * sq };
  };
  const { active, movable, targets, tap, pick, sofar } = useRoute(legal, (m) => m.path, s, onMove);
  const lastSet = new Set(last ? last.path : []);
  // What the last move took, from the position before it: faded where it stood.
  const taken = prev && prevMove ? prevMove.caps.filter((i) => prev.b[i] > 0) : [];
  const mustTake = legal.some((m) => m.caps.length);

  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <div style={{ width: W, borderRadius: 18, background: 'var(--draughts-frame, #5b3a24)', boxShadow: 'var(--lift)' }}>
        <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Draughts board">
          {Array.from({ length: 64 }, (_, i) => {
            const { x, y } = pos(i);
            const dk = ((i >> 3) + (i & 7)) % 2 === 1;
            const x0 = s.b[i];
            const isDest = targets.has(i);
            return (
              <g key={i} onClick={dk ? () => tap(i) : undefined} style={{ cursor: dk ? 'pointer' : 'default' }}>
                <rect x={x} y={y} width={sq} height={sq} fill={dk ? 'var(--draughts-dark)' : 'var(--draughts-light)'} />
                {dk && lastSet.has(i) && <rect x={x} y={y} width={sq} height={sq} fill="var(--accent)" opacity={0.22} />}
                {x0 > 0 && <Piece x={x + sq / 2} y={y + sq / 2 - 1} r={sq * 0.38} side={sideOf(x0)} king={isKing(x0)} />}
                {active === i && <circle cx={x + sq / 2} cy={y + sq / 2 - 1} r={sq * 0.44} fill="none" stroke="var(--accent)" strokeWidth={3} />}
                {active === null && movable.has(i) && <circle cx={x + sq / 2} cy={y + sq / 2 - 1} r={sq * 0.44} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} />}
                {isDest && <circle cx={x + sq / 2} cy={y + sq / 2} r={sq * 0.16} fill="var(--accent)" opacity={0.85} />}
              </g>
            );
          })}
          {taken.map((i) => { const { x, y } = pos(i); return <Ghost key={`g${i}`} x={x + sq / 2} y={y + sq / 2 - 1} r={sq * 0.38}><Piece x={x + sq / 2} y={y + sq / 2 - 1} r={sq * 0.38} side={sideOf(prev!.b[i])} king={isKing(prev!.b[i])} /></Ghost>; })}
          {sofar && <polyline points={sofar.map((i) => { const { x, y } = pos(i); return `${x + sq / 2},${y + sq / 2}`; }).join(' ')} fill="none" stroke="var(--accent)" strokeWidth={3} strokeOpacity={0.6} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />}
        </svg>
      </div>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>
        {pick ? 'More than one way ends there: tap the squares it lands on, in order.' : legal.length ? (mustTake ? 'You must take: a capture is available.' : active === null ? 'Tap a piece to move.' : 'Now tap where it goes.') : ''}
      </div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={9.5} r={8} side={side} king={false} /></svg>
);

function Rules() {
  // "r" red, "w" white; capitals are kings. Dark squares are where (row + col) is odd.
  const draw = (ch: string, s: number) => <Piece x={s / 2} y={s / 2} r={s * 0.36} side={ch.toLowerCase() === 'r' ? 0 : 1} king={ch !== ch.toLowerCase()} />;
  const fill = (_ch: string, i: number) => ((Math.floor(i / 4) + (i % 4)) % 2 ? 'var(--draughts-dark)' : 'var(--draughts-light)');
  return (
    <HowTo
      puzzle={false}
      goal="Take all your opponent’s pieces, or leave them with no move."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={38} gap={0} step={1200} frames={['..../..../..../r...', '..../..../.r../....', '..../..r./..../....']} />, text: 'Pieces move one square diagonally forward, on the dark squares.' },
        { show: <Scene draw={draw} fill={fill} cell={38} gap={0} step={1300} frames={['..../..../.w../r...', '..../..r./..../....']} />, text: 'Jump an opposing piece to the empty square beyond to take it. Pieces jump forwards only; kings either way. Taking is compulsory and you keep jumping while you can, but you may choose any capture, even one that takes fewer.' },
        { show: <Scene draw={draw} fill={fill} cell={38} gap={0} step={1300} frames={['..../r.../..../....', '.R../..../..../....']} />, text: 'Reach the far row to become a king, which moves and jumps backwards too. Being crowned ends the move, even in the middle of a run of jumps.' },
        { text: 'Take all their pieces or leave them with no move to win. Forty moves each with only kings moving and nothing taken is a draw.' },
      ]}
      controls={[['move', 'Tap a piece, then a highlighted square'], ['tap', 'For a multiple jump, tap where it ends']]}
    />
  );
}

function About() {
  return (
    <>
      <p>Draughts grew out of alquerque, a much older game, when someone in medieval Europe moved the pieces onto a chessboard. By the 1500s it had its own books; one of the first English ones appeared in 1756.</p>
      <p>This is the English and American form, called checkers in the United States: short-moving kings, an 8×8 board, and compulsory captures. It was solved in 2007 after almost twenty years of computer search, and perfect play is a draw.</p>
    </>
  );
}

function Art() {
  const sq = 38, ox = 31, oy = -20;
  const pieces: [number, number, number, boolean][] = [[1, 2, 1, false], [3, 2, 1, false], [2, 3, 0, false], [4, 3, 1, true], [5, 4, 0, false], [3, 4, 0, false], [6, 1, 1, false]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--draughts-sky)" />
      <g transform="rotate(-8 183 120)">
        {Array.from({ length: 48 }, (_, k) => {
          const r = Math.floor(k / 8), c = k % 8;
          return <rect key={k} x={ox + c * sq} y={oy + r * sq} width={sq} height={sq} fill={(r + c) % 2 ? 'var(--draughts-dark)' : 'var(--draughts-light)'} opacity={0.9} />;
        })}
        {pieces.map(([c, r, side, king], k) => <Piece key={k} x={ox + (c + 0.5) * sq} y={oy + (r + 0.5) * sq} r={14} side={side} king={king} />)}
      </g>
    </svg>
  );
}

export const draughts: GameDef<DraughtsState, DraughtsMove> = {
  id: 'draughts',
  name: 'English draughts',
  initial,
  turn: (s) => s.turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  same: (a, b) => a.path.join() === b.path.join() && a.caps.join() === b.caps.join(),
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['Red', 'White'],
  status: (s, you) => {
    const n = (side: Side) => {
      const men = s.b.filter((x) => sideOf(x) === side && !isKing(x)).length, kings = s.b.filter((x) => sideOf(x) === side && isKing(x)).length;
      return `${men} ${men === 1 ? 'piece' : 'pieces'}${kings ? ` · ${kings} ${kings === 1 ? 'king' : 'kings'}` : ''}`;
    };
    return { you: n(you), them: n((1 - you) as Side) };
  },
  theme: { accent: 'var(--draughts)', tint: 'var(--draughts-tint)', ink: 'var(--draughts-ink)', sky: 'var(--draughts-sky)', fade: 'var(--draughts-fade)' },
  kicker: 'England · 16th century',
  intro: 'Diagonal steps, compulsory jumps, and kings at the far side. Simple rules, and a game that took computers decades to solve.',
  firstSide: 0,
};
