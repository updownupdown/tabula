import { useRef } from 'react';
import { haptic } from '../../app/sound';
import { BoardProps, cloneSt, PuzzleDef, holdMs } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, KEPT, load, Shade, ShadeData, SHADED, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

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

  const els = [];
  for (let i = 0; i < N * N; i++) {
    const x = pad + (i % N) * cell, y = pad + Math.floor(i / N) * cell;
    const v = st.v[i];
    const wrong = marks.wrong.has(i);
    const r = cell * 0.18;
    els.push(<rect key={`b${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={r} fill={v === SHADED ? (wrong ? 'var(--error)' : 'var(--hush-ink)') : 'var(--card)'} className={v === SHADED ? 'shade-in' : undefined} />);
    if (marks.focus.has(i) && !marks.hl.has(i)) els.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={r * 0.8} fill="none" stroke="var(--accent)" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="4 4" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={r * 0.8} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    if (v === KEPT) els.push(<circle key={`k${i}`} cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.33} fill="var(--accent-tint)" stroke={wrong ? 'var(--error)' : 'var(--accent)'} strokeWidth={2} />);
    els.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.46} fontWeight={v === KEPT ? 650 : 500}
      fill={v === SHADED ? 'var(--hush-on-ink)' : v === KEPT ? 'var(--accent-ink)' : 'var(--ink)'} className="num" pointerEvents="none">{p.n[i]}</text>);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} onPointerDown={down} onPointerUp={up}
        onPointerCancel={() => { if (g.current) clearTimeout(g.current.timer); g.current = null; }} role="group" aria-label={`${N} by ${N} shade puzzle`} style={{ touchAction: 'none' }}>
        <rect x={pad} y={pad} width={N * cell} height={N * cell} rx={cell * 0.2} fill="var(--line)" opacity={0.45} />
        {els}
      </svg>
    </div>
  );
}

const Cell = ({ x, n, kind }: { x: number; n: number; kind: 0 | 1 | 2 }) => (
  <g>
    <rect x={x} y={2} width={20} height={20} rx={4} fill={kind === 1 ? 'var(--hush-ink)' : 'var(--card)'} stroke="var(--line)" />
    {kind === 2 && <circle cx={x + 10} cy={12} r={7} fill="var(--accent-tint)" stroke="var(--hush)" strokeWidth={1.4} />}
    <text x={x + 10} y={12.5} textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={600} fill={kind === 1 ? 'var(--hush-on-ink)' : 'var(--ink)'}>{n}</text>
  </g>
);

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><svg width="70" height="24" viewBox="0 0 70 24" aria-hidden="true"><Cell x={1} n={3} kind={1} /><Cell x={24} n={5} kind={2} /><Cell x={47} n={3} kind={2} /></svg></span>Shade cells so that no number appears twice in a row or column among the white cells.</li>
        <li><span className="ic"><svg width="48" height="24" viewBox="0 0 48 24" aria-hidden="true"><Cell x={2} n={4} kind={1} /><Cell x={25} n={4} kind={1} /><path d="M20 4L28 20" stroke="var(--error)" strokeWidth="2" strokeLinecap="round" /></svg></span>Shaded cells never touch side by side (corners are fine).</li>
        <li><span className="ic"><svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="8" fill="var(--card)" stroke="var(--line)" /><rect x="17" y="2" width="14" height="14" fill="var(--hush-ink)" /><rect x="2" y="17" width="14" height="14" fill="var(--hush-ink)" /><circle cx="9" cy="9" r="4" fill="var(--error)" /></svg></span>All the white cells stay joined in one piece. Every puzzle has one answer.</li>
      </ul>
      <h3>Controls</h3>
      <p>Tap a cell to shade it, again to circle it (a reminder that it stays white), and once more to clear it. Press and hold to circle straight away.</p>
    </div>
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
  count: (p, st) => { const N = p.size; let ok = 0; for (let k = 0; k < 2 * N; k++) { const cells = Array.from({ length: N }, (_, j) => (k < N ? k * N + j : j * N + (k - N))); const seen = cells.filter((i) => st.v[i] !== SHADED).map((i) => p.n[i]); if (new Set(seen).size === seen.length) ok++; } return `${ok} of ${2 * N} lines without repeats`; },
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if ((x === SHADED && sol[i] !== SHADED) || (x === KEPT && sol[i] === SHADED)) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => (x === SHADED) === (sol[i] === SHADED)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol, (x) => (x === SHADED ? SHADED : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 6,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--hush)', tint: 'var(--hush-tint)', ink: 'var(--hush-ink-text)', sky: 'var(--hush-sky)', fade: 'var(--hush-fade)' },
  kicker: 'Japan · 1990',
  intro: 'Black out the repeats. No number twice in a line, no two shaded cells side by side, and the white cells all in one piece.',
  howTo: 'Tap to shade, again to circle. Hold to circle straight away.',
};
