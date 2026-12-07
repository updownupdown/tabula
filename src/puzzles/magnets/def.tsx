import type { ReactElement } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, press } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair, std, Walls } from '../../app/HowTo';
import { BLANK, deductions, load, Magnets, MagnetsData, MINUS, PLUS, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<MagnetsData>('magnets', () => import('../../packs/magnets.json'));

const flip = (x: number) => (x === PLUS ? MINUS : x === MINUS ? PLUS : x);

/** Every clue with the cells it counts, the pole it counts, and where it sits. */
function clueList(p: Magnets) {
  const out: { cells: number[]; pole: number; want: number; side: 'top' | 'left' | 'bottom' | 'right'; k: number }[] = [];
  p.lines.forEach((ln, j) => {
    const row = j < p.rows, k = row ? j : j - p.rows;
    out.push({ cells: ln.cells, pole: PLUS, want: ln.plus, side: row ? 'left' : 'top', k });
    out.push({ cells: ln.cells, pole: MINUS, want: ln.minus, side: row ? 'right' : 'bottom', k });
  });
  return out;
}

function PoleMark({ x, y, s, pole, color }: { x: number; y: number; s: number; pole: number; color: string }) {
  const w = s * 0.5;
  return (
    <g stroke={color} strokeWidth={Math.max(2, s * 0.09)} strokeLinecap="round">
      <line x1={x - w / 2} y1={y} x2={x + w / 2} y2={y} />
      {pole === PLUS && <line x1={x} y1={y - w / 2} x2={x} y2={y + w / 2} />}
    </g>
  );
}

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Magnets>) {
  const R = p.rows, C = p.cols;
  const pad = 4;
  const cell = Math.min(50 * useBig(), (width - pad * 2) / (C + 1.5));
  const edge = cell * 0.75;
  const W = C * cell + edge * 2 + pad * 2, H = R * cell + edge * 2 + pad * 2;
  const ox = pad + edge, oy = pad + edge;
  const xy = (i: number) => ({ x: ox + (i % C) * cell, y: oy + Math.floor(i / C) * cell });

  const tap = (i: number) => {
    if (readOnly) return;
    const cur = st.v[i], nextV = press.alt
      ? (cur === 0 ? BLANK : cur === BLANK ? MINUS : cur === MINUS ? PLUS : 0) // right-click cycles backwards
      : cur === 0 ? PLUS : cur === PLUS ? MINUS : cur === MINUS ? BLANK : 0;
    const next: St = cloneSt(st);
    next.v[i] = nextV;
    next.v[p.pair[i]] = flip(nextV);
    commit(next, nextV === 0 ? 'soft' : 'place');
  };

  const tiles: ReactElement[] = [], marksEl: ReactElement[] = [];
  const drawn = new Set<number>();
  for (let i = 0; i < R * C; i++) {
    const j = p.pair[i];
    if (drawn.has(i)) continue;
    drawn.add(i); drawn.add(j);
    const a = Math.min(i, j), b = Math.max(i, j);
    const A = xy(a), B = xy(b), across = b === a + 1;
    const x = A.x + 3, y = A.y + 3, w = B.x - A.x + cell - 6, h = B.y - A.y + cell - 6;
    const va = st.v[a], vb = st.v[b];
    const half = (k: number, v: number, wrong: boolean) => {
      const P = xy(k);
      const fill = v === PLUS ? 'var(--mg-plus)' : v === MINUS ? 'var(--mg-minus)' : 'none';
      return (
        <g key={`h${k}`}>
          {(v === PLUS || v === MINUS) && <rect className="shade-in" x={P.x + 5} y={P.y + 5} width={cell - 10} height={cell - 10} rx={cell * 0.16} fill={fill} />}
          {(v === PLUS || v === MINUS) && <PoleMark x={P.x + cell / 2} y={P.y + cell / 2} s={cell * 0.62} pole={v} color={wrong ? 'var(--error)' : 'var(--mg-on)'} />}
          {v === BLANK && <circle cx={P.x + cell / 2} cy={P.y + cell / 2} r={Math.max(2.4, cell * 0.06)} fill={wrong ? 'var(--error)' : 'var(--mg-dot)'} />}
        </g>
      );
    };
    const isMagnet = (va === PLUS || va === MINUS) && (vb === PLUS || vb === MINUS);
    tiles.push(
      <g key={`d${a}`}>
        <rect x={x} y={y} width={w} height={h} rx={cell * 0.2} fill={isMagnet ? 'var(--mg-body)' : 'var(--mg-tile)'} stroke="var(--mg-edge)" strokeWidth={1.6} />
        {across
          ? <line x1={A.x + cell} y1={y + 6} x2={A.x + cell} y2={y + h - 6} stroke="var(--mg-edge)" strokeOpacity={0.35} />
          : <line x1={x + 6} y1={A.y + cell} x2={x + w - 6} y2={A.y + cell} stroke="var(--mg-edge)" strokeOpacity={0.35} />}
        {half(a, va, marks.wrong.has(a))}
        {half(b, vb, marks.wrong.has(b))}
      </g>,
    );
  }
  for (let i = 0; i < R * C; i++) {
    const { x, y } = xy(i);
    if (marks.focus.has(i) && !marks.hl.has(i)) marksEl.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={6} fill="var(--accent)" fillOpacity={0.16} />);
    if (marks.hl.has(i)) marksEl.push(<rect key={`l${i}`} className="hl" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={6} fill="none" stroke="var(--accent)" strokeWidth={3} />);
    marksEl.push(<rect key={`t${i}`} x={x} y={y} width={cell} height={cell} fill="transparent" onPointerDown={() => tap(i)} style={{ cursor: readOnly ? 'default' : 'pointer' }} />);
  }

  const clues: ReactElement[] = [];
  const fs = cell * 0.4;
  for (const cl of clueList(p)) {
    if (cl.want < 0) continue;
    const have = cl.cells.filter((k) => st.v[k] === cl.pole).length;
    const open = cl.cells.some((k) => !st.v[k]);
    const over = have > cl.want, done = !over && have === cl.want && !open;
    const x = cl.side === 'left' ? pad + edge / 2 : cl.side === 'right' ? ox + C * cell + edge / 2 : ox + cl.k * cell + cell / 2;
    const y = cl.side === 'top' ? pad + edge / 2 : cl.side === 'bottom' ? oy + R * cell + edge / 2 : oy + cl.k * cell + cell / 2;
    clues.push(<text key={`${cl.side}${cl.k}`} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={fs} fontWeight={650} className="num"
      fill={over ? 'var(--error)' : cl.pole === PLUS ? 'var(--mg-plus-ink)' : 'var(--mg-minus-ink)'} opacity={done ? 0.5 : 1} style={{ transition: 'opacity .25s' }}>{cl.want}</text>);
  }
  // Corner keys: + counts top and left, − counts bottom and right.
  clues.push(<PoleMark key="kp" x={pad + edge / 2} y={pad + edge / 2} s={edge * 0.7} pole={PLUS} color="var(--mg-plus-ink)" />);
  clues.push(<PoleMark key="km" x={ox + C * cell + edge / 2} y={oy + R * cell + edge / 2} s={edge * 0.7} pole={MINUS} color="var(--mg-minus-ink)" />);

  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${R} by ${C} magnets puzzle`}>
        {tiles}<g pointerEvents="none">{clues}</g>{marksEl}
      </svg>
    </div>
  );
}

function Rules() {
  // "P" a + end, "N" a − end, "n" a blank end.
  const pole = (ch: string, s: number) => {
    if (ch === 'P' || ch === 'N') return <text x={s / 2} y={s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.56} fontWeight={700} fill={ch === 'P' ? 'var(--mg-plus-ink)' : 'var(--mg-minus-ink)'}>{ch === 'P' ? '+' : '−'}</text>;
    if (ch === 'n') return null;
    return undefined;
  };
  const { draw, fill } = std({ extra: pole, fillExtra: (ch) => (ch === 'P' ? 'var(--mg-plus)' : ch === 'N' ? 'var(--mg-minus)' : ch === 'n' ? 'var(--mg-tile)' : undefined) });
  const walls = (map: string) => (_: number, s: number) => <Walls map={map} s={s} color="var(--mg-edge)" />;
  return (
    <HowTo
      rules={[
        { show: <Scene draw={draw} fill={fill} cell={36} over={walls('aab/ccb')} frames={['.../...', 'NP./...', 'NPN/..P', 'NPN/nnP']} />, text: 'Each domino is a magnet, with a + end and a − end, or it is blank at both ends.' },
        { show: <Pair good={<Scene draw={draw} fill={fill} cell={32} over={walls('ab/ab')} frames={['PN/NP']} />} bad={<Scene draw={draw} fill={fill} cell={32} over={walls('ab/ab')} frames={[{ g: 'PP/NN', m: 'rr/rr' }]} />} />, text: 'Two + ends, or two − ends, never touch side by side.' },
        { show: <Scene draw={draw} fill={fill} cell={36} over={walls('aa')} left={[1]} right={[1]} frames={['..', 'PN']} />, text: 'Numbers top and left count the + ends in that line; bottom and right count the − ends.' },
      ]}
      controls={[['tap', '+, then −, then blank, then clear. The other end follows.']]}
      notes={['A line with no number can have any count.']}
    />
  );
}

function About() {
  return (
    <>
      <p>This puzzle of magnets and blanks appeared in puzzle magazines in the 1990s and was later picked up by computer puzzle collections. Its rule is borrowed from physics: like poles push each other away.</p>
      <p>Start with the zeros and the full lines. A row with no + ends at all fixes the orientation of every magnet crossing it.</p>
    </>
  );
}

function Art() {
  const s = 40, ox = 63, oy = 24;
  // Dominoes as [row, col, across, a, b], with a and b the two ends.
  const ds: [number, number, boolean, number, number][] = [
    [0, 0, true, PLUS, MINUS], [0, 2, false, BLANK, BLANK], [0, 3, true, PLUS, MINUS], [0, 5, false, MINUS, PLUS],
    [1, 0, true, MINUS, PLUS], [1, 3, false, BLANK, BLANK], [1, 4, false, PLUS, MINUS],
    [2, 0, false, PLUS, MINUS], [2, 1, true, BLANK, BLANK], [2, 5, false, MINUS, PLUS],
    [3, 1, true, PLUS, MINUS], [3, 3, true, MINUS, PLUS],
  ];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--magnets-sky)" />
      {ds.map(([r, c, across, a, b], k) => {
        const x = ox + c * s, y = oy + r * s, w = across ? 2 * s : s, h = across ? s : 2 * s;
        const magnet = a !== BLANK;
        return (
          <g key={k}>
            <rect x={x + 3} y={y + 3} width={w - 6} height={h - 6} rx="9" fill={magnet ? 'var(--mg-body)' : 'var(--mg-tile)'} stroke="var(--mg-edge)" strokeWidth="1.6" />
            {[a, b].map((v, e) => {
              const px = x + (across ? e * s : 0), py = y + (across ? 0 : e * s);
              return v === BLANK
                ? <circle key={e} cx={px + s / 2} cy={py + s / 2} r="2.6" fill="var(--mg-dot)" />
                : <g key={e}><rect x={px + 6} y={py + 6} width={s - 12} height={s - 12} rx="6" fill={v === PLUS ? 'var(--mg-plus)' : 'var(--mg-minus)'} /><PoleMark x={px + s / 2} y={py + s / 2} s={s * 0.5} pole={v} color="var(--mg-on)" /></g>;
            })}
          </g>
        );
      })}
    </svg>
  );
}

export const magnets: PuzzleDef<MagnetsData, Magnets> = {
  id: 'magnets',
  name: 'Magnets',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  count: (p, st) => {
    const cl = clueList(p).filter((x) => x.want > 0);
    return `${cl.filter((x) => x.cells.filter((k) => st.v[k] === x.pole).length === x.want).length} of ${cl.length} counts reached`;
  },
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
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
  theme: { accent: 'var(--magnets)', tint: 'var(--magnets-tint)', ink: 'var(--magnets-ink)', sky: 'var(--magnets-sky)', fade: 'var(--magnets-fade)' },
  kicker: 'Europe · 1990s',
  intro: 'Every domino is a magnet or a blank. Match the + and − counts on each line, and never let like poles touch.',
  howTo: 'Tap an end for +, again for −, again for blank.',
};
