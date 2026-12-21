import type { GameBoardProps, GameDef, Side } from '../kit';
import { count, evaluate, initial, moves, order, outcome, play, ReversiMove, ReversiState } from './rules';
import { useBig } from '../../app/layout';
import { HowTo, Scene } from '../../app/HowTo';
import { Prompt, who } from '../marks';

const Disc = ({ x, y, r, side }: { x: number; y: number; r: number; side: number }) => (
  <g>
    <circle cx={x} cy={y + r * 0.1} r={r} fill="rgba(0,0,0,.25)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--reversi-dark)' : 'var(--reversi-light)'} stroke={side === 0 ? 'var(--reversi-dark-edge)' : 'var(--reversi-light-edge)'} strokeWidth={1} />
    <circle cx={x - r * 0.3} cy={y - r * 0.32} r={r * 0.28} fill="#fff" opacity={side === 0 ? 0.12 : 0.5} />
  </g>
);

function Board({ s, moves: legal, onMove, last, prev, prevMove, you, width }: GameBoardProps<ReversiState, ReversiMove>) {
  const W = Math.min(width, 440 * useBig());
  const pad = 8, sq = (W - pad * 2) / 8;
  const can = new Set(legal);
  const passOnly = legal.length === 1 && legal[0] === -1;
  // Discs the last move turned over, from the position it was played in: marked lightly until the next move.
  const placed = prevMove !== null && prevMove >= 0 ? prevMove : -1;
  const flipped = new Set<number>();
  if (prev && placed >= 0) for (let i = 0; i < 64; i++) if (i !== placed && prev.b[i] >= 0 && prev.b[i] !== s.b[i]) flipped.add(i);
  const passed = prev && prevMove === -1 ? prev.turn : null;
  let hint = '';
  if (legal.length) hint = (passed !== null && passed !== you ? 'They had no move and passed. ' : '') + 'Tap a dotted square. It must flip at least one disc.';
  else if (passed !== null) hint = `${who(passed, you)} had no move and passed.`;
  else if (prev && placed >= 0 && flipped.size) hint = `${who(prev.turn, you)} flipped ${flipped.size === 1 ? 'one disc' : `${flipped.size} discs`}.`;
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <div style={{ width: W, borderRadius: 18, background: 'var(--reversi-frame)', boxShadow: 'var(--lift)' }}>
        <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Reversi board">
          <rect x={pad} y={pad} width={sq * 8} height={sq * 8} rx={6} fill="var(--reversi-felt)" />
          {Array.from({ length: 9 }, (_, k) => (
            <g key={k} stroke="var(--reversi-line)" strokeWidth={1}>
              <line x1={pad + k * sq} y1={pad} x2={pad + k * sq} y2={pad + 8 * sq} />
              <line x1={pad} y1={pad + k * sq} x2={pad + 8 * sq} y2={pad + k * sq} />
            </g>
          ))}
          {[[2, 2], [2, 6], [6, 2], [6, 6]].map(([r, c]) => <circle key={`${r}${c}`} cx={pad + c * sq} cy={pad + r * sq} r={2.6} fill="var(--reversi-line)" />)}
          {Array.from({ length: 64 }, (_, i) => {
            const x = pad + ((i & 7) + 0.5) * sq, y = pad + ((i >> 3) + 0.5) * sq;
            const v = s.b[i];
            const legalHere = can.has(i);
            return (
              <g key={i} onClick={legalHere ? () => onMove(i) : undefined} style={{ cursor: legalHere ? 'pointer' : 'default' }}>
                <rect x={x - sq / 2} y={y - sq / 2} width={sq} height={sq} fill="transparent" />
                {placed === i && <rect x={x - sq / 2 + 1} y={y - sq / 2 + 1} width={sq - 2} height={sq - 2} fill="#fff" opacity={0.1} pointerEvents="none" />}
                {v >= 0 && <g key={`${i}-${v}`} style={{ animation: last === i ? 'pop 0.22s ease-out' : flipped.has(i) && last === placed ? 'pop 0.26s ease-out 0.12s both' : 'none', transformOrigin: `${x}px ${y}px` }}><Disc x={x} y={y} r={sq * 0.4} side={v} /></g>}
                {legalHere && <circle cx={x} cy={y} r={sq * 0.12} fill={you === 0 ? 'var(--reversi-dark)' : 'var(--reversi-light)'} opacity={0.45} />}
                {placed === i && v >= 0 && <circle cx={x} cy={y} r={sq * 0.1} fill={v === 0 ? 'var(--reversi-light)' : 'var(--reversi-dark)'} opacity={0.8} pointerEvents="none" />}
                {flipped.has(i) && v >= 0 && <circle cx={x} cy={y} r={sq * 0.09} fill="none" stroke={v === 0 ? 'var(--reversi-light)' : 'var(--reversi-dark)'} strokeWidth={1.4} opacity={0.5} pointerEvents="none" />}
              </g>
            );
          })}
        </svg>
      </div>
      {passOnly ? (
        <div style={{ minHeight: 20, textAlign: 'center' }}>
          <button className="pill-btn" onClick={() => onMove(-1)} style={{ padding: '8px 18px', borderRadius: 999, border: 0, background: 'var(--accent)', color: '#fff', fontWeight: 600, fontSize: 15 }}>No move: pass</button>
        </div>
      ) : <Prompt>{hint}</Prompt>}
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Disc x={10} y={9.5} r={8} side={side} /></svg>
);

function Rules() {
  const draw = (ch: string, s: number) => <Disc x={s / 2} y={s / 2} r={s * 0.36} side={ch === 'd' ? 0 : 1} />;
  const fill = () => 'var(--reversi-felt)';
  return (
    <HowTo
      puzzle={false}
      goal="Finish with more discs of your colour on the board."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={44} step={1300} frames={['dll.', 'dlld', 'dddd']} />, text: 'Place a disc so it traps a straight line of the other colour between it and one of yours. Every trapped disc flips.' },
        { show: <Scene draw={draw} fill={fill} cell={42} step={1300} frames={['d.d/.ll/dl.', 'd.d/.ll/dld', 'd.d/.dd/ddd']} />, text: 'Lines run across, up and down, or diagonally, and one move can flip several at once.' },
        { text: 'If you can’t flip anything, you pass. When neither side can move, the game ends and the side with more discs wins; equal discs is a draw.' },
      ]}
      controls={[['tap', 'Tap a dotted square to place a disc']]}
      notes={['Corners can never be flipped. The squares touching an empty corner are risky: taking them often hands the corner over.', 'Fewer discs in the middle game is usually fine; more choice of moves matters more.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Reversi was invented in London in the 1880s; two Englishmen, Lewis Waterman and John W. Mollett, both claimed it. It was a popular parlour game for decades.</p>
      <p>A version with a fixed starting position and an 8×8 green board was relaunched in Japan in the 1970s and became one of the world’s most played board games, with world championships ever since. In 2023 a computer study of the 8×8 game concluded that perfect play is a draw.</p>
    </>
  );
}

function Art() {
  const sq = 40, ox = 23, oy = -8;
  const layout = '..........01....110.....0110......1010..........'.split('');
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--reversi-sky)" />
      <rect x={ox} y={oy} width={sq * 8} height={sq * 6} rx="10" fill="var(--reversi-felt)" />
      {Array.from({ length: 9 }, (_, k) => <line key={`v${k}`} x1={ox + k * sq} y1={oy} x2={ox + k * sq} y2={oy + 6 * sq} stroke="var(--reversi-line)" />)}
      {Array.from({ length: 7 }, (_, k) => <line key={`h${k}`} x1={ox} y1={oy + k * sq} x2={ox + 8 * sq} y2={oy + k * sq} stroke="var(--reversi-line)" />)}
      {layout.map((ch, i) => (ch === '.' ? null : <Disc key={i} x={ox + ((i % 8) + 0.5) * sq} y={oy + (Math.floor(i / 8) + 0.5) * sq} r={15} side={+ch} />))}
    </svg>
  );
}

export const reversi: GameDef<ReversiState, ReversiMove> = {
  id: 'reversi',
  name: 'Reversi',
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
  sides: ['Dark', 'Light'],
  status: (s, you) => ({ you: `${count(s.b, you)} discs`, them: `${count(s.b, 1 - you)} discs` }),
  theme: { accent: 'var(--reversi)', tint: 'var(--reversi-tint)', ink: 'var(--reversi-ink)', sky: 'var(--reversi-sky)', fade: 'var(--reversi-fade)' },
  kicker: 'London · 1880s',
  intro: 'Trap their discs between yours and flip them. The lead swings back and forth until the very last move.',
  firstSide: 0,
};

