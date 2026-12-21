import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { captures, CENTRE, evaluate, initial, moves, N, onBoard, order, outcome, placing, play, S, same, SMove, SState, turn } from './rules';
import { FromMark, Ghost, Prompt, who } from '../marks';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';

/** Pale limestone pebbles against dark basalt ones, on a board scratched into sand. */
const Piece = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.2} rx={r} ry={r * 0.86} fill="rgba(0,0,0,.22)" />
    <ellipse cx={x} cy={y} rx={r} ry={r * 0.86} fill={side === 0 ? 'var(--sa-light)' : 'var(--sa-dark)'} stroke={side === 0 ? 'var(--sa-light-edge)' : 'var(--sa-dark-edge)'} strokeWidth={1.1} />
    <ellipse cx={x - r * 0.32} cy={y - r * 0.34} rx={r * 0.32} ry={r * 0.17} fill="#fff" opacity={side === 0 ? 0.6 : 0.18} />
  </g>
);

function Board({ s, moves: legal, onMove, last, prev, prevMove, you, width }: GameBoardProps<SState, SMove>) {
  const W = Math.min(width, 380 * useBig()), pad = W * 0.05, cell = (W - pad * 2) / S;
  const px = (i: number) => pad + (i % S) * cell + cell / 2, py = (i: number) => pad + Math.floor(i / S) * cell + cell / 2;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => { setSel(s.chain >= 0 ? s.chain : null); }, [s]);
  const drops = new Set(legal.filter((m) => m.f === -1).map((m) => m.t));
  const from = new Set(legal.filter((m) => m.f >= 0).map((m) => m.f));
  const stop = legal.find((m) => m.f === -2);
  const dests = new Map<number, SMove>();
  if (sel !== null) for (const m of legal) if (m.f === sel) dests.set(m.t, m);
  const me = s.turn + 1;
  const takes = (m: SMove) => { const b = s.b.slice(); b[m.f] = 0; b[m.t] = me; return captures(b, m.t, me).length > 0; };

  const tap = (i: number) => {
    if (!legal.length) return;
    if (sel !== null && dests.has(i)) { onMove(dests.get(i)!); return; }
    if (from.has(i) && s.chain < 0) { setSel(i === sel ? null : i); return; }
    if (drops.has(i)) onMove({ f: -1, t: i });
  };
  // The last move: where it started, where it landed, and what it took (kept until the next move).
  const pm = prevMove && prevMove.f !== -2 ? prevMove : null;
  const gone = prev && pm ? prev.b.map((v, i) => (v && !s.b[i] && i !== pm.f ? { i, side: (v - 1) as Side } : null)).filter((x): x is { i: number; side: Side } => !!x) : [];
  // Ring the pieces that can move when only some of them can (early on, most are boxed in).
  const ringMovable = sel === null && s.chain < 0 && from.size > 0 && from.size < onBoard(s, s.turn);
  // A side with no move was skipped: the same side moves again.
  const skipped = !!(prev && prevMove && prevMove.f !== -1 && s.chain < 0 && !placing(s) && !outcome(s) && turn(prev) === turn(s));

  let hint = '';
  const skipNote = skipped ? `${who((1 - s.turn) as Side, you)} had no move, so ${s.turn === you ? 'you go' : 'they go'} again.` : '';
  if (legal.length) {
    if (drops.size) hint = `Tap an empty square to place a piece (${s.placed === 0 ? 'two' : 'one more'} this turn). The centre stays empty.`;
    else if (s.chain >= 0) hint = 'This piece can capture again, or end your turn.';
    else if (skipNote) hint = `${skipNote} ${sel === null ? 'Tap a piece to move it.' : ''}`.trim();
    else if (sel !== null) hint = 'Tap a dot to step there. A red dot captures.';
    else {
      const took = gone.length && prev && prev.turn !== you ? `They took ${gone.length === 1 ? 'a piece' : `${gone.length} pieces`}. ` : '';
      hint = took + (ringMovable ? 'Tap a ringed piece to move it.' : 'Tap a piece to move it.');
    }
  } else if (skipNote) hint = skipNote;
  else if (gone.length && prev) hint = `${who(prev.turn, you)} took ${gone.length === 1 ? 'a piece' : `${gone.length} pieces`}.`;
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Seega board" style={{ borderRadius: 24, boxShadow: 'var(--lift)', background: 'var(--sa-board)' }}>
        {Array.from({ length: S + 1 }, (_, k) => (
          <g key={k} stroke="var(--sa-line)" strokeWidth={1.6} strokeLinecap="round">
            <line x1={pad + k * cell} y1={pad} x2={pad + k * cell} y2={W - pad} />
            <line x1={pad} y1={pad + k * cell} x2={W - pad} y2={pad + k * cell} />
          </g>
        ))}
        <path d={`M${px(CENTRE) - cell * 0.32} ${py(CENTRE) - cell * 0.32}l${cell * 0.64} ${cell * 0.64}M${px(CENTRE) + cell * 0.32} ${py(CENTRE) - cell * 0.32}l${-cell * 0.64} ${cell * 0.64}`} stroke="var(--sa-line)" strokeWidth={1.4} opacity={0.7} />
        {Array.from({ length: N }, (_, i) => {
          const x = px(i), y = py(i), v = s.b[i];
          const landed = last && last.t === i;
          const dm = dests.get(i);
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <rect x={x - cell / 2} y={y - cell / 2} width={cell} height={cell} fill="transparent" />
              {v > 0 && <g key={landed ? `m${s.ply}` : 'p'} className={landed ? 'sa-drop' : undefined}><Piece x={x} y={y} r={cell * 0.32} side={(v - 1) as Side} /></g>}
              {ringMovable && from.has(i) && <circle cx={x} cy={y} r={cell * 0.42} fill="none" stroke="var(--accent)" strokeWidth={1.6} opacity={0.55} />}
              {pm && pm.t === i && v > 0 && <circle cx={x} cy={y} r={cell * 0.07} fill="var(--accent)" opacity={0.85} pointerEvents="none" />}
              {pm && pm.f === i && !v && <FromMark x={x} y={y} r={cell * 0.3} />}
              {sel === i && <circle cx={x} cy={y} r={cell * 0.42} fill="none" stroke="var(--accent)" strokeWidth={2.8} />}
              {dm && dm.f >= 0 && <circle className="sa-dot" cx={x} cy={y} r={cell * 0.12} fill={takes(dm) ? 'var(--error)' : 'var(--accent)'} />}
              {sel === null && drops.has(i) && <circle cx={x} cy={y} r={cell * 0.07} fill="var(--accent)" opacity={0.4} />}
            </g>
          );
        })}
        {gone.map((g) => <Ghost key={`${s.ply}-${g.i}`} x={px(g.i)} y={py(g.i)} r={cell * 0.32}><Piece x={px(g.i)} y={py(g.i)} r={cell * 0.32} side={g.side} /></Ghost>)}
      </svg>
      <Prompt>{hint}</Prompt>
      {stop && <button className="pill-btn" onClick={() => onMove(stop)}>End turn</button>}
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
      goal="Capture every enemy piece by trapping them between two of yours."
      rules={[
        { text: "Each side has twelve pieces. Take turns placing two at a time on any empty square except the centre, until only the centre is left." },
        { text: "The second player moves first. A turn moves one piece one square up, down, left or right, onto an empty square." },
        { text: "Trap an enemy piece in a straight line between the piece you moved and another of yours, and it is captured. One move can capture in several directions at once." },
        { text: "After a capture, the same piece may keep moving as long as every step captures again. Capture all the enemy pieces to win." },
      ]}
      controls={[["tap", "Tap empty squares to place"], ["move", "Tap a piece, then a dot to step. A red dot captures."], ["button", "End turn stops a capturing run"]]}
      notes={["A piece on the centre square can’t be captured, and moving in between two enemy pieces is safe. A side that can’t move is skipped, and the other side moves again. After 25 moves each without a capture, or if neither side can move, whoever has more pieces wins; equal pieces is a draw. The same count decides a game that reaches 200 moves each, with every placed piece counting as a move. Rules vary from place to place; these follow the classic account."]}
    />
  );
}

function About() {
  return (
    <>
      <p>Seega was played across Egypt and North Africa, on boards scratched into the ground with pebbles or shards for pieces. A detailed account written in Cairo in the 1830s made it one of the best recorded traditional games of the region.</p>
      <p>Placement decides a lot: the board starts almost full, so the first moves out of the crowd, and who gets the centre, shape the whole game.</p>
    </>
  );
}

function Art() {
  const cell = 52, ox = 53, oy = 20;
  const pos: [number, number, Side][] = [[0, 0, 0], [0, 2, 1], [0, 3, 0], [1, 1, 1], [1, 2, 0], [1, 4, 1], [2, 0, 1], [2, 2, 0], [2, 3, 1], [3, 1, 0], [3, 3, 0], [3, 4, 1], [4, 0, 1], [4, 2, 1], [4, 3, 0]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--sa-sky)" />
      <rect x={ox - 12} y={oy - 12} width={S * cell + 24} height={S * cell + 24} rx="22" fill="var(--sa-board)" />
      {Array.from({ length: S + 1 }, (_, k) => (
        <g key={k} stroke="var(--sa-line)" strokeWidth="1.6">
          <line x1={ox + k * cell} y1={oy} x2={ox + k * cell} y2={oy + S * cell} />
          <line x1={ox} y1={oy + k * cell} x2={ox + S * cell} y2={oy + k * cell} />
        </g>
      ))}
      {pos.map(([r, c, side], k) => <Piece key={k} x={ox + c * cell + cell / 2} y={oy + r * cell + cell / 2} r={16} side={side} />)}
    </svg>
  );
}

export const seega: GameDef<SState, SMove> = {
  id: 'seega',
  name: 'Seega',
  initial,
  turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  same,
  Board,
  Rules,
  About,
  Art,
  sides: ['Limestone', 'Basalt'],
  Swatch,
  status: (s, you) => {
    const line = (side: Side) => (s.hand[side] ? `${s.hand[side]} to place · ${onBoard(s, side)} down` : `${onBoard(s, side)} pieces`);
    return { you: line(you), them: line((1 - you) as Side) };
  },
  theme: { accent: 'var(--seega)', tint: 'var(--seega-tint)', ink: 'var(--seega-ink)', sky: 'var(--sa-sky)', fade: 'var(--seega-fade)' },
  kicker: 'Egypt · traditional',
  intro: 'Fill the board two pieces at a time, then step out of the crowd to trap enemy pieces between two of yours.',
  firstSide: 0,
};
