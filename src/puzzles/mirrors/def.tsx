import { useRef } from 'react';
import { BoardProps, cloneSt, press, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene } from '../../app/HowTo';
import { deductions, entry, load, Mirrors, MirrorsData, seenBy, TECHNIQUES } from './engine';
import { Glass, Monster, Statue } from './icons';
import { useBig } from '../../app/layout';

const pack = lazyPack<MirrorsData>('mirrors', () => import('../../packs/mirrors.json'));

/** What lookout k sees so far, and whether every cell on its line is filled. */
function look(p: Mirrors, v: ArrayLike<number>, k: number) {
  return { got: seenBy(p, v, k), full: p.sights[k].every((s) => v[s.cell] > 0) };
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Mirrors>) {
  const R = p.rows, C = p.cols;
  const pad = 4;
  const cell = Math.min(58 * useBig(), (width - pad * 2) / (C + 1.6));
  const band = cell * 0.8;
  const W = C * cell + 2 * (band + pad), H = R * cell + 2 * (band + pad);
  const ox = pad + band, oy = pad + band;
  const svg = useRef<SVGSVGElement>(null);
  const down = useRef(-1);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - ox, y = ((e.clientY - r.top) * H) / r.height - oy;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= C || rr >= R ? -1 : rr * C + c;
  };
  const onDown = (e: React.PointerEvent) => { if (!readOnly) down.current = cellAt(e); };
  const onUp = (e: React.PointerEvent) => {
    const i = down.current;
    down.current = -1;
    if (i < 0 || cellAt(e) !== i || p.mirror[i] || p.givens[i]) return;
    const next = cloneSt(st);
    // Tap: ghost, vampire, zombie, empty. A right-click goes the other way.
    next.v[i] = press.alt ? (st.v[i] + 3) % 4 : (st.v[i] + 1) % 4;
    commit(next, next.v[i] ? 'place' : 'soft');
  };

  const els: React.ReactNode[] = [];
  for (let i = 0; i < R * C; i++) {
    const x = ox + (i % C) * cell, y = oy + Math.floor(i / C) * cell;
    const m = p.mirror[i], v = st.v[i];
    const wrong = marks.wrong.has(i);
    if (p.givens[i]) els.push(<Statue key={`s${i}`} v={p.givens[i]} x={x} y={y} s={cell} />);
    else els.push(<rect key={`b${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.17}
      fill={wrong ? 'color-mix(in srgb, var(--error) 30%, var(--mi-cell))' : m ? 'var(--mi-cell-m)' : 'var(--mi-cell)'} />);
    if (m) els.push(<Glass key={`g${i}`} m={m} x={x} y={y} s={cell} />);
    else if (v && !p.givens[i]) els.push(<g key={`m${i}-${v}`} className="ink-drop"><Monster v={v} x={x + cell / 2} y={y + cell / 2} s={cell} /></g>);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.15} fill="none" stroke="var(--accent)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.15} fill="none" stroke="var(--accent)" strokeWidth={3} />);
  }
  const r = Math.min(band * 0.46, cell * 0.36);
  const clues = p.clues.map((n, k) => {
    if (n < 0) return null;
    const [row, col, dr, dc] = entry(R, C, k);
    const x = ox + col * cell + cell / 2 - dc * (band / 2 + cell / 2), y = oy + row * cell + cell / 2 - dr * (band / 2 + cell / 2);
    const { got, full } = look(p, st.v, k);
    const state = got > n ? 'over' : got === n && full ? 'done' : 'open';
    return (
      <g key={`c${k}`} pointerEvents="none">
        <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={r * 1.6} fontWeight={700} fill={`var(--mi-num${state === 'open' ? '' : '-' + state})`} style={{ transition: 'fill 250ms ease' }} className="num">{n}</text>
      </g>
    );
  });

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" data-grid={`${ox},${oy},${cell},${C},${R}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={onDown} onPointerUp={onUp}
        onPointerCancel={() => { down.current = -1; }} role="group" aria-label={`${R} by ${C} mirrors puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={H} rx={cell * 0.4} fill="var(--mi-frame)" />
        <rect x={ox - 3} y={oy - 3} width={C * cell + 6} height={R * cell + 6} rx={cell * 0.22} fill="var(--mi-floor)" />
        {els}
        {clues}
      </svg>
    </div>
  );
}

/** Scenes: "g" ghost, "v" vampire, "z" zombie, "L" a "/" mirror and "R" a "\" mirror ("/" splits rows). */
function Rules() {
  const draw = (ch: string, s: number) => {
    if (ch === 'g' || ch === 'v' || ch === 'z') return <Monster v={' gvz'.indexOf(ch)} x={s / 2} y={s / 2} s={s} />;
    if (ch === 'L' || ch === 'R') return <Glass m={ch === 'L' ? 1 : 2} x={0} y={0} s={s} />;
    return null;
  };
  const fill = (ch: string) => (ch === 'L' || ch === 'R' ? 'var(--mi-cell-m)' : 'var(--mi-cell)');
  const path = (pts: [number, number][]) => (_k: number, s: number) => (
    <path d={pts.map(([c, r], n) => `${n ? 'L' : 'M'}${c * s + s / 2} ${r * s + s / 2}`).join('')} fill="none" stroke="var(--mi-lamp)" strokeWidth={3} strokeDasharray="5 5" strokeLinecap="round" opacity={0.85} />
  );
  return (
    <div className="mi-rules">
      <HowTo
      goal="Put a monster in every empty cell so every lookout sees exactly its number."
        rules={[
          { show: <Scene draw={draw} fill={fill} cell={40} frames={['..RL..', 'g.RL..', 'gvRL..', 'gvRLz.']} />, text: 'Put a ghost, a vampire or a zombie in every cell without a mirror. How many of each there are is shown above the board.' },
          {
            show: <Scene draw={draw} fill={fill} cell={42} left={[2, '']} over={path([[-0.45, 0], [2, 0], [2, 1.9]])} frames={['gzR/..g']} />,
            text: 'A lookout counts the monsters along its line, which bounces off mirrors. This one sees the zombie and, in the mirror, the ghost below: 2. The first ghost, seen head-on, doesn’t count.',
          },
          { show: <Scene draw={draw} fill={fill} cell={42} frames={['vgz']} />, text: 'Vampires count only before the first mirror. Ghosts count only after it. Zombies always count, and a monster passed twice counts twice.' },
        ]}
        controls={[['tap', 'Ghost, then vampire, then zombie, then clear']]}
        notes={['Stone statues are given monsters and can’t be changed.', 'A lookout dims once its line is full and right, and turns red if it already sees too many.']}
      />
    </div>
  );
}

const KINDS = ['ghosts', 'vampires', 'zombies'];

/** Above the board: each monster's picture with a small bar of how many are placed (James 2026-12-12: icons + bars, no names). */
function Tally({ p, v }: { p: Mirrors; v: ArrayLike<number> }) {
  const n = [0, 0, 0, 0];
  for (const i of p.open) n[v[i]]++;
  return (
    <div className="mi-tally">
      {p.totals.map((t, k) => {
        const got = n[k + 1], state = got > t ? 'over' : got === t ? 'done' : 'open';
        return (
          <div key={k} className={`mi-tally-item ${state}`} aria-label={`${KINDS[k]} ${got} of ${t}`} role="img">
            <svg width={22} height={22} viewBox="0 0 22 22" aria-hidden><rect width={22} height={22} rx={6} fill="var(--mi-cell)" /><Monster v={k + 1} x={11} y={11.5} s={22} /></svg>
            <div className="mi-tally-bar"><i style={{ width: `${t ? Math.min(1, got / t) * 100 : 100}%` }} /></div>
            <span className="mi-tally-n num">{got}/{t}</span>
          </div>
        );
      })}
    </div>
  );
}

function About() {
  return (
    <>
      <p>Haunted mirror mazes appeared in puzzle magazines in the 2000s, and puzzle collections soon made them a classic. The idea is simple: some monsters cast no reflection, and some can only be seen in one.</p>
      <p>Start with the lookouts that see 0, or that see as many as their line has cells: each tells you a lot at once.</p>
    </>
  );
}

export const mirrors: PuzzleDef<MirrorsData, Mirrors> = {
  id: 'mirrors',
  name: 'Mirrors',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  count: (p, st) => <Tally p={p} v={st.v} />,
  empty: (p) => ({ v: Uint8Array.from(p.givens) }),
  wrong: (p, st, sol) => p.open.filter((i) => st.v[i] && !p.givens[i] && st.v[i] !== sol[i]),
  solved: (p, st, sol) => p.open.every((i) => st.v[i] === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--mirrors)', tint: 'var(--mirrors-tint)', ink: 'var(--mirrors-ink)', sky: 'var(--mirrors-sky)', fade: 'var(--mirrors-fade)' },
  kicker: 'Puzzle magazines · 2000s',
  intro: 'Fill a haunted room with ghosts, vampires and zombies. Lookouts count what they see, and their lines bounce off mirrors.',
};
