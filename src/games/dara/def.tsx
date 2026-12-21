import { useEffect, useMemo, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { C, candidates, DMove, DState, evaluate, initial, makesThree, moves, N, onBoard, outcome, play, R, same, three, total, turn } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';
import { FromMark, Ghost, Prompt, who } from '../marks';

/** Cowrie shells (light) against dark river stones. */
const Piece = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => side === 0 ? (
  <g>
    <ellipse cx={x} cy={y + r * 0.22} rx={r * 0.8} ry={r} fill="rgba(0,0,0,.22)" />
    <ellipse cx={x} cy={y} rx={r * 0.78} ry={r} fill="var(--dr-cowrie)" stroke="var(--dr-cowrie-edge)" strokeWidth={1.1} />
    <path d={`M${x} ${y - r * 0.7}q${r * 0.14} ${r * 0.7} 0 ${r * 1.4}`} fill="none" stroke="var(--dr-cowrie-edge)" strokeWidth={1.4} strokeLinecap="round" />
    {[-0.45, -0.15, 0.15, 0.45].map((k) => <path key={k} d={`M${x - r * 0.12} ${y + r * k}h${-r * 0.14}M${x + r * 0.14} ${y + r * k}h${r * 0.14}`} stroke="var(--dr-cowrie-edge)" strokeWidth={0.9} strokeLinecap="round" opacity={0.7} />)}
    <ellipse cx={x - r * 0.36} cy={y - r * 0.4} rx={r * 0.16} ry={r * 0.26} fill="#fff" opacity={0.55} />
  </g>
) : (
  <g>
    <ellipse cx={x} cy={y + r * 0.22} rx={r} ry={r * 0.82} fill="rgba(0,0,0,.26)" />
    <path d={`M${x - r} ${y + r * 0.05}c${0} ${-r * 0.7} ${r * 0.5} ${-r * 0.9} ${r * 1.05} ${-r * 0.85}s${r * 0.95} ${r * 0.35} ${r * 0.95} ${r * 0.8}s${-r * 0.5} ${r * 0.75} ${-r} ${r * 0.72}s${-r} ${-r * 0.25} ${-r} ${-r * 0.67}z`} fill="var(--dr-stone)" stroke="var(--dr-stone-edge)" strokeWidth={1.1} />
    <ellipse cx={x - r * 0.35} cy={y - r * 0.32} rx={r * 0.3} ry={r * 0.14} fill="#fff" opacity={0.2} />
  </g>
);

function Board({ s, moves: legal, onMove, last, prev, prevMove, you, width }: GameBoardProps<DState, DMove>) {
  const W = Math.min(width, 390 * useBig()), pad = W * 0.05, cell = (W - pad * 2) / C, H = pad * 2 + cell * R;
  const px = (i: number) => pad + (i % C) * cell + cell / 2, py = (i: number) => pad + Math.floor(i / C) * cell + cell / 2;
  const [sel, setSel] = useState<number | null>(null);
  const [pend, setPend] = useState<DMove | null>(null);
  const [why, setWhy] = useState('');
  useEffect(() => { setSel(null); setPend(null); setWhy(''); }, [s]);
  const me = s.turn + 1;
  const drops = new Set(legal.filter((m) => m.f < 0).map((m) => m.t));
  const from = new Set(legal.filter((m) => m.f >= 0).map((m) => m.f));
  const dests = new Map<number, DMove>();
  if (sel !== null) for (const m of legal) if (m.f === sel && !dests.has(m.t)) dests.set(m.t, m);
  const capOpts = pend ? legal.filter((m) => m.f === pend.f && m.t === pend.t && m.cap !== undefined) : [];
  // The board while the removal is being chosen.
  const b = useMemo(() => {
    if (!pend) return s.b;
    const nb = s.b.slice();
    nb[pend.f] = 0; nb[pend.t] = me;
    return nb;
  }, [s, pend, me]);
  const line = pend ? three(b, pend.t) : last && last.cap !== undefined ? three(s.b, last.t) : null;

  const tap = (i: number) => {
    if (!legal.length) return;
    setWhy('');
    if (pend) { const m = capOpts.find((x) => x.cap === i); if (m) onMove(m); return; }
    if (sel !== null && dests.has(i)) {
      const m = dests.get(i)!;
      if (makesThree(s, m)) setPend(m); else onMove(m);
      return;
    }
    if (from.has(i)) { setSel(i === sel ? null : i); return; }
    if (drops.has(i)) { onMove(legal.find((x) => x.f < 0 && x.t === i)!); return; }
    if (drops.size && !s.b[i]) setWhy('That would make three, which isn’t allowed while dropping.');
  };
  // The piece the last move removed stays as a ghost until the next move.
  const gone = prev && prevMove && prevMove.cap !== undefined && prev.b[prevMove.cap] ? { i: prevMove.cap, side: (prev.b[prevMove.cap] - 1) as Side } : null;

  let hint = '';
  if (legal.length) {
    if (pend) hint = 'Three in a row: tap an enemy piece to remove it.';
    else if (why) hint = why;
    else if (gone && prev && sel === null) hint = `${who(prev.turn, you)} made three and took one of your pieces.`;
    else if (drops.size) hint = 'Tap a dotted square to drop a piece. No threes while dropping.';
    else hint = sel === null ? 'Tap a ringed piece to move it.' : 'Tap a dot to step there.';
  } else if (gone && prev) hint = `${who(prev.turn, you)} made three and took a piece.`;
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Dara board" style={{ borderRadius: 24, boxShadow: 'var(--lift)', background: 'var(--dr-board)' }}>
        {line && <line x1={px(line.cells[0])} y1={py(line.cells[0])} x2={px(line.cells[2])} y2={py(line.cells[2])} stroke="var(--accent)" strokeWidth={cell * 0.5} strokeLinecap="round" opacity={0.25} className="dr-line" />}
        {Array.from({ length: N }, (_, i) => {
          const x = px(i), y = py(i), v = b[i];
          const landed = last && last.t === i && !pend;
          const fresh = prevMove && prevMove.t === i && !pend && v > 0;
          const target = pend && capOpts.some((m) => m.cap === i);
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <rect x={x - cell / 2} y={y - cell / 2} width={cell} height={cell} fill="transparent" />
              <ellipse cx={x} cy={y + 1} rx={cell * 0.36} ry={cell * 0.33} fill="var(--dr-hole)" />
              <ellipse cx={x} cy={y - cell * 0.04} rx={cell * 0.33} ry={cell * 0.27} fill="var(--dr-hole-deep)" opacity={0.5} />
              {v > 0 && <g key={landed ? `m${s.ply}` : 'p'} className={landed ? 'dr-drop' : undefined}><Piece x={x} y={y - 1} r={cell * 0.27} side={(v - 1) as Side} /></g>}
              {fresh && <circle cx={x} cy={y - 1} r={cell * 0.065} fill="var(--accent)" stroke="var(--card)" strokeWidth={1.2} pointerEvents="none" />}
              {!pend && prevMove && prevMove.f === i && !v && <FromMark x={x} y={y} r={cell * 0.3} />}
              {sel === i && !pend && <circle cx={x} cy={y} r={cell * 0.42} fill="none" stroke="var(--accent)" strokeWidth={2.8} />}
              {sel === null && !pend && from.has(i) && <circle cx={x} cy={y} r={cell * 0.42} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.6} />}
              {!pend && dests.has(i) && <circle className="dr-dot" cx={x} cy={y} r={cell * 0.12} fill={makesThree(s, dests.get(i)!) ? 'var(--error)' : 'var(--accent)'} />}
              {!pend && sel === null && drops.has(i) && <circle cx={x} cy={y} r={cell * 0.09} fill="var(--accent)" opacity={0.55} />}
              {target && <circle className="dr-dot" cx={x} cy={y} r={cell * 0.42} fill="none" stroke="var(--error)" strokeWidth={2.6} />}
            </g>
          );
        })}
        {gone && !pend && !b[gone.i] && <Ghost x={px(gone.i)} y={py(gone.i) - 1} r={cell * 0.27}><Piece x={px(gone.i)} y={py(gone.i) - 1} r={cell * 0.27} side={gone.side} /></Ghost>}
      </svg>
      <Prompt>{hint}</Prompt>
      {pend && <button className="pill-btn" onClick={() => setPend(null)}>Back</button>}
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={10} r={7.5} side={side} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Make lines of three to remove enemy pieces until your opponent is down to two."
      rules={[
        { text: "Each side has twelve pieces. First, take turns dropping them on empty squares. While dropping, you may not make three in a row (unless every empty square would)." },
        { text: "Once all are down, a turn moves one piece one square up, down, left or right, onto an empty square." },
        { text: "Make a line of exactly three of your pieces, across or down, and you remove any one enemy piece. A line of four or more doesn’t count." },
        { text: "A side down to two pieces can never make three, and loses." },
      ]}
      controls={[["tap", "Tap an empty square to drop a piece"], ["move", "Tap a piece, then a dot to step. A red dot makes three."], ["tap", "Then tap the enemy piece to take"]]}
      notes={["A side that can’t move loses.", "After thirty moves each without a capture, or 150 moves each in all, the game stops: whoever has more pieces wins, and equal pieces is a draw.", "Rules vary from village to village; these are the common ones."]}
    />
  );
}

function About() {
  return (
    <>
      <p>Dara is played by the Hausa and Zarma peoples of Nigeria and Niger, often on holes scooped in the sand. Matches draw crowds, and skilled players are well known in their towns.</p>
      <p>The drop phase is the real battle: experienced players set up positions where one step makes a three, then step back and forth to make it again and again.</p>
    </>
  );
}

function Art() {
  const cell = 52, ox = 27, oy = 20;
  const pos: [number, number, Side][] = [[0, 1, 0], [1, 1, 0], [3, 1, 0], [0, 3, 1], [1, 4, 1], [2, 3, 1], [2, 2, 0], [3, 4, 1], [4, 2, 0], [1, 5, 1], [4, 0, 1], [3, 3, 0]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--dr-sky)" />
      <rect x={ox - 10} y={oy - 10} width={C * cell + 20} height={R * cell + 20} rx="22" fill="var(--dr-board)" />
      {Array.from({ length: N }, (_, i) => {
        const x = ox + (i % C) * cell + cell / 2, y = oy + Math.floor(i / C) * cell + cell / 2;
        return <g key={i}><ellipse cx={x} cy={y + 1} rx={cell * 0.36} ry={cell * 0.33} fill="var(--dr-hole)" /><ellipse cx={x} cy={y - 2} rx={cell * 0.33} ry={cell * 0.27} fill="var(--dr-hole-deep)" opacity={0.5} /></g>;
      })}
      <line x1={ox + 1.5 * cell} y1={oy + 0.5 * cell} x2={ox + 1.5 * cell} y2={oy + 2.5 * cell} stroke="var(--dara)" strokeWidth="22" strokeLinecap="round" opacity="0.22" />
      {pos.map(([r, c, side], k) => <Piece key={k} x={ox + c * cell + cell / 2} y={oy + r * cell + cell / 2 - 1} r={14} side={side} />)}
    </svg>
  );
}

export const dara: GameDef<DState, DMove> = {
  id: 'dara',
  name: 'Dara',
  initial,
  turn,
  moves,
  play,
  outcome,
  evaluate,
  candidates,
  same,
  Board,
  Rules,
  About,
  Art,
  sides: ['Cowries', 'Stones'],
  Swatch,
  status: (s, you) => {
    const line = (side: Side) => (s.hand[side] ? `${s.hand[side]} to drop · ${onBoard(s, side)} down` : `${total(s, side)} pieces`);
    return { you: line(you), them: line((1 - you) as Side) };
  },
  theme: { accent: 'var(--dara)', tint: 'var(--dara-tint)', ink: 'var(--dara-ink)', sky: 'var(--dr-sky)', fade: 'var(--dara-fade)' },
  kicker: 'Nigeria · traditional',
  intro: 'Drop twelve pieces each, then step them to make lines of exactly three and pick off your rival’s pieces.',
  firstSide: 0,
};
