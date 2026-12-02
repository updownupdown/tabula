import type { GameBoardProps, GameDef, Side } from '../kit';
import { choose, evaluate, GoState, initial, moves, N, NB, NN, outcome, PASS, play } from './rules';
import { useBig } from '../../app/layout';

const Stone = ({ cx, cy, r, side, ghost }: { cx: number; cy: number; r: number; side: number; ghost?: boolean }) => (
  <g opacity={ghost ? 0.5 : 1} pointerEvents="none">
    <circle cx={cx} cy={cy + r * 0.12} r={r} fill="rgba(0,0,0,.22)" />
    <circle cx={cx} cy={cy} r={r} fill={side === 0 ? 'var(--go-black)' : 'var(--go-white)'} />
    <circle cx={cx - r * 0.3} cy={cy - r * 0.32} r={r * 0.42} fill={side === 0 ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.7)'} />
  </g>
);

const HOSHI = [2 * N + 2, 2 * N + 6, 6 * N + 2, 6 * N + 6, 4 * N + 4];

/** Who owns each empty point once the game is over: 1 black, 2 white, 0 neither. */
function owners(b: number[]): number[] {
  const own = new Array(NN).fill(0), seen = new Array(NN).fill(false);
  for (let i = 0; i < NN; i++) {
    if (b[i] || seen[i]) continue;
    const region: number[] = [];
    let touch = 0;
    const q = [i];
    seen[i] = true;
    while (q.length) {
      const x = q.pop()!;
      region.push(x);
      for (const y of NB[x]) {
        if (!b[y]) { if (!seen[y]) { seen[y] = true; q.push(y); } } else touch |= b[y];
      }
    }
    if (touch === 1 || touch === 2) for (const x of region) own[x] = touch;
  }
  return own;
}

function Board({ s, moves: legal, onMove, last, width }: GameBoardProps<GoState, number>) {
  const W = Math.min(width, 460 * useBig());
  const m = W / (N + 0.4);
  const off = m * 0.7;
  const myTurn = legal.length > 0;
  const ok = new Set(legal);
  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!myTurn) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width, y = ((e.clientY - r.top) * W) / r.height;
    const c = Math.round((x - off) / m), rr = Math.round((y - off) / m);
    if (c < 0 || rr < 0 || c >= N || rr >= N) return;
    const i = rr * N + c;
    if (ok.has(i)) onMove(i);
  };
  const pos = (i: number) => [off + (i % N) * m, off + Math.floor(i / N) * m];
  const over = !!outcome(s);
  const own = over ? owners(s.b) : null;
  const passedNow = !over && s.passes === 1 && last === PASS;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <div style={{ width: W, borderRadius: 18, background: 'var(--go-wood)', boxShadow: 'var(--lift), inset 0 0 0 1px rgba(0,0,0,.08)' }}>
        <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerUp={tap} role="group" aria-label="Go board" style={{ touchAction: 'manipulation' }}>
          {Array.from({ length: N }, (_, k) => (
            <g key={k} stroke="var(--go-line)" strokeWidth={1}>
              <path d={`M${off} ${off + k * m}H${off + (N - 1) * m}`} />
              <path d={`M${off + k * m} ${off}V${off + (N - 1) * m}`} />
            </g>
          ))}
          {HOSHI.map((i) => { const [x, y] = pos(i); return <circle key={`h${i}`} cx={x} cy={y} r={m * 0.08} fill="var(--go-line)" />; })}
          {s.b.map((v, i) => {
            if (!v) return null;
            const [x, y] = pos(i);
            return <g key={`${i}-${v}`} className={i === last ? 'gomoku-drop' : undefined}><Stone cx={x} cy={y} r={m * 0.46} side={v - 1} /></g>;
          })}
          {own && own.map((o, i) => {
            if (!o) return null;
            const [x, y] = pos(i);
            return <rect key={`t${i}`} x={x - m * 0.15} y={y - m * 0.15} width={m * 0.3} height={m * 0.3} rx={m * 0.05} fill={o === 1 ? 'var(--go-black)' : 'var(--go-white)'} stroke="rgba(0,0,0,.25)" strokeWidth={0.8} className="go-own" />;
          })}
          {last != null && last !== PASS && s.b[last] > 0 && (() => { const [x, y] = pos(last); return <circle cx={x} cy={y} r={m * 0.15} fill="none" stroke={s.b[last] === 1 ? 'var(--go-white)' : 'var(--go-black)'} strokeWidth={2} pointerEvents="none" />; })()}
          {s.ko >= 0 && myTurn && (() => { const [x, y] = pos(s.ko); return <rect x={x - m * 0.14} y={y - m * 0.14} width={m * 0.28} height={m * 0.28} fill="none" stroke="var(--go-line)" strokeWidth={1.5} pointerEvents="none" />; })()}
        </svg>
      </div>
      <div className="go-under">
        <span>{passedNow ? 'They passed. Pass too to end the game and count.' : ''}</span>
        {myTurn && <button className="pill-btn" onClick={() => onMove(PASS)}>Pass</button>}
      </div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Stone cx={10} cy={9.5} r={8} side={side} /></svg>
);

/** A small diagram: rows of '.', 'x' (black), 'o' (white), '+' (marked empty point). */
function Mini({ rows }: { rows: string[] }) {
  const g = 11, n = rows[0].length, h = rows.length;
  return (
    <svg width={g * n + 6} height={g * h + 6} viewBox={`-3 -3 ${g * n + 6} ${g * h + 6}`} aria-hidden="true">
      <rect x={-3} y={-3} width={g * n + 6} height={g * h + 6} rx={4} fill="var(--go-wood)" />
      {rows.map((_, r) => <path key={`r${r}`} d={`M${g / 2} ${g / 2 + r * g}H${g / 2 + (n - 1) * g}`} stroke="var(--go-line)" strokeWidth={0.8} />)}
      {rows[0].split('').map((_, c) => <path key={`c${c}`} d={`M${g / 2 + c * g} ${g / 2}V${g / 2 + (h - 1) * g}`} stroke="var(--go-line)" strokeWidth={0.8} />)}
      {rows.flatMap((row, r) => row.split('').map((ch, c) => {
        const x = g / 2 + c * g, y = g / 2 + r * g;
        if (ch === 'x' || ch === 'o') return <Stone key={`${r}${c}`} cx={x} cy={y} r={4.6} side={ch === 'x' ? 0 : 1} />;
        if (ch === '+') return <circle key={`${r}${c}`} cx={x} cy={y} r={2.6} fill="var(--error)" />;
        return null;
      }))}
    </svg>
  );
}

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Mini rows={['.....', '.x.o.', '..x..', '.....']} /></span>Take turns placing a stone on any empty crossing. Black goes first. Stones never move once placed.</li>
        <li><span className="ic"><Mini rows={['.....', '..x..', '.x+x.', '..x..']} /></span>A stone or a joined group needs at least one empty point beside it. Take its last one and the whole group is captured.</li>
        <li><span className="ic"><Mini rows={['..o..', '.oxo.', '..+..', '.....']} /></span>You can't play where your stone would have no empty point, unless it captures. You also can't retake a single stone straight back (ko): play elsewhere first.</li>
        <li><span className="ic"><Mini rows={['xxo..', '.xo..', 'xxoo.', '.xo..']} /></span>When neither side wants to play, both pass. You score every stone you have on the board, plus every empty point only your stones surround. White gets 7½ extra for moving second.</li>
      </ul>
      <h3>Good to know</h3>
      <p>The board is counted as it stands, so capture any stones that can't escape before you pass. The computer does the same.</p>
      <h3>Controls</h3>
      <p>Tap a crossing to play there. The Pass button is under the board.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Go was being played in China by the 4th century BCE, and is probably the oldest board game still played in its original form. It travelled to Korea and Japan, where it became an art with professional players and schools.</p>
      <p>The full board is 19×19. Players learning the game, and quick games among strong ones, use the 9×9 board here: the same rules, with every fight close together.</p>
      <p>Corners are easiest to make safe, then sides, then the centre. Two separate empty points inside a group (two “eyes”) make it impossible to capture.</p>
    </>
  );
}

function Art() {
  const g = 34, ox = 47, oy = 14;
  const black = [[1, 2], [2, 2], [2, 4], [3, 3], [4, 2], [1, 5], [3, 6]];
  const white = [[2, 3], [1, 3], [3, 4], [2, 5], [4, 4], [4, 5]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--go-sky)" />
      <rect x={ox - 20} y={oy - 20} width={g * 8 + 40} height={g * 8 + 40} rx="12" fill="var(--go-wood)" />
      {Array.from({ length: 9 }, (_, k) => <path key={`v${k}`} d={`M${ox + k * g} ${oy}V${oy + 8 * g}`} stroke="var(--go-line)" />)}
      {Array.from({ length: 9 }, (_, k) => <path key={`h${k}`} d={`M${ox} ${oy + k * g}H${ox + 8 * g}`} stroke="var(--go-line)" />)}
      {[[2, 2], [2, 6], [6, 2], [6, 6], [4, 4]].map(([r, c]) => <circle key={`s${r}${c}`} cx={ox + c * g} cy={oy + r * g} r={3} fill="var(--go-line)" />)}
      {black.map(([r, c]) => <Stone key={`b${r}${c}`} cx={ox + c * g} cy={oy + r * g} r={15} side={0} />)}
      {white.map(([r, c]) => <Stone key={`w${r}${c}`} cx={ox + c * g} cy={oy + r * g} r={15} side={1} />)}
    </svg>
  );
}

export const go: GameDef<GoState, number> = {
  id: 'go',
  name: 'Go',
  initial,
  turn: (s) => s.turn,
  moves,
  play,
  outcome,
  evaluate,
  choose,
  same: (a, b) => a === b,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['Black', 'White'],
  status: (s, you) => ({ you: `${s.caps[you]} captured`, them: `${s.caps[1 - you]} captured` }),
  theme: { accent: 'var(--go)', tint: 'var(--go-tint)', ink: 'var(--go-ink)', sky: 'var(--go-sky)', fade: 'var(--go-fade)' },
  kicker: 'China · 4th century BCE',
  intro: 'Surround more of the board than your rival. Simple to learn, and the 9×9 board keeps every fight close.',
  firstSide: 0,
};
