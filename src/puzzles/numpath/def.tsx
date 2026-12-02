import { useEffect, useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, dist, load, NumPath, NumPathData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<NumPathData>('numpath', () => import('../../packs/numpath.json'));

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<NumPath>) {
  const R = p.rows, C = p.cols;
  const pad = 6;
  const cell = Math.min(56 * useBig(), (width - pad * 2) / C);
  const W = C * cell + pad * 2, H = R * cell + pad * 2;
  const [cur, setCur] = useState<number | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  const given = (i: number) => p.givens[i] > 0;
  const where = new Map<number, number>();
  st.v.forEach((x, i) => { if (x) where.set(x, i); });
  // Start from 1 so the first tap does something useful.
  useEffect(() => { if (cur === null && !readOnly) setCur(1); }, [cur, readOnly]);
  const curAt = cur !== null ? where.get(cur) ?? -1 : -1;
  const next = cur !== null ? cur + dir : 0;
  const nextOk = next >= 1 && next <= p.n && !where.has(next);

  const tap = (i: number) => {
    if (readOnly) return;
    const v = st.v[i];
    if (v) { setCur(v); return; }
    if (cur === null || !nextOk) return;
    const n = cloneSt(st);
    n.v[i] = next;
    commit(n, 'place');
    setCur(next);
  };
  const erase = () => {
    if (curAt < 0 || given(curAt) || readOnly || cur === null) return;
    const n = cloneSt(st);
    n.v[curAt] = 0;
    commit(n, 'soft');
    const back = cur - dir;
    setCur(where.has(back) ? back : null);
  };

  const x0 = (i: number) => pad + (i % C) * cell, y0 = (i: number) => pad + Math.floor(i / C) * cell;
  const cx = (i: number) => x0(i) + cell / 2, cy = (i: number) => y0(i) + cell / 2;
  const els = [];
  els.push(<rect key="bg" x={pad - 2} y={pad - 2} width={C * cell + 4} height={R * cell + 4} rx={cell * 0.2} fill="var(--np-wall)" />);
  for (let i = 0; i < R * C; i++) {
    const near = curAt >= 0 && !st.v[i] && nextOk && dist(p, i, curAt) === 1;
    const wrong = marks.wrong.has(i);
    const fill = wrong ? 'color-mix(in srgb, var(--error) 14%, var(--card))' : near ? 'var(--np-near)' : st.v[i] ? 'var(--np-cell-on)' : 'var(--card)';
    els.push(<rect key={`c${i}`} x={x0(i) + 1.5} y={y0(i) + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.18} fill={fill} style={{ transition: 'fill 200ms ease' }} />);
  }
  // The path so far: a line joins each number to the next where they touch.
  for (const [k, i] of where) {
    const j = where.get(k + 1);
    if (j === undefined || dist(p, i, j) !== 1) continue;
    els.push(<line key={`l${k}`} className="np-link" x1={cx(i)} y1={cy(i)} x2={cx(j)} y2={cy(j)} stroke="var(--np-path)" strokeWidth={cell * 0.16} strokeLinecap="round" />);
  }
  for (let i = 0; i < R * C; i++) {
    const v = st.v[i];
    if (!v) continue;
    const isCur = !readOnly && i === curAt;
    const end = v === 1 || v === p.n;
    els.push(
      <g key={`n${i}`} pointerEvents="none">
        <circle cx={cx(i)} cy={cy(i)} r={cell * 0.3} fill={isCur ? 'var(--accent)' : end ? 'var(--np-end)' : given(i) ? 'var(--np-given)' : 'var(--np-dot)'} className={given(i) ? undefined : 'np-pop'} />
        <text x={cx(i)} y={cy(i) + cell * 0.02} textAnchor="middle" dominantBaseline="central" fontSize={cell * (v > 9 ? 0.33 : 0.38)} fontWeight={given(i) ? 700 : 500}
          fill={isCur ? '#fff' : marks.wrong.has(i) ? 'var(--error)' : given(i) || end ? 'var(--np-given-ink)' : 'var(--accent-ink)'} className="num">{v}</text>
      </g>,
    );
  }
  for (let i = 0; i < R * C; i++) {
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x0(i) + 2.5} y={y0(i) + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
    else if (marks.focus.has(i)) els.push(<rect key={`f${i}`} x={x0(i) + 2.5} y={y0(i) + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" pointerEvents="none" />);
  }
  const hits = Array.from({ length: R * C }, (_, i) => <rect key={`t${i}`} x={x0(i)} y={y0(i)} width={cell} height={cell} fill="transparent" onPointerDown={() => tap(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }} />);

  let note = '';
  if (!readOnly && cur !== null) {
    if (next < 1 || next > p.n) note = dir === 1 ? `${cur} is the last number.` : '1 is the first number.';
    else if (!nextOk) note = `${next} is already placed. Tap it to carry on from there.`;
    else if (curAt < 0) note = `Tap ${cur} on the board to carry on from it.`;
    else note = `Tap a cell for ${next}.`;
  }
  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${R} by ${C} number path`} style={{ touchAction: 'manipulation' }}>{els}{hits}</svg>
      </div>
      {!readOnly && (
        <div style={{ width: W, display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', marginTop: 12, flexWrap: 'wrap' }}>
          <button className="pill-btn" onClick={() => setDir((d) => (d === 1 ? -1 : 1))} aria-label="Switch counting direction">{dir === 1 ? 'Counting up ↑' : 'Counting down ↓'}</button>
          <button className="pill-btn" disabled={curAt < 0 || given(curAt)} onClick={erase}>Erase {cur !== null && curAt >= 0 && !given(curAt) ? cur : ''}</button>
          <div className="muted" style={{ width: '100%', textAlign: 'center', fontSize: 14, minHeight: 20 }}>{note}</div>
        </div>
      )}
    </>
  );
}

function Mini() {
  const s = 13;
  const pts = [[0, 0, 1], [1, 0, 2], [2, 1, 3], [3, 0, 4]];
  return (
    <svg width={4 * s + 4} height={2 * s + 4} viewBox={`0 0 ${4 * s + 4} ${2 * s + 4}`} aria-hidden="true">
      <polyline points={pts.map(([c, r]) => `${2 + c * s + s / 2},${2 + r * s + s / 2}`).join(' ')} fill="none" stroke="var(--np-path)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      {pts.map(([c, r, v]) => <g key={v}><circle cx={2 + c * s + s / 2} cy={2 + r * s + s / 2} r={5.2} fill="var(--np-given)" /><text x={2 + c * s + s / 2} y={2 + r * s + s / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={7.5} fontWeight={700} fill="var(--np-given-ink)">{v}</text></g>)}
    </svg>
  );
}

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><Mini /></span>Fill every cell with the numbers from 1 up to the number of cells, each used once.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--numpath-ink)' }}>↗</span>Each number must touch the next one: side by side or corner to corner. Together they make one path through the whole grid.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--numpath-ink)' }}>!</span>Some numbers are given, always the first and the last. Every puzzle has one answer, reached by logic alone.</li>
      </ul>
      <h3>Good to know</h3>
      <p>Two numbers n apart can be at most n cells apart. That simple distance check does a lot of the work.</p>
      <h3>Controls</h3>
      <p>Tap a number to carry on from it, then tap a cell for the next one; the cells it could reach are tinted. Switch to counting down to work backwards from a number. Erase removes the number you're on.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Number-path puzzles were popularised in the 2000s by an Israeli mathematician, and spread through newspapers under a trademarked name. Related puzzles that allow only side-by-side steps are just as old.</p>
      <p>They reward looking for bottlenecks: a corner cell, a narrow passage, a gap between two given numbers that only one route can bridge.</p>
    </>
  );
}

function Art() {
  const s = 46, ox = 22, oy = 10;
  const grid = [
    [1, 2, 9, 10, 11, 12, 13],
    [4, 3, 8, 21, 20, 14, 15],
    [5, 6, 7, 22, 19, 17, 16],
    [26, 25, 24, 23, 18, 34, 35],
    [27, 28, 29, 30, 31, 32, 33],
  ];
  const where: Record<number, [number, number]> = {};
  grid.forEach((row, r) => row.forEach((v, c) => { where[v] = [r, c]; }));
  const shown = new Set([1, 7, 12, 16, 20, 25, 29, 33, 35]);
  const upTo = 22;
  const path = Object.keys(where).map(Number).sort((a, b) => a - b).filter((v) => v <= upTo).map((v) => `${ox + where[v][1] * s + s / 2},${oy + where[v][0] * s + s / 2}`).join(' ');
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--np-sky)" />
      <rect x={ox - 3} y={oy - 3} width={7 * s + 6} height={5 * s + 6} rx="16" fill="var(--np-wall)" />
      {grid.map((row, r) => row.map((_, c) => <rect key={`${r}${c}`} x={ox + c * s + 2} y={oy + r * s + 2} width={s - 4} height={s - 4} rx={8} fill="var(--card)" />))}
      <polyline points={path} fill="none" stroke="var(--np-path)" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
      {grid.map((row, r) => row.map((v, c) => (v <= upTo || shown.has(v)) && (
        <g key={`n${r}${c}`}>
          <circle cx={ox + c * s + s / 2} cy={oy + r * s + s / 2} r={14} fill={shown.has(v) ? 'var(--np-given)' : 'var(--np-dot)'} />
          <text x={ox + c * s + s / 2} y={oy + r * s + s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize="15" fontWeight={shown.has(v) ? 700 : 500} fill="var(--np-given-ink)" style={{ fontFamily: 'var(--font)' }}>{v}</text>
        </g>
      )))}
    </svg>
  );
}

export const numPath: PuzzleDef<NumPathData, NumPath> = {
  id: 'numpath',
  name: 'Number Path',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (p, st) => `${st.v.filter((x) => x > 0).length} of ${p.rows * p.cols} cells filled`,
  empty: (p) => ({ v: Uint8Array.from(p.givens) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.givens[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  deductions: (p, st) => deductions(p, st.v),
  applyHint: (_p, st, d) => { const n: St = cloneSt(st); for (const s of d.set) n.v[s.i] = s.v; return n; },
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--numpath)', tint: 'var(--numpath-tint)', ink: 'var(--numpath-ink)', sky: 'var(--np-sky)', fade: 'var(--numpath-fade)' },
  kicker: 'Israel · 2000s',
  intro: 'Fill the grid with one long chain of numbers, each touching the next.',
  howTo: 'Tap a number, then a cell for the next one. Switch direction to count down.',
};
