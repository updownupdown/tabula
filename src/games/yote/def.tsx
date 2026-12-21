import { useEffect, useMemo, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { C, candidates, evaluate, initial, moves, N, order, outcome, play, R, same, total, turn, YMove, YState } from './rules';
import { useBig } from '../../app/layout';
import { FromMark, Ghost, Prompt, who } from '../marks';
import { HowTo } from '../../app/HowTo';

/** Pebbles (light) and short sticks (dark), as the game is played in the sand. */
const Piece = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => side === 0 ? (
  <g>
    <ellipse cx={x} cy={y + r * 0.22} rx={r} ry={r * 0.8} fill="rgba(0,0,0,.22)" />
    <ellipse cx={x} cy={y} rx={r} ry={r * 0.82} fill="var(--yt-pebble)" stroke="var(--yt-pebble-edge)" strokeWidth={1.1} />
    <ellipse cx={x - r * 0.3} cy={y - r * 0.3} rx={r * 0.34} ry={r * 0.18} fill="#fff" opacity={0.45} />
  </g>
) : (
  <g transform={`rotate(-35 ${x} ${y})`}>
    <rect x={x - r * 1.05} y={y - r * 0.32 + r * 0.22} width={r * 2.1} height={r * 0.64} rx={r * 0.32} fill="rgba(0,0,0,.24)" />
    <rect x={x - r * 1.05} y={y - r * 0.32} width={r * 2.1} height={r * 0.64} rx={r * 0.32} fill="var(--yt-stick)" stroke="var(--yt-stick-edge)" strokeWidth={1.1} />
    <path d={`M${x - r * 0.6} ${y - r * 0.08}h${r * 0.5}M${x + r * 0.2} ${y + r * 0.1}h${r * 0.5}`} stroke="var(--yt-stick-edge)" strokeWidth={0.9} strokeLinecap="round" opacity={0.6} />
  </g>
);

function Board({ s, moves: legal, onMove, last, prev, prevMove, you, width }: GameBoardProps<YState, YMove>) {
  const W = Math.min(width, 390 * useBig()), pad = W * 0.05, cell = (W - pad * 2) / C, H = pad * 2 + cell * R;
  const px = (i: number) => pad + (i % C) * cell + cell / 2, py = (i: number) => pad + Math.floor(i / C) * cell + cell / 2;
  const [sel, setSel] = useState<number | null>(null);
  const [pend, setPend] = useState<YMove | null>(null);
  useEffect(() => { setSel(null); setPend(null); }, [s]);
  const me = s.turn + 1;
  const places = new Set(legal.filter((m) => m.f < 0).map((m) => m.t));
  const from = new Set(legal.filter((m) => m.f >= 0).map((m) => m.f));
  const dests = new Map<number, YMove>();
  if (sel !== null) for (const m of legal) if (m.f === sel && !dests.has(m.t)) dests.set(m.t, m);
  const bonusOpts = pend ? legal.filter((m) => m.f === pend.f && m.t === pend.t && m.cap === pend.cap) : [];
  // The board shown while the bonus removal is being chosen.
  const b = useMemo(() => {
    if (!pend) return s.b;
    const nb = s.b.slice();
    nb[pend.t] = me; nb[pend.f] = 0; nb[pend.cap!] = 0;
    return nb;
  }, [s, pend, me]);

  const tap = (i: number) => {
    if (!legal.length) return;
    if (pend) {
      const m = bonusOpts.find((x) => x.bonus === i);
      if (m) onMove(m);
      return;
    }
    if (sel !== null && dests.has(i)) {
      const m = dests.get(i)!;
      if (m.cap === undefined) { onMove(m); return; }
      const opts = legal.filter((x) => x.f === m.f && x.t === m.t && x.cap === m.cap);
      if (opts.length === 1) onMove(opts[0]); else setPend(m);
      return;
    }
    if (from.has(i)) { setSel(i === sel ? null : i); return; }
    if (places.has(i)) { const m = legal.find((x) => x.f < 0 && x.t === i)!; onMove(m); }
  };
  const fromHand = bonusOpts.find((m) => m.bonus === -1);
  // The last move, kept until the next one: where it came from, where it went, what it took.
  const pm = prevMove;
  const gone = prev && pm && pm.cap !== undefined
    ? [pm.cap, ...(pm.bonus !== null && pm.bonus !== undefined && pm.bonus >= 0 ? [pm.bonus] : [])].map((i) => ({ i, side: (prev.b[i] - 1) as Side })).filter((g) => g.side >= 0)
    : [];
  let what = '';
  if (prev && pm && pm.cap !== undefined) {
    const mover = who(prev.turn, you);
    if (pm.bonus === -1) what = prev.turn === you ? 'You jumped and took one from their hand too.' : 'They jumped and took one from your hand too.';
    else what = `${mover} took ${gone.length === 2 ? 'two pieces' : 'a piece'}.`;
  }

  let hint = '';
  if (legal.length) {
    if (pend) hint = 'You took a piece. Now remove one more: tap any ringed piece' + (fromHand ? ', or take one from their hand.' : '.');
    else if (sel !== null) hint = 'Step to a dot, or jump a neighbour to take it.';
    else hint = (prev && prev.turn !== you && what ? `${what} ` : '') + (s.hand[s.turn] > 0 ? 'Place a piece on an empty square, or tap a piece to move it.' : 'Tap a piece to move it.');
  } else hint = what;
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Yoté board" style={{ borderRadius: 24, boxShadow: 'var(--lift)', background: 'var(--yt-board)' }}>
        {Array.from({ length: N }, (_, i) => {
          const x = px(i), y = py(i), v = b[i];
          const landed = last && last.t === i && !pend;
          const target = pend && bonusOpts.some((m) => m.bonus === i);
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <rect x={x - cell / 2} y={y - cell / 2} width={cell} height={cell} fill="transparent" />
              <ellipse cx={x} cy={y + 1} rx={cell * 0.36} ry={cell * 0.33} fill="var(--yt-hole)" />
              <ellipse cx={x} cy={y - cell * 0.04} rx={cell * 0.34} ry={cell * 0.28} fill="var(--yt-hole-deep)" opacity={0.5} />
              {v > 0 && <g key={landed ? `m${s.ply}` : 'p'} className={landed ? 'yt-drop' : undefined}><Piece x={x} y={y - 1} r={cell * 0.27} side={(v - 1) as Side} /></g>}
              {!pend && pm && pm.t === i && v > 0 && <circle cx={x} cy={y - 1} r={cell * 0.06} fill="var(--accent)" opacity={0.9} pointerEvents="none" />}
              {!pend && pm && pm.f === i && !v && <FromMark x={x} y={y} r={cell * 0.3} />}
              {sel === i && <circle cx={x} cy={y} r={cell * 0.42} fill="none" stroke="var(--accent)" strokeWidth={2.8} />}
              {!pend && dests.has(i) && (dests.get(i)!.cap !== undefined
                ? <circle className="yt-dot" cx={x} cy={y} r={cell * 0.15} fill="var(--error)" />
                : <circle className="yt-dot" cx={x} cy={y} r={cell * 0.12} fill="var(--accent)" />)}
              {!pend && sel === null && places.has(i) && <circle cx={x} cy={y} r={cell * 0.06} fill="var(--accent)" opacity={0.35} />}
              {target && <circle className="yt-dot" cx={x} cy={y} r={cell * 0.42} fill="none" stroke="var(--error)" strokeWidth={2.6} />}
            </g>
          );
        })}
        {!pend && gone.map((g) => !b[g.i] && <Ghost key={`${g.i}-${s.ply}`} x={px(g.i)} y={py(g.i) - 1} r={cell * 0.27}><Piece x={px(g.i)} y={py(g.i) - 1} r={cell * 0.27} side={g.side} /></Ghost>)}
      </svg>
      <Prompt>{hint}</Prompt>
      {pend && (
        <div style={{ display: 'flex', gap: 8 }}>
          {fromHand && <button className="pill-btn" onClick={() => onMove(fromHand)}>Take one from their hand</button>}
          <button className="pill-btn" onClick={() => setPend(null)}>Back</button>
        </div>
      )}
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
      goal="Take every one of your opponent’s pieces, on the board and in hand."
      rules={[
        { text: "The board starts empty. Each side holds twelve pieces in hand." },
        { text: "On your turn, do one thing: place a piece from your hand on any empty square, or step a piece one square up, down, left or right." },
        { text: "Or jump: leap over a next-door enemy piece, in a straight line, to the empty square beyond. The jumped piece is taken." },
        { text: "Every capture also lets you remove one more enemy piece of your choice: any one on the board, or one from their hand." },
        { text: "Lose every piece, on the board and in hand, and you lose. If you can’t place, step or jump on your turn, you lose too." },
        { text: "After 25 moves each with no capture and no placing, or 130 moves each in all, whoever has more pieces wins; equal pieces is a draw." },
      ]}
      controls={[["tap", "Tap an empty square to place"], ["move", "Tap a piece, then a dot to step, or a red dot to jump"], ["tap", "After a jump, tap one more piece to take, or take from their hand"]]}
      notes={["Taking is never forced. Because each capture costs two pieces, games swing fast; keeping pieces in hand is a strong reserve, since they can appear anywhere."]}
    />
  );
}

function About() {
  return (
    <>
      <p>Yoté is played across West Africa, especially in Senegal and the Gambia, often on holes scooped in the sand with pebbles against short sticks. Games are quick, loud and frequently played for stakes.</p>
      <p>The double capture makes it ruthless: one careless step can cost two pieces, and the side with more in hand often has the last word.</p>
    </>
  );
}

function Art() {
  const cell = 52, ox = 27, oy = 20;
  const pos: [number, number, Side][] = [[0, 1, 1], [1, 3, 1], [1, 4, 0], [2, 2, 0], [2, 3, 1], [3, 1, 0], [3, 4, 1], [4, 2, 0], [0, 5, 0]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--yt-sky)" />
      <rect x={ox - 10} y={oy - 10} width={C * cell + 20} height={R * cell + 20} rx="22" fill="var(--yt-board)" />
      {Array.from({ length: N }, (_, i) => {
        const x = ox + (i % C) * cell + cell / 2, y = oy + Math.floor(i / C) * cell + cell / 2;
        return <g key={i}><ellipse cx={x} cy={y + 1} rx={cell * 0.36} ry={cell * 0.33} fill="var(--yt-hole)" /><ellipse cx={x} cy={y - 2} rx={cell * 0.34} ry={cell * 0.28} fill="var(--yt-hole-deep)" opacity={0.5} /></g>;
      })}
      {pos.map(([r, c, side], k) => <Piece key={k} x={ox + c * cell + cell / 2} y={oy + r * cell + cell / 2 - 1} r={14} side={side} />)}
    </svg>
  );
}

export const yote: GameDef<YState, YMove> = {
  id: 'yote',
  name: 'Yoté',
  initial,
  turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  candidates,
  same,
  Board,
  Rules,
  About,
  Art,
  sides: ['Pebbles', 'Sticks'],
  Swatch,
  status: (s, you) => {
    const line = (side: Side) => `${s.hand[side]} in hand · ${total(s, side) - s.hand[side]} on board`;
    return { you: line(you), them: line((1 - you) as Side) };
  },
  theme: { accent: 'var(--yote)', tint: 'var(--yote-tint)', ink: 'var(--yote-ink)', sky: 'var(--yt-sky)', fade: 'var(--yote-fade)' },
  kicker: 'West Africa · traditional',
  intro: 'Place, step and jump in the sand; every capture takes a second piece too.',
  firstSide: 0,
};
