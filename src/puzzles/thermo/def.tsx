import { useState } from 'react';
import { BoardProps, cloneSt, PuzzleDef, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { deductions, EMPTY, FILL, load, TECHNIQUES, Thermo, ThermoData } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<ThermoData>('thermo', () => import('../../packs/thermo.json'));

const BAND = 0.62;

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Thermo>) {
  const N = p.size;
  const [mode, setMode] = useState<1 | 2>(1);
  const pad = 6;
  const cell = Math.min(52 * useBig(), (width - pad * 2) / (N + BAND));
  const band = cell * BAND;
  const W = N * cell + band + pad * 2;
  const ox = pad + band, oy = pad + band;
  const cx = (i: number) => ox + ((i % N) + 0.5) * cell, cy = (i: number) => oy + (Math.floor(i / N) + 0.5) * cell;
  const val = (i: number) => p.givens[i] || st.v[i];

  const tap = (i: number) => {
    if (readOnly || p.givens[i]) return;
    const t = p.therms[p.tOf[i]], k = p.kOf[i];
    const next = cloneSt(st);
    const set = (j: number, v: number) => { if (!p.givens[j]) next.v[j] = v; };
    // A right-click (or Shift) works in the other mode.
    if ((mode === 1) !== press.alt) {
      const topFilled = val(i) === FILL && (k === t.length - 1 || val(t[k + 1]) !== FILL);
      // Tapping the top of the mercury lowers it by one; tapping anywhere else fills up to there.
      for (let q = 0; q < t.length; q++) {
        const j = t[q];
        if (topFilled) { if (q >= k && val(j) === FILL) set(j, 0); }
        else if (q <= k) set(j, FILL);
        else if (val(j) === FILL) set(j, 0);
      }
    } else {
      if (val(i) === EMPTY) set(i, 0);
      else {
        // Crossing a cell drains everything from it up.
        for (let q = k; q < t.length; q++) if (val(t[q]) === FILL) set(t[q], 0);
        set(i, EMPTY);
      }
    }
    commit(next, mode === 1 ? 'place' : 'soft');
  };

  const tube = cell * 0.44, merc = cell * 0.24, bulb = cell * 0.34, bulbIn = cell * 0.25;
  const els: React.ReactElement[] = [];
  els.push(<rect key="bg" x={ox - 2} y={oy - 2} width={N * cell + 4} height={N * cell + 4} rx={cell * 0.2} fill="var(--th-bed)" />);
  for (let i = 0; i < N * N; i++) {
    const x = ox + (i % N) * cell, y = oy + Math.floor(i / N) * cell;
    els.push(<rect key={`c${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.16} fill={p.givens[i] ? 'var(--sunk)' : 'var(--card)'} onPointerDown={() => tap(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }} />);
  }
  p.therms.forEach((t, j) => {
    const pts = t.map((i) => `${cx(i)},${cy(i)}`).join(' ');
    els.push(<g key={`t${j}`} pointerEvents="none">
      {t.length > 1 && <polyline points={pts} fill="none" stroke="var(--th-glass-edge)" strokeWidth={tube + 2.5} strokeLinecap="round" strokeLinejoin="round" />}
      <circle cx={cx(t[0])} cy={cy(t[0])} r={bulb + 1.25} fill="var(--th-glass-edge)" />
      {t.length > 1 && <polyline points={pts} fill="none" stroke="var(--th-glass)" strokeWidth={tube} strokeLinecap="round" strokeLinejoin="round" />}
      <circle cx={cx(t[0])} cy={cy(t[0])} r={bulb} fill="var(--th-glass)" />
    </g>);
    // Mercury from the bulb up to the last filled cell in a row.
    let top = -1;
    for (let k = 0; k < t.length; k++) { if (val(t[k]) === FILL) top = k; else break; }
    if (top >= 0) {
      const mp = t.slice(0, top + 1).map((i) => `${cx(i)},${cy(i)}`).join(' ');
      els.push(<g key={`m${j}`} pointerEvents="none" className="th-merc">
        <circle cx={cx(t[0])} cy={cy(t[0])} r={bulbIn} fill="var(--th-merc)" />
        {top > 0 && <polyline points={mp} fill="none" stroke="var(--th-merc)" strokeWidth={merc} strokeLinecap="round" strokeLinejoin="round" />}
        <circle cx={cx(t[0]) - bulbIn * 0.35} cy={cy(t[0]) - bulbIn * 0.35} r={bulbIn * 0.28} fill="#fff" opacity={0.45} />
      </g>);
    }
    // Filled cells past a gap (allowed while working) still show as drops.
    for (let k = top + 1; k < t.length; k++) if (val(t[k]) === FILL) els.push(<circle key={`d${t[k]}`} cx={cx(t[k])} cy={cy(t[k])} r={merc * 0.6} fill="var(--th-merc)" pointerEvents="none" />);
  });
  for (let i = 0; i < N * N; i++) {
    const x = ox + (i % N) * cell, y = oy + Math.floor(i / N) * cell;
    if (val(i) === EMPTY) { const d = cell * 0.13; els.push(<path key={`x${i}`} d={`M${cx(i) - d} ${cy(i) - d}l${2 * d} ${2 * d}M${cx(i) + d} ${cy(i) - d}l${-2 * d} ${2 * d}`} stroke={p.givens[i] ? 'var(--ink)' : 'var(--th-cross)'} strokeWidth={2} strokeLinecap="round" pointerEvents="none" />); }
    if (marks.wrong.has(i)) els.push(<rect key={`w${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="none" stroke="var(--error)" strokeWidth={2.5} pointerEvents="none" />);
    if (marks.hl.has(i)) els.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
    else if (marks.focus.has(i)) els.push(<rect key={`f${i}`} x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.14} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" pointerEvents="none" />);
  }
  const clue = (n: number, cells: number[], x: number, y: number, key: string) => {
    const f = cells.filter((i) => val(i) === FILL).length;
    const col = f > n ? 'var(--error)' : f === n ? 'var(--done)' : 'var(--ink)';
    els.push(<text key={key} x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.4} fontWeight={600} fill={col} className="num">{n}</text>);
  };
  for (let r = 0; r < N; r++) clue(p.rows[r], Array.from({ length: N }, (_, c) => r * N + c), pad + band / 2, oy + (r + 0.5) * cell, `r${r}`);
  for (let c = 0; c < N; c++) clue(p.cols[c], Array.from({ length: N }, (_, r) => r * N + c), ox + (c + 0.5) * cell, pad + band / 2, `k${c}`);

  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} thermometers`}>{els}</svg>
      </div>
      {!readOnly && (
        <div className="seg mode-seg" role="group" aria-label="What a tap does" style={{ width: W, marginTop: 18 }}>
          <button aria-pressed={mode === 1} onClick={() => setMode(1)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="var(--th-merc)" /></svg>Fill
          </button>
          <button aria-pressed={mode === 2} onClick={() => setMode(2)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>Cross
          </button>
        </div>
      )}
    </>
  );
}

const MiniTherm = ({ level, len = 4 }: { level: number; len?: number }) => {
  const s = 14;
  return (
    <svg width={len * s + 4} height={s + 4} viewBox={`0 0 ${len * s + 4} ${s + 4}`} aria-hidden="true">
      <line x1={2 + s / 2} y1={2 + s / 2} x2={2 + (len - 0.5) * s} y2={2 + s / 2} stroke="var(--th-glass-edge)" strokeWidth={7.5} strokeLinecap="round" />
      <circle cx={2 + s / 2} cy={2 + s / 2} r={6} fill="var(--th-glass-edge)" />
      <line x1={2 + s / 2} y1={2 + s / 2} x2={2 + (len - 0.5) * s} y2={2 + s / 2} stroke="var(--th-glass)" strokeWidth={5.5} strokeLinecap="round" />
      <circle cx={2 + s / 2} cy={2 + s / 2} r={5} fill="var(--th-glass)" />
      {level > 0 && <circle cx={2 + s / 2} cy={2 + s / 2} r={3.6} fill="var(--th-merc)" />}
      {level > 1 && <line x1={2 + s / 2} y1={2 + s / 2} x2={2 + (level - 0.5) * s} y2={2 + s / 2} stroke="var(--th-merc)" strokeWidth={3.2} strokeLinecap="round" />}
    </svg>
  );
};

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><MiniTherm level={2} /></span>Fill some cells with mercury. In every thermometer it starts at the round bulb and rises without gaps, so a thermometer is filled up to some level, maybe not at all, maybe all the way.</li>
        <li><span className="ic num" style={{ fontWeight: 700, color: 'var(--thermo-ink)' }}>3</span>The numbers beside each row and above each column say how many of its cells are filled.</li>
        <li><span className="ic"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="var(--sunk)" /><path d="M8 8l8 8M16 8l-8 8" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" /></svg></span>Shaded cells are given. Every puzzle has exactly one answer.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A number fades once its line has exactly that many filled cells, and turns red if it has too many.</p>
      <h3>Controls</h3>
      <p>In Fill mode, tap a cell to fill its thermometer up to there; tap the top of the mercury to lower it a step. In Cross mode, tap to mark a cell you know is empty.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>Thermometers is a young puzzle, first seen in European puzzle magazines and contests in the 2000s. It is a cousin of the hidden-ships puzzles: numbers on the edges, and a picture of where things are to work out from them.</p>
      <p>The trick is that each thermometer can only be filled in so many ways. A long one crossing a row with a small number can't rise far; a row that needs almost every cell pulls mercury up through everything it touches.</p>
    </>
  );
}

function Art() {
  const s = 44, ox = 14, oy = 4;
  const therms: { cells: [number, number][]; level: number }[] = [
    { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], level: 3 }, { cells: [[1, 0], [2, 0], [3, 0], [4, 0]], level: 2 },
    { cells: [[1, 1], [1, 2], [2, 2]], level: 3 }, { cells: [[0, 5], [0, 4], [1, 4], [1, 3]], level: 1 },
    { cells: [[2, 1], [3, 1], [3, 2], [3, 3]], level: 4 }, { cells: [[1, 5], [2, 5], [3, 5], [4, 5]], level: 2 },
    { cells: [[2, 3], [2, 4], [3, 4]], level: 0 }, { cells: [[0, 6], [1, 6], [2, 6], [3, 6], [4, 6]], level: 3 },
    { cells: [[4, 1], [4, 2], [4, 3], [4, 4]], level: 1 },
  ];
  const X = (c: number) => ox + (c + 0.5) * s, Y = (r: number) => oy + (r + 0.5) * s;
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--thermo-sky)" />
      {therms.map((t, k) => {
        const pts = t.cells.map(([r, c]) => `${X(c)},${Y(r)}`).join(' ');
        const mp = t.cells.slice(0, t.level).map(([r, c]) => `${X(c)},${Y(r)}`).join(' ');
        const [br, bc] = t.cells[0];
        return (
          <g key={k}>
            <polyline points={pts} fill="none" stroke="var(--th-glass-edge)" strokeWidth="21" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={X(bc)} cy={Y(br)} r="16" fill="var(--th-glass-edge)" />
            <polyline points={pts} fill="none" stroke="var(--th-glass)" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={X(bc)} cy={Y(br)} r="14.5" fill="var(--th-glass)" />
            {t.level > 0 && <circle cx={X(bc)} cy={Y(br)} r="10.5" fill="var(--th-merc)" />}
            {t.level > 1 && <polyline points={mp} fill="none" stroke="var(--th-merc)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />}
          </g>
        );
      })}
    </svg>
  );
}

export const thermo: PuzzleDef<ThermoData, Thermo> = {
  id: 'thermo',
  name: 'Thermometers',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${st.v.filter((x, i) => x === FILL && p.givens[i] !== 1).length + p.givens.filter((g) => g === 1).length} of ${p.rows.reduce((a, x) => a + x, 0)} cells filled`,
  empty: (p) => ({ v: new Uint8Array(p.size * p.size) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.givens[i] && x !== sol[i]) w.push(i); }); return w; },
  solved: (p, st, sol) => st.v.every((x, i) => p.givens[i] || (x === FILL) === (sol[i] === FILL)),
  finish: (p, st, sol) => ({ v: Uint8Array.from(sol, (x, i) => (p.givens[i] ? 0 : x === FILL ? FILL : st.v[i] === EMPTY ? EMPTY : 0)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 6,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--thermo)', tint: 'var(--thermo-tint)', ink: 'var(--thermo-ink)', sky: 'var(--thermo-sky)', fade: 'var(--thermo-fade)' },
  kicker: 'Europe · 2000s',
  intro: 'Fill the thermometers from the bulb up so each row and column has the right number of filled cells.',
  howTo: 'Tap to fill up to a cell. Tap the top to lower it.',
};

