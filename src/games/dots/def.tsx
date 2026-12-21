import type { GameBoardProps, GameDef, Side } from '../kit';
import { C, candidates, DotsState, E, EDGE_BOXES, evaluate, HE, initial, moves, outcome, play, R } from './rules';
import { useBig } from '../../app/layout';
import { HowTo, Scene } from '../../app/HowTo';

const INK = ['var(--dots-a)', 'var(--dots-b)'];
const TINT = ['var(--dots-a-tint)', 'var(--dots-b-tint)'];

function geometry(width: number, big = 1) {
  const W = Math.min(width, 440 * big);
  const g = (W - 40) / C;
  const o = 20;
  const H = o * 2 + g * R;
  const ends = (i: number): [number, number, number, number] => {
    if (i < HE) { const r = Math.floor(i / C), c = i % C; return [o + c * g, o + r * g, o + (c + 1) * g, o + r * g]; }
    const k = i - HE, r = Math.floor(k / (C + 1)), c = k % (C + 1);
    return [o + c * g, o + r * g, o + c * g, o + (r + 1) * g];
  };
  return { W, H, g, o, ends };
}

function Board({ s, moves: legal, onMove, last, you, width }: GameBoardProps<DotsState, number>) {
  const { W, H, g, o, ends } = geometry(width, useBig());
  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!legal.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * W) / rect.width, y = ((e.clientY - rect.top) * H) / rect.height;
    // The nearest undrawn line, measured to the line itself. A tap that sits about as close
    // to two lines (the middle of a box, or right on a dot) is ignored rather than guessed.
    let best = -1, bd = Infinity, second = Infinity;
    for (let i = 0; i < E; i++) {
      if (s.e[i]) continue;
      const [x1, y1, x2, y2] = ends(i);
      const t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2)));
      const d = Math.hypot(x1 + t * (x2 - x1) - x, y1 + t * (y2 - y1) - y);
      if (d < bd) { second = bd; bd = d; best = i; } else if (d < second) second = d;
    }
    if (best >= 0 && bd < g * 0.4 && second - bd > g * 0.1 && legal.includes(best)) onMove(best);
  };
  // The latest turn's lines: all of them stand out, so a run of boxes taken is easy to follow.
  const run = new Set(s.run ?? (last !== null ? [last] : []));
  const runBy = s.run?.length ? s.e[s.run[0]] - 1 : -1;
  const took = runBy >= 0 ? new Set([...run].flatMap((i) => EDGE_BOXES[i]).filter((k) => s.box[k] === runBy + 1)).size : 0;
  const note = !legal.length ? '' : runBy === you && took ? 'A box! Draw another line.' : runBy === 1 - you && took ? `They took ${took} ${took === 1 ? 'box' : 'boxes'}. Your turn.` : 'Tap between two dots to draw a line.';
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
    <div style={{ width: W, borderRadius: 24, background: 'var(--dots-paper)', boxShadow: 'var(--lift), inset 0 0 0 1px rgba(0,0,0,.05)' }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerUp={tap} role="group" aria-label="Dots and boxes board" style={{ touchAction: 'manipulation' }}>
        {s.box.map((b, k) => {
          if (!b) return null;
          const r = Math.floor(k / C), c = k % C;
          return (
            <g key={`b${k}`} className="dots-claim">
              <rect x={o + c * g + 3} y={o + r * g + 3} width={g - 6} height={g - 6} rx={6} fill={TINT[b - 1]} />
              <circle cx={o + (c + 0.5) * g} cy={o + (r + 0.5) * g} r={g * 0.13} fill={INK[b - 1]} opacity={0.85} />
            </g>
          );
        })}
        {Array.from({ length: E }, (_, i) => {
          const [x1, y1, x2, y2] = ends(i);
          const who = s.e[i];
          if (!who) return legal.length ? <path key={i} d={`M${x1} ${y1}L${x2} ${y2}`} stroke="var(--dots-hint)" strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" /> : null;
          return (
            <g key={i}>
              {run.has(i) && <path d={`M${x1} ${y1}L${x2} ${y2}`} stroke={INK[who - 1]} strokeOpacity={0.2} strokeWidth={12} strokeLinecap="round" />}
              <path d={`M${x1} ${y1}L${x2} ${y2}`} stroke={INK[who - 1]} strokeWidth={run.has(i) ? 5.5 : 4.5} strokeLinecap="round" pathLength={100} className={i === last ? 'dots-line' : undefined} />
            </g>
          );
        })}
        {Array.from({ length: (R + 1) * (C + 1) }, (_, k) => <circle key={`d${k}`} cx={o + (k % (C + 1)) * g} cy={o + Math.floor(k / (C + 1)) * g} r={4.2} fill="var(--dots-dot)" />)}
      </svg>
    </div>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>{note}</div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
    <rect x="2" y="2" width="16" height="16" rx="4" fill={TINT[side]} />
    <path d="M3 3h14" stroke={INK[side]} strokeWidth="3" strokeLinecap="round" />
    <circle cx="10" cy="11" r="3" fill={INK[side]} />
  </svg>
);

function Rules() {
  // Lines by frame: [row, col, horizontal?] on a 2 × 2 box grid; "B" boxes belong to the second player.
  const L: [number, number, boolean, number][] = [[0, 0, true, 0], [1, 0, true, 1], [0, 0, false, 0], [0, 1, false, 1], [0, 1, true, 1], [1, 1, true, 0], [0, 2, false, 1]];
  const fill = (ch: string) => (ch === 'B' ? 'var(--dots-b-tint)' : undefined);
  const over = (k: number, s: number) => (
    <g>
      {L.slice(0, k + 1).map(([r, c, h, p], j) => <line key={j} className={j === k ? 'ht-pop' : undefined} x1={c * s} y1={r * s} x2={h ? (c + 1) * s : c * s} y2={h ? r * s : (r + 1) * s} stroke={p ? 'var(--dots-b)' : 'var(--dots-a)'} strokeWidth={3.4} strokeLinecap="round" />)}
      {Array.from({ length: 9 }, (_, i) => <circle key={i} cx={(i % 3) * s} cy={Math.floor(i / 3) * s} r={3.2} fill="var(--dots-dot)" />)}
    </g>
  );
  return (
    <HowTo
      puzzle={false}
      goal="Complete more of the 25 boxes than your opponent."
      rules={[
        { show: <Scene bare fill={fill} cell={50} step={1100} frames={['../..', '../..', '../..', 'B./..', 'B./..', 'B./..', 'BB/..']} over={over} />, text: 'Take turns drawing a line between two neighbouring dots. Draw the fourth side of a box and it’s yours, and you draw again straight away.' },
        { text: 'When every line is drawn, whoever has more of the 25 boxes wins.' },
      ]}
      controls={[['line', 'Tap between two dots to draw that line']]}
    />
  );
}

function About() {
  return (
    <>
      <p>Dots and boxes was first described in 1889 by the French mathematician Édouard Lucas, and it has been drawn on squared paper in school margins ever since.</p>
      <p>The beginner’s rule is never to draw a box’s third side. The expert’s secret is the endgame: sometimes it pays to hand over two boxes on purpose so your opponent must open the next long chain for you.</p>
    </>
  );
}

function Art() {
  const g = 52, o = 28;
  const lines: [number, number, number, number, number][] = [
    [0, 0, 1, 0, 0], [1, 0, 2, 0, 1], [0, 0, 0, 1, 0], [1, 0, 1, 1, 1], [0, 1, 1, 1, 0], [2, 0, 3, 0, 0], [3, 0, 3, 1, 1], [2, 1, 3, 1, 1], [2, 0, 2, 1, 0],
    [4, 1, 5, 1, 0], [5, 1, 5, 2, 1], [1, 2, 2, 2, 0], [3, 2, 3, 3, 1], [5, 2, 6, 2, 0], [0, 3, 1, 3, 1], [4, 3, 4, 4, 0], [2, 3, 3, 3, 1], [6, 1, 6, 2, 0],
  ];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--dots-sky)" />
      <rect x={o + 3} y={o + 3} width={g - 6} height={g - 6} rx="6" fill={TINT[0]} />
      <rect x={o + 2 * g + 3} y={o + 3} width={g - 6} height={g - 6} rx="6" fill={TINT[1]} />
      {lines.map(([c1, r1, c2, r2, s], k) => <path key={k} d={`M${o + c1 * g} ${o + r1 * g}L${o + c2 * g} ${o + r2 * g}`} stroke={INK[s]} strokeWidth="5" strokeLinecap="round" />)}
      {Array.from({ length: 7 * 5 }, (_, k) => <circle key={k} cx={o + (k % 7) * g} cy={o + Math.floor(k / 7) * g} r="5" fill="var(--dots-dot)" />)}
    </svg>
  );
}

const boxes = (n: number) => (n === 1 ? "1 box" : `${n} boxes`);

export const dots: GameDef<DotsState, number> = {
  id: 'dots',
  name: 'Dots and Boxes',
  initial,
  turn: (s) => s.turn,
  moves,
  play,
  outcome,
  evaluate,
  candidates,
  same: (a, b) => a === b,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['Coral', 'Teal'],
  status: (s, you) => ({ you: boxes(s.score[you]), them: boxes(s.score[1 - you]) }),
  theme: { accent: 'var(--dots)', tint: 'var(--dots-tint)', ink: 'var(--dots-ink)', sky: 'var(--dots-sky)', fade: 'var(--dots-fade)' },
  kicker: 'France · 1889',
  intro: 'Draw lines between dots. Close a box to claim it and go again. Most boxes wins, and the endgame is subtler than it looks.',
  firstSide: 0,
};
