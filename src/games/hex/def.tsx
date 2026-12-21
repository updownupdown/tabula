import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { candidates, evaluate, HexState, initial, moves, N, outcome, play } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';
import { Prompt } from '../marks';

const hexPath = (cx: number, cy: number, R: number) => {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + (k * Math.PI) / 3;
    d += `${k ? 'L' : 'M'}${(cx + R * Math.cos(a)).toFixed(2)} ${(cy + R * Math.sin(a)).toFixed(2)}`;
  }
  return d + 'Z';
};

const COL = ['var(--hex-red)', 'var(--hex-blue)'];

function geometry(width: number, big = 1) {
  const W = Math.min(width, 460 * big);
  const w = (W - 28) / (N + (N - 1) / 2);
  const R = w / Math.sqrt(3);
  const x0 = 14 + w / 2, y0 = 14 + R;
  const H = y0 * 2 + (N - 1) * R * 1.5;
  const at = (i: number) => {
    const r = Math.floor(i / N), c = i % N;
    return [x0 + c * w + r * w / 2, y0 + r * R * 1.5];
  };
  return { W, H, w, R, at };
}

/** Same two-tap play as five in a row: the cells are small on a phone. */
function Board({ s, moves: legal, onMove, last, width }: GameBoardProps<HexState, number>) {
  const { W, H, w, R, at } = geometry(width, useBig());
  const [ghost, setGhost] = useState<number | null>(null);
  useEffect(() => setGhost(null), [s]);
  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!legal.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * W) / rect.width, y = ((e.clientY - rect.top) * H) / rect.height;
    let best = -1, bd = Infinity;
    for (let i = 0; i < N * N; i++) { const [cx, cy] = at(i); const d = (cx - x) ** 2 + (cy - y) ** 2; if (d < bd) { bd = d; best = i; } }
    if (best < 0 || bd > R * R * 1.3 || s.b[best]) return;
    if (ghost === best) { setGhost(null); onMove(best); } else setGhost(best);
  };
  const win = new Set(s.win ?? []);
  // Coloured edges: each side's two goal edges.
  const corner = (i: number, dx: number, dy: number) => { const [x, y] = at(i); return [x + dx, y + dy]; };
  const edge = (cells: number[], dx: number, dy: number) => cells.map((i) => corner(i, dx, dy)).map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const top = Array.from({ length: N }, (_, k) => k), bottom = top.map((k) => (N - 1) * N + k);
  const left = top.map((k) => k * N), right = top.map((k) => k * N + N - 1);
  const goal = s.turn === 0 ? 'top and bottom' : 'left and right';
  const say = !legal.length ? '' : ghost != null ? 'Tap again to play there, or tap another cell.' : `Tap a cell: you are joining ${goal}.`;
  return (
    <>
    <div style={{ width: W, borderRadius: 22, background: 'var(--hex-bed)', boxShadow: 'var(--lift), inset 0 0 0 1px rgba(0,0,0,.06)' }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerUp={tap} role="group" aria-label="Hex board" style={{ touchAction: 'manipulation' }}>
        {/* The walnut board: a rhombus under the cells, rounded by a thick stroke of the same colour. */}
        {(() => { const q = [at(0), at(N - 1), at(N * N - 1), at((N - 1) * N)]; const d = `M${q[0][0]} ${q[0][1]}L${q[1][0]} ${q[1][1]}L${q[2][0]} ${q[2][1]}L${q[3][0]} ${q[3][1]}Z`; return <path d={d} fill="var(--hex-board)" stroke="var(--hex-board)" strokeWidth={R * 2.3} strokeLinejoin="round" />; })()}
        <path d={edge(top, 0, -R * 1.25)} stroke={COL[0]} strokeWidth={5} strokeLinecap="round" fill="none" />
        <path d={edge(bottom, 0, R * 1.25)} stroke={COL[0]} strokeWidth={5} strokeLinecap="round" fill="none" />
        <path d={edge(left, -w * 0.62, R * 0.1)} stroke={COL[1]} strokeWidth={5} strokeLinecap="round" fill="none" />
        <path d={edge(right, w * 0.62, -R * 0.1)} stroke={COL[1]} strokeWidth={5} strokeLinecap="round" fill="none" />
        {s.b.map((v, i) => {
          const [cx, cy] = at(i);
          return (
            <g key={i}>
              <path d={hexPath(cx, cy, R - 0.8)} fill={v ? COL[v - 1] : 'var(--hex-cell)'} stroke="var(--hex-gap)" strokeWidth={1.6} className={i === last ? 'hex-drop' : undefined} />
              {v > 0 && <path d={hexPath(cx, cy - R * 0.08, R * 0.62)} fill="rgba(255,255,255,.14)" pointerEvents="none" />}
              {win.has(i) && <circle cx={cx} cy={cy} r={R * 0.26} fill="#fff" opacity={0.85} pointerEvents="none" className="hex-win" />}
            </g>
          );
        })}
        {last != null && s.b[last] > 0 && !win.size && (() => { const [cx, cy] = at(last); return <circle cx={cx} cy={cy} r={R * 0.2} fill="#fff" opacity={0.75} pointerEvents="none" />; })()}
        {ghost != null && (() => { const [cx, cy] = at(ghost); return <path d={hexPath(cx, cy, R - 1.5)} fill={COL[s.turn]} opacity={0.45} stroke="var(--ink)" strokeWidth={1.5} strokeDasharray="3 3" pointerEvents="none" />; })()}
      </svg>
    </div>
    <Prompt>{say}</Prompt>
    </>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><path d={hexPath(10, 10, 9)} fill={COL[side]} /></svg>
);

function Mini({ cells }: { cells: Record<number, number> }) {
  const n = 4, w = 12, R = w / Math.sqrt(3);
  const at = (i: number) => [8 + (i % n) * w + Math.floor(i / n) * w / 2, 8 + Math.floor(i / n) * R * 1.5];
  return (
    <svg width={72} height={46} viewBox="0 0 72 46" aria-hidden="true">
      {Array.from({ length: n * n }, (_, i) => { const [x, y] = at(i); return <path key={i} d={hexPath(x, y, R - 0.5)} fill={cells[i] ? COL[cells[i] - 1] : 'var(--hex-cell)'} stroke="var(--hex-gap)" />; })}
    </svg>
  );
}

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Join your two edges of the board with one unbroken chain before your opponent joins theirs."
      rules={[
        { show: <div className="ht-icon"><Mini cells={{ 1: 1, 5: 1, 8: 1, 13: 1, 6: 2, 10: 2 }} /></div>, text: "Take turns colouring one empty cell. Red tries to join the top and bottom edges with an unbroken chain; blue joins left and right." },
        { show: <div className="ht-icon"><Mini cells={{ 4: 2, 5: 2, 6: 2, 7: 2, 1: 1, 9: 1 }} /></div>, text: "The first chain to connect wins. Someone always does, so a game of Hex can never be drawn." },
      ]}
      notes={["The four corner cells touch two edges at once, so a corner counts for both sides’ chains.", "Moving first is a real advantage in Hex: with perfect play the first player always wins."]}
      controls={[["tap", "Tap a cell to try your colour there"], ["tap", "Tap it again to play"]]}
    />
  );
}

function About() {
  return (
    <>
      <p>Hex was invented twice: by the Danish poet and mathematician Piet Hein in 1942, and again by the mathematician John Nash in 1948, who showed that the first player can always win with perfect play (though nobody knows how on big boards).</p>
      <p>Chains don’t need to be straight. Two stones with two shared empty neighbours are already as good as joined: if one is taken, take the other.</p>
    </>
  );
}

function Art() {
  const w = 30, R = w / Math.sqrt(3), n = 9;
  const red = new Set([4, 12, 13, 21, 29, 30, 38]);
  const blue = new Set([19, 20, 22, 23, 27, 31]);
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--hex-sky)" />
      {Array.from({ length: n * 6 }, (_, i) => {
        const r = Math.floor(i / n), c = i % n;
        const x = 30 + c * w + r * w / 2, y = 26 + r * R * 1.5;
        return <path key={i} d={hexPath(x, y, R - 1)} fill={red.has(i) ? COL[0] : blue.has(i) ? COL[1] : 'var(--hex-cell)'} stroke="var(--hex-gap)" strokeWidth="1.6" />;
      })}
    </svg>
  );
}

export const hex: GameDef<HexState, number> = {
  id: 'hex',
  name: 'Hex',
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
  sides: ['Red', 'Blue'],
  theme: { accent: 'var(--hex)', tint: 'var(--hex-tint)', ink: 'var(--hex-ink)', sky: 'var(--hex-sky)', fade: 'var(--hex-fade)' },
  kicker: 'Denmark · 1942',
  intro: 'Red joins top to bottom, blue joins left to right. One cell at a time, and someone always gets through.',
  firstSide: 0,
};
