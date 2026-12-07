import type { ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { Arrows, ArrowsData, deductions, delta, edges, hitCounts, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<ArrowsData>('arrows', () => import('../../packs/arrows.json'));

/** A fletched arrow pointing along (dr, dc), centred on (cx, cy): wooden shaft, steel head, feathers. */
function Arrow({ cx, cy, s, dr, dc, color, fly }: { cx: number; cy: number; s: number; dr: number; dc: number; color: string; fly?: boolean }) {
  const ang = (Math.atan2(dr, dc) * 180) / Math.PI;
  const h = s * 0.34, w = Math.max(1.6, s * 0.05);
  const plain = color !== 'var(--arrows)';
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${ang})`}>
      <g className={fly ? 'ar-fly' : undefined}>
        <line x1={-h} y1={0} x2={h - s * 0.1} y2={0} stroke={plain ? color : 'var(--ar-shaft)'} strokeWidth={w} strokeLinecap="round" />
        <path d={`M${h - s * 0.17} ${-s * 0.1}L${h + s * 0.02} 0L${h - s * 0.17} ${s * 0.1}Z`} fill={plain ? color : 'var(--ar-head)'} strokeLinejoin="round" />
        {[-1, 1].map((k) => <path key={k} d={`M${-h + s * 0.02} 0L${-h - s * 0.06} ${k * s * 0.12}L${-h + s * 0.16} ${k * s * 0.12}L${-h + s * 0.2} 0Z`} fill={plain ? color : 'var(--ar-feather)'} />)}
      </g>
    </g>
  );
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Arrows>) {
  const N = p.size, A = 4 * N;
  const pad = 4;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / (N + 2));
  const W = (N + 2) * cell + pad * 2;
  const es = edges(N);
  const pos = (r: number, c: number) => ({ x: pad + (c + 1) * cell, y: pad + (r + 1) * cell });
  const counts = hitCounts(p, st.v);

  const tap = (a: number) => {
    if (readOnly) return;
    const ok = [1, 2, 3].filter((d) => p.rays[a][d].length > 0);
    const cur = st.v[a], k = ok.indexOf(cur);
    const next: St = cloneSt(st);
    // A right-click (or Shift) turns the other way.
    next.v[a] = press.alt ? (cur === 0 ? ok[ok.length - 1] : k > 0 ? ok[k - 1] : 0) : cur === 0 ? ok[0] : k + 1 < ok.length ? ok[k + 1] : 0;
    commit(next, next.v[a] ? 'place' : 'soft');
  };

  const els: ReactElement[] = [];
  for (let i = 0; i < N * N; i++) {
    const { x, y } = pos(Math.floor(i / N), i % N);
    const over = counts[i] > p.n[i], done = counts[i] === p.n[i];
    const focus = marks.focus.has(A + i);
    // A finished number turns green on a pale green tile; one with too many arrows, red on pale red.
    const tile = focus ? 'color-mix(in srgb, var(--accent) 16%, var(--ar-tile))' : over ? 'color-mix(in srgb, var(--error) 13%, var(--ar-tile))' : done ? 'color-mix(in srgb, var(--ok) 15%, var(--ar-tile))' : 'var(--ar-tile)';
    els.push(<rect key={`c${i}`} x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={cell * 0.18} fill={tile} style={{ transition: 'fill .25s' }} />);
    // Each number sits on a little target.
    els.push(<circle key={`t${i}`} cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.36} fill="none" stroke={done ? 'var(--ok)' : 'var(--ar-ring)'} strokeOpacity={done ? 0.35 : 1} strokeWidth={Math.max(1, cell * 0.03)} />);
    els.push(<circle key={`u${i}`} cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.26} fill="none" stroke={done ? 'var(--ok)' : 'var(--ar-ring)'} strokeOpacity={done ? 0.35 : 1} strokeWidth={Math.max(1, cell * 0.03)} />);
    els.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.44} fontWeight={600} className="num"
      fill={over ? 'var(--error)' : done ? 'var(--ok)' : 'var(--arrows-ink)'} style={{ transition: 'fill .25s' }}>{p.n[i]}</text>);
  }
  es.forEach((e, a) => {
    const { x, y } = pos(e.r, e.c);
    const v = st.v[a], wrong = marks.wrong.has(a);
    els.push(<rect key={`e${a}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.22} fill={v ? 'var(--ar-slot-on)' : 'var(--ar-slot)'} onPointerDown={() => tap(a)} style={{ cursor: readOnly ? 'default' : 'pointer' }} />);
    if (v) {
      const [dr, dc] = delta(e, v);
      els.push(<g key={`a${a}-${v}`} pointerEvents="none"><Arrow cx={x + cell / 2} cy={y + cell / 2} s={cell} dr={dr} dc={dc} color={wrong ? 'var(--error)' : 'var(--arrows)'} fly /></g>);
    } else {
      els.push(<circle key={`d${a}`} cx={x + cell / 2} cy={y + cell / 2} r={2.2} fill="var(--muted)" opacity={0.5} pointerEvents="none" />);
    }
    if (marks.hl.has(a)) els.push(<rect key={`h${a}`} className="hl" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.22} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
    else if (marks.focus.has(a)) els.push(<rect key={`f${a}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.22} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="4 4" pointerEvents="none" />);
  });

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg className="pz-svg" width={W} height={W} viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`${N} by ${N} arrows puzzle`}>{els}</svg>
    </div>
  );
}

function Rules() {
  return (
    <div className="rules">
      <ul>
        <li><span className="ic"><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><Arrow cx={13} cy={13} s={26} dr={1} dc={1} color="var(--arrows)" /></svg></span>Put an arrow in every cell around the edge. It points into the grid: straight across, or along a diagonal.</li>
        <li><span className="ic num" style={{ fontWeight: 650, color: 'var(--arrows-ink)' }}>2</span>Each number counts the arrows pointing at its cell, from any distance.</li>
      </ul>
      <h3>Good to know</h3>
      <p>A number turns red if more arrows point at it than it counts, and fades once it has exactly enough. Every puzzle has one answer, reached by logic alone.</p>
      <h3>Controls</h3>
      <p>Tap an edge cell to place an arrow, and tap again to turn it. After the last direction it clears.</p>
    </div>
  );
}

function About() {
  return (
    <>
      <p>This counting puzzle turned up in puzzle magazines and contests in the 2000s. It is all about lines of sight: each arrow reaches every cell along its path.</p>
      <p>Zeros are the place to start. Nothing points at a 0, so every arrow whose path would cross it has to look somewhere else.</p>
    </>
  );
}

function Art() {
  const s = 40, N = 4, ox = (366 - (N + 2) * s) / 2, oy = 8;
  const nums = [1, 2, 1, 2, 2, 1, 3, 1, 1, 3, 1, 2, 2, 1, 2, 1];
  const arrows: [number, number, number, number][] = [[-1, 1, 1, 0], [-1, 2, 1, 1], [1, 4, 0, -1], [2, 4, 1, -1], [4, 0, -1, 1], [0, -1, 1, 1], [2, -1, 0, 1]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--arrows-sky)" />
      {nums.map((n, i) => {
        const x = ox + ((i % N) + 1) * s, y = oy + (Math.floor(i / N) + 1) * s;
        return (
          <g key={i}>
            <rect x={x + 2} y={y + 2} width={s - 4} height={s - 4} rx="8" fill="var(--ar-tile)" />
            <text x={x + s / 2} y={y + s / 2 + 6} textAnchor="middle" fontSize="17" fontWeight="600" fill="var(--arrows-ink)" style={{ fontFamily: 'var(--font)' }}>{n}</text>
          </g>
        );
      })}
      {arrows.map(([r, c, dr, dc], k) => <Arrow key={k} cx={ox + (c + 1) * s + s / 2} cy={oy + (r + 1) * s + s / 2} s={s} dr={dr} dc={dc} color="var(--arrows)" />)}
    </svg>
  );
}

export const arrows: PuzzleDef<ArrowsData, Arrows> = {
  id: 'arrows',
  name: 'Arrows',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.size}×${p.size}`,
  count: (p, st) => `${st.v.filter((x) => x).length} of ${4 * p.size} arrows placed`,
  empty: (p) => ({ v: new Uint8Array(4 * p.size) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => st.v.every((x, i) => x === sol[i]),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 8,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--arrows)', tint: 'var(--arrows-tint)', ink: 'var(--arrows-ink)', sky: 'var(--arrows-sky)', fade: 'var(--arrows-fade)' },
  kicker: 'Puzzle contests · 2000s',
  intro: 'Point an arrow from every edge cell into the grid, so that each number counts exactly the arrows aimed at it.',
  howTo: 'Tap an edge cell for an arrow; tap again to turn it.',
};
