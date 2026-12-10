import type { GameBoardProps, GameDef, Side } from '../kit';
import { CASTLES, cell, chance, destination, evaluate, G, grace, HOME, initial, moves, order, outcome, PachisiMove, PachisiState, PIECES, play, ROUTE, same, turn, victims } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';

export const Pawn = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.35} rx={r * 0.95} ry={r * 0.55} fill="rgba(0,0,0,.28)" />
    <path d={`M${x - r * 0.8} ${y + r * 0.45}Q${x} ${y + r * 0.8} ${x + r * 0.8} ${y + r * 0.45}L${x + r * 0.42} ${y - r * 0.2}A${r * 0.5} ${r * 0.5} 0 1 0 ${x - r * 0.42} ${y - r * 0.2}Z`}
      fill={side === 0 ? 'var(--pachisi-p0)' : 'var(--pachisi-p1)'} stroke={side === 0 ? 'var(--pachisi-p0-edge)' : 'var(--pachisi-p1-edge)'} strokeWidth={1} />
    <circle cx={x - r * 0.18} cy={y - r * 0.55} r={r * 0.16} fill="rgba(255,255,255,.4)" />
  </g>
);

function Cowries({ roll, seed, size = 18 }: { roll: number | null; seed: number; size?: number }) {
  const up = roll === null ? 0 : roll === 25 ? 0 : roll === 10 ? 1 : roll;
  const order = [0, 1, 2, 3, 4, 5].sort((a, b) => ((a * 5 + seed * 7) % 11) - ((b * 5 + seed * 7) % 11));
  const mouth = new Set(order.slice(0, up));
  return (
    <div style={{ display: 'flex', gap: 4 }} aria-hidden="true">
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <svg key={`${k}-${seed}`} width={size * 0.75} height={size} viewBox="0 0 15 20" className={roll !== null ? 'ur-die' : undefined} style={{ animationDelay: `${k * 40}ms` }}>
          <ellipse cx="7.5" cy="10" rx="6.5" ry="9" fill="var(--pachisi-shell)" stroke="var(--pachisi-shell-edge)" strokeWidth="1" />
          {mouth.has(k) ? <path d="M7.5 3V17" stroke="var(--pachisi-shell-edge)" strokeWidth="2.2" strokeLinecap="round" /> : <ellipse cx="6" cy="7" rx="2" ry="1.4" fill="rgba(255,255,255,.55)" />}
        </svg>
      ))}
    </div>
  );
}

const inCross = (r: number, c: number) => (r >= 8 && r <= 10) || (c >= 8 && c <= 10);
const inCentre = (r: number, c: number) => r >= 8 && r <= 10 && c >= 8 && c <= 10;

function Board({ s, moves: legal, onMove, width, you, roll }: GameBoardProps<PachisiState, PachisiMove>) {
  const W = Math.min(width, 460 * useBig());
  const pad = 6, q = (W - pad * 2) / G;
  // You always sit at the bottom.
  const flip = you === 1;
  const xy = (sq: number) => {
    let r = Math.floor(sq / G), c = sq % G;
    if (flip) { r = G - 1 - r; c = G - 1 - c; }
    return { x: pad + (c + 0.5) * q, y: pad + (r + 0.5) * q };
  };
  const steps = legal.filter((m): m is { piece: number; enter?: true } => 'piece' in m);
  const pass = legal.find((m) => 'pass' in m);
  const squares: React.ReactElement[] = [];
  for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) {
    if (!inCross(r, c) || inCentre(r, c)) continue;
    const sq = cell(r, c), { x, y } = xy(sq);
    const arm = r < 8 ? 1 : r > 10 ? 0 : 2;
    const middle = (arm !== 2 && c === 9) || (arm === 2 && r === 9);
    squares.push(<rect key={sq} x={x - q / 2 + 0.6} y={y - q / 2 + 0.6} width={q - 1.2} height={q - 1.2} rx={q * 0.14}
      fill={middle && (r > 10 && r < 18) ? 'var(--pachisi-lane0)' : middle && (r < 8 && r > 0) ? 'var(--pachisi-lane1)' : 'var(--pachisi-sq)'} />);
    if (CASTLES.has(sq)) squares.push(<path key={`x${sq}`} d={`M${x - q * 0.3} ${y - q * 0.3}L${x + q * 0.3} ${y + q * 0.3}M${x + q * 0.3} ${y - q * 0.3}L${x - q * 0.3} ${y + q * 0.3}`} stroke="var(--pachisi-castle)" strokeWidth={1.6} strokeLinecap="round" />);
  }
  const centre = xy(cell(9, 9));
  // Pieces: grouped by square so stacks show a count.
  const groups = new Map<string, { side: Side; pos: number; pieces: number[] }>();
  for (const side of [0, 1] as Side[]) s.p[side].forEach((pos, k) => {
    const key = `${side}:${pos}`;
    const g = groups.get(key) ?? { side, pos, pieces: [] };
    g.pieces.push(k);
    groups.set(key, g);
  });
  const pieces: React.ReactElement[] = [];
  const r = q * 0.46;
  for (const g of groups.values()) {
    let x: number, y: number;
    if (g.pos === -1 || g.pos === HOME) {
      // Each side's pieces sit in its own half of the centre: waiting on one side, finished on the other.
      const mine = (g.side === 0) !== flip;
      const dy = (mine ? 1 : -1) * q * 0.85;
      x = centre.x + (g.pos === -1 ? -q * 0.7 : q * 0.7) * (mine ? 1 : -1); y = centre.y + dy;
    } else ({ x, y } = xy(ROUTE[g.side][g.pos]));
    const move = steps.find((m) => g.side === s.side && m.piece === g.pieces[0]);
    pieces.push(
      <g key={`${g.side}:${g.pos}`} onClick={() => move && onMove(move)} style={{ cursor: move ? 'pointer' : 'default' }}>
        {move && <rect x={x - q} y={y - q} width={q * 2} height={q * 2} fill="transparent" />}
        <Pawn x={x} y={y} r={r} side={g.side} />
        {g.pieces.length > 1 && <g pointerEvents="none"><circle cx={x + r * 0.8} cy={y - r * 0.8} r={q * 0.3} fill="var(--card)" /><text x={x + r * 0.8} y={y - r * 0.8 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={q * 0.42} fontWeight={700} fill="var(--ink)">{g.pieces.length}</text></g>}
        {move && <circle cx={x} cy={y} r={q * 0.62} fill="none" stroke="var(--accent)" strokeWidth={2} />}
      </g>,
    );
  }
  const targets = steps.map((m) => {
    const to = destination(s, m);
    const p = to === HOME ? centre : xy(ROUTE[s.side][to]);
    return <circle key={`t${m.piece}`} cx={p.x} cy={p.y} r={q * 0.2} fill={victims(s, m).length ? 'var(--error)' : 'var(--accent)'} opacity={0.8} pointerEvents="none" />;
  });
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Pachisi board" style={{ borderRadius: 18, boxShadow: 'var(--lift)', background: 'var(--pachisi-cloth)' }}>
        {squares}
        <rect x={centre.x - q * 1.5 + 0.6} y={centre.y - q * 1.5 + 0.6} width={q * 3 - 1.2} height={q * 3 - 1.2} rx={q * 0.4} fill="var(--pachisi-home)" />
        {targets}
        {pieces}
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 44 }}>
        <Cowries roll={s.roll} seed={s.n} />
        {roll ? <button className="big-btn ur-roll" onClick={roll} style={{ background: 'var(--accent)', color: '#fff', height: 44, padding: '0 22px', flex: 'none' }}>Throw</button>
          : s.roll !== null ? <span className="num" style={{ fontSize: 22, fontWeight: 650 }}>{s.roll}{grace(s.roll) ? ' ✦' : ''}</span> : null}
        {pass && <button className="big-btn" onClick={() => onMove(pass)} style={{ background: 'var(--sunk)', height: 44, padding: '0 18px', flex: 'none' }}>No move · pass</button>}
      </div>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>
        {roll ? 'Throw the six cowries.' : steps.some((m) => m.enter) ? 'A grace: bring in a new piece from the centre, or move one.' : steps.length ? 'Tap a piece to move it.' : ''}
      </div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Pawn x={10} y={10} r={8} side={side} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Be the first to bring all four of your pieces round the cross and home."
      rules={[
        { text: "Four pieces each, starting in the centre. Each piece runs down the middle of your arm, once round the outside of the whole cross anticlockwise, and back up the middle into home. Getting home needs the exact count." },
        { show: <div className="ht-icon"><Cowries roll={3} seed={2} size={12} /></div>, text: "Throw six cowries and count the open mouths: 2 to 5 move that many, 6 moves 6, one alone moves 10, and none moves 25." },
        { show: <div className="ht-icon"><Cowries roll={6} seed={5} size={12} /></div>, text: "A 6, 10 or 25 is a grace: you may bring a new piece in instead of moving, and you throw again." },
        { show: <div className="ht-icon"><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="1" y="1" width="24" height="24" rx="4" fill="var(--pachisi-sq)" /><path d="M6 6L20 20M20 6L6 20" stroke="var(--pachisi-castle)" strokeWidth="2.2" strokeLinecap="round" /></svg></div>, text: "Land on enemy pieces on the outside track to send them back to the centre, and throw again. Squares with a cross are castles, where nobody can be taken." },
        { text: "The first to bring all four pieces home wins." },
      ]}
      controls={[["roll", "Tap Throw"], ["tap", "Tap a ringed piece. A dot shows where it lands; red captures."]]}
    />
  );
}

function About() {
  return (
    <>
      <p>Pachisi has been played in India for centuries; the Mughal emperor Akbar is said to have played it on a giant courtyard board at Fatehpur Sikri, with people as the pieces. Its name comes from the Hindi for twenty-five, the biggest throw.</p>
      <p>It is usually four players in two teams. In this two-player game each of you plays one colour on opposite arms. Ludo, and many other race games, are simplified descendants of it.</p>
    </>
  );
}

function Art() {
  const q = 19, ox = 3, oy = -64;
  const sqs: React.ReactElement[] = [];
  for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) {
    if (!inCross(r, c) || inCentre(r, c)) continue;
    const x = ox + c * q, y = oy + r * q;
    sqs.push(<rect key={`${r}-${c}`} x={x + 0.6} y={y + 0.6} width={q - 1.2} height={q - 1.2} rx={3} fill="var(--pachisi-sq)" />);
    if (CASTLES.has(cell(r, c))) sqs.push(<path key={`x${r}-${c}`} d={`M${x + 5} ${y + 5}L${x + q - 5} ${y + q - 5}M${x + q - 5} ${y + 5}L${x + 5} ${y + q - 5}`} stroke="var(--pachisi-castle)" strokeWidth={1.4} />);
  }
  const at = (r: number, c: number) => ({ x: ox + (c + 0.5) * q, y: oy + (r + 0.5) * q });
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--pachisi-sky)" />
      <rect x={ox + 8 * q - 6} y={oy - 6} width={3 * q + 12} height={G * q + 12} rx="10" fill="var(--pachisi-cloth)" />
      <rect x={ox - 6} y={oy + 8 * q - 6} width={G * q + 12} height={3 * q + 12} rx="10" fill="var(--pachisi-cloth)" />
      {sqs}
      <rect x={ox + 8 * q} y={oy + 8 * q} width={3 * q} height={3 * q} rx={8} fill="var(--pachisi-home)" />
      <Pawn {...at(10, 4)} r={8} side={0} />
      <Pawn {...at(8, 14)} r={8} side={1} />
      <Pawn {...at(5, 10)} r={8} side={0} />
      <Pawn {...at(10, 12)} r={8} side={1} />
      <Pawn {...at(13, 9)} r={8} side={0} />
    </svg>
  );
}

export const pachisi: GameDef<PachisiState, PachisiMove> = {
  id: 'pachisi',
  name: 'Pachisi',
  initial,
  turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  chance,
  same,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['Yellow', 'Green'],
  status: (s, you) => {
    const f = (side: Side) => {
      const home = s.p[side].filter((x) => x === HOME).length, out = s.p[side].filter((x) => x >= 0 && x < HOME).length;
      return `${out} out · ${home} of ${PIECES} home`;
    };
    return { you: f(you), them: f((1 - you) as Side) };
  },
  theme: { accent: 'var(--pachisi)', tint: 'var(--pachisi-tint)', ink: 'var(--pachisi-ink)', sky: 'var(--pachisi-sky)', fade: 'var(--pachisi-fade)' },
  kicker: 'India · 1500s',
  intro: 'Race your four pieces round the cross and home, with cowrie shells for dice. Big throws, captures, and castles to hide in.',
  firstSide: 0,
};
