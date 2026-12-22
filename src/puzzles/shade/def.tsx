import { useRef } from 'react';
import { haptic } from '../../app/sound';
import { BoardProps, cloneSt, PuzzleDef, holdMs } from '../kit';
import { cutOff } from '../joined';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std } from '../../app/HowTo';
import { deductions, KEPT, load, Shade, ShadeData, SHADED, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { outline } from '../shapes';
import { Cover, HintRing } from '../theme';

const pack = lazyPack<ShadeData>('shade', () => import('../../packs/shade.json'));

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Shade>) {
  const N = p.size;
  const pad = 8;
  const cell = Math.min(58 * useBig(), (width - pad * 2) / N);
  const W = N * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ i: number; long: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * W) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= N || rr >= N ? -1 : rr * N + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0) return;
    const cur = { i, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    // Holding marks a cell as staying white (or clears that mark).
    cur.timer = setTimeout(() => {
      if (g.current !== cur) return;
      cur.long = true;
      const next = cloneSt(st);
      next.v[i] = st.v[i] === KEPT ? 0 : KEPT;
      haptic(15);
      commit(next, 'soft');
    }, holdMs(420));
    g.current = cur;
  };
  const up = (e: React.PointerEvent) => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.long || cellAt(e) !== cur.i) return;
    const next = cloneSt(st);
    next.v[cur.i] = st.v[cur.i] === 0 ? SHADED : st.v[cur.i] === SHADED ? KEPT : 0;
    commit(next, next.v[cur.i] === SHADED ? 'place' : 'soft');
  };

  // Clear rule breaks show red as they happen: two off cells side by side, or two lit cells with the same number in a line.
  const bad = new Set<number>();
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), c = i % N;
    if (st.v[i] === SHADED && ((c + 1 < N && st.v[i + 1] === SHADED) || (r + 1 < N && st.v[i + N] === SHADED))) { bad.add(i); bad.add(c + 1 < N && st.v[i + 1] === SHADED ? i + 1 : i + N); if (r + 1 < N && st.v[i + N] === SHADED) bad.add(i + N); }
    if (st.v[i] === KEPT) for (let k = 0; k < N; k++) {
      const j = r * N + k, j2 = k * N + c;
      if (j !== i && st.v[j] === KEPT && p.n[j] === p.n[i]) { bad.add(i); bad.add(j); }
      if (j2 !== i && st.v[j2] === KEPT && p.n[j2] === p.n[i]) { bad.add(i); bad.add(j2); }
    }
  }
  // Every cell still in play lies on one pale sheet; the lit ones join up on it, so it shows whether they hold together.
  const els = [], all = Array.from({ length: N * N }, (_, i) => i);
  const play = all.filter((i) => st.v[i] !== SHADED), lit = all.filter((i) => st.v[i] === KEPT), rad = cell * 0.18;
  if (play.length) els.push(<path key="play" d={outline(play, N, cell, pad, pad, 1.4, rad)} fill="var(--sd-open)" />);
  if (lit.length) els.push(<path key="lit" d={outline(lit, N, cell, pad, pad, 1.4, rad)} fill="var(--sd-on)" />);
  let seams = '';
  for (const i of play) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    if ((i + 1) % N && st.v[i + 1] !== SHADED) seams += `M${x + cell} ${y + cell * 0.2}v${cell * 0.6}`;
    if (i + N < N * N && st.v[i + N] !== SHADED) seams += `M${x + cell * 0.2} ${y + cell}h${cell * 0.6}`;
  }
  els.push(<path key="seams" d={seams} stroke="var(--sd-seam)" strokeWidth={1.2} strokeLinecap="round" />);
  for (const i of all) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    const v = st.v[i];
    const wrong = marks.wrong.has(i) || bad.has(i);
    const ins = cell * 0.08, r = cell * 0.16;
    if (v === SHADED) els.push(<rect key={`b${i}`} className="shade-in" x={x + ins} y={y + ins} width={cell - 2 * ins} height={cell - 2 * ins} rx={r} fill={wrong ? 'var(--sd-off-bad)' : 'var(--sd-off)'} style={{ transition: 'fill 220ms ease' }} />);
    if (v === KEPT) els.push(<Cover key={`k${i}`} x={x} y={y} s={cell} inset={1.4} rx={rad} fill="var(--sd-open)" />);
    if (v !== SHADED && wrong) els.push(<rect key={`w${i}`} x={x + ins} y={y + ins} width={cell - 2 * ins} height={cell - 2 * ins} rx={r} fill="var(--sd-bad)" fillOpacity={0.16} stroke="var(--sd-bad)" strokeWidth={2.5} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 4} y={y + 4} width={cell - 8} height={cell - 8} rx={r * 0.8} fill="none" stroke={v === SHADED ? '#fff' : 'var(--accent)'} strokeOpacity={0.8} strokeWidth={2} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) els.push(<HintRing key={`h${i}`} x={x} y={y} s={cell} inset={3} />);
    els.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.52} fontWeight={v === SHADED ? 500 : 650}
      fill={v === SHADED ? (wrong ? '#fff' : 'var(--sd-off-ink)') : v === KEPT ? 'var(--sd-on-ink)' : 'var(--sd-open-ink)'} className="num" pointerEvents="none">{p.n[i]}</text>);
  }
  // Open cells walled off from the rest break the "joins up" rule, so they show red as soon as they are cut off.
  for (const i of cutOff(N, N, (i) => st.v[i] === 1, (i) => st.v[i] === 2)) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    els.push(<rect key={`cut${i}`} className="th-pop th-piece" pointerEvents="none" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--error)" fillOpacity={0.18} stroke="var(--error)" strokeWidth={2.5} />);
  }
  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--sd-board)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerUp={up}
        onPointerCancel={() => { if (g.current) clearTimeout(g.current.timer); g.current = null; }} role="group" aria-label={`${N} by ${N} shade puzzle`} style={{ touchAction: 'none' }}>
        <rect width={W} height={W} rx={cell * 0.24} fill="var(--sd-board)" />
        {els}
      </svg>
    </div>
  );
}

function Rules() {
  const shaded = (ch: string, s: number) => (ch >= 'A' && ch <= 'D' ? <text x={s / 2} y={s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.5} fontWeight={600} fill="var(--sd-off-ink)" className="num">{ch.charCodeAt(0) - 64}</text> : undefined);
  const { draw, fill } = std({ extra: shaded, fillExtra: (ch) => (ch >= 'A' && ch <= 'D' ? 'var(--sd-off)' : undefined) });
  const sc = (g: string, m?: string) => <Scene draw={draw} fill={fill} cell={32} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Switch off cells so no number repeats among the lit cells of any row or column, and the lit cells stay in one piece."
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={38} frames={[{ g: '2312', m: 'a..a' }, 'B312']} />, text: 'Switch off cells so that no number appears twice in a row or column among the cells left lit.' },
        { show: <Pair good={sc('A3B')} bad={sc('AB3', 'rr.')} />, text: 'Switched-off cells never touch side by side. Corners are fine.' },
        { show: <Pair good={sc('A12/34B')} bad={sc('1A2/B34', 'r../...')} />, text: 'All the lit cells stay joined in one piece.' },
      ]}
      controls={[['tap', 'Off, then lit (stays on), then clear'], ['hold', 'Lit straight away']]}
      notes={['The cells you mark as lit join into one glowing shape, so you can see at a glance whether it holds together.', 'Lit cells walled off from the rest show red, and so do two off cells side by side or two lit cells with the same number in a line.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This puzzle comes from a Japanese puzzle magazine in 1990. Its Japanese name means roughly “leave me alone”: the shaded cells keep to themselves.</p>
      <p>It rewards patterns. A number squeezed between two copies of itself is always safe, and two equal numbers side by side mean every other copy in that line has to go.</p>
    </>
  );
}

function Art() {
  const s = 44, ox = 30, oy = 10;
  const nums = [[3, 1, 4, 3, 2, 5, 1], [2, 4, 1, 5, 3, 1, 4], [1, 3, 5, 2, 4, 3, 2], [5, 2, 3, 1, 5, 4, 3], [4, 5, 2, 4, 1, 2, 5]];
  const shaded = new Set(['0,0', '1,5', '2,1', '3,4', '4,3', '0,6', '2,6']);
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--hush-sky)" />
      {nums.map((row, r) => row.map((n, c) => {
        const on = shaded.has(`${r},${c}`);
        return (
          <g key={`${r},${c}`}>
            <rect x={ox + c * s + 2} y={oy + r * s + 2} width={s - 4} height={s - 4} rx="9" fill={on ? 'var(--hush-ink)' : 'var(--hush-tile)'} />
            <text x={ox + (c + 0.5) * s} y={oy + (r + 0.5) * s + 1} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight="600" fill={on ? 'var(--hush-on-ink)' : 'var(--ink)'} style={{ fontFamily: 'var(--font)' }}>{n}</text>
          </g>
        );
      }))}
    </svg>
  );
}

export const shade: PuzzleDef<ShadeData, Shade> = {
  id: 'shade',
  name: 'Shade',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x === SHADED && sol[i] !== SHADED) || (x === KEPT && sol[i] === SHADED)) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === SHADED) === (sol[i] === SHADED)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === SHADED ? SHADED : KEPT)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 6,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--hush)', tint: 'var(--hush-tint)', ink: 'var(--hush-ink-text)', sky: 'var(--hush-sky)', fade: 'var(--hush-fade)' },
  kicker: 'Japan · 1990',
  intro: 'Switch off the repeats. No number twice in a line, no two switched-off cells side by side, and the lit cells all in one piece.',
};
