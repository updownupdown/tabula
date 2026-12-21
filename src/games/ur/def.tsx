import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { captures, chance, evaluate, initial, moves, OFF, order, outcome, PIECES, play, ROSETTES, same, turn, UrMove, UrState } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';
import { FromMark, Ghost, Prompt, who } from '../marks';

/** Where route square x of a side sits: [row, col] on the 3 × 8 board. */
const spot = (x: number, top: boolean): [number, number] => {
  const row = top ? 0 : 2;
  if (x <= 4) return [row, 4 - x];
  if (x <= 12) return [1, x - 5];
  return [row, x === 13 ? 7 : 6];
};
const isCell = (r: number, c: number) => r === 1 || c < 4 || c > 5;
const rosette = (r: number, c: number) => (r !== 1 && (c === 0 || c === 6)) || (r === 1 && c === 3);

export const Stone = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.22} rx={r} ry={r * 0.9} fill="rgba(0,0,0,.3)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--ur-shell)' : 'var(--ur-lapis)'} stroke={side === 0 ? 'var(--ur-shell-edge)' : 'var(--ur-lapis-edge)'} strokeWidth={1.2} />
    {[[0, 0], [-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]].map(([dx, dy], k) => (
      <circle key={k} cx={x + dx * r} cy={y + dy * r} r={r * 0.13} fill={side === 0 ? 'var(--ur-lapis)' : 'var(--ur-shell)'} opacity={0.85} />
    ))}
  </g>
);

const Rosette = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g opacity={0.95}>
    {Array.from({ length: 8 }, (_, k) => {
      const a = (k * Math.PI) / 4;
      return <ellipse key={k} cx={x + Math.cos(a) * s * 0.2} cy={y + Math.sin(a) * s * 0.2} rx={s * 0.17} ry={s * 0.075} transform={`rotate(${k * 45} ${x + Math.cos(a) * s * 0.2} ${y + Math.sin(a) * s * 0.2})`} fill="var(--ur-petal)" />;
    })}
    <circle cx={x} cy={y} r={s * 0.1} fill="var(--ur-carnelian)" />
  </g>
);

/** Four pyramid dice. Which ones show their white tips is just for looks. */
function Dice({ n, seed, size = 26, dim }: { n: number | null; seed: number; size?: number; dim?: boolean }) {
  const order = [0, 1, 2, 3].sort((a, b) => ((a * 7 + seed * 13) % 11) - ((b * 7 + seed * 13) % 11));
  const up = new Set(n === null ? [] : order.slice(0, n));
  return (
    <div style={{ display: 'flex', gap: 6, opacity: dim ? 0.35 : 1, transition: 'opacity 200ms ease' }} aria-hidden="true">
      {[0, 1, 2, 3].map((k) => (
        <svg key={`${k}-${seed}`} width={size} height={size} viewBox="0 0 26 26" className={n !== null && !dim ? 'ur-die' : undefined} style={{ animationDelay: `${k * 50}ms` }}>
          <path d="M13 2L24 22H2Z" fill="var(--ur-die)" stroke="var(--ur-die-edge)" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M13 2L13 22" stroke="var(--ur-die-edge)" strokeWidth="1" opacity="0.5" />
          {up.has(k) && <circle cx="13" cy="6.5" r="2.6" fill="var(--ur-tip)" />}
        </svg>
      ))}
    </div>
  );
}

function Board({ s, moves: legal, onMove, prev, prevMove, you, width, roll }: GameBoardProps<UrState, UrMove>) {
  const W = Math.min(width, 440 * useBig());
  const pad = 8, sq = (W - pad * 2) / 8, H = sq * 3 + pad * 2;
  const top = (side: Side) => side !== you;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const steps = legal.filter((m): m is { from: number; to: number } => 'from' in m);
  const pass = legal.find((m) => 'pass' in m);
  const pick = sel !== null ? steps.find((m) => m.from === sel) : steps.length === 1 ? steps[0] : undefined;
  const me = s.side;
  const xy = (x: number, side: Side) => { const [r, c] = spot(x, top(side)); return { x: pad + (c + 0.5) * sq, y: pad + (r + 0.5) * sq }; };
  const tapFrom = (from: number) => {
    if (!steps.some((m) => m.from === from)) return;
    if (pick && pick.from === from && sel === from) { onMove(pick); return; }
    setSel(from);
  };
  const tapCell = (r: number, c: number) => {
    // A tap on your own movable piece selects it; a tap on the target moves.
    if (pick) { const t = pick.to < OFF ? xy(pick.to, me) : null; if (t && Math.abs(t.x - (pad + (c + 0.5) * sq)) < 1 && Math.abs(t.y - (pad + (r + 0.5) * sq)) < 1) { onMove(pick); return; } }
    for (const m of steps) { if (m.from === 0) continue; const f = xy(m.from, me); if (Math.abs(f.x - (pad + (c + 0.5) * sq)) < 1 && Math.abs(f.y - (pad + (r + 0.5) * sq)) < 1) { tapFrom(m.from); return; } }
  };
  // The last move, kept on show until the next: from, to, and any piece it sent home.
  const lm = prev && prevMove && prev.roll !== null && !('roll' in prevMove) ? prevMove : null;
  const lastSide: Side = prev ? prev.side : 0;
  const lmv = lm && 'to' in lm ? lm : null;
  const lastTo = lmv ? lmv.to : -1;
  const took = !!(lmv && prev && captures(prev, lmv));
  const pileX = { wait: pad + 4.5 * sq, done: pad + 5.5 * sq };
  const pileY = (side: Side) => pad + ((top(side) ? 0 : 2) + 0.5) * sq;
  const cells: React.ReactElement[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) {
    if (!isCell(r, c)) continue;
    const x = pad + c * sq, y = pad + r * sq;
    cells.push(<g key={`${r}${c}`} onClick={() => tapCell(r, c)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
      <rect x={x + 1.5} y={y + 1.5} width={sq - 3} height={sq - 3} rx={sq * 0.16} fill={rosette(r, c) ? 'var(--ur-rosette-sq)' : (r + c) % 2 ? 'var(--ur-sq)' : 'var(--ur-sq-2)'} />
      {rosette(r, c) ? <Rosette x={x + sq / 2} y={y + sq / 2} s={sq} /> : <g opacity={0.35}>{[[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]].map(([a, b], k) => <circle key={k} cx={x + sq * a} cy={y + sq * b} r={sq * 0.05} fill="var(--ur-inlay)" />)}<circle cx={x + sq / 2} cy={y + sq / 2} r={sq * 0.09} fill="none" stroke="var(--ur-inlay)" strokeWidth={1.2} /></g>}
    </g>);
  }
  const stones: React.ReactElement[] = [];
  if (lmv) {
    const o = lmv.from === 0 ? { x: pileX.wait, y: pileY(lastSide) } : xy(lmv.from, lastSide);
    const d = lmv.to === OFF ? { x: pileX.done, y: pileY(lastSide) } : xy(lmv.to, lastSide);
    if (lmv.from !== 0) stones.push(<FromMark key="from" x={o.x} y={o.y - 1} r={sq * 0.36} />);
    stones.push(<rect key="to" x={d.x - sq / 2 + 4} y={d.y - sq / 2 + 4} width={sq - 8} height={sq - 8} rx={sq * 0.14} fill="none" stroke="var(--accent)" strokeWidth={1.6} opacity={0.8} pointerEvents="none" />);
    if (took) {
      // The piece it sent home, faded, just off the square it stood on.
      const gx = d.x + sq * 0.2, gy = d.y - sq * 0.2;
      stones.push(<Ghost key={`g${s.n}`} x={gx} y={gy} r={sq * 0.26}><Stone x={gx} y={gy} r={sq * 0.26} side={(1 - lastSide) as Side} /></Ghost>);
    }
  }
  for (const side of [0, 1] as Side[]) {
    for (const x of new Set(s.p[side])) {
      if (x === 0 || x === OFF) continue;
      const { x: cx, y: cy } = xy(x, side);
      const moving = side === me && steps.some((m) => m.from === x);
      const fresh = x === lastTo && side === lastSide;
      stones.push(<g key={`${side}-${x}-${fresh ? s.n : ''}`} className={fresh ? 'ur-hop' : undefined} onClick={() => side === me && tapFrom(x)} style={{ cursor: moving ? 'pointer' : 'default' }}>
        <Stone x={cx} y={cy - 1} r={sq * 0.32} side={side} />
        {moving && <circle cx={cx} cy={cy - 1} r={sq * 0.42} fill="none" stroke="var(--accent)" strokeWidth={pick?.from === x ? 3 : 1.6} strokeOpacity={pick?.from === x ? 1 : 0.55} />}
      </g>);
    }
    // Waiting pieces at the start (gap, left) and finished pieces (gap, right).
    const waiting = s.p[side].filter((x) => x === 0).length, done = s.p[side].filter((x) => x === OFF).length;
    const gy = pileY(side);
    const pile = (n: number, cx: number, key: string, tappable: boolean) => (
      <g key={key} onClick={() => tappable && tapFrom(0)} style={{ cursor: tappable ? 'pointer' : 'default' }}>
        <rect x={cx - sq * 0.46} y={gy - sq * 0.44} width={sq * 0.92} height={sq * 0.88} rx={sq * 0.2} fill="var(--ur-tray)" />
        {n > 0 && <Stone x={cx} y={gy - 1} r={sq * 0.27} side={side} />}
        {n > 1 && <g pointerEvents="none"><circle cx={cx + sq * 0.27} cy={gy - sq * 0.25} r={sq * 0.16} fill="var(--card)" /><text x={cx + sq * 0.27} y={gy - sq * 0.25 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={sq * 0.2} fontWeight={700} fill="var(--ink)" className="num">{n}</text></g>}
        {tappable && <circle cx={cx} cy={gy - 1} r={sq * 0.38} fill="none" stroke="var(--accent)" strokeWidth={pick?.from === 0 ? 3 : 1.6} strokeOpacity={pick?.from === 0 ? 1 : 0.55} />}
      </g>
    );
    stones.push(pile(waiting, pileX.wait, `w${side}`, side === me && steps.some((m) => m.from === 0)));
    stones.push(<g key={`d${side}-${done && lastTo === OFF && side === lastSide ? s.n : ''}`} className={done && lastTo === OFF && side === lastSide ? 'ur-hop' : undefined}>{pile(done, pileX.done, `o${side}`, false)}</g>);
    if (lmv && lmv.from === 0 && side === lastSide) stones.push(<FromMark key="fromw" x={pileX.wait} y={gy - 1} r={sq * 0.36} />);
  }
  const target = pick ? (pick.to < OFF ? xy(pick.to, me) : { x: pileX.done, y: pileY(me) }) : null;
  const r0 = prev?.roll ?? null;
  let said = '';
  if (lm && r0 !== null) {
    const W0 = who(lastSide, you);
    if ('pass' in lm) said = `${W0} rolled ${r0}, no move.`;
    else if (took) said = lastSide === you ? `You rolled ${r0} and sent a piece home.` : `They rolled ${r0} and sent your piece home.`;
    else if (lastTo === OFF) said = `${W0} rolled ${r0} and bore a piece off.`;
    else if (ROSETTES.has(lastTo)) said = `${W0} rolled ${r0} onto a rosette.`;
    else said = `${W0} rolled ${r0}.`;
  }
  let words = said;
  if (roll) words = said ? `${said}${lmv && ROSETTES.has(lmv.to) && lastSide === you ? ' Roll again.' : ''}` : 'Your roll.';
  else if (s.roll !== null && s.side !== you) words = `They rolled ${s.roll}.`;
  else if (pass) words = s.roll === 0 ? 'You rolled 0. Pass the turn.' : `No move with a ${s.roll}. Pass the turn.`;
  else if (steps.length) words = pick ? (pick.to === OFF ? 'Tap the marked tray to bear off.' : ROSETTES.has(pick.to) ? 'Tap the marked rosette: you roll again.' : captures(s, pick) ? 'Tap the marked square to send that piece home.' : 'Tap the marked square to move there.') : 'Tap a piece to move it.';
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Royal Game of Ur board" style={{ borderRadius: 18, boxShadow: 'var(--lift)', background: 'var(--ur-frame)' }}>
        {cells}
        {stones}
        {target && <g pointerEvents="none"><circle className="ur-target" cx={target.x} cy={target.y} r={sq * 0.16} fill={captures(s, pick!) ? 'var(--ur-carnelian)' : 'var(--accent)'} /></g>}
        {target && <rect x={target.x - sq / 2} y={target.y - sq / 2} width={sq} height={sq} fill="transparent" onClick={() => onMove(pick!)} style={{ cursor: 'pointer' }} />}
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 44 }}>
        {s.roll !== null ? <Dice n={s.roll} seed={s.n} /> : <Dice n={r0} seed={prev?.n ?? 0} dim />}
        {roll ? <button className="big-btn ur-roll" onClick={roll} style={{ background: 'var(--accent)', color: '#fff', height: 44, padding: '0 22px', flex: 'none' }}>Roll</button>
          : s.roll !== null ? <span className="num" style={{ fontSize: 22, fontWeight: 650 }}>{s.roll}</span> : null}
        {pass && <button className="big-btn" onClick={() => onMove(pass)} style={{ background: 'var(--sunk)', height: 44, padding: '0 18px', flex: 'none' }}>{s.roll === 0 ? 'Pass' : 'No move · pass'}</button>}
      </div>
      <Prompt>{words}</Prompt>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Stone x={10} y={9.5} r={8} side={side} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Be the first to race all seven of your pieces round the board and off the end."
      rules={[
        { text: "Each player has seven pieces to bring round the board and off the end. You enter on your own row, run along the shared middle row, and come back onto your own row to finish." },
        { show: <div className="ht-icon"><Dice n={2} seed={1} size={14} /></div>, text: "Roll four pyramid dice: count the white tips, 0 to 4. Move one piece exactly that many squares. You can’t land on your own piece. Taking a piece off needs the exact count." },
        { show: <div className="ht-icon"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="1" y="1" width="28" height="28" rx="6" fill="var(--ur-rosette-sq)" /><Rosette x={15} y={15} s={28} /></svg></div>, text: "Land on a rosette and you roll again. The middle rosette is safe: no one can land on a piece standing there." },
        { text: "Land on an enemy piece in the middle row and it goes back to the start. Pieces on your own row are safe." },
        { text: "A roll of 0, or a roll no piece can use, loses the turn." },
        { text: "The first to bring all seven pieces off the board wins." },
      ]}
      controls={[["roll", "Tap Roll"], ["move", "Tap a piece, then the marked square"], ["button", "No move? Tap Pass."]]}
    />
  );
}

function About() {
  return (
    <>
      <p>The Royal Game of Ur is one of the oldest board games known. Boards were found in the royal tombs at Ur, in today’s Iraq, and date from about 2500 BCE; the game was played across the Middle East for some three thousand years.</p>
      <p>Its rules were lost until the 1980s, when Irving Finkel of the British Museum read them from a Babylonian clay tablet written around 177 BCE. The version here follows his reading, the one most people play today.</p>
      <p>Luck moves the pieces, but choices win the game: when to race, when to sit on the middle rosette, and when to risk the shared row.</p>
    </>
  );
}

function Art() {
  const sq = 42, ox = 15, oy = 10;
  const cells: React.ReactElement[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) {
    if (!isCell(r, c)) continue;
    const x = ox + c * sq, y = oy + r * sq;
    cells.push(<g key={`${r}${c}`}><rect x={x + 1.5} y={y + 1.5} width={sq - 3} height={sq - 3} rx="7" fill={rosette(r, c) ? 'var(--ur-rosette-sq)' : (r + c) % 2 ? 'var(--ur-sq)' : 'var(--ur-sq-2)'} />{rosette(r, c) && <Rosette x={x + sq / 2} y={y + sq / 2} s={sq} />}</g>);
  }
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--ur-sky)" />
      <rect x={ox - 6} y={oy - 6} width={8 * sq + 12} height={3 * sq + 12} rx="16" fill="var(--ur-frame)" />
      {cells}
      <Stone x={ox + 2.5 * sq} y={oy + 1.5 * sq} r={13} side={0} />
      <Stone x={ox + 5.5 * sq} y={oy + 1.5 * sq} r={13} side={1} />
      <Stone x={ox + 1.5 * sq} y={oy + 2.5 * sq} r={13} side={0} />
      <Stone x={ox + 7.5 * sq} y={oy + 0.5 * sq} r={13} side={1} />
    </svg>
  );
}

export const ur: GameDef<UrState, UrMove> = {
  id: 'ur',
  name: 'Royal Game of Ur',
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
  sides: ['Shell', 'Lapis'],
  status: (s, you) => {
    const line = (side: Side) => `${s.p[side].filter((x) => x === OFF).length} of ${PIECES} home`;
    return { you: line(you), them: line((1 - you) as Side) };
  },
  theme: { accent: 'var(--ur)', tint: 'var(--ur-tint)', ink: 'var(--ur-ink)', sky: 'var(--ur-sky)', fade: 'var(--ur-fade)' },
  kicker: 'Mesopotamia · 2500 BCE',
  intro: 'The race game from the royal tombs of Ur. Roll the pyramid dice, run your seven pieces home, and knock your rival back to the start.',
  firstSide: 0,
};

export { ROSETTES };
