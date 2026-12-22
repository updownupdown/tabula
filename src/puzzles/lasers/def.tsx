import { useRef, useState } from 'react';
import { boardPoint, gridPath, HintRing, Num, wallPath } from '../frame';
import { useMarkGesture } from '../marks';
import { BoardProps, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Pair, Scene, Walls } from '../../app/HowTo';
import { deductions, DOT, FALL, Lasers, LasersData, load, RISE, shine, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<LasersData>('lasers', () => import('../../packs/lasers.json'));
const colour = (k: number) => `var(--lz-${(k % 12) + 1})`;

function Mirror({ s, m, wrong, lit }: { s: number; m: number; wrong?: boolean; lit?: boolean }) {
  const a = s * 0.21, b = s - a, y1 = m === RISE ? b : a, y2 = m === RISE ? a : b;
  return (
    <g pointerEvents="none" fill="none" strokeLinecap="round">
      <line x1={a} y1={y1 + s * 0.045} x2={b} y2={y2 + s * 0.045} stroke="var(--lz-shadow)" strokeWidth={s * 0.17} />
      <line x1={a} y1={y1} x2={b} y2={y2} stroke={wrong ? 'var(--error)' : 'var(--lz-frame)'} strokeWidth={s * 0.17} />
      <line x1={a} y1={y1} x2={b} y2={y2} stroke={lit ? 'var(--lz-glass-lit)' : 'var(--lz-glass)'} strokeWidth={s * 0.085} style={{ transition: 'stroke 250ms ease' }} />
    </g>
  );
}
/** A lamp on the edge: how many mirrors its beam meets, and the letter it shares with its partner. */
function Lamp({ x, y, r, n, k, done, on }: { x: number; y: number; r: number; n: number; k: number; done: boolean; on: boolean }) {
  return (
    <g>
      {on && <circle cx={x} cy={y} r={r * 1.24} fill="none" stroke={colour(k)} strokeWidth={2.4} />}
      <circle cx={x} cy={y} r={r} fill={colour(k)} opacity={done ? 0.55 : 1} style={{ transition: 'opacity 300ms ease' }} />
      <Num x={x - r * 0.26} y={y} size={r * 1.2} fill="var(--lz-lamp-ink)" weight={700}>{n}</Num>
      <Num x={x + r * 0.48} y={y + r * 0.14} size={r * 0.8} fill="var(--lz-lamp-ink)" weight={600}>{String.fromCharCode(97 + k)}</Num>
    </g>
  );
}

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Lasers>) {
  const R = p.rows, C = p.cols;
  // The lamps get a band of their own round the rooms.
  const cell = Math.min(56 * useBig(), width / (C + 1.5)), pad = cell * 0.75, W = C * cell + 2 * pad, H = R * cell + 2 * pad;
  const svg = useRef<SVGSVGElement>(null);
  const [sel, setSel] = useState<number | null>(null);
  const cellAt = (e: React.PointerEvent) => {
    const q = boardPoint(svg, e, W, H), c = Math.floor((q.x - pad) / cell), r = Math.floor((q.y - pad) / cell);
    return c < 0 || r < 0 || c >= C || r >= R ? -1 : r * C + c;
  };
  const press = useMarkGesture({ st, commit, preview, readOnly, cellAt, editable: () => true, thing: [RISE, FALL], out: DOT });
  const px = (c: number) => pad + (c < 0 ? -0.36 : c >= C ? C + 0.36 : c + 0.5) * cell, py = (r: number) => pad + (r < 0 ? -0.36 : r >= R ? R + 0.36 : r + 0.5) * cell;
  const lampAt = (port: number) => ({ x: px(p.ports[port].c), y: py(p.ports[port].r) });

  const lit = new Set<number>(), done = new Set<number>();
  const beams = p.beams.map(([a, b, n], k) => {
    const one = shine(p, st.v, a), two = shine(p, st.v, b), home = one.end === b && one.hits.length === n;
    if (home) { done.add(k); one.hits.forEach((i) => lit.add(i)); }
    return { k, home, ways: home ? [one] : [one, two].filter((x) => x.hits.length || sel === k) };
  });
  const line = (pts: [number, number][]) => pts.map(([r, c]) => `${px(c)},${py(r)}`).join(' ');
  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} data-grid={`${pad},${pad},${cell},${C},${R}`} {...press}
        role="group" aria-label={`${R} by ${C} Lasers`} style={{ touchAction: 'none', borderRadius: 14 }}>
        <rect width={W} height={H} rx={14} fill="var(--lz-table)" />
        <rect x={pad} y={pad} width={C * cell} height={R * cell} rx={5} fill="var(--lz-floor)" />
        <path d={gridPath(R, C, cell, pad, pad)} stroke="var(--lz-grid)" strokeWidth={1} fill="none" />
        {beams.map(({ k, home, ways }) => ways.map((w, j) => (
          <g key={`${k}/${j}`} pointerEvents="none" fill="none" strokeLinejoin="round" strokeLinecap="round" stroke={colour(k)}>
            <polyline points={line(w.pts)} strokeWidth={cell * (home ? 0.17 : 0.1)} opacity={home ? 0.24 : sel === k ? 0.2 : 0} />
            <polyline points={line(w.pts)} strokeWidth={cell * (home ? 0.055 : 0.04)} opacity={home || sel === k ? 0.95 : 0.4} strokeDasharray={home ? undefined : `${cell * 0.09} ${cell * 0.1}`} />
          </g>
        )))}
        <g fill="none" stroke="var(--lz-wall)" strokeLinecap="round" pointerEvents="none">
          <path d={wallPath(R, C, cell, p.room, pad, pad)} strokeWidth={Math.max(2.6, cell * 0.065)} />
          <rect x={pad} y={pad} width={C * cell} height={R * cell} rx={5} strokeWidth={Math.max(3, cell * 0.075)} />
        </g>
        {p.room.map((_, i) => {
          const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell, v = st.v[i], wrong = marks.wrong.has(i);
          return (
            <g key={i}>
              {v === DOT && <circle className="note-in" cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.07} fill={wrong ? 'var(--error)' : 'var(--lz-dot)'} pointerEvents="none" />}
              {(v === RISE || v === FALL) && <g transform={`translate(${x} ${y})`}><g key={v} className="th-pop th-piece"><Mirror s={cell} m={v} wrong={wrong} lit={lit.has(i)} /></g></g>}
              <HintRing marks={marks} i={i} x={x} y={y} s={cell} />
            </g>
          );
        })}
        {p.beams.map(([a, b, n], k) => [a, b].map((port) => {
          const q = lampAt(port);
          return (
            <g key={port} style={{ cursor: readOnly ? 'default' : 'pointer' }} onPointerDown={readOnly ? undefined : (e) => { e.stopPropagation(); setSel((x) => (x === k ? null : k)); }}>
              <rect x={q.x - cell * 0.4} y={q.y - cell * 0.4} width={cell * 0.8} height={cell * 0.8} fill="transparent" />
              <Lamp x={q.x} y={q.y} r={cell * 0.29} n={n} k={k} done={done.has(k)} on={sel === k && !readOnly} />
            </g>
          );
        }))}
      </svg>
    </div>
  );
}

/** Scenes: "/" and "\" mirrors in a small room plan; beams and lamps drawn over. */
function Rules() {
  type P = [number, number];
  // With beams, a margin round the rooms leaves space for the lamps.
  const S = ({ g, map, beam, cell = beam ? 34 : 38 }: { g: string[]; map: string; beam?: { pts: P[]; n: number; k: number; from?: number }[]; cell?: number }) => {
    const rows = map.split('/'), H = rows.length, W = rows[0].length, m = beam ? 1 : 0;
    const at = ([r, c]: P, s: number) => [(c < 0 ? -0.4 : c >= W ? W + 0.4 : c + 0.5) * s, (r < 0 ? -0.4 : r >= H ? H + 0.4 : r + 0.5) * s];
    const ring = (f: string) => (m ? ['.'.repeat(W + 2), ...f.split('/').map((x) => `.${x}.`), '.'.repeat(W + 2)].join('/') : f);
    return (
      <Scene bare bed={m ? 'var(--lz-table)' : 'var(--lz-floor)'} gap={0} cell={cell} frames={g.map(ring)}
        draw={(ch, s) => (ch === 'r' ? <Mirror s={s} m={RISE} /> : ch === 'f' ? <Mirror s={s} m={FALL} /> : null)}
        under={(k, s) => (
          <g transform={`translate(${m * s} ${m * s})`}>
            <rect width={W * s} height={H * s} rx={s * 0.12} fill="var(--lz-floor)" />
            <path d={gridPath(H, W, s)} stroke="var(--lz-grid)" />
            {beam?.filter((b) => k >= (b.from ?? 0)).map((b, j) => <polyline key={j} points={b.pts.map((q) => at(q, s).join()).join(' ')} fill="none" stroke={colour(b.k)} strokeWidth={s * 0.07} strokeLinejoin="round" />)}
            <Walls map={map} s={s} color="var(--lz-wall)" />
          </g>
        )}
        over={(_k, s) => <g transform={`translate(${m * s} ${m * s})`}>{beam?.map((b, j) => [b.pts[0], b.pts[b.pts.length - 1]].map((q, e) => { const [x, y] = at(q, s); return <Lamp key={`${j}${e}`} x={x} y={y} r={s * 0.3} n={b.n} k={b.k} done={false} on={false} />; }))}</g>} />
    );
  };
  return (
    <HowTo
      goal="Put one mirror in every room so that each beam runs from lamp to lamp."
      rules={[
        { show: <Pair good={<S g={['r.../..f.']} map="aabb/aabb" />} bad={<S g={['r.../f...']} map="aabb/aabb" />} />, text: 'Every room, outlined in bold, holds exactly one mirror. It slants one way or the other.' },
        { show: <S g={['..../..../....', 'f.../..../....', 'f.../..../f..r']} map="aaab/aaab/ccbb" beam={[{ pts: [[0, -1], [0, 0], [2, 0], [2, 3], [-1, 3]], n: 3, k: 0, from: 2 }]} />, text: 'Lamps with the same letter are two ends of one beam. The number is how many mirrors it bounces off on the way.' },
        { text: 'Every mirror has to be hit by at least one beam. Beams may cross, and one mirror can turn two beams, one on each side.' },
      ]}
      controls={[['tap', 'Tap a cell: one slant, the other, a dot, then empty'], ['hold', 'Mark a cell with a dot: no mirror here'], ['drag', 'Dot every cell along the way'], ['pick', 'Tap a lamp to see where its beam goes now']]}
      notes={['A beam turns solid once it gets home with the right number of bounces.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This is a Japanese puzzle called Kin-Kon-Kan. Older relatives, where you fire light into a hidden box and see where it comes out, go back to the 1970s.</p>
      <p>Begin with lamps that show a small number. A beam with one bounce can only turn where its two lamps’ lines cross.</p>
    </>
  );
}

export const lasers: PuzzleDef<LasersData, Lasers> = {
  id: 'lasers',
  name: 'Lasers',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  empty: (p) => ({ v: new Uint8Array(p.room.length) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && (x === DOT ? sol[i] > 0 : x !== sol[i])) w.push(i); }); return w; },
  solved: (_p, st, sol) => sol.every((x, i) => (st.v[i] === DOT ? 0 : st.v[i]) === x),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--lasers)', tint: 'var(--lasers-tint)', ink: 'var(--lasers-ink)', sky: 'var(--lasers-sky)', fade: 'var(--lasers-fade)' },
  kicker: 'Japan · 2000s',
  intro: 'One mirror in every room. Tilt them so that each beam of light finds its way to the matching lamp.',
};
