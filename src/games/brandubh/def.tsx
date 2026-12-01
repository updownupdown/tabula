import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { A, captures, CORNERS, D, evaluate, initial, K, moves, N, order, outcome, play, TaflMove, TaflState, THRONE } from './rules';

const Piece = ({ x, y, r, kind }: { x: number; y: number; r: number; kind: number }) => {
  const dark = kind === A;
  return (
    <g>
      <ellipse cx={x} cy={y + r * 0.22} rx={r} ry={r * 0.9} fill="rgba(0,0,0,.28)" />
      <circle cx={x} cy={y} r={r} fill={dark ? 'var(--bd-dark)' : 'var(--bd-light)'} stroke={dark ? 'var(--bd-dark-edge)' : 'var(--bd-light-edge)'} strokeWidth={1.2} />
      <circle cx={x} cy={y} r={r * 0.62} fill="none" stroke={dark ? 'var(--bd-dark-edge)' : 'var(--bd-light-edge)'} strokeOpacity={0.6} strokeWidth={1} />
      {kind === K && <path d={`M${x - r * 0.48} ${y + r * 0.28}L${x - r * 0.52} ${y - r * 0.3}L${x - r * 0.2} ${y - r * 0.04}L${x} ${y - r * 0.44}L${x + r * 0.2} ${y - r * 0.04}L${x + r * 0.52} ${y - r * 0.3}L${x + r * 0.48} ${y + r * 0.28}Z`} fill="var(--bd-gold)" stroke="var(--bd-gold-edge)" strokeWidth={0.9} strokeLinejoin="round" />}
    </g>
  );
};

/** A small knotwork square for the throne and the corners. */
const Knot = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g stroke="var(--bd-mark)" strokeWidth={1.4} fill="none" opacity={0.8}>
    <rect x={x + s * 0.16} y={y + s * 0.16} width={s * 0.68} height={s * 0.68} rx={s * 0.12} />
    {[[0.5, 0.33], [0.67, 0.5], [0.5, 0.67], [0.33, 0.5]].map(([a, b], k) => <circle key={k} cx={x + s * a} cy={y + s * b} r={s * 0.12} />)}
  </g>
);

function Board({ s, moves: legal, onMove, last, width }: GameBoardProps<TaflState, TaflMove>) {
  const W = Math.min(width, 440);
  const pad = 10, sq = (W - pad * 2) / N;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [s]);
  const from = new Set(legal.map((m) => m.f));
  const dests = new Map<number, TaflMove>();
  if (sel !== null) for (const m of legal) if (m.f === sel) dests.set(m.t, m);
  const tap = (i: number) => {
    if (!legal.length) return;
    if (from.has(i)) { setSel(i === sel ? null : i); return; }
    const m = dests.get(i);
    if (m) onMove(m);
  };
  const x0 = (i: number) => pad + (i % N) * sq, y0 = (i: number) => pad + Math.floor(i / N) * sq;
  // Pieces the last move took, to fade them out where they stood.
  const [gone, setGone] = useState<{ i: number; kind: number; n: number }[]>([]);
  const [prev, setPrev] = useState(s);
  if (prev !== s) {
    setPrev(s);
    const g: { i: number; kind: number; n: number }[] = [];
    if (s.n === prev.n + 1 && last) for (let i = 0; i < N * N; i++) if (prev.b[i] && !s.b[i] && i !== last.f) g.push({ i, kind: prev.b[i], n: s.n });
    setGone(g);
  }
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label="Brandubh board" style={{ borderRadius: 20, boxShadow: 'var(--lift)', background: 'var(--bd-frame)' }}>
        {Array.from({ length: N * N }, (_, i) => {
          const x = x0(i), y = y0(i), v = s.b[i];
          const special = i === THRONE || CORNERS.includes(i);
          const isDest = dests.has(i);
          const take = isDest && captures(s.b, dests.get(i)!).length > 0;
          return (
            <g key={i} onClick={() => tap(i)} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <rect x={x + 1} y={y + 1} width={sq - 2} height={sq - 2} rx={sq * 0.14} fill={special ? 'var(--bd-special)' : (Math.floor(i / N) + (i % N)) % 2 ? 'var(--bd-sq)' : 'var(--bd-sq-2)'} />
              {special && <Knot x={x} y={y} s={sq} />}
              {last && (i === last.f || i === last.t) && <rect x={x + 1} y={y + 1} width={sq - 2} height={sq - 2} rx={sq * 0.14} fill="var(--brandubh)" opacity={0.18} />}
              {v > 0 && <g key={last && last.t === i ? `m${s.n}` : 'p'} className={last && last.t === i ? 'bd-slide' : undefined}><Piece x={x + sq / 2} y={y + sq / 2 - 1} r={sq * 0.34} kind={v} /></g>}
              {sel === i && <circle cx={x + sq / 2} cy={y + sq / 2 - 1} r={sq * 0.42} fill="none" stroke="var(--brandubh)" strokeWidth={3} />}
              {sel === null && from.has(i) && s.b[i] === K && <circle cx={x + sq / 2} cy={y + sq / 2 - 1} r={sq * 0.42} fill="none" stroke="var(--brandubh)" strokeOpacity={0.5} strokeWidth={1.6} />}
              {isDest && <circle cx={x + sq / 2} cy={y + sq / 2} r={sq * (take ? 0.17 : 0.13)} fill={take ? 'var(--bd-take)' : 'var(--brandubh)'} opacity={0.9} />}
            </g>
          );
        })}
        {gone.map((g) => <g key={`${g.i}-${g.n}`} className="bd-gone" pointerEvents="none"><Piece x={x0(g.i) + sq / 2} y={y0(g.i) + sq / 2 - 1} r={sq * 0.34} kind={g.kind} /></g>)}
      </svg>
      <div className="muted" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>
        {legal.length ? (sel === null ? 'Tap a piece to move it.' : 'Now tap where it goes, in a straight line.') : ''}
      </div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={9.5} r={8} kind={side === 0 ? A : K} /></svg>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Swatch side={1} size={30} /></span>The king starts on the throne in the middle with four defenders. Eight attackers surround them and move first.</li>
        <li><span className="ic"><svg width="34" height="20" viewBox="0 0 34 20" aria-hidden="true"><Piece x={7} y={10} r={6} kind={A} /><path d="M15 10h16M27 6l4 4-4 4" fill="none" stroke="var(--brandubh-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>Every piece moves any distance in a straight line, like a rook, without jumping. Only the king may stop on the throne or a corner.</li>
        <li><span className="ic"><svg width="44" height="20" viewBox="0 0 44 20" aria-hidden="true"><Piece x={8} y={10} r={6} kind={A} /><Piece x={22} y={10} r={6} kind={D} /><Piece x={36} y={10} r={6} kind={A} /></svg></span>Trap an enemy piece between two of yours, across or down, to take it. A corner, or the empty throne, can stand in for one of yours. The king helps capture.</li>
      </ul>
      <h3>Winning</h3>
      <p>The defenders win if the king reaches any corner. The attackers win by capturing the king: two attackers on opposite sides out in the open, three beside the throne, or all four around it on the throne. A side with no move loses.</p>
      <h3>Controls</h3>
      <p>Tap a piece, then where it goes. Larger dots mark moves that capture.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Tafl games were played across the Norse world for centuries before chess arrived. Brandubh, meaning roughly “black raven”, is the Irish one, played on a small seven by seven board. A wooden board found at Ballinderry in Ireland, from around the 10th century, may have been one.</p>
      <p>No full rulebook survived, so the rules here are a modern reconstruction, the version most players use today. The two sides are unequal on purpose: the attackers have numbers, the king has speed.</p>
    </>
  );
}

function Art() {
  const sq = 46, ox = 22, oy = -14;
  const pieces: [number, number, number][] = [[3, 0, A], [3, 1, A], [0, 3, A], [1, 3, A], [5, 3, A], [3, 5, A], [6, 3, A], [2, 3, D], [3, 2, D], [4, 2, D], [3, 4, D], [3, 3, K]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--bd-sky)" />
      {Array.from({ length: 49 }, (_, i) => {
        const r = Math.floor(i / N), c = i % N;
        const special = i === THRONE || CORNERS.includes(i);
        return <g key={i}><rect x={ox + c * sq + 1.5} y={oy + r * sq + 1.5} width={sq - 3} height={sq - 3} rx="7" fill={special ? 'var(--bd-special)' : (r + c) % 2 ? 'var(--bd-sq)' : 'var(--bd-sq-2)'} />{special && <Knot x={ox + c * sq} y={oy + r * sq} s={sq} />}</g>;
      })}
      {pieces.map(([r, c, k], n) => <Piece key={n} x={ox + (c + 0.5) * sq} y={oy + (r + 0.5) * sq} r={15} kind={k} />)}
    </svg>
  );
}

export const brandubh: GameDef<TaflState, TaflMove> = {
  id: 'brandubh',
  name: 'Brandubh',
  initial,
  turn: (s) => s.turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  same: (a, b) => a.f === b.f && a.t === b.t,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['Attackers', 'Defenders'],
  status: (s, you) => {
    const a = s.b.filter((x) => x === A).length, d = s.b.filter((x) => x === D).length;
    const att = `${a} attacker${a === 1 ? '' : 's'}`, def = `King and ${d} defender${d === 1 ? '' : 's'}`;
    return you === 0 ? { you: att, them: def } : { you: def, them: att };
  },
  theme: { accent: 'var(--brandubh)', tint: 'var(--brandubh-tint)', ink: 'var(--brandubh-ink)', sky: 'var(--bd-sky)', fade: 'var(--brandubh-fade)' },
  kicker: 'Ireland · 10th century',
  intro: 'A king, four defenders, and eight attackers on a small Irish board. Get the king to a corner, or trap him before he does.',
  firstSide: 0,
};
