import { useEffect, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { choose, evaluate, GoState, initial, moves, N, NB, NN, outcome, PASS, play } from './rules';
import { useBig } from '../../app/layout';
import { HowTo, Scene } from '../../app/HowTo';
import { Ghost, who } from '../marks';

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

/**
 * The crossings are close together on a phone, so the first tap shows a
 * faint stone where yours would go and a second tap plays it.
 */
function Board({ s, moves: legal, onMove, last, prev, prevMove, you, width }: GameBoardProps<GoState, number>) {
  const W = Math.min(width, 460 * useBig());
  const m = W / (N + 0.4);
  const off = m * 0.7;
  const myTurn = legal.length > 0;
  const ok = new Set(legal);
  const [preview, setPreview] = useState<number | null>(null);
  const [why, setWhy] = useState('');
  useEffect(() => { setPreview(null); setWhy(''); }, [s]);
  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!myTurn) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width, y = ((e.clientY - r.top) * W) / r.height;
    const c = Math.round((x - off) / m), rr = Math.round((y - off) / m);
    if (c < 0 || rr < 0 || c >= N || rr >= N) return;
    const i = rr * N + c;
    if (ok.has(i)) {
      setWhy('');
      if (preview === i) { setPreview(null); onMove(i); } else setPreview(i);
      return;
    }
    setPreview(null);
    if (s.b[i]) setWhy('');
    else if (i === s.ko) setWhy('Ko: you can’t retake straight back. Play elsewhere first.');
    else setWhy('A stone there would have no empty point beside it.');
  };
  const pos = (i: number) => [off + (i % N) * m, off + Math.floor(i / N) * m];
  const over = !!outcome(s);
  const own = over ? owners(s.b) : null;
  const passedNow = !over && s.passes === 1 && last === PASS;
  // Stones the last move captured: on the board before it, gone now.
  const gone = prev && prevMove !== null && prevMove !== PASS ? prev.b.map((v, i) => (v && !s.b[i] ? v : 0)) : null;
  const took = gone ? gone.filter(Boolean).length : 0;
  const say = why || (preview !== null ? 'Tap again to play there, or tap another crossing.'
    : passedNow ? 'They passed. Pass too to end the game and count.'
    : took && prev ? `${who(prev.turn, you)} captured ${took} ${took === 1 ? 'stone' : 'stones'}.`
    : myTurn ? 'Tap a crossing to play there, or pass.' : '');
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
          {gone && gone.map((v, i) => {
            if (!v) return null;
            const [x, y] = pos(i);
            return <Ghost key={`g${i}`} x={x} y={y} r={m * 0.46}><Stone cx={x} cy={y} r={m * 0.46} side={v - 1} /></Ghost>;
          })}
          {preview !== null && (() => { const [x, y] = pos(preview); return <><Stone cx={x} cy={y} r={m * 0.46} side={s.turn} ghost /><circle cx={x} cy={y} r={m * 0.56} fill="none" stroke="var(--accent)" strokeWidth={2} strokeDasharray="3 3" pointerEvents="none" /></>; })()}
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
        <span>{say}</span>
        {myTurn && <button className="pill-btn" onClick={() => onMove(PASS)}>Pass</button>}
      </div>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Stone cx={10} cy={9.5} r={8} side={side} /></svg>
);

function Rules() {
  const draw = (ch: string, s: number) => <Stone cx={s / 2} cy={s / 2} r={s * 0.42} side={ch === 'b' ? 0 : 1} />;
  const lines = (n: number) => (_k: number, s: number) => (
    <g><rect x={-3} y={-3} width={n * s + 6} height={n * s + 6} rx={s * 0.24} fill="var(--go-wood)" /><g stroke="var(--go-line)" strokeWidth={1}>{Array.from({ length: n }, (_, k) => <g key={k}><line x1={s / 2} x2={n * s - s / 2} y1={k * s + s / 2} y2={k * s + s / 2} /><line y1={s / 2} y2={n * s - s / 2} x1={k * s + s / 2} x2={k * s + s / 2} /></g>)}</g></g>
  );
  return (
    <HowTo
      puzzle={false}
      goal="Surround more of the board than your opponent, counting your stones and the empty points they enclose."
      rules={[
        { text: 'Take turns placing a stone on any empty crossing. Black goes first. Stones never move once placed.' },
        { show: <Scene bare draw={draw} cell={40} step={1300} frames={['.b./bwb/...', { g: '.b./bwb/.b.', m: '.../.r./...' }, '.b./b.b/.b.']} under={lines(3)} />, text: 'A stone or joined group needs at least one empty point beside it. Take its last one and the whole group is captured.' },
        { text: 'You can’t play where your stone would have no empty point, unless it captures. Nor can you retake a single stone straight back (ko): play elsewhere first. A small square marks the point you can’t retake this turn.' },
        { text: 'When neither side wants to play, both pass. You score your stones on the board plus the empty points only your stones surround. White gets 7½ extra for moving second.' },
      ]}
      controls={[['tap', 'Tap a crossing to try your stone there'], ['tap', 'Tap it again to play. Tap elsewhere to change your mind.'], ['button', 'Pass is under the board']]}
      notes={['The board is counted as it stands, so capture stones that can’t escape before you pass.', 'After 110 moves each the game stops and the board is counted as it stands.']}
    />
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
