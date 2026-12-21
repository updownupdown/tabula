import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { AGAIN, BEAUTY, chance, evaluate, initial, moves, OFF, order, outcome, PIECES, play, REBIRTH, same, SenetMove, SenetState, swaps, turn, WATER } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';
import { FromMark, Ghost, Prompt, who } from '../marks';

/** Square k (1-30) runs in an S: left to right, back, then left to right. */
const cellOf = (k: number): [number, number] => {
  const r = Math.floor((k - 1) / 10), c = (k - 1) % 10;
  return [r, r === 1 ? 9 - c : c];
};

export const Piece = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.62} rx={r * 0.78} ry={r * 0.28} fill="rgba(0,0,0,.28)" />
    {side === 0 ? (
      // A cone
      <path d={`M${x - r * 0.72} ${y + r * 0.55}Q${x} ${y + r * 0.8} ${x + r * 0.72} ${y + r * 0.55}L${x + r * 0.1} ${y - r * 0.78}Q${x} ${y - r * 0.9} ${x - r * 0.1} ${y - r * 0.78}Z`} fill="var(--sn-cone)" stroke="var(--sn-cone-edge)" strokeWidth={1.1} strokeLinejoin="round" />
    ) : (
      // A spool
      <path d={`M${x - r * 0.62} ${y - r * 0.7}H${x + r * 0.62}L${x + r * 0.3} ${y}L${x + r * 0.62} ${y + r * 0.6}H${x - r * 0.62}L${x - r * 0.3} ${y}Z`} fill="var(--sn-spool)" stroke="var(--sn-spool-edge)" strokeWidth={1.1} strokeLinejoin="round" />
    )}
  </g>
);

/** Simple marks for the named squares. */
function Mark({ k, x, y, s }: { k: number; x: number; y: number; s: number }) {
  const c = 'var(--sn-mark)';
  if (k === REBIRTH) return <g stroke={c} strokeWidth={1.6} fill="none" strokeLinecap="round"><ellipse cx={x} cy={y - s * 0.16} rx={s * 0.1} ry={s * 0.13} /><path d={`M${x - s * 0.18} ${y}H${x + s * 0.18}M${x} ${y}V${y + s * 0.28}`} /></g>;
  if (k === BEAUTY) return <g stroke={c} strokeWidth={1.6} fill="none" strokeLinecap="round"><circle cx={x} cy={y - s * 0.12} r={s * 0.12} /><path d={`M${x} ${y}V${y + s * 0.28}M${x - s * 0.12} ${y + s * 0.1}H${x + s * 0.12}`} /></g>;
  if (k === WATER) return <g stroke="var(--sn-water)" strokeWidth={1.8} fill="none" strokeLinecap="round">{[-0.18, 0, 0.18].map((d) => <path key={d} d={`M${x - s * 0.28} ${y + d * s}l${s * 0.09} ${-s * 0.07}l${s * 0.09} ${s * 0.07}l${s * 0.09} ${-s * 0.07}l${s * 0.09} ${s * 0.07}l${s * 0.09} ${-s * 0.07}`} />)}</g>;
  if (k >= 28) return <g stroke={c} strokeWidth={2} strokeLinecap="round">{Array.from({ length: 31 - k }, (_, i) => <line key={i} x1={x + (i - (30 - k) / 2) * s * 0.16} y1={y - s * 0.2} x2={x + (i - (30 - k) / 2) * s * 0.16} y2={y + s * 0.2} />)}</g>;
  return null;
}

/** Four throwing sticks, light side up for each point of the throw (none up = 5). */
function Sticks({ n, seed, size = 1, dim }: { n: number | null; seed: number; size?: number; dim?: boolean }) {
  const lights = n === null ? -1 : n === 5 ? 0 : n;
  const order = [0, 1, 2, 3].sort((a, b) => ((a * 5 + seed * 7) % 9) - ((b * 5 + seed * 7) % 9));
  const up = new Set(lights < 0 ? [] : order.slice(0, lights));
  return (
    <svg width={60 * size} height={36 * size} viewBox="0 0 60 36" aria-hidden="true" style={{ opacity: dim ? 0.35 : 1, transition: 'opacity 200ms ease' }}>
      {[0, 1, 2, 3].map((k) => <rect key={`${k}-${seed}`} className={n !== null && !dim ? 'sn-stick' : undefined} style={{ animationDelay: `${k * 50}ms` }} x={4 + k * 14} y={2} width={9} height={32} rx={4.5} fill={up.has(k) ? 'var(--sn-stick-light)' : 'var(--sn-stick-dark)'} stroke="var(--sn-stick-edge)" strokeWidth={1} />)}
    </svg>
  );
}

function Board({ s, moves: legal, onMove, prev, prevMove, you, width, roll }: GameBoardProps<SenetState, SenetMove>) {
  const W = Math.min(width, 440 * useBig());
  const pad = 6, sq = (W - pad * 2) / 10, H = sq * 3 + pad * 2;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const steps = legal.filter((m): m is { f: number; t: number } => 'f' in m);
  const pass = legal.find((m) => 'pass' in m);
  const pick = sel !== null ? steps.find((m) => m.f === sel) : steps.length === 1 ? steps[0] : undefined;
  const xy = (k: number) => { const [r, c] = cellOf(k); return { x: pad + (c + 0.5) * sq, y: pad + (r + 0.5) * sq }; };
  const tap = (k: number) => {
    if (pick && (pick.t === k || (pick.t === OFF && k === 30 && pick.f !== 30))) { onMove(pick); return; }
    if (steps.some((m) => m.f === k)) { if (sel === k && pick) { onMove(pick); return; } setSel(k); }
  };
  // The last move, shown until the next: where it started, where it ended up, and what it did.
  const lm = prev && prevMove && prev.roll !== null && !('roll' in prevMove) ? prevMove : null;
  const mover = prev ? prev.side : 0;
  const moved = lm && 'f' in lm ? lm : null;
  let landed = -1;
  if (moved && prev && moved.t !== OFF) for (let k = 1; k <= 30; k++) if (s.b[k] === mover + 1 && prev.b[k] !== mover + 1) landed = k;
  const swapped = moved && prev && moved.t !== WATER && moved.t !== OFF && prev.b[moved.t] !== 0;
  const lastT = landed;
  const els: React.ReactElement[] = [];
  for (let k = 1; k <= 30; k++) {
    const { x, y } = xy(k);
    const special = k === REBIRTH || k >= BEAUTY;
    els.push(<g key={`s${k}`} onClick={() => tap(k)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
      <rect x={x - sq / 2 + 1.5} y={y - sq / 2 + 1.5} width={sq - 3} height={sq - 3} rx={sq * 0.14} fill={k === WATER ? 'var(--sn-water-sq)' : special ? 'var(--sn-special)' : k % 2 ? 'var(--sn-sq)' : 'var(--sn-sq-2)'} />
      <Mark k={k} x={x} y={y} s={sq} />
    </g>);
  }
  for (let k = 1; k <= 30; k++) {
    if (!s.b[k]) continue;
    const { x, y } = xy(k), side = (s.b[k] - 1) as Side;
    const can = steps.some((m) => m.f === k), fresh = k === lastT;
    els.push(<g key={`p${k}-${fresh ? s.n : ''}`} className={fresh ? 'sn-step' : undefined} onClick={() => tap(k)} style={{ cursor: can ? 'pointer' : 'default' }}>
      <Piece x={x} y={y - 1} r={sq * 0.4} side={side} />
      {can && <circle cx={x} cy={y} r={sq * 0.46} fill="none" stroke="var(--accent)" strokeWidth={pick?.f === k ? 3 : 1.5} strokeOpacity={pick?.f === k ? 1 : 0.5} />}
    </g>);
  }
  if (moved && prev) {
    const o = xy(moved.f);
    els.push(<FromMark key="from" x={o.x} y={o.y} r={sq * 0.44} />);
    if (landed > 0) { const d = xy(landed); els.push(<rect key="to" x={d.x - sq / 2 + 3} y={d.y - sq / 2 + 3} width={sq - 6} height={sq - 6} rx={sq * 0.12} fill="none" stroke="var(--accent)" strokeWidth={1.6} opacity={0.8} pointerEvents="none" />); }
    if (moved.t === WATER) { const wq = xy(WATER); els.push(<Ghost key={`w${s.n}`} x={wq.x} y={wq.y} r={sq * 0.4}><Piece x={wq.x} y={wq.y - 1} r={sq * 0.4} side={mover} /></Ghost>); }
    if (swapped) {
      // The enemy piece went back to where the mover started: a small arrow from one to the other.
      const a = xy(moved.t), b = o, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - sq * 0.55;
      const ang = Math.atan2(b.y - my, b.x - mx), hx = b.x - Math.cos(ang) * sq * 0.3, hy = b.y - Math.sin(ang) * sq * 0.3;
      const tip = (d: number) => `${hx - Math.cos(ang + d) * 6} ${hy - Math.sin(ang + d) * 6}`;
      els.push(<g key="swap" stroke="var(--error)" strokeWidth={1.6} fill="none" strokeLinecap="round" opacity={0.75} pointerEvents="none">
        <path d={`M${a.x} ${a.y - sq * 0.3}Q${mx} ${my} ${hx} ${hy}`} />
        <path d={`M${tip(0.5)}L${hx} ${hy}L${tip(-0.5)}`} />
      </g>);
    }
  }
  if (pick) {
    const t = pick.t === OFF ? null : pick.t === WATER ? xy(WATER) : xy(pick.t);
    if (t) els.push(<g key="dest" onClick={() => onMove(pick)} style={{ cursor: 'pointer' }}><rect x={t.x - sq / 2} y={t.y - sq / 2} width={sq} height={sq} fill="transparent" /><circle className="sn-dot" cx={t.x} cy={t.y} r={sq * 0.15} fill={swaps(s, pick) ? 'var(--sn-water)' : 'var(--accent)'} /></g>);
  }
  const r0 = prev?.roll ?? null;
  let said = '';
  if (lm && r0 !== null) {
    const W0 = who(mover, you);
    if ('pass' in lm) said = `${W0} threw ${r0}, no move.`;
    else if (moved?.t === OFF) said = `${W0} threw ${r0} and bore a piece off.`;
    else if (moved?.t === WATER) said = `${W0} threw 1: into the Water, back to ${landed}.`;
    else if (swapped) said = mover === you ? `You threw ${r0} and swapped a piece back.` : `They threw ${r0} and sent your piece back.`;
    else said = `${W0} threw ${r0}.`;
  }
  const again = lm && !('pass' in lm) && r0 !== null && AGAIN.has(r0) && s.side === mover;
  let words = said;
  if (roll) words = said ? `${said}${again ? ' Throw again.' : ''}` : 'Your throw.';
  else if (s.roll !== null && s.side !== you) words = `They threw ${s.roll}.`;
  else if (pass) words = AGAIN.has(s.roll!) ? `No move with a ${s.roll}. Passing ends your turn.` : `No move with a ${s.roll}. Pass the turn.`;
  else if (steps.length) words = pick ? (pick.t === OFF ? 'Bear this piece off.' : pick.t === WATER ? 'Into the Water: it goes back to 15.' : 'Tap the marked square.') : 'Tap a piece to move it.';
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Senet board" style={{ borderRadius: 16, boxShadow: 'var(--lift)', background: 'var(--sn-frame)' }}>{els}</svg>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 44 }}>
        {s.roll !== null ? <Sticks n={s.roll} seed={s.n} /> : <Sticks n={r0} seed={prev?.n ?? 0} dim />}
        {roll ? <button className="big-btn" onClick={roll} style={{ background: 'var(--accent)', color: '#fff', height: 44, padding: '0 22px', flex: 'none' }}>Throw</button>
          : s.roll !== null ? <span className="num" style={{ fontSize: 22, fontWeight: 650 }}>{s.roll}</span> : null}
        {pick && pick.t === OFF && <button className="big-btn" onClick={() => onMove(pick)} style={{ background: 'var(--accent)', color: '#fff', height: 44, padding: '0 18px', flex: 'none' }}>Bear off</button>}
        {pass && <button className="big-btn" onClick={() => onMove(pass)} style={{ background: 'var(--sunk)', height: 44, padding: '0 18px', flex: 'none' }}>No move · pass</button>}
      </div>
      <Prompt>{words}</Prompt>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={10} r={9} side={side} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Be the first to bring all five of your pieces off the board."
      rules={[
        { text: "Five pieces each start on the first ten squares, alternating. They travel along all thirty squares in an S, and leave the board at the end." },
        { show: <div className="ht-icon"><Sticks n={3} seed={2} size={0.5} /></div>, text: "Throw four sticks and count the light sides, 1 to 4; none light counts 5. Move one piece forward that many. After a 1, 4 or 5, throw again." },
        { text: "You can’t land on your own piece. You can land on a lone enemy piece and swap places with it. Two enemy pieces side by side protect each other, and three in a row can’t be passed." },
        { show: <div className="ht-icon"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="1" y="1" width="28" height="28" rx="5" fill="var(--sn-special)" /><Mark k={26} x={15} y={15} s={28} /></svg></div>, text: "Every piece must stop on square 26, the House of Beauty: a throw that would carry it past 26 can’t be used for it. From 26, a 5 takes it off, and a 2, 3 or 4 moves it to 28, 29 or 30." },
        { show: <div className="ht-icon"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="1" y="1" width="28" height="28" rx="5" fill="var(--sn-water-sq)" /><Mark k={27} x={15} y={15} s={28} /></svg></div>, text: "A 1 from 26 drops the piece in the Water (27). It goes back to square 15, or the nearest free square before it; if none is free, the first free square after it." },
        { text: "Squares 28, 29 and 30 leave the board with exactly 3, 2 and 1. Pieces on 26 and 28 to 30 are safe: they can’t be swapped." },
        { text: "If no piece can move, you lose the rest of your turn, even after a 1, 4 or 5." },
        { text: "The first to bring all five pieces off the board wins. A very long game (400 throws and moves each) ends in a draw." },
      ]}
      controls={[["roll", "Tap Throw"], ["move", "Tap a piece, then its marked square. A blue dot means a swap"], ["button", "Bear off takes a piece off the board; No move · pass gives up the turn"]]}
    />
  );
}

function About() {
  return (
    <>
      <p>Senet is the oldest board game we can name. It was played in Egypt from before 3000 BCE, and boards were buried with their owners, Tutankhamun among them, as the game came to stand for the soul’s journey.</p>
      <p>No rulebook survives, so the rules here are a modern reconstruction from tomb paintings and the marked squares on real boards, the version most people play today.</p>
    </>
  );
}

function Art() {
  const sq = 36, ox = 3, oy = 14;
  const cells: React.ReactElement[] = [];
  for (let k = 1; k <= 30; k++) {
    const [r, c] = cellOf(k), x = ox + c * sq, y = oy + r * sq;
    cells.push(<g key={k}><rect x={x + 1.5} y={y + 1.5} width={sq - 3} height={sq - 3} rx="6" fill={k === WATER ? 'var(--sn-water-sq)' : k === REBIRTH || k >= BEAUTY ? 'var(--sn-special)' : k % 2 ? 'var(--sn-sq)' : 'var(--sn-sq-2)'} /><Mark k={k} x={x + sq / 2} y={y + sq / 2} s={sq} /></g>);
  }
  const ps: [number, Side][] = [[2, 0], [3, 1], [5, 0], [8, 1], [9, 0], [13, 1], [17, 0], [22, 1], [24, 0], [26, 1]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--sn-sky)" />
      <rect x={ox - 3} y={oy - 3} width={10 * sq + 6} height={3 * sq + 6} rx="12" fill="var(--sn-frame)" />
      {cells}
      {ps.map(([k, side]) => { const [r, c] = cellOf(k); return <Piece key={k} x={ox + (c + 0.5) * sq} y={oy + (r + 0.5) * sq - 1} r={14} side={side} />; })}
    </svg>
  );
}

export const senet: GameDef<SenetState, SenetMove> = {
  id: 'senet',
  name: 'Senet',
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
  sides: ['Cones', 'Spools'],
  status: (s, you) => {
    const line = (side: Side) => `${s.off[side]} of ${PIECES} through`;
    return { you: line(you), them: line((1 - you) as Side) };
  },
  theme: { accent: 'var(--senet)', tint: 'var(--senet-tint)', ink: 'var(--senet-ink)', sky: 'var(--sn-sky)', fade: 'var(--senet-fade)' },
  kicker: 'Egypt · 3000 BCE',
  intro: 'The game of the pharaohs. Throw the sticks, swap past your rival’s pieces, and steer all five through the House of Beauty and off the board.',
  firstSide: 0,
};
