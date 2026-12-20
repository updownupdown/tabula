import { useRef } from 'react';
import { BoardProps, cloneSt, PuzzleDef, St, cyc3 } from '../kit';
import { holdMark } from '../marks';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene, Pair } from '../../app/HowTo';
import { deductions, Islands, IslandsData, LAND, load, SEA, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';
import { joinedCell, Palm, tuftPath } from '../theme';

const pack = lazyPack<IslandsData>('islands', () => import('../../packs/islands.json'));

function Board({ p, st, commit, preview, marks, width, readOnly, solved }: BoardProps<Islands>) {
  const { rows, cols } = p;
  const pad = 6;
  const cell = Math.min(54 * useBig(), (width - pad * 2) / cols);
  const W = cols * cell + pad * 2, H = rows * cell + pad * 2;
  const svg = useRef<SVGSVGElement>(null);
  const g = useRef<{ start: number; val: number; painting: boolean; long: boolean; timer?: ReturnType<typeof setTimeout>; next: St } | null>(null);

  const cellAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width - pad, y = ((e.clientY - r.top) * H) / r.height - pad;
    const c = Math.floor(x / cell), rr = Math.floor(y / cell);
    return c < 0 || rr < 0 || c >= cols || rr >= rows ? -1 : rr * cols + c;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const i = cellAt(e);
    if (i < 0 || p.clues[i]) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const next = cloneSt(st);
    const val = cyc3(st.v[i], SEA, LAND);
    next.v[i] = val;
    const cur = { start: i, val, painting: false, long: false, timer: undefined as ReturnType<typeof setTimeout> | undefined, next };
    // Holding puts the second mark at once (or clears it), like Tents.
    cur.timer = holdMark(() => g.current === cur && !cur.painting, () => { cur.long = true; cur.painting = true; cur.val = st.v[i] === LAND ? 0 : LAND; cur.next.v[i] = cur.val; preview(cloneSt(cur.next)); });
    g.current = cur;
    preview(cloneSt(next));
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur) return;
    const i = cellAt(e);
    if (i < 0 || p.clues[i] || (i === cur.start && !cur.painting)) return;
    cur.painting = true; clearTimeout(cur.timer);
    if (cur.next.v[i] !== cur.val) { cur.next.v[i] = cur.val; preview(cloneSt(cur.next)); }
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    if (!cur) return;
    clearTimeout(cur.timer);
    commit(cur.next, cur.val === SEA ? 'place' : 'soft');
  };

  const sea = (i: number) => st.v[i] === SEA;
  const land = (i: number) => !!p.clues[i] || st.v[i] === LAND || (!!solved && !st.v[i]);
  // Which cells just turned to sea or land, so only those animate.
  const prev = useRef<Uint8Array | null>(null);
  const fresh = useRef<Set<number>>(new Set());
  if (prev.current !== st.v) {
    if (prev.current) { const was = prev.current; fresh.current = new Set(); st.v.forEach((v, i) => { if (v !== was[i] && v) fresh.current.add(i); }); }
    prev.current = st.v;
  }
  const join = (i: number, f: (k: number) => boolean) => {
    const c = i % cols, r = Math.floor(i / cols);
    return { l: c > 0 && f(i - 1), r: c < cols - 1 && f(i + 1), t: r > 0 && f(i - cols), b: r < rows - 1 && f(i + cols) };
  };
  // Each island shows how it stands. It goes green once it holds one number and has exactly that many
  // cells, whether or not the sea around it is marked yet. It goes red as soon as it is plainly wrong:
  // it holds two numbers, it has grown past its number, or it is closed in by sea at the wrong size
  // (or with no number at all).
  const bad = new Set<number>(), done = new Set<number>();
  let allDone = true;
  {
    const seen = new Uint8Array(rows * cols);
    for (let s0 = 0; s0 < rows * cols; s0++) {
      if (seen[s0] || !land(s0)) continue;
      const part = [s0], clues: number[] = [];
      let open = false;
      seen[s0] = 1;
      for (let q = 0; q < part.length; q++) {
        const k = part[q], c = k % cols, r = Math.floor(k / cols);
        if (p.clues[k]) clues.push(p.clues[k]);
        for (const [ok, n] of [[c > 0, k - 1], [c < cols - 1, k + 1], [r > 0, k - cols], [r < rows - 1, k + cols]] as const) {
          if (!ok) continue;
          if (land(n)) { if (!seen[n]) { seen[n] = 1; part.push(n); } }
          else if (!sea(n)) open = true;
        }
      }
      const full = clues.length === 1 && part.length === clues[0];
      const wrongSize = clues.length > 1 || (clues.length === 1 && part.length > clues[0]) || (!open && !full);
      if (full) part.forEach((k) => done.add(k));
      else allDone = false;
      if (wrongSize && !solved) part.forEach((k) => bad.add(k));
    }
  }
  // Once every island has its size, any cell left blank can only be sea, so the sea rules apply to it too.
  const seaish = (i: number) => sea(i) || (allDone && !land(i));
  const seaBad = new Set<number>();
  const pools: number[] = [];
  if (!solved) {
    // A 2×2 block of sea breaks a rule.
    for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) {
      const i = r * cols + c;
      if (seaish(i) && seaish(i + 1) && seaish(i + cols) && seaish(i + cols + 1)) pools.push(i);
    }
    // So does sea walled off from the rest by land: every piece but the biggest is shown.
    const seen = new Uint8Array(rows * cols);
    const pieces: number[][] = [];
    for (let s0 = 0; s0 < rows * cols; s0++) {
      if (seen[s0] || land(s0)) continue;
      const part = [s0];
      seen[s0] = 1;
      for (let q = 0; q < part.length; q++) for (const n of p.nb[part[q]]) if (!seen[n] && !land(n)) { seen[n] = 1; part.push(n); }
      const wet = part.filter(seaish);
      if (wet.length) pieces.push(wet);
    }
    if (pieces.length > 1) {
      const big = pieces.reduce((a, b) => (b.length > a.length ? b : a));
      for (const w of pieces) if (w !== big) w.forEach((i) => seaBad.add(i));
    }
  }
  // Where a shape turns an inside corner, fill the corner with a curve that follows its neighbour's rounded corner,
  // so the gaps between sea and land run an even width all the way round.
  const fillet = (x: number, y: number, i: number, f: (k: number) => boolean, inset: number, rad: number, key: string, fill: string, out: React.ReactNode[], dy = 0) => {
    const c = i % cols, r = Math.floor(i / cols);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const nx = c + sx, ny = r + sy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!f(r * cols + nx) || !f(ny * cols + c) || f(ny * cols + nx)) continue;
      const qx = x + (sx < 0 ? inset : cell - inset), qy = y + dy + (sy < 0 ? inset : cell - inset);
      out.push(<path key={`${key}${i}${sx}${sy}`} d={`M${qx + sx * rad} ${qy}L${qx} ${qy}L${qx} ${qy + sy * rad}A${rad} ${rad} 0 0 ${sx * sy > 0 ? 1 : 0} ${qx + sx * rad} ${qy}Z`} fill={fill} />);
    }
  };
  const water = [], foam = [], lip = [], sand = [], top = [];
  const round = cell * 0.2;
  for (let i = 0; i < rows * cols; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const x = pad + c * cell, y = pad + r * cell;
    const wrong = marks.wrong.has(i);
    const anim = fresh.current.has(i) ? ' th-pop' : '';
    if (sea(i)) {
      water.push(<path key={`s${i}`} d={joinedCell(x, y, cell, join(i, sea), 1.5, round)} fill={wrong ? 'var(--error)' : 'url(#isl-deep)'} />);
      fillet(x, y, i, sea, 1.5, round + 3, 's', wrong ? 'var(--error)' : 'url(#isl-deep)', water);
      // A small swell per square, set a little differently each time, drifting slowly.
      const sh = ((r * 5 + c * 3) % 3 - 1) * cell * 0.07, k = cell * 0.075;
      top.push(<g key={`w${i}`} className={`th-piece${anim}`} pointerEvents="none"><path className="isl-swell" style={{ animationDelay: `${((r * 7 + c * 3) % 9) * 400}ms` }}
        d={`M${x + cell * 0.3 + sh} ${y + cell * 0.52}q${k} ${-k} ${k * 2} 0t${k * 2} 0`}
        fill="none" stroke="var(--isl-wave)" strokeWidth={Math.max(1.2, cell * 0.032)} strokeLinecap="round" /></g>);
    } else if (land(i)) {
      const j = join(i, land);
      // A thin line of surf around every island.
      const off = bad.has(i), ok = !off && done.has(i);
      foam.push(<path key={`fo${i}`} d={joinedCell(x, y, cell, j, -0.5, cell * 0.24)} fill={off ? 'var(--isl-bad-foam)' : 'var(--isl-foam)'} />);
      fillet(x, y, i, land, -0.5, round + 1, 'fo', off ? 'var(--isl-bad-foam)' : 'var(--isl-foam)', foam);
      const face = off ? 'var(--isl-bad)' : ok ? 'var(--isl-done)' : 'var(--isl-sand)';
      const edge = off ? 'var(--isl-bad-2)' : ok ? 'var(--isl-done-2)' : 'var(--isl-sand-2)';
      lip.push(<path key={`p${i}`} d={joinedCell(x, y + cell * 0.07, cell, j, 1.5, round)} fill={edge} style={{ transition: 'fill 250ms' }} />);
      fillet(x, y, i, land, 1.5, round + 3, 'p', edge, lip, cell * 0.07);
      sand.push(<path key={`l${i}`} d={joinedCell(x, y, cell, j, 1.5, round)} fill={face} style={{ transition: 'fill 250ms' }} />);
      fillet(x, y, i, land, 1.5, round + 3, 'l', face, sand);
      if (p.clues[i]) top.push(<text key={`n${i}`} x={x + cell / 2} y={y + cell / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.46} fontWeight={600} fill={off ? 'var(--isl-bad-ink)' : ok ? 'var(--isl-done-ink)' : 'var(--isl-ink)'} className="num" pointerEvents="none">{p.clues[i]}</text>);
      else if (solved && (r * 7 + c * 11) % 3 === 0) top.push(<g key={`palm${i}`} className="th-piece th-pop" style={{ animationDelay: `${200 + (r + c) * 60}ms`, transformOrigin: '50% 100%', ['--palm-leaf' as string]: 'var(--isl-done-leaf)' }}><Palm x={x + cell / 2} y={y + cell * 0.5} s={cell * 0.8} /></g>);
      else top.push(<path key={`t${i}`} className={`th-piece${anim}`} style={{ transformOrigin: '50% 100%' }} d={tuftPath(x + cell / 2, y + cell * 0.64, cell * 0.014)} fill={wrong ? 'var(--error)' : off ? 'var(--isl-bad-ink)' : ok ? 'var(--isl-done-grass)' : 'var(--isl-grass)'} pointerEvents="none" />);
    } else {
      water.push(<rect key={`u${i}`} x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.2} fill="var(--isl-open)" />);
    }
    if (marks.focus.has(i) && !marks.hl.has(i)) top.push(<rect key={`f${i}`} x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--accent)" fillOpacity={0.14} pointerEvents="none" />);
    if (marks.hl.has(i)) top.push(<rect key={`h${i}`} className="hl" x={x + 2.5} y={y + 2.5} width={cell - 5} height={cell - 5} rx={cell * 0.16} fill="none" stroke="var(--accent)" strokeWidth={3} pointerEvents="none" />);
  }

  // Sea that breaks a rule: a red ring round each 2×2 pool, a red wash over sea that is cut off.
  for (const i of seaBad) {
    const x = pad + (i % cols) * cell, y = pad + Math.floor(i / cols) * cell;
    top.push(<rect key={`cut${i}`} className="th-pop th-piece" pointerEvents="none" x={x + 3} y={y + 3} width={cell - 6} height={cell - 6} rx={cell * 0.16} fill="var(--error)" fillOpacity={0.22} stroke="var(--error)" strokeWidth={2.5} />);
  }
  for (const i of pools) {
    const x = pad + (i % cols) * cell, y = pad + Math.floor(i / cols) * cell;
    top.push(<rect key={`pool${i}`} className="th-pop th-piece" pointerEvents="none" x={x + 2} y={y + 2} width={cell * 2 - 4} height={cell * 2 - 4} rx={cell * 0.2} fill="var(--error)" fillOpacity={0.18} stroke="var(--error)" strokeWidth={3} />);
  }

  return (
    <div className="pz-board" style={{ width: W, padding: 0, overflow: 'hidden', background: 'var(--isl-board)' }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { g.current = null; preview(null); }} role="group" aria-label={`${cols} by ${rows} islands puzzle`} style={{ touchAction: 'none' }}>
        <defs><linearGradient id="isl-deep" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W * 0.3} y2={H}><stop offset="0" stopColor="var(--isl-sea-hi)" /><stop offset="1" stopColor="var(--isl-sea)" /></linearGradient></defs>
        <rect width={W} height={H} fill="var(--isl-board)" />
        {water}{foam}{lip}{sand}{top}
      </svg>
    </div>
  );
}

function Rules() {
  // "#" sea, "+" land, a digit a clue on land; drawn as on the board. An island that has its size is green:
  // "*" its land and a capital letter its number (A = 1, B = 2 …).
  const land = (ch: string) => ch === '+' || ch === '*' || (ch >= '1' && ch <= '9') || (ch >= 'A' && ch <= 'I');
  const ok = (ch: string) => ch === '*' || (ch >= 'A' && ch <= 'I');
  const fill = (ch: string) => (ch === '#' ? 'var(--isl-sea)' : ok(ch) ? 'var(--isl-done-2)' : land(ch) ? 'var(--isl-sand-2)' : 'var(--isl-open)');
  const draw = (ch: string, s: number) => {
    if (ch === '#') { const k = s * 0.075; return <path d={`M${s * 0.3} ${s * 0.52}q${k} ${-k} ${k * 2} 0t${k * 2} 0`} fill="none" stroke="var(--isl-wave)" strokeWidth={Math.max(1.2, s * 0.032)} strokeLinecap="round" />; }
    if (!land(ch)) return null;
    const g = ok(ch);
    return (
      <>
        <rect x={1} y={1} width={s - 2} height={s - 2 - s * 0.07} rx={s * 0.18} fill={g ? 'var(--isl-done)' : 'var(--isl-sand)'} />
        {ch === '+' || ch === '*'
          ? <path d={tuftPath(s / 2, s * 0.6, s * 0.014)} fill={g ? 'var(--isl-done-grass)' : 'var(--isl-grass)'} />
          : <text x={s / 2} y={s / 2 - s * 0.02} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.46} fontWeight={600} fill={g ? 'var(--isl-done-ink)' : 'var(--isl-ink)'} className="num">{g ? ch.charCodeAt(0) - 64 : ch}</text>}
      </>
    );
  };
  const sc = (g: string, m?: string) => <Scene bed="var(--isl-board)" draw={draw} fill={fill} cell={32} frames={[{ g, m }]} />;
  return (
    <HowTo
      goal="Decide which cells are island and which are sea, so each number sits on an island of its size, the sea joins up and it never pools."
      rules={[
        { show: <Scene bed="var(--isl-board)" draw={draw} fill={fill} cell={38} frames={['3../.../..A', '3+./+../..A', 'C*#/*##/##A']} />, text: 'Each number sits on an island of exactly that many cells, and turns green once it has them. Everything else is sea.' },
        { show: <Pair good={sc('B*#A')} bad={sc('2+1#', '.rr.')} />, text: 'Islands never touch side by side. Corners are fine.' },
        { show: <Pair good={sc('#A#/###/B*#')} bad={sc('#A#/A##/#A#', 'r../.../r..')} />, text: 'All the sea joins up: no sea can be walled in by islands.' },
        { show: <Pair good={sc('##/#A')} bad={sc('##/##', 'rr/rr')} />, text: 'The sea never forms a 2×2 pool.' },
      ]}
      controls={[['tap', 'Sea, then land, then clear'], ['hold', 'Land straight away'], ['drag', 'Paint the same along the way']]}
      notes={[
        'An island turns green when it has its size, and red when it is plainly wrong.',
        'Once every island is green, any cell left blank counts as sea. A red ring then means a 2×2 pool, and red sea means sea that is walled in, so an island needs another shape.',
      ]}
    />
  );
}

function About() {
  return (
    <>
      <p>This puzzle was first published in Japan in 1991, where its name means roughly “wall”: you are building the sea walls around the islands.</p>
      <p>Two habits get you far: close off finished islands with sea straight away, and keep an eye on the sea, which has to stay in one piece and can never pool.</p>
    </>
  );
}

function Art() {
  const s = 42, ox = 15, oy = 6, n = 8;
  const map = [
    '~~~~~~~~', '~3o~~2~~', '~o~~~o~~', '~~~1~~~4', '~~~~~~oo', '2o~~5o~o', '~~~~oo~~',
  ];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--isl-sky)" />
      {map.flatMap((row, r) => [...row].map((ch, c) => {
        const x = ox + c * s, y = oy + r * s, k = r * n + c;
        return (
          <g key={k}>
            <rect x={x + 1.5} y={y + 1.5} width={s - 3} height={s - 3} rx="8" fill={ch === '~' ? 'var(--isl-sea)' : 'var(--isl-sand)'} />
            {ch === '~' && <path d={`M${x + 12} ${y + 23}q4.5 -4 9 0t9 0`} fill="none" stroke="var(--isl-wave)" strokeWidth="1.8" strokeLinecap="round" />}
            {/\d/.test(ch) && <text x={x + s / 2} y={y + s / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight="650" fill="var(--isl-ink)" style={{ fontFamily: 'var(--font)' }}>{ch}</text>}
          </g>
        );
      }))}
    </svg>
  );
}

export const islands: PuzzleDef<IslandsData, Islands> = {
  id: 'islands',
  name: 'Islands',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.cols}×${p.rows}`,
  count: (p, st) => `${st.v.filter((x) => x === SEA).length} of ${p.seaTotal} sea cells`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  wrong: (p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && !p.clues[i] && x !== sol[i]) w.push(i); }); return w; },
  // Either way of finishing counts: every sea cell shaded (the rest left blank), or every island
  // filled in (the sea left blank). Getting the islands right is enough.
  solved: (p, st, sol) =>
    st.v.every((x, i) => p.clues[i] || (x === SEA) === (sol[i] === SEA)) ||
    st.v.every((x, i) => (!!p.clues[i] || x === LAND) === (sol[i] !== SEA)),
  finish: (p, _st, sol) => ({ v: Uint8Array.from(sol, (x, i) => (p.clues[i] ? 0 : x === SEA ? SEA : LAND)) }),
  deductions: (p, st) => deductions(p, st.v),
  creditMax: 6,
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art,
  theme: { accent: 'var(--isl)', tint: 'var(--isl-tint)', ink: 'var(--isl-ink)', sky: 'var(--isl-sky)', fade: 'var(--isl-fade)' },
  kicker: 'Japan · 1991',
  intro: 'Every number is an island of that size. Shade the sea around them: one connected sea, no islands touching, and no 2×2 pools.',
};
