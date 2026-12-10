import type { GameBoardProps, GameDef, Side } from '../kit';
import { captures, chance, evaluate, initial, moves, order, outcome, PIECES, play, PulucMove, PulucState, same, SPACES, target, turn } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';

export const Warrior = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.25} rx={r} ry={r * 0.8} fill="rgba(0,0,0,.28)" />
    <ellipse cx={x} cy={y} rx={r} ry={r * 0.8} fill={side === 0 ? 'var(--puluc-p0)' : 'var(--puluc-p1)'} stroke={side === 0 ? 'var(--puluc-p0-edge)' : 'var(--puluc-p1-edge)'} strokeWidth={1.2} />
    <ellipse cx={x - r * 0.25} cy={y - r * 0.22} rx={r * 0.35} ry={r * 0.18} fill="rgba(255,255,255,.3)" />
  </g>
);

/** Four corn kernels, the marked face showing a dark stripe. */
function Kernels({ n, seed, size = 22 }: { n: number | null; seed: number; size?: number }) {
  const marked = n === null ? 0 : n === 5 ? 0 : n;
  const order = [0, 1, 2, 3].sort((a, b) => ((a * 5 + seed * 7) % 9) - ((b * 5 + seed * 7) % 9));
  const up = new Set(order.slice(0, marked));
  return (
    <div style={{ display: 'flex', gap: 6 }} aria-hidden="true">
      {[0, 1, 2, 3].map((k) => (
        <svg key={`${k}-${seed}`} width={size * 0.8} height={size} viewBox="0 0 16 22" className={n !== null ? 'ur-die' : undefined} style={{ animationDelay: `${k * 50}ms` }}>
          <path d="M8 1C13 4 14 12 12 18C11 21 5 21 4 18C2 12 3 4 8 1Z" fill="var(--puluc-kernel)" stroke="var(--puluc-kernel-edge)" strokeWidth="1" />
          {up.has(k) && <path d="M8 4V18" stroke="var(--puluc-mark)" strokeWidth="2.6" strokeLinecap="round" />}
        </svg>
      ))}
    </div>
  );
}

function Board({ s, moves: legal, onMove, width, you, roll }: GameBoardProps<PulucState, PulucMove>) {
  const W = Math.min(width, 440 * useBig());
  const pad = 6, cols = SPACES + 2, cw = (W - pad * 2) / cols, H = cw * 3.2 + pad * 2;
  // You always march left to right.
  const flip = you === 1;
  const colOf = (space: number) => (flip ? SPACES + 1 - space : space);
  const cx = (col: number) => pad + (col + 0.5) * cw, cy = pad + H / 2 - pad;
  const steps = legal.filter((m): m is { from: number } => 'from' in m);
  const pass = legal.find((m) => 'pass' in m);
  const homeCol = (side: Side) => ((side === 0) !== flip ? 0 : cols - 1);
  const r = cw * 0.36, gap = r * 0.55;
  const drawStack = (stack: Side[], x: number, key: string) => (
    <g key={key}>{stack.map((side, k) => <Warrior key={k} x={x} y={cy + (stack.length - 1) * gap / 2 - k * gap} r={r} side={side} />)}</g>
  );
  const items: React.ReactElement[] = [];
  for (let i = 1; i <= SPACES; i++) {
    const col = colOf(i), x = pad + col * cw;
    items.push(<rect key={`sp${i}`} x={x + 2} y={pad + cw * 0.5} width={cw - 4} height={cw * 2.2} rx={cw * 0.22} fill={i % 2 ? 'var(--puluc-sp)' : 'var(--puluc-sp-2)'} />);
  }
  for (const side of [0, 1] as Side[]) {
    const col = homeCol(side), x = pad + col * cw;
    items.push(<rect key={`h${side}`} x={x + 2} y={pad} width={cw - 4} height={H - pad * 2} rx={cw * 0.3} fill="var(--puluc-home)" />);
    const n = s.home[side];
    items.push(<g key={`hp${side}`}>{Array.from({ length: n }, (_, k) => <Warrior key={k} x={cx(col)} y={pad + cw * 0.5 + k * ((H - pad * 2 - cw) / Math.max(PIECES - 1, 1))} r={r * 0.85} side={side} />)}</g>);
  }
  for (let i = 1; i <= SPACES; i++) if (s.st[i].length) items.push(drawStack(s.st[i], cx(colOf(i)), `s${i}-${s.st[i].join('')}`));
  // Tap targets and hints for each movable stack.
  const hints: React.ReactElement[] = [];
  for (const m of steps) {
    const col = m.from === 0 ? homeCol(s.side) : colOf(m.from);
    const to = target(s, m.from);
    const toCol = to < 0 ? (homeCol(s.side) === 0 ? cols - 1 : 0) : colOf(to);
    hints.push(
      <g key={`m${m.from}`} onClick={() => onMove(m)} style={{ cursor: 'pointer' }}>
        <rect x={pad + col * cw} y={pad} width={cw} height={H - pad * 2} fill="transparent" />
        <circle cx={cx(col)} cy={m.from === 0 ? H - pad - cw * 0.3 : cy + cw * 1.25} r={cw * 0.12} fill="var(--accent)" />
        <path d={`M${cx(col)} ${H - pad - 4}Q${(cx(col) + cx(toCol)) / 2} ${H + 2} ${cx(toCol)} ${H - pad - 4}`} stroke={captures(s, m) ? 'var(--error)' : 'var(--accent)'} strokeWidth={1.6} fill="none" strokeDasharray="3 3" opacity={0.7} />
      </g>,
    );
  }
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <svg width={W} height={H + 6} viewBox={`0 0 ${W} ${H + 6}`} role="group" aria-label="Puluc board" style={{ borderRadius: 18, boxShadow: 'var(--lift)', background: 'var(--puluc-ground)' }}>
        {items}
        {hints}
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 44 }}>
        <Kernels n={s.roll} seed={s.n} />
        {roll ? <button className="big-btn ur-roll" onClick={roll} style={{ background: 'var(--accent)', color: '#fff', height: 44, padding: '0 22px', flex: 'none' }}>Throw</button>
          : s.roll !== null ? <span className="num" style={{ fontSize: 22, fontWeight: 650 }}>{s.roll}</span> : null}
        {pass && <button className="big-btn" onClick={() => onMove(pass)} style={{ background: 'var(--sunk)', height: 44, padding: '0 18px', flex: 'none' }}>No move · pass</button>}
      </div>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>
        {roll ? 'Throw the four kernels.' : steps.length ? 'Tap a warrior or stack to march it. Tap your home to send in a new one.' : ''}
      </div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Warrior x={10} y={9} r={8} side={side} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Leave your rival with no warriors at home and no stack of their own on the board."
      rules={[
        { show: <div className="ht-icon"><Kernels n={2} seed={3} size={14} /></div>, text: "Throw four kernels. Each marked face up moves one space; with none marked, move five. A 4 or a 5 earns another throw." },
        { text: "Five warriors each. On each throw, send a new warrior in from your end or march one of your stacks towards the far end." },
        { show: <div className="ht-icon"><svg width="28" height="30" viewBox="0 0 28 30" aria-hidden="true"><Warrior x={14} y={20} r={9} side={1} /><Warrior x={14} y={12} r={9} side={0} /></svg></div>, text: "Land on enemies and you take them prisoner: your warrior climbs on top and carries them. Land on your own stack and you join it. A stack belongs to whoever is on top, so prisoners can be freed." },
        { text: "When your stack passes the far end, your own warriors go home to enter again and the prisoners are killed." },
        { text: "Win when your rival has no warriors left at home and no stack of their own on the board." },
      ]}
      controls={[["roll", "Tap Throw"], ["tap", "Tap the warrior or stack to move. Its path shows under the board."]]}
    />
  );
}

function About() {
  return (
    <>
      <p>Puluc is played by the Q’eqchi’ and other Maya peoples in the highlands of Guatemala, and was recorded by visitors in the early 1900s. It is one of very few race games from the Americas whose rules have come down to us.</p>
      <p>The board is often just a row of lines scratched in the ground or drawn with corn kernels. The game is a little war: the warriors march, take prisoners, and rescue their own.</p>
    </>
  );
}

function Art() {
  const cw = 32, ox = 7, oy = 30;
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--puluc-sky)" />
      <rect x={ox - 4} y={oy - 14} width={11 * cw + 8} height={cw * 3 + 28} rx="16" fill="var(--puluc-ground)" />
      {Array.from({ length: SPACES }, (_, i) => <rect key={i} x={ox + (i + 1) * cw + 2} y={oy} width={cw - 4} height={cw * 2.2} rx={7} fill={i % 2 ? 'var(--puluc-sp-2)' : 'var(--puluc-sp)'} />)}
      <rect x={ox + 2} y={oy - 10} width={cw - 4} height={cw * 3} rx={9} fill="var(--puluc-home)" />
      <rect x={ox + 10 * cw + 2} y={oy - 10} width={cw - 4} height={cw * 3} rx={9} fill="var(--puluc-home)" />
      <Warrior x={ox + 2.5 * cw} y={oy + cw * 1.1} r={11} side={0} />
      <Warrior x={ox + 5.5 * cw} y={oy + cw * 1.4} r={11} side={1} />
      <Warrior x={ox + 5.5 * cw} y={oy + cw * 0.9} r={11} side={0} />
      <Warrior x={ox + 8.5 * cw} y={oy + cw * 1.1} r={11} side={1} />
      <Warrior x={ox + 0.5 * cw} y={oy + 10} r={10} side={0} />
      <Warrior x={ox + 0.5 * cw} y={oy + 40} r={10} side={0} />
      <Warrior x={ox + 10.5 * cw} y={oy + 10} r={10} side={1} />
      <g transform={`translate(${ox + 3.2 * cw} ${oy + cw * 2.6})`}>
        {[0, 1, 2, 3].map((k) => <g key={k} transform={`translate(${k * 22} 0) rotate(${k * 17 - 20} 8 11)`}><path d="M8 1C13 4 14 12 12 18C11 21 5 21 4 18C2 12 3 4 8 1Z" fill="var(--puluc-kernel)" stroke="var(--puluc-kernel-edge)" />{k % 2 === 0 && <path d="M8 4V18" stroke="var(--puluc-mark)" strokeWidth="2.6" strokeLinecap="round" />}</g>)}
      </g>
    </svg>
  );
}

export const puluc: GameDef<PulucState, PulucMove> = {
  id: 'puluc',
  name: 'Puluc',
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
  sides: ['Gold', 'Red'],
  status: (s, you) => {
    const f = (side: Side) => `${s.home[side]} at home${s.dead[side] ? ` · ${s.dead[side]} lost` : ''}`;
    return { you: f(you), them: f((1 - you) as Side) };
  },
  theme: { accent: 'var(--puluc)', tint: 'var(--puluc-tint)', ink: 'var(--puluc-ink)', sky: 'var(--puluc-sky)', fade: 'var(--puluc-fade)' },
  kicker: 'Guatemala · traditional',
  intro: 'March your warriors across, take prisoners by landing on them, and free your own. Corn kernels set the pace.',
  firstSide: 0,
};
