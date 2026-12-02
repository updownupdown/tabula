import type { GameBoardProps, GameDef, Side } from '../kit';
import { count, evaluate, initial, moves, order, outcome, play, ReversiMove, ReversiState } from './rules';
import { useBig } from '../../app/layout';

const Disc = ({ x, y, r, side }: { x: number; y: number; r: number; side: number }) => (
  <g>
    <circle cx={x} cy={y + r * 0.1} r={r} fill="rgba(0,0,0,.25)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--reversi-dark)' : 'var(--reversi-light)'} stroke={side === 0 ? 'var(--reversi-dark-edge)' : 'var(--reversi-light-edge)'} strokeWidth={1} />
    <circle cx={x - r * 0.3} cy={y - r * 0.32} r={r * 0.28} fill="#fff" opacity={side === 0 ? 0.12 : 0.5} />
  </g>
);

function Board({ s, moves: legal, onMove, last, you, width }: GameBoardProps<ReversiState, ReversiMove>) {
  const W = Math.min(width, 440 * useBig());
  const pad = 8, sq = (W - pad * 2) / 8;
  const can = new Set(legal);
  const passOnly = legal.length === 1 && legal[0] === -1;
  // Discs that just turned, to animate them.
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
                {v >= 0 && <g key={`${i}-${v}`} style={{ animation: last === i ? 'pop 0.22s ease-out' : 'none', transformOrigin: `${x}px ${y}px` }}><Disc x={x} y={y} r={sq * 0.4} side={v} /></g>}
                {legalHere && <circle cx={x} cy={y} r={sq * 0.12} fill={you === 0 ? 'var(--reversi-dark)' : 'var(--reversi-light)'} opacity={0.45} />}
                {last === i && v >= 0 && <circle cx={x} cy={y} r={sq * 0.08} fill={v === 0 ? 'var(--reversi-light)' : 'var(--reversi-dark)'} opacity={0.7} />}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>
        {passOnly ? (
          <button className="pill-btn" onClick={() => onMove(-1)} style={{ padding: '8px 18px', borderRadius: 999, border: 0, background: 'var(--accent)', color: '#fff', fontWeight: 600, fontSize: 15 }}>No move: pass</button>
        ) : legal.length ? 'Tap a dotted square. It must flip at least one disc.' : ''}
      </div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Disc x={10} y={9.5} r={8} side={side} /></svg>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><svg width="34" height="14" viewBox="0 0 34 14" aria-hidden="true"><Disc x={6} y={7} r={5} side={0} /><Disc x={17} y={7} r={5} side={1} /><Disc x={28} y={7} r={5} side={0} /></svg></span>Place a disc so that it traps a straight line of the other colour between it and one of yours. Every trapped disc flips to your colour.</li>
        <li><span className="ic"><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect x="1" y="1" width="26" height="26" rx="5" fill="var(--reversi-felt)" /><Disc x={8} y={8} r={5.5} side={0} /></svg></span>Lines can run across, up and down, or diagonally, and one move can flip several lines at once. Dark moves first.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--reversi-ink)' }}>33</span>If you can’t flip anything, you pass. When neither side can move, the side with more discs wins.</li>
      </ul>
      <h3>Good to know</h3>
      <p>Corners can never be flipped. The squares touching an empty corner are dangerous: taking them often hands the corner over. Having fewer discs in the middle of the game is usually fine; having more choices of move matters more.</p>
    </div>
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

