import { useEffect, useMemo, useState } from 'react';
import type { GameBoardProps, GameDef, Side } from '../kit';
import { C, candidates, count, evaluate, FMove, FState, FStep, initial, LINKS, moves, N, order, outcome, play, R, same, turn } from './rules';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';
import { FromMark, Ghost, Prompt, who } from '../marks';

const Piece = ({ x, y, r, side }: { x: number; y: number; r: number; side: number }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.22} rx={r} ry={r * 0.88} fill="rgba(0,0,0,.28)" />
    <circle cx={x} cy={y} r={r} fill={side === 0 ? 'var(--fn-light)' : 'var(--fn-dark)'} stroke={side === 0 ? 'var(--fn-light-edge)' : 'var(--fn-dark-edge)'} strokeWidth={1.1} />
    <ellipse cx={x - r * 0.28} cy={y - r * 0.32} rx={r * 0.32} ry={r * 0.2} fill="#fff" opacity={side === 0 ? 0.55 : 0.16} transform={`rotate(-30 ${x - r * 0.28} ${y - r * 0.32})`} />
  </g>
);

function Board({ s, moves: legal, onMove, prev, prevMove: last, you, width }: GameBoardProps<FState, FMove>) {
  const W = Math.min(width, 410 * useBig());
  const pad = W * 0.065, sp = (W - pad * 2) / (C - 1), H = pad * 2 + sp * (R - 1);
  const px = (i: number) => pad + (i % C) * sp, py = (i: number) => pad + Math.floor(i / C) * sp;
  const [sel, setSel] = useState<number | null>(null);
  const [prog, setProg] = useState<FStep[]>([]);
  const [pick, setPick] = useState<number | null>(null);
  useEffect(() => { setSel(null); setProg([]); setPick(null); }, [s]);

  const from = new Set(legal.map((m) => m.from));
  const active = sel ?? (from.size === 1 ? [...from][0] : null);
  const fits = (m: FMove, p: FStep[]) => m.from === active && m.steps.length >= p.length && p.every((x, k) => same({ from: 0, steps: [x] }, { from: 0, steps: [m.steps[k]] }));
  const cands = active === null ? [] : legal.filter((m) => fits(m, prog));
  const done = prog.length ? cands.find((m) => m.steps.length === prog.length) : undefined;
  // The next step's options, grouped by where the piece lands.
  const next = new Map<number, FStep[]>();
  for (const m of cands) {
    if (m.steps.length <= prog.length) continue;
    const st = m.steps[prog.length];
    const list = next.get(st.to) ?? [];
    if (!list.some((x) => x.caps.join() === st.caps.join())) list.push(st);
    next.set(st.to, list);
  }
  // The board as it stands part-way through a chain of captures.
  const b = useMemo(() => {
    if (active === null || !prog.length) return s.b;
    const nb = s.b.slice(), me = nb[active];
    nb[active] = 0;
    for (const st of prog) for (const k of st.caps) nb[k] = 0;
    nb[prog[prog.length - 1].to] = me;
    return nb;
  }, [s, active, prog]);
  const here = prog.length ? prog[prog.length - 1].to : active;

  const step = (st: FStep) => {
    const p = [...prog, st];
    setPick(null);
    const more = legal.some((m) => fits(m, p) && m.steps.length > p.length);
    const end = legal.find((m) => fits(m, p) && m.steps.length === p.length);
    if (!more && end) onMove(end);
    else setProg(p);
  };
  const tap = (i: number) => {
    if (!legal.length) return;
    if (pick !== null) {
      const opt = next.get(pick)!.find((x) => x.caps.includes(i));
      if (opt) { step(opt); return; }
      setPick(null);
    }
    if (!prog.length && from.has(i)) { setSel(i === sel ? null : i); return; }
    const opts = next.get(i);
    if (!opts) return;
    if (opts.length === 1) step(opts[0]);
    else setPick(i);
  };

  const lines: React.ReactElement[] = [];
  for (let i = 0; i < N; i++) for (const { j } of LINKS[i]) if (j > i) lines.push(<line key={`${i}-${j}`} x1={px(i)} y1={py(i)} x2={px(j)} y2={py(j)} stroke="var(--fn-line)" strokeWidth={1.8} strokeLinecap="round" />);
  const lastPath = last ? [last.from, ...last.steps.map((x) => x.to)] : [];
  const lastTo = lastPath.length ? lastPath[lastPath.length - 1] : -1;
  const trail = active !== null && prog.length ? [active, ...prog.map((x) => x.to)] : [];
  // What the last move took, kept faintly until the next move.
  const gone = prev && last ? last.steps.flatMap((x) => x.caps).map((i) => ({ i, side: prev.b[i] - 1 })).filter((g) => g.side >= 0 && !b[g.i]) : [];
  // A tap anywhere on the board goes to the nearest point, so the small points are easy to hit.
  const nearest = (ev: React.MouseEvent<SVGSVGElement>) => {
    const box = ev.currentTarget.getBoundingClientRect();
    const x = ((ev.clientX - box.left) * W) / box.width, y = ((ev.clientY - box.top) * H) / box.height;
    let best = -1, bd = Infinity;
    for (let i = 0; i < N; i++) { const d = Math.hypot(px(i) - x, py(i) - y); if (d < bd) { bd = d; best = i; } }
    return bd <= sp * 0.75 ? best : -1;
  };
  const mustTake = legal.some((m) => m.steps[0].caps.length);
  const choosing = pick !== null ? next.get(pick)! : null;

  let hint = '';
  if (legal.length) {
    if (choosing) hint = 'This move can take either way. Tap a piece in the line you want to take.';
    else if (prog.length) hint = 'You can keep taking with the same piece, or end your turn.';
    else if (active === null) hint = (prev && gone.length && prev.turn !== you ? `They took ${gone.length === 1 ? 'a piece' : `${gone.length} pieces`}. ` : '') + (mustTake ? 'You must take. Tap a piece that can capture.' : 'Tap a piece to move it.');
    else hint = mustTake ? 'Step towards a piece to take it, or away from one.' : 'Tap where it goes.';
  } else if (prev && gone.length) hint = `${who(prev.turn, you)} took ${gone.length === 1 ? 'a piece' : `${gone.length} pieces`}.`;
  return (
    <div style={{ width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Fanorona board" onClick={(ev) => { const i = nearest(ev); if (i >= 0) tap(i); }} style={{ borderRadius: 22, boxShadow: 'var(--lift)', background: 'var(--fn-board)' }}>
        <rect x={pad * 0.45} y={pad * 0.45} width={W - pad * 0.9} height={H - pad * 0.9} rx={16} fill="none" stroke="var(--fn-line)" strokeOpacity={0.3} strokeWidth={1.2} />
        {lines}
        {lastPath.length > 1 && !trail.length && <polyline points={lastPath.map((i) => `${px(i)},${py(i)}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth={3} strokeOpacity={0.4} strokeLinecap="round" strokeLinejoin="round" />}
        {trail.length > 1 && <polyline points={trail.map((i) => `${px(i)},${py(i)}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth={3} strokeOpacity={0.55} strokeDasharray="1 6" strokeLinecap="round" strokeLinejoin="round" />}
        {Array.from({ length: N }, (_, i) => {
          const x = px(i), y = py(i), v = b[i];
          const takeMe = choosing?.some((o) => o.caps.includes(i));
          return (
            <g key={i} style={{ cursor: legal.length ? 'pointer' : 'default' }}>
              <circle cx={x} cy={y} r={sp * 0.48} fill="transparent" />
              <circle cx={x} cy={y} r={sp * 0.065} fill="var(--fn-line)" />
              {v > 0 && <g key={lastTo === i && !prog.length ? `m${s.ply}` : here === i ? `h${prog.length}` : 'p'} className={(lastTo === i && !prog.length) || (here === i && prog.length) ? 'fn-land' : undefined}><Piece x={x} y={y - 1} r={sp * 0.29} side={v - 1} /></g>}
              {last && !trail.length && last.from === i && !v && <FromMark x={x} y={y} r={sp * 0.22} />}
              {here === i && <circle cx={x} cy={y - 1} r={sp * 0.37} fill="none" stroke="var(--accent)" strokeWidth={2.6} />}
              {active === null && from.has(i) && <circle cx={x} cy={y - 1} r={sp * 0.37} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={1.5} />}
              {next.has(i) && pick === null && <circle className="fn-dot" cx={x} cy={y} r={sp * 0.13} fill="var(--accent)" />}
              {pick === i && <circle cx={x} cy={y} r={sp * 0.16} fill="var(--accent)" />}
              {takeMe && <circle className="fn-dot" cx={x} cy={y - 1} r={sp * 0.42} fill="none" stroke="var(--error)" strokeWidth={2.4} />}
            </g>
          );
        })}
        {!prog.length && gone.map((g) => <Ghost key={`${g.i}-${s.ply}`} x={px(g.i)} y={py(g.i) - 1} r={sp * 0.29}><Piece x={px(g.i)} y={py(g.i) - 1} r={sp * 0.29} side={g.side} /></Ghost>)}
      </svg>
      <Prompt>{hint}</Prompt>
      {prog.length > 0 && legal.length > 0 && (
        <div style={{ display: 'flex', gap: 8 }}>
          {done && <button className="pill-btn" style={{ background: "var(--accent)", color: "#fff", fontWeight: 600 }} onClick={() => onMove(done)}>End turn here</button>}
          <button className="pill-btn" onClick={() => { setProg([]); setPick(null); setSel(null); }}>Start again</button>
        </div>
      )}
    </div>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><Piece x={10} y={9.5} r={8} side={side} /></svg>
);

const Diagram = ({ kind }: { kind: 'approach' | 'withdraw' }) => {
  const xs = [5, 17, 29, 41];
  const pieces = kind === 'approach' ? [0, -1, 1, 1] : [1, 0, -1, -1];
  return (
    <svg width="46" height="20" viewBox="0 0 46 20" aria-hidden="true">
      <line x1="5" y1="10" x2="41" y2="10" stroke="var(--fn-line)" strokeWidth="1.4" />
      {pieces.map((p, k) => p >= 0 && <circle key={k} cx={xs[k]} cy={10} r={5} fill={p === 0 ? 'var(--fn-light)' : 'var(--fn-dark)'} stroke={p === 0 ? 'var(--fn-light-edge)' : 'var(--fn-dark-edge)'} strokeWidth={1} opacity={p === 1 ? 0.55 : 1} />)}
      <path d={kind === 'approach' ? 'M8 4h6' : 'M26 4h6'} stroke="var(--fanorona)" strokeWidth="1.6" strokeLinecap="round" markerEnd="none" />
      <path d={kind === 'approach' ? 'M12 2l2.5 2-2.5 2' : 'M30 2l2.5 2-2.5 2'} fill="none" stroke="var(--fanorona)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Take every enemy piece by approaching or withdrawing."
      rules={[
        { text: "Twenty-two pieces each fill the board, all but the centre point. A piece steps one point along a line to an empty point." },
        { show: <div className="ht-icon"><Diagram kind="approach" /></div>, text: <><span><b>Approach.</b> Step straight towards an enemy piece just beyond where you land, and you take it and every enemy piece right behind it in that line.</span></> },
        { show: <div className="ht-icon"><Diagram kind="withdraw" /></div>, text: <><span><b>Withdrawal.</b> Step straight away from an enemy piece right next to you, and you take it and the unbroken line behind it.</span></> },
        { text: "If you can take, you must. Your piece may keep taking, but never in the same direction twice running and never back onto a point it visited this turn. You can stop whenever you like." },
        { text: "Take every enemy piece to win." },
      ]}
      controls={[["move", "Tap a piece, then where it goes"], ["tap", "If it could take both ways, tap a piece in the line to take"], ["button", "Mid-chain, tap the next point or End turn. Start again takes back the steps so far and lets you choose again"]]}
      notes={["Diagonal lines run only through every other point, so some points are stronger than others. On the very first turn of the game, only one capture is allowed. Twenty-five moves each without a capture is a draw, and so is a game that reaches 150 moves each."]}
    />
  );
}

function About() {
  return (
    <>
      <p>Fanorona is the national game of Madagascar, played there since at least the 1600s. It grew from Alquerque, which reached the island along Arab trade routes, but the doubled board and the capture by approach and withdrawal are its own.</p>
      <p>A story tells of a king who was so absorbed in a game that he lost his succession; another says a siege was decided over the board. The opening is a blizzard of captures, and the game then settles into careful hunting.</p>
    </>
  );
}

function Art() {
  const sp = 38, ox = 31, oy = 46;
  const px = (c: number) => ox + c * sp, py = (r: number) => oy + r * sp;
  const s = initial();
  const els: React.ReactElement[] = [];
  for (let i = 0; i < N; i++) for (const { j } of LINKS[i]) if (j > i) els.push(<line key={`${i}-${j}`} x1={px(i % C)} y1={py(Math.floor(i / C))} x2={px(j % C)} y2={py(Math.floor(j / C))} stroke="var(--fn-line)" strokeWidth={1.6} strokeLinecap="round" />);
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--fn-sky)" />
      <rect x={ox - 20} y={oy - 20} width={8 * sp + 40} height={4 * sp + 40} rx="20" fill="var(--fn-board)" />
      {els}
      {s.b.map((v, i) => v > 0 && <Piece key={i} x={px(i % C)} y={py(Math.floor(i / C)) - 1} r={12} side={v - 1} />)}
    </svg>
  );
}

export const fanorona: GameDef<FState, FMove> = {
  id: 'fanorona',
  name: 'Fanorona',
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
  sides: ['Light', 'Dark'],
  Swatch,
  status: (s, you) => ({ you: `${count(s.b, you)} pieces`, them: `${count(s.b, (1 - you) as Side)} pieces` }),
  theme: { accent: 'var(--fanorona)', tint: 'var(--fanorona-tint)', ink: 'var(--fanorona-ink)', sky: 'var(--fn-sky)', fade: 'var(--fanorona-fade)' },
  kicker: 'Madagascar · 1600s',
  intro: 'Take by stepping towards an enemy line or pulling away from one, and chain captures across a crowded board.',
  firstSide: 0,
};
