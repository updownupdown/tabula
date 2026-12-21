import { useEffect, useMemo, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { after, BAR, BGMove, BGState, candidates, chance, evaluate, HOME, initial, moves, order, outcome, pips, play, resultKey, same, sequences, Step, turn } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';
import { FromMark, Ghost, Prompt, who } from '../marks';

const Checker = ({ x, y, r, side }: { x: number; y: number; r: number; side: Side }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.18} rx={r} ry={r * 0.92} fill="rgba(0,0,0,.28)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--bg-light)' : 'var(--bg-dark)'} stroke={side === 0 ? 'var(--bg-light-edge)' : 'var(--bg-dark-edge)'} strokeWidth={1.1} />
    <circle cx={x} cy={y} r={r * 0.64} fill="none" stroke={side === 0 ? 'var(--bg-light-edge)' : 'var(--bg-dark-edge)'} strokeOpacity={0.55} strokeWidth={1} />
  </g>
);

const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]], 2: [[0.28, 0.28], [0.72, 0.72]], 3: [[0.26, 0.26], [0.5, 0.5], [0.74, 0.74]],
  4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]], 5: [[0.26, 0.26], [0.74, 0.26], [0.5, 0.5], [0.26, 0.74], [0.74, 0.74]],
  6: [[0.28, 0.24], [0.72, 0.24], [0.28, 0.5], [0.72, 0.5], [0.28, 0.76], [0.72, 0.76]],
};
export const Die = ({ n, used, size = 34, k = 0, still }: { n: number; used?: boolean; size?: number; k?: number; still?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 34 34" className={still ? undefined : 'bg-die'} style={{ opacity: used ? 0.3 : 1, transition: 'opacity 200ms ease', animationDelay: `${k * 60}ms` }} aria-label={`${n}`}>
    <rect x="1.5" y="1.5" width="31" height="31" rx="8" fill="var(--bg-die)" stroke="var(--bg-die-edge)" strokeWidth="1.2" />
    {PIPS[n].map(([a, b], i) => <circle key={i} cx={1.5 + a * 31} cy={1.5 + b * 31} r="3" fill="var(--bg-pip)" />)}
  </svg>
);

const sameStep = (a: Step, b: Step) => a.f === b.f && a.t === b.t && a.d === b.d;
/** "5-3", or "double 4s". */
const rollName = (d: number[]) => (d.length === 4 ? `double ${d[0]}s` : `${d[0]}-${d[1]}`);

/** What the last turn did: where checkers left, where they landed, and what they hit. */
function lastTurn(prev: BGState, steps: Step[]) {
  const side = prev.side;
  const froms = steps.map((x) => x.f), tos = steps.map((x) => x.t);
  // A checker that moved twice counts once, from its start to its end.
  for (let k = froms.length - 1; k >= 0; k--) {
    const j = tos.indexOf(froms[k]);
    if (j >= 0) { froms.splice(k, 1); tos.splice(j, 1); }
  }
  const hits: number[] = [];
  steps.forEach((x, k) => {
    if (x.t === HOME) return;
    const b = after(prev, steps.slice(0, k)).b;
    if (b[x.t] === (side === 0 ? -1 : 1)) hits.push(x.t);
  });
  const tally = (xs: number[]) => { const m = new Map<number, number>(); for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1); return m; };
  return { side, froms: tally(froms), tos: tally(tos), hits };
}

function Board({ s, moves: legal, onMove, last, prev, prevMove, you, width, roll }: GameBoardProps<BGState, BGMove>) {
  const W = Math.min(width, 460 * useBig());
  const w = W / 14, H = w * 11.5, r = w * 0.43;
  const [seq, setSeq] = useState<Step[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => { setSeq([]); setSel(null); }, [s]);
  const all = useMemo(() => (legal.length && s.dice ? sequences(s) : []), [s, legal.length]);
  const full = all.length ? all[0].length : 0;
  const cur = after(s, seq);
  const view = { ...s, ...cur };
  const next: Step[] = [];
  for (const q of all) if (q.length > seq.length && seq.every((x, k) => sameStep(x, q[k])) && !next.some((x) => sameStep(x, q[seq.length]))) next.push(q[seq.length]);
  const pass = legal.find((m) => 'steps' in m && !m.steps.length);
  const me = s.side;
  const sources = new Set(next.map((x) => x.f));
  const active = sel !== null && sources.has(sel) ? sel : sources.size === 1 ? [...sources][0] : null;
  const dests = next.filter((x) => x.f === active).sort((a, b) => a.d - b.d);
  // The last turn, shown until the next one starts.
  const lt = useMemo(() => (prev?.dice && prevMove && 'steps' in prevMove ? lastTurn(prev, prevMove.steps) : null), [prev, prevMove]);
  const showLast = lt && !seq.length;

  // Draw with your home board at the bottom right.
  const flip = you === 1;
  const disp = (i: number) => (flip ? 23 - i : i);
  const colOf = (q: number) => { const c = q < 12 ? 11 - q : q - 12; return c < 6 ? c : c + 1; };
  const px = (i: number) => (colOf(disp(i)) + 0.5) * w;
  const bottom = (i: number) => disp(i) < 12;
  const stackY = (i: number, k: number) => (bottom(i) ? H - r - 3 - k * r * 1.9 : r + 3 + k * r * 1.9);
  const barX = 6.5 * w, trayX = 13.5 * w;
  const sideAtBottom: Side = you;

  const tap = (i: number) => {
    if (!next.length) return;
    const d = dests.find((x) => x.t === i);
    if (d) { push(d); return; }
    if (sources.has(i)) setSel(i === sel ? null : i);
  };
  const push = (st: Step) => {
    const n = [...seq, st];
    setSel(null);
    if (n.length === full) {
      const key = resultKey(s, n);
      const m = legal.find((x) => 'steps' in x && resultKey(s, x.steps) === key);
      if (m) { onMove(m); return; }
    }
    setSeq(n);
  };

  const els: React.ReactElement[] = [];
  for (let i = 0; i < 24; i++) {
    const x = px(i), b = bottom(i), tipY = b ? H - w * 4.9 : w * 4.9, baseY = b ? H : 0;
    const dark = (disp(i) % 2 === 0) !== b;
    const isDest = dests.some((d) => d.t === i), isSrc = sources.has(i);
    els.push(<g key={`p${i}`} onClick={() => tap(i)} style={{ cursor: next.length ? 'pointer' : 'default' }}>
      <rect x={x - w / 2} y={b ? H / 2 : 0} width={w} height={H / 2} fill="transparent" />
      <path d={`M${x - w * 0.46} ${baseY}L${x} ${tipY}L${x + w * 0.46} ${baseY}Z`} fill={dark ? 'var(--bg-point)' : 'var(--bg-point-2)'} />
      {isDest && <path d={`M${x - w * 0.46} ${baseY}L${x} ${tipY}L${x + w * 0.46} ${baseY}Z`} fill="var(--accent)" opacity={0.28} className="bg-dest" />}
    </g>);
    const n = Math.abs(view.b[i]), side: Side = view.b[i] > 0 ? 0 : 1;
    for (let k = 0; k < Math.min(n, 5); k++) {
      const top = k === Math.min(n, 5) - 1;
      const fresh = top && last && 'steps' in last && last.steps.some((x) => x.t === i) && !seq.length;
      els.push(<g key={`c${i}-${k}-${fresh ? s.n : ''}`} className={fresh ? 'bg-land' : undefined} pointerEvents="none"><Checker x={x} y={stackY(i, k)} r={r} side={side} /></g>);
    }
    const landed = showLast ? Math.min(lt.tos.get(i) ?? 0, n, n > 5 ? 4 : 5) : 0;
    // (On a tall stack the top checker carries the count, so the marks start one lower.)
    for (let k = 0; k < landed; k++) els.push(<circle key={`l${i}-${k}`} cx={x} cy={stackY(i, Math.min(n, 5) - 1 - k - (n > 5 ? 1 : 0))} r={r * 0.2} fill="var(--accent)" opacity={0.85} pointerEvents="none" />);
    if (n > 5) els.push(<text key={`n${i}`} x={x} y={stackY(i, 4) + 1} textAnchor="middle" dominantBaseline="central" fontSize={r * 0.95} fontWeight={700} fill={side === 0 ? 'var(--bg-dark)' : 'var(--bg-light)'} pointerEvents="none" className="num">{n}</text>);
    if (isSrc && active === null) els.push(<circle key={`s${i}`} cx={x} cy={stackY(i, Math.min(n, 5) - 1)} r={r + 3} fill="none" stroke="var(--accent)" strokeOpacity={0.55} strokeWidth={1.6} pointerEvents="none" />);
    if (active === i) els.push(<circle key={`a${i}`} cx={x} cy={stackY(i, Math.min(n, 5) - 1)} r={r + 3} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
  }
  // Where the last turn's checkers left from, and anything it hit (drawn faded where it stood).
  if (showLast) {
    for (const [i, c] of lt.froms) {
      if (i === BAR) continue;
      const n = Math.abs(s.b[i]);
      for (let k = 0; k < c && (k === 0 || n + k <= 5); k++) els.push(<FromMark key={`f${i}-${k}`} x={px(i)} y={stackY(i, Math.min(n + k, 5))} r={r + 1} />);
    }
    for (const i of new Set(lt.hits)) {
      const n = Math.min(Math.abs(s.b[i]), 5), y = stackY(i, n);
      els.push(<Ghost key={`h${i}-${s.n}`} x={px(i)} y={y} r={r}><Checker x={px(i)} y={y} r={r} side={(1 - lt.side) as Side} /></Ghost>);
    }
  }
  // The bar, with checkers waiting to come back in.
  els.push(<rect key="bar" x={barX - w / 2} y={0} width={w} height={H} fill="var(--bg-bar)" />);
  for (const side of [0, 1] as Side[]) {
    const n = view.bar[side], atBottom = side === sideAtBottom;
    const barY = (k: number) => (atBottom ? H / 2 + r * 1.6 + k * r * 1.9 : H / 2 - r * 1.6 - k * r * 1.9);
    // The whole half of the bar takes the tap, not just the checker.
    if (side === me && sources.has(BAR)) els.push(<rect key={`bh${side}`} x={barX - w / 2} y={atBottom ? H / 2 : 0} width={w} height={H / 2} fill="transparent" onClick={() => tap(BAR)} style={{ cursor: 'pointer' }} />);
    for (let k = 0; k < Math.min(n, 4); k++) {
      const y = barY(k);
      els.push(<g key={`b${side}${k}`} onClick={() => side === me && tap(BAR)} style={{ cursor: side === me && sources.has(BAR) ? 'pointer' : 'default' }}><Checker x={barX} y={y} r={r} side={side} /></g>);
    }
    if (showLast && side === lt.side && lt.froms.has(BAR) && n < 4) els.push(<FromMark key={`bf${side}`} x={barX} y={barY(n)} r={r + 1} />);
    if (n && side === me && sources.has(BAR)) els.push(<circle key={`bs${side}`} cx={barX} cy={barY(0)} r={r + 3} fill="none" stroke="var(--accent)" strokeWidth={active === BAR ? 3 : 1.6} strokeOpacity={active === BAR ? 1 : 0.55} pointerEvents="none" />);
    // Borne-off checkers, as thin slabs in the tray.
    const off = view.off[side];
    const homeDest = side === me && dests.some((d) => d.t === HOME);
    const justOff = showLast && side === lt.side ? (lt.tos.get(HOME) ?? 0) : 0;
    els.push(<g key={`t${side}`} onClick={() => homeDest && tap(HOME)} style={{ cursor: homeDest ? 'pointer' : 'default' }}>
      <rect x={trayX - w / 2} y={atBottom ? H / 2 : 0} width={w} height={H / 2} fill="transparent" />
      <rect x={trayX - w * 0.42} y={atBottom ? H / 2 + 4 : 4} width={w * 0.84} height={H / 2 - 8} rx={w * 0.2} fill={homeDest ? 'color-mix(in srgb, var(--accent) 28%, var(--bg-bar))' : 'var(--bg-bar)'} />
      {Array.from({ length: off }, (_, k) => <rect key={k} x={trayX - w * 0.34} y={atBottom ? H - 8 - (k + 1) * (w * 0.26) : 8 + k * (w * 0.26)} width={w * 0.68} height={w * 0.2} rx={w * 0.08} fill={side === 0 ? 'var(--bg-light)' : 'var(--bg-dark)'} stroke={k >= off - justOff ? 'var(--accent)' : side === 0 ? 'var(--bg-light-edge)' : 'var(--bg-dark-edge)'} strokeWidth={k >= off - justOff ? 1.6 : 0.8} />)}
    </g>);
  }

  const used = s.dice ? s.dice.map(() => false) : [];
  if (s.dice) for (const st of seq) { const k = s.dice.findIndex((d, j) => d === st.d && !used[j]); if (k >= 0) used[k] = true; }
  // The last roll stays on show, dimmed, until the next one.
  const lastDice = !s.dice && prev?.dice && prevMove && 'steps' in prevMove ? prev.dice : null;
  const said = lastDice && lt
    ? `${who(lt.side, you)} rolled ${rollName(lastDice)}${!(prevMove as { steps: Step[] }).steps.length ? ', no move' : lt.hits.length ? (lt.side === you ? ' and hit' : ' and hit you') : ''}.`
    : '';
  const ownDice = s.dice && s.side === you;
  let words = said;
  if (roll) words = said || 'Your roll.';
  else if (s.dice && s.side !== you) words = `They rolled ${rollName(s.dice)}.`;
  else if (ownDice && pass) words = `No legal move with ${rollName(s.dice!)}. Pass the turn.`;
  else if (ownDice && next.length) {
    if (active !== null) words = dests.some((d) => d.t === HOME) ? 'Tap where it goes, or the tray to bear off.' : 'Now tap where it goes.';
    else if (sources.size === 1 && sources.has(BAR)) words = 'Bring the checker on the bar in first.';
    else if (!seq.length && full < s.dice!.length) words = `Only ${full === 1 ? 'one die' : `${full} of the dice`} can be played. Tap a checker.`;
    else words = 'Tap a checker to move it.';
  }
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Backgammon board" style={{ borderRadius: 16, boxShadow: 'var(--lift)', background: 'var(--bg-felt)' }}>
        {els}
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44 }}>
        {s.dice && <div style={{ display: 'flex', gap: 6 }} key={s.n}>{s.dice.map((d, k) => <Die key={k} k={k} n={d} used={used[k]} />)}</div>}
        {lastDice && <div style={{ display: 'flex', gap: 6 }} aria-label={`Last roll ${rollName(lastDice)}`}>{lastDice.map((d, k) => <Die key={k} n={d} used still size={lastDice.length === 4 ? 26 : 30} />)}</div>}
        {roll && <button className="big-btn" onClick={roll} style={{ background: 'var(--accent)', color: '#fff', height: 44, padding: '0 22px', flex: 'none' }}>Roll</button>}
        {seq.length > 0 && <button className="big-btn" onClick={() => { setSeq(seq.slice(0, -1)); setSel(null); }} style={{ background: 'var(--sunk)', height: 40, padding: '0 14px', flex: 'none', fontSize: 14 }}>Take back</button>}
        {pass && <button className="big-btn" onClick={() => onMove(pass)} style={{ background: 'var(--sunk)', height: 44, padding: '0 18px', flex: 'none' }}>No move · pass</button>}
      </div>
      <Prompt>{words}</Prompt>
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Checker x={10} y={9.5} r={8} side={side} /></svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Race all fifteen of your checkers round to your home corner and bear them off first."
      rules={[
        { text: "Each side has fifteen checkers. Roll two dice and move checkers that many points, one die at a time, round the board toward your home corner. Doubles count four times." },
        { show: <div className="ht-icon"><Die n={5} size={26} /></div>, text: "A checker may land on an empty point, on your own, or on a single enemy checker, which is hit and goes to the bar. Two or more enemy checkers block the point." },
        { text: "A checker on the bar must come back in, in the far corner, before anything else moves. You must use both dice if you can; if only one, the larger. If no die can be played, you lose the turn." },
        { text: "Once all fifteen are in your home corner, bear them off: a die takes a checker off from the point that far from the edge. A die larger than any point you still hold bears off from your highest point." },
        { text: "The first to bear off all fifteen wins. This version plays one game at a time: no doubling cube, and a win counts the same however far behind the loser is (no gammons)." },
      ]}
      controls={[["roll", "Tap Roll"], ["move", "Tap a checker, then a highlighted point, once per die. Tap the tray at the right to bear off"], ["button", "Take back undoes a step before your turn ends. No move · pass gives up a turn you can't play"]]}
    />
  );
}

function About() {
  return (
    <>
      <p>Backgammon belongs to the oldest family of board games still played. Its ancestors include the Roman game of tables and the Persian nard, and the board has kept the same twenty-four points for well over a thousand years.</p>
      <p>The dice decide what you can do, but not what you should do. Good play is about odds: which checkers to risk, which points to build, and when a race is better than a fight.</p>
    </>
  );
}

function Art() {
  const w = 26, H = 300, ox = 1;
  const pts = Array.from({ length: 12 }, (_, k) => k);
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--bg-felt)" />
      {pts.map((k) => { const x = ox + (k < 6 ? k : k + 1) * w + w / 2; return <g key={k}><path d={`M${x - w * 0.46} 0L${x} 120L${x + w * 0.46} 0Z`} fill={k % 2 ? 'var(--bg-point)' : 'var(--bg-point-2)'} /><path d={`M${x - w * 0.46} ${H}L${x} 180L${x + w * 0.46} ${H}Z`} fill={k % 2 ? 'var(--bg-point-2)' : 'var(--bg-point)'} /></g>; })}
      <rect x={ox + 6 * w} y="0" width={w} height={H} fill="var(--bg-bar)" />
      {[0, 1, 2, 3, 4].map((k) => <Checker key={`a${k}`} x={ox + 0.5 * w} y={12 + k * 22} r={11} side={1} />)}
      {[0, 1, 2].map((k) => <Checker key={`b${k}`} x={ox + 4.5 * w} y={288 - k * 22} r={11} side={0} />)}
      {[0, 1, 2, 3, 4].map((k) => <Checker key={`c${k}`} x={ox + 12.5 * w} y={288 - k * 22} r={11} side={0} />)}
      {[0, 1].map((k) => <Checker key={`d${k}`} x={ox + 9.5 * w} y={12 + k * 22} r={11} side={1} />)}
      <g transform="translate(250 130)"><rect width="34" height="34" rx="8" fill="var(--bg-die)" /><circle cx="10" cy="10" r="3" fill="var(--bg-pip)" /><circle cx="24" cy="24" r="3" fill="var(--bg-pip)" /><circle cx="17" cy="17" r="3" fill="var(--bg-pip)" /></g>
      <g transform="translate(292 136) rotate(12)"><rect width="34" height="34" rx="8" fill="var(--bg-die)" /><circle cx="10" cy="10" r="3" fill="var(--bg-pip)" /><circle cx="24" cy="24" r="3" fill="var(--bg-pip)" /><circle cx="24" cy="10" r="3" fill="var(--bg-pip)" /><circle cx="10" cy="24" r="3" fill="var(--bg-pip)" /></g>
    </svg>
  );
}

export const backgammon: GameDef<BGState, BGMove> = {
  id: 'backgammon',
  name: 'Backgammon',
  initial,
  turn,
  moves,
  play,
  outcome,
  evaluate,
  order,
  candidates,
  chance,
  same,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['White', 'Black'],
  status: (s, you) => {
    const line = (side: Side) => `${s.off[side]} off · ${pips(s, side)} pips`;
    return { you: line(you), them: line((1 - you) as Side) };
  },
  theme: { accent: 'var(--backgammon)', tint: 'var(--backgammon-tint)', ink: 'var(--backgammon-ink)', sky: 'var(--bg-sky)', fade: 'var(--backgammon-fade)' },
  kicker: 'Rome and Persia · ancient',
  intro: 'Race fifteen checkers home and off the board. The dice say how far; you decide which checkers go, which to risk, and what to block.',
  firstSide: 0,
};
