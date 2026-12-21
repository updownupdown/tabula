import type { GameBoardProps, GameDef, Side } from '../kit';
import { IntMove as DraughtsMove, IntState as DraughtsState, evaluate, initial, isKing, moves, N, order, outcome, play, sideOf } from './rules';
import { useBig } from '../../app/layout';
import { useRoute } from '../route';
import { Ghost } from '../marks';
import { HowTo } from '../../app/HowTo';

const Piece = ({ x, y, r, side, king }: { x: number; y: number; r: number; side: number; king: boolean }) => {
  const fill = side === 0 ? 'var(--intdr-p0)' : 'var(--intdr-p1)';
  const edge = side === 0 ? 'var(--intdr-p0-edge)' : 'var(--intdr-p1-edge)';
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
  const W = Math.min(width, 460 * useBig());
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
      <div style={{ width: W, borderRadius: 18, background: 'var(--intdr-frame, #5b3a24)', boxShadow: 'var(--lift)' }}>
        <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="International draughts board">
          {Array.from({ length: N * N }, (_, i) => {
            const { x, y } = pos(i);
            const dk = (Math.floor(i / N) + (i % N)) % 2 === 1;
            const x0 = s.b[i];
            const isDest = targets.has(i);
            return (
              <g key={i} onClick={dk ? () => tap(i) : undefined} style={{ cursor: dk ? 'pointer' : 'default' }}>
                <rect x={x} y={y} width={sq} height={sq} fill={dk ? 'var(--intdr-dark)' : 'var(--intdr-light)'} />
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
        { text: "Twenty pieces each on a 10×10 board. Pieces step one square diagonally forward." },
        { show: <div className="ht-icon"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><Piece x={8} y={22} r={6} side={0} king={false} /><Piece x={16} y={14} r={6} side={1} king={false} /><path d="M10 20L22 8" stroke="var(--intdr-ink)" strokeWidth="1.6" strokeDasharray="2 2" /></svg></div>, text: "Jump an enemy piece to take it, forwards or backwards. Taking is compulsory, and you must choose the capture that takes the most pieces." },
        { show: <div className="ht-icon"><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><Piece x={14} y={14} r={11} side={0} king /></svg></div>, text: "A piece that ends its move on the far row becomes a king; passing over it in the middle of a capture doesn't count. Kings fly: they move any distance along a diagonal, and take from a distance too." },
      ]}
      controls={[["move", "Tap a piece, then a highlighted square"], ["tap", "For a multiple capture, tap where it ends"]]}
      notes={["A capture is always played to the end. Pieces you jump are lifted only when your move ends, so you can't jump the same piece twice. Twenty-five moves each with only kings moving and nothing taken is a draw."]}
    />
  );
}

function About() {
  return (
    <>
      <p>The 10×10 game took shape in France in the 1700s and spread through the Netherlands, where it is still hugely popular. It is the form played in world championships, and in much of Africa and the former Soviet Union.</p>
      <p>Flying kings and the rule to take the most pieces make it a game of long combinations: sacrifice one piece to set up a capture of three.</p>
    </>
  );
}

function Art() {
  const sq = 34, ox = 13, oy = -12;
  const pieces: [number, number, number, boolean][] = [[1, 2, 1, false], [3, 2, 1, false], [5, 2, 1, false], [2, 3, 0, false], [6, 3, 1, false], [4, 5, 0, true], [7, 4, 0, false], [8, 1, 1, false], [3, 6, 0, false], [1, 4, 1, false]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--intdr-sky)" />
      {Array.from({ length: 80 }, (_, k) => {
        const r = Math.floor(k / 10), c = k % 10;
        return <rect key={k} x={ox + c * sq} y={oy + r * sq} width={sq} height={sq} fill={(r + c) % 2 ? 'var(--intdr-dark)' : 'var(--intdr-light)'} />;
      })}
      {pieces.map(([c, r, side, king], k) => <Piece key={k} x={ox + (c + 0.5) * sq} y={oy + (r + 0.5) * sq} r={13} side={side} king={king} />)}
    </svg>
  );
}

export const intDraughts: GameDef<DraughtsState, DraughtsMove> = {
  id: 'int-draughts',
  name: 'International draughts',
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
  theme: { accent: 'var(--intdr)', tint: 'var(--intdr-tint)', ink: 'var(--intdr-ink)', sky: 'var(--intdr-sky)', fade: 'var(--intdr-fade)' },
  kicker: 'France · 1700s',
  intro: 'The world’s draughts: a 10×10 board, flying kings, and you must take the most pieces you can.',
  firstSide: 0,
};
