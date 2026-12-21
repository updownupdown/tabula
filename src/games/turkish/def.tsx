import type { GameBoardProps, GameDef, Side } from '../kit';
import { TurkMove as DraughtsMove, TurkState as DraughtsState, evaluate, initial, isKing, moves, N, order, outcome, play, sideOf } from './rules';
import { useBig } from '../../app/layout';
import { useRoute } from '../route';
import { Ghost } from '../marks';
import { HowTo } from '../../app/HowTo';

const Piece = ({ x, y, r, side, king }: { x: number; y: number; r: number; side: number; king: boolean }) => {
  const fill = side === 0 ? 'var(--turk-p0)' : 'var(--turk-p1)';
  const edge = side === 0 ? 'var(--turk-p0-edge)' : 'var(--turk-p1-edge)';
  return (
    <g>
      <circle cx={x} cy={y + r * 0.16} r={r} fill="rgba(0,0,0,.28)" />
      <circle cx={x} cy={y} r={r} fill={fill} stroke={edge} strokeWidth={1.4} />
      <circle cx={x} cy={y} r={r * 0.68} fill="none" stroke={edge} strokeOpacity={0.55} strokeWidth={1.2} />
      {king && <path d={`M${x - r * 0.42} ${y + r * 0.22}L${x - r * 0.46} ${y - r * 0.26}L${x - r * 0.18} ${y - r * 0.02}L${x} ${y - r * 0.36}L${x + r * 0.18} ${y - r * 0.02}L${x + r * 0.46} ${y - r * 0.26}L${x + r * 0.42} ${y + r * 0.22}Z`} fill={side === 0 ? '#c89a3c' : '#e7c46a'} stroke={edge} strokeWidth={0.8} />}
    </g>
  );
};

function Board({ s, moves: legal, onMove, last, prev, prevMove, you, width }: GameBoardProps<DraughtsState, DraughtsMove>) {
  const W = Math.min(width, 440 * useBig());
  const pad = 8, sq = (W - pad * 2) / N;
  const flip = you === 1;
  const pos = (i: number) => {
    let r = Math.floor(i / N), c = i % N;
    if (flip) { r = N - 1 - r; c = N - 1 - c; }
    return { x: pad + c * sq, y: pad + r * sq };
  };
  const { active, movable, targets, tap, pick, sofar } = useRoute(legal, (m) => m.path, s, onMove);
  const lastSet = new Set(last ? last.path : []);
  // What the last move took, from the position before it: faded where it stood.
  const taken = prev && prevMove ? prevMove.caps.filter((i) => prev.b[i] > 0) : [];
  const mustTake = legal.some((m) => m.caps.length);

  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <div style={{ width: W, borderRadius: 18, background: 'var(--turk-frame, #5b3a24)', boxShadow: 'var(--lift)' }}>
        <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Turkish draughts board">
          {Array.from({ length: N * N }, (_, i) => {
            const { x, y } = pos(i);
            const dk = true;
            const x0 = s.b[i];
            const isDest = targets.has(i);
            return (
              <g key={i} onClick={dk ? () => tap(i) : undefined} style={{ cursor: dk ? 'pointer' : 'default' }}>
                <rect x={x} y={y} width={sq} height={sq} fill={(Math.floor(i / N) + (i % N)) % 2 ? 'var(--turk-dark)' : 'var(--turk-light)'} stroke="var(--turk-line)" strokeWidth={1} />
                {dk && lastSet.has(i) && <rect x={x} y={y} width={sq} height={sq} fill="var(--accent)" opacity={0.22} />}
                {x0 > 0 && <Piece x={x + sq / 2} y={y + sq / 2 - 1} r={sq * 0.4} side={sideOf(x0)} king={isKing(x0)} />}
                {active === i && <circle cx={x + sq / 2} cy={y + sq / 2 - 1} r={sq * 0.44} fill="none" stroke="var(--accent)" strokeWidth={3} />}
                {active === null && movable.has(i) && <circle cx={x + sq / 2} cy={y + sq / 2 - 1} r={sq * 0.44} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} />}
                {isDest && <circle cx={x + sq / 2} cy={y + sq / 2} r={sq * 0.16} fill="var(--accent)" opacity={0.85} />}
              </g>
            );
          })}
          {taken.map((i) => { const { x, y } = pos(i); return <Ghost key={`g${i}`} x={x + sq / 2} y={y + sq / 2 - 1} r={sq * 0.4}><Piece x={x + sq / 2} y={y + sq / 2 - 1} r={sq * 0.4} side={sideOf(prev!.b[i])} king={isKing(prev!.b[i])} /></Ghost>; })}
          {sofar && <polyline points={sofar.map((i) => { const { x, y } = pos(i); return `${x + sq / 2},${y + sq / 2}`; }).join(' ')} fill="none" stroke="var(--accent)" strokeWidth={3} strokeOpacity={0.6} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />}
        </svg>
      </div>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>
        {pick ? 'More than one way ends there: tap the squares it lands on, in order.' : legal.length ? (mustTake ? `You must take, and take the most you can: ${legal[0].caps.length} ${legal[0].caps.length === 1 ? 'piece' : 'pieces'}.` : active === null ? 'Tap a piece to move.' : 'Now tap where it goes.') : ''}
      </div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={9.5} r={8} side={side} king={false} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Take all your opponent’s pieces, or leave them with no move."
      rules={[
        { text: "Sixteen pieces each, on every square of the board. Pieces step one square forward or sideways, never diagonally or back." },
        { show: <div className="ht-icon"><svg width="44" height="22" viewBox="0 0 44 22" aria-hidden="true"><Piece x={8} y={11} r={6} side={0} king={false} /><Piece x={22} y={11} r={6} side={1} king={false} /><path d="M10 4H36" stroke="var(--turk-ink)" strokeWidth="1.6" strokeDasharray="2 2" /></svg></div>, text: "Jump an enemy piece straight ahead or to the side to take it. It's lifted at once. Taking is compulsory, and you must take the most pieces you can." },
        { show: <div className="ht-icon"><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><Piece x={14} y={14} r={11} side={0} king /></svg></div>, text: "Reach the far row to become a king. Kings fly along rows and columns, and take from a distance. A piece that reaches the far row in the middle of a capture finishes it as an ordinary piece, then is crowned." },
      ]}
      controls={[["move", "Tap a piece, then a highlighted square"], ["tap", "For a multiple capture, tap where it ends"]]}
      notes={["A capturing piece can't turn straight back on itself between jumps. A lone king beats a lone piece. Thirty moves each with nothing taken and no man stepping forward is a draw."]}
    />
  );
}

function About() {
  return (
    <>
      <p>Dama is played across Turkey, Greece, the Middle East and North Africa, in cafés and parks. Nobody knows how old it is; it was described by European travellers in the 1700s.</p>
      <p>With every square in use and pieces moving straight, the board feels crowded and captures come in long chains. Kings are very strong, so the race to crown matters.</p>
    </>
  );
}

function Art() {
  const sq = 40, ox = 23, oy = -14;
  const pieces: [number, number, number, boolean][] = [[1, 1, 1, false], [2, 1, 1, false], [4, 1, 1, false], [5, 1, 1, false], [3, 2, 1, false], [6, 2, 1, false], [0, 3, 0, false], [2, 4, 0, false], [3, 4, 0, false], [5, 4, 0, true], [1, 5, 0, false], [6, 5, 0, false], [7, 5, 0, false]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--turk-sky)" />
      {Array.from({ length: 56 }, (_, k) => {
        const r = Math.floor(k / 8), c = k % 8;
        return <rect key={k} x={ox + c * sq} y={oy + r * sq} width={sq} height={sq} fill={(r + c) % 2 ? 'var(--turk-dark)' : 'var(--turk-light)'} stroke="var(--turk-line)" />;
      })}
      {pieces.map(([c, r, side, king], k) => <Piece key={k} x={ox + (c + 0.5) * sq} y={oy + (r + 0.5) * sq} r={15} side={side} king={king} />)}
    </svg>
  );
}

export const turkish: GameDef<DraughtsState, DraughtsMove> = {
  id: 'turkish',
  name: 'Turkish draughts',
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
  sides: ['White', 'Black'],
  status: (s, you) => {
    const n = (side: Side) => {
      const men = s.b.filter((x) => sideOf(x) === side && !isKing(x)).length, kings = s.b.filter((x) => sideOf(x) === side && isKing(x)).length;
      return `${men} ${men === 1 ? 'piece' : 'pieces'}${kings ? ` · ${kings} ${kings === 1 ? 'king' : 'kings'}` : ''}`;
    };
    return { you: n(you), them: n((1 - you) as Side) };
  },
  theme: { accent: 'var(--turk)', tint: 'var(--turk-tint)', ink: 'var(--turk-ink)', sky: 'var(--turk-sky)', fade: 'var(--turk-fade)' },
  kicker: 'Turkey · traditional',
  intro: 'Draughts played straight: every square in use, and pieces that move forward and sideways.',
  firstSide: 0,
};
