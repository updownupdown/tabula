import { useId, type ReactElement } from 'react';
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
  const uid = `mg${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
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
    const rx = cell * 0.2;
    const isPole = (v: number) => v === PLUS || v === MINUS;
    if (isPole(va) || isPole(vb)) {
      // A magnet: deep red and navy halves with a soft inner rim and a hairline where they meet.
      const halfEl = (k: number, v: number) => {
        const P = xy(k), hx = Math.max(P.x, x), hy = Math.max(P.y, y), hw = Math.min(P.x + cell, x + w) - hx, hh = Math.min(P.y + cell, y + h) - hy;
        const col = v === PLUS ? 'red' : 'blue', wrong = marks.wrong.has(k), ins = Math.max(2.5, cell * 0.06);
        if (!isPole(v)) return <rect key={`h${k}`} x={hx} y={hy} width={hw} height={hh} fill="var(--mg-slot)" />;
        return (
          <g key={`h${k}`}>
            <rect x={hx} y={hy} width={hw} height={hh} fill={`var(--mg-${col})`} />
            <rect x={hx + ins} y={hy + ins} width={hw - 2 * ins} height={hh - 2 * ins} rx={cell * 0.12} fill={`var(--mg-${col}-hi)`} />
            {isPole(v) && <PoleMark x={P.x + cell / 2} y={P.y + cell / 2} s={cell * 0.6} pole={v} color={wrong ? 'var(--error)' : 'var(--mg-on)'} />}
          </g>
        );
      };
      tiles.push(
        <g key={`d${a}`} className="shade-in">
          <rect x={x} y={y + 2} width={w} height={h} rx={rx} fill="rgba(0,0,0,0.16)" />
          <clipPath id={`${uid}c${a}`}><rect x={x} y={y} width={w} height={h} rx={rx} /></clipPath>
          <g clipPath={`url(#${uid}c${a})`}>
            {halfEl(a, va)}{halfEl(b, vb)}
            {across ? <rect x={A.x + cell - 0.75} y={y} width={1.5} height={h} fill="var(--mg-on)" opacity={0.55} /> : <rect x={x} y={A.y + cell - 0.75} width={w} height={1.5} fill="var(--mg-on)" opacity={0.55} />}
          </g>
        </g>,
      );
    } else if (va === BLANK) {
      const wrong = marks.wrong.has(a) || marks.wrong.has(b);
      tiles.push(
        <g key={`d${a}`}>
          <rect x={x} y={y} width={w} height={h} rx={rx} fill="var(--mg-hatch-bg)" />
          <rect x={x} y={y} width={w} height={h} rx={rx} fill={`url(#${uid}x)`} />
          <rect x={x} y={y} width={w} height={h} rx={rx} fill="none" stroke={wrong ? 'var(--error)' : 'var(--mg-hatch)'} strokeWidth={wrong ? 2.5 : 1.2} />
        </g>,
      );
    } else {
      tiles.push(<rect key={`d${a}`} x={x} y={y} width={w} height={h} rx={rx} fill="var(--mg-slot)" />);
    }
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
    const ink = cl.pole === PLUS ? 'var(--mg-plus-ink)' : 'var(--mg-minus-ink)';
    // Too many: the number turns white on a disc of its pole's colour.
    if (over) clues.push(<circle key={`o${cl.side}${cl.k}`} cx={x} cy={y} r={fs * 0.68} fill={ink} />);
    clues.push(<text key={`${cl.side}${cl.k}`} x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={over ? fs * 0.9 : fs} fontWeight={700} className="num"
      fill={over ? 'var(--mg-on)' : ink} opacity={done ? 0.4 : 1} style={{ transition: 'opacity .25s' }}>{cl.want}</text>);
  }
  // Corner keys: + counts top and left, − counts bottom and right.
  clues.push(<PoleMark key="kp" x={pad + edge / 2} y={pad + edge / 2} s={edge * 0.7} pole={PLUS} color="var(--mg-plus-ink)" />);
  clues.push(<PoleMark key="km" x={ox + C * cell + edge / 2} y={oy + R * cell + edge / 2} s={edge * 0.7} pole={MINUS} color="var(--mg-minus-ink)" />);

  return (
    <div className="pz-board" style={{ width: W, padding: 0, background: 'var(--mg-bg)' }}>
      <svg className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${R} by ${C} magnets puzzle`}>
        <defs><pattern id={`${uid}x`} width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1={0} y1={0} x2={0} y2={8} stroke="var(--mg-hatch)" strokeWidth={2} /><line x1={0} y1={4} x2={8} y2={4} stroke="var(--mg-hatch)" strokeWidth={1.2} /></pattern></defs>
        <rect width={W} height={H} rx={cell * 0.3} fill="var(--mg-bg)" />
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
      goal="Work out which dominoes are magnets, and which way round, so every row and column count is met."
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
