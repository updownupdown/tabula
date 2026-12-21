import type { GameBoardProps, GameDef, Side } from '../kit';
import { COLS, dropRow, evaluate, FourMove, FourState, initial, moves, order, outcome, play, ROWS, winLine } from './rules';
import { useBig } from '../../app/layout';
import { HowTo, Scene } from '../../app/HowTo';

const Disc = ({ x, y, r, side }: { x: number; y: number; r: number; side: number }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--fourrow-a)' : 'var(--fourrow-b)'} />
    <circle cx={x} cy={y} r={r * 0.7} fill="none" stroke={side === 0 ? 'var(--fourrow-a-edge)' : 'var(--fourrow-b-edge)'} strokeWidth={r * 0.12} opacity={0.6} />
    <circle cx={x - r * 0.3} cy={y - r * 0.32} r={r * 0.22} fill="#fff" opacity={0.25} />
  </g>
);

function Board({ s, moves: legal, onMove, last, width }: GameBoardProps<FourState, FourMove>) {
  const W = Math.min(width, 440 * useBig());
  const pad = W * 0.035, cell = (W - pad * 2) / COLS;
  const H = cell * ROWS + pad * 2;
  const r = cell * 0.4;
  const win = new Set(winLine(s) ?? []);
  const lastRow = last !== null ? (() => { for (let rr = 0; rr < ROWS; rr++) if (s.b[rr * COLS + last] >= 0) return rr; return -1; })() : -1;
  const can = new Set(legal);
  // Columns where the other side would make four if they dropped there next.
  // (Not shown when you can win at once yourself: then blocking isn't the point.)
  const canWin = legal.some((c) => winLine(play(s, c)));
  const threats = legal.length && !canWin ? legal.filter((c) => winLine(play({ ...s, turn: (1 - s.turn) as Side }, c))) : [];

  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <div style={{ width: W, borderRadius: 22, background: 'var(--fourrow-frame)', boxShadow: 'var(--lift)', overflow: 'hidden' }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Four in a row grid">
          {Array.from({ length: COLS }, (_, c) => {
            const row = dropRow(s, c);
            return (
              <g key={c} onClick={() => can.has(c) && onMove(c)} style={{ cursor: can.has(c) ? 'pointer' : 'default' }} aria-label={`Column ${c + 1}`}>
                <rect x={pad + c * cell} y={0} width={cell} height={H} fill="transparent" />
                {Array.from({ length: ROWS }, (_, rr) => {
                  const i = rr * COLS + c, x = pad + (c + 0.5) * cell, y = pad + (rr + 0.5) * cell;
                  const v = s.b[i];
                  const isLast = c === last && rr === lastRow;
                  return (
                    <g key={rr}>
                      <circle cx={x} cy={y} r={r} fill="var(--fourrow-hole)" />
                      {v >= 0 && (
                        <g style={isLast ? ({ animation: 'fall 0.32s cubic-bezier(.5,0,1,1)', ['--fall' as string]: `${-(rr + 1) * cell}px` }) : undefined}>
                          <Disc x={x} y={y} r={r} side={v} />
                        </g>
                      )}
                      {isLast && !win.size && <circle cx={x} cy={y} r={r * 0.3} fill="none" stroke="#fff" strokeWidth={2} opacity={0.8} pointerEvents="none" />}
                      {win.has(i) && <circle cx={x} cy={y} r={r * 0.28} fill="#fff" opacity={0.85} />}
                    </g>
                  );
                })}
                {can.has(c) && row >= 0 && <circle cx={pad + (c + 0.5) * cell} cy={pad + (row + 0.5) * cell} r={r * 0.22} fill="var(--fourrow-hint)" />}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>{!legal.length ? '' : threats.length > 1 ? 'They threaten four in two places.' : threats.length ? 'They threaten four in a row: block it.' : 'Tap a column to drop a disc.'}</div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Disc x={10} y={10} r={8.5} side={side} /></svg>
);

function Rules() {
  const draw = (ch: string, s: number) => <Disc x={s / 2} y={s / 2} r={s * 0.38} side={ch === 'a' ? 0 : 1} />;
  const fill = () => 'var(--fourrow-tint)';
  return (
    <HowTo
      puzzle={false}
      goal="Be the first to line up four of your discs."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={36} frames={['..../..../..../....', '..../..../..../.a..', '..../..../..../.ab.', '..../..../.a../.ab.', '..../..../.ab./.ab.']} />, text: 'Take turns dropping a disc into a column. It falls to the lowest empty space.' },
        { show: <Scene draw={draw} fill={fill} cell={36} frames={['..../..../.ab./aba.', '..../..a./.ab./aba.', { g: '...a/..a./.ab./aba.', m: '...g/..g./.g../g...' }]} />, text: 'Four of yours in a line wins: across, up and down, or diagonally.' },
        { text: 'If the grid fills with no line of four, it’s a draw.' },
      ]}
      controls={[['tap', 'Tap a column to drop a disc']]}
      notes={['The middle column is part of more lines than any other.', 'Watch for two threats at once: you can only block one.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Lining up four on an upright grid became a household game in the 1970s, but the idea is older: it is a vertical cousin of noughts and crosses and of gomoku, where gravity decides where a piece can go.</p>
      <p>The standard 7×6 grid was solved by computer in 1988, independently by James Allen and Victor Allis: the side that moves first can force a win by starting in the middle. Knowing that, and doing it, are different things.</p>
    </>
  );
}

function Art() {
  const cell = 44, ox = 29, oy = 14;
  const discs: [number, number, number][] = [[3, 5, 0], [3, 4, 1], [2, 5, 1], [4, 5, 0], [4, 4, 0], [2, 4, 1], [5, 5, 1], [4, 3, 0], [3, 3, 1], [1, 5, 0], [5, 4, 0]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--fourrow-sky)" />
      <rect x={ox - 8} y={oy - 8} width={cell * 7 + 16} height={cell * 6 + 16} rx="22" fill="var(--fourrow-frame)" />
      {Array.from({ length: 42 }, (_, k) => <circle key={k} cx={ox + ((k % 7) + 0.5) * cell} cy={oy + (Math.floor(k / 7) + 0.5) * cell} r="17" fill="var(--fourrow-hole)" />)}
      {discs.map(([c, r, s], k) => <Disc key={k} x={ox + (c + 0.5) * cell} y={oy + (r + 0.5) * cell} r={17} side={s} />)}
    </svg>
  );
}

export const fourRow: GameDef<FourState, FourMove> = {
  id: 'four-in-a-row',
  name: 'Four in a Row',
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
  sides: ['Amber', 'Teal'],
  status: (s, you) => {
    const left = (side: Side) => 21 - s.b.filter((x) => x === side).length;
    return { you: `${left(you)} discs left`, them: `${left((1 - you) as Side)} discs left` };
  },
  theme: { accent: 'var(--fourrow)', tint: 'var(--fourrow-tint)', ink: 'var(--fourrow-ink)', sky: 'var(--fourrow-sky)', fade: 'var(--fourrow-fade)' },
  kicker: 'Gravity · 1970s',
  intro: 'Drop discs into the columns and line up four before they do. Easy to learn, and full of traps.',
  firstSide: 0,
};
