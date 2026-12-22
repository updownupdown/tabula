import { useEffect, useRef, useState } from 'react';
import { boardPoint } from '../frame';
import { BoardProps, cloneSt, holdMs, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene } from '../../app/HowTo';
import { deductions, load, Packing, PackingData, TECHNIQUES } from './engine';
import { Cells, flipped, normal, SHAPES, turned } from './shapes';
import { useBig } from '../../app/layout';
import { haptic, sound } from '../../app/sound';

const pack = lazyPack<PackingData>('packing', () => import('../../packs/packing.json'));
const SLOTS = 4;

/** A cut wooden piece. cells are [row, col]; x, y is where cell [0, 0] sits. */
function Piece({ cells, pc, s, x = 0, y = 0, lift, wrong, ghost }: { cells: Cells; pc: number; s: number; x?: number; y?: number; lift?: boolean; wrong?: boolean; ghost?: boolean }) {
  const has = (r: number, c: number) => cells.some(([a, b]) => a === r && b === c);
  const g = s * 0.035;
  let body = '', edge = '', light = '', seam = '';
  for (const [r, c] of cells) {
    const l = has(r, c - 1), t = has(r - 1, c), R = has(r, c + 1), b = has(r + 1, c);
    const x0 = c * s + (l ? -0.5 : g), y0 = r * s + (t ? -0.5 : g), x1 = (c + 1) * s - (R ? -0.5 : g), y1 = (r + 1) * s - (b ? -0.5 : g);
    body += `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
    if (!l) { edge += `M${x0} ${y0}V${y1}`; light += `M${x0 + s * 0.07} ${y0 + s * 0.07}V${y1 - (b ? 0 : s * 0.07)}`; }
    if (!R) edge += `M${x1} ${y0}V${y1}`;
    if (!t) { edge += `M${x0} ${y0}H${x1}`; light += `M${x0 + (l ? 0 : s * 0.07)} ${y0 + s * 0.07}H${x1 - (R ? 0 : s * 0.07)}`; }
    if (!b) edge += `M${x0} ${y1}H${x1}`;
    seam += `M${c * s + s * 0.2} ${r * s + s * (0.36 + ((pc + r) % 3) * 0.05)}q${s * 0.3} ${s * 0.07} ${s * 0.6} 0M${c * s + s * 0.26} ${r * s + s * 0.68}q${s * 0.22} ${-s * 0.06} ${s * 0.5} 0`;
  }
  return (
    <g transform={`translate(${x} ${y})`} pointerEvents="none" opacity={ghost ? 0.38 : 1}>
      {!ghost && <path d={body} transform={`translate(${s * (lift ? 0.1 : 0.03)} ${s * (lift ? 0.18 : 0.06)})`} fill="var(--pk-shadow)" />}
      <path d={body} fill={wrong ? 'var(--error)' : `var(--pk-${pc})`} />
      <path d={seam} stroke="var(--pk-grain)" strokeWidth={s * 0.03} fill="none" strokeLinecap="round" />
      <path d={light} stroke="var(--pk-light)" strokeWidth={s * 0.05} fill="none" strokeLinecap="round" />
      <path d={edge} stroke="var(--pk-edge)" strokeWidth={Math.max(1.2, s * 0.035)} fill="none" strokeLinecap="round" />
    </g>
  );
}

const span = (c: Cells) => [Math.max(...c.map((x) => x[0])) + 1, Math.max(...c.map((x) => x[1])) + 1];

function Board({ p, st, commit, marks, width, readOnly }: BoardProps<Packing>) {
  const R = p.rows, C = p.cols, pad = 12;
  const cell = Math.min(54 * useBig(), (width - 2 * pad) / C), W = C * cell + 2 * pad, top = R * cell + 2 * pad;
  const slot = W / SLOTS, small = slot / 5.5, rows = Math.ceil(p.pieces.length / SLOTS);
  const H = readOnly ? top : top + 8 + rows * slot;
  const svg = useRef<SVGSVGElement>(null);
  /** How each loose piece is lying. */
  const [lie, setLie] = useState<Record<number, Cells>>({});
  const [sel, setSel] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ pc: number; cells: Cells; x: number; y: number } | null>(null);
  /** The press in progress: which piece, where in it the finger is, and where it came from. */
  const g = useRef<{ pc: number; cells: Cells; gx: number; gy: number; x0: number; y0: number; moved: boolean; done: boolean; placed: boolean; up: number; timer?: ReturnType<typeof setTimeout> } | null>(null);
  useEffect(() => () => clearTimeout(g.current?.timer), []);

  const onBoard = (pc: number): { cells: Cells; r: number; c: number } | null => {
    const at = p.cover.cells.filter((i) => st.v[i] === pc);
    if (!at.length) return null;
    const rc = at.map((i) => [Math.floor(i / C), i % C] as [number, number]);
    return { cells: normal(rc), r: Math.min(...rc.map((x) => x[0])), c: Math.min(...rc.map((x) => x[1])) };
  };
  const lying = (pc: number) => lie[pc] ?? SHAPES[pc - 1];
  const change = (pc: number, f: (c: Cells) => Cells) => { setLie((l) => ({ ...l, [pc]: f(l[pc] ?? SHAPES[pc - 1]) })); setSel(pc); sound.soft(); };
  const home = (pc: number) => { const k = p.pieces.indexOf(pc); return { x: (k % SLOTS) * slot, y: top + 8 + Math.floor(k / SLOTS) * slot }; };

  /** Where a dragged piece would land: its cells on the board, or null if it doesn't fit. */
  const landing = (d: { pc: number; cells: Cells; x: number; y: number }) => {
    const r0 = Math.round((d.y - pad) / cell), c0 = Math.round((d.x - pad) / cell), out: number[] = [];
    for (const [r, c] of d.cells) {
      const a = r0 + r, b = c0 + c, i = a * C + b;
      if (a < 0 || b < 0 || a >= R || b >= C || p.wall[i] || (st.v[i] && st.v[i] !== d.pc)) return null;
      out.push(i);
    }
    return out;
  };
  const down = (e: React.PointerEvent) => {
    if (readOnly) return;
    const { x, y } = boardPoint(svg, e, W, H);
    let pc = 0, cells: Cells = [], gx = 0, gy = 0, placed = false;
    if (y < top) {
      const c = Math.floor((x - pad) / cell), r = Math.floor((y - pad) / cell);
      if (c < 0 || r < 0 || c >= C || r >= R || !st.v[r * C + c]) return;
      pc = st.v[r * C + c];
      const b = onBoard(pc)!;
      cells = b.cells; gx = (x - pad) / cell - b.c; gy = (y - pad) / cell - b.r; placed = true;
    } else {
      const k = Math.floor((y - top - 8) / slot) * SLOTS + Math.floor(x / slot);
      pc = p.pieces[k];
      if (!pc || onBoard(pc)) return;
      cells = lying(pc);
      const [h, w] = span(cells), q = home(pc);
      gx = Math.min(w, Math.max(0, (x - q.x - (slot - w * small) / 2) / small)); gy = Math.min(h, Math.max(0, (y - q.y - (slot - h * small) / 2) / small));
    }
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    clearTimeout(g.current?.timer);
    // On a touch screen the piece rides a little above the finger, so it can be seen.
    const cur = { pc, cells, gx, gy, x0: x, y0: y, moved: false, done: false, placed, up: e.pointerType === 'touch' ? cell * 0.9 : 0, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    g.current = cur;
    if (!placed) { setSel(pc); cur.timer = setTimeout(() => { if (g.current === cur && !cur.moved) { cur.done = true; haptic(15); change(pc, flipped); } }, holdMs()); }
  };
  const move = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.done) return;
    const { x, y } = boardPoint(svg, e, W, H);
    if (!cur.moved && Math.hypot(x - cur.x0, y - cur.y0) < 7) return;
    cur.moved = true;
    clearTimeout(cur.timer);
    setDrag({ pc: cur.pc, cells: cur.cells, x: x - cur.gx * cell, y: y - cur.gy * cell - cur.up });
  };
  const lift = (pc: number, to: number[] | null) => {
    const next = cloneSt(st);
    for (const i of p.cover.cells) if (next.v[i] === pc) next.v[i] = 0;
    for (const i of to ?? []) next.v[i] = pc;
    return next;
  };
  const up = () => {
    const cur = g.current;
    g.current = null;
    setDrag(null);
    if (!cur || cur.done) return;
    clearTimeout(cur.timer);
    if (!cur.moved) {
      if (!cur.placed) return change(cur.pc, turned);
      setLie((l) => ({ ...l, [cur.pc]: cur.cells }));
      setSel(cur.pc);
      return commit(lift(cur.pc, null), 'soft');
    }
    if (!drag) return;
    const to = landing(drag);
    if (to) { setLie((l) => ({ ...l, [cur.pc]: cur.cells })); setSel(null); return commit(lift(cur.pc, to), 'place'); }
    // Dropped off the tray it goes back with the loose pieces; over other pieces it stays where it was.
    if (cur.placed && drag.y > top - cell * 1.5) { setLie((l) => ({ ...l, [cur.pc]: cur.cells })); commit(lift(cur.pc, null), 'soft'); }
  };
  const cancel = () => { clearTimeout(g.current?.timer); g.current = null; setDrag(null); };

  const land = drag && landing(drag), loose = sel !== null && !onBoard(sel);
  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0, background: 'none', boxShadow: 'none' }}>
        <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
          role="group" aria-label={`Tray of ${R} by ${C} and ${p.pieces.length} pieces`} style={{ touchAction: 'none', overflow: 'visible' }}>
          <rect width={W} height={top} rx={14} fill="var(--pk-rim)" />
          <rect x={pad - 3} y={pad - 3} width={C * cell + 6} height={R * cell + 6} rx={7} fill="var(--pk-bed)" />
          {Array.from(p.wall, (w, i) => {
            const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
            return w ? <g key={i}><rect x={x} y={y} width={cell} height={cell} fill="var(--pk-rim)" /><circle cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.09} fill="var(--pk-peg)" /></g>
              : <rect key={i} x={x + 1} y={y + 1} width={cell - 2} height={cell - 2} rx={4} fill="var(--pk-cell)" />;
          })}
          {p.pieces.map((pc) => {
            const b = onBoard(pc);
            if (!b || drag?.pc === pc) return null;
            const bad = p.cover.cells.some((i) => st.v[i] === pc && marks.wrong.has(i));
            return <g key={`${pc}/${b.r}/${b.c}`} className="note-in"><Piece cells={b.cells} pc={pc} s={cell} x={pad + b.c * cell} y={pad + b.r * cell} wrong={bad} /></g>;
          })}
          {land && drag && <Piece cells={drag.cells} pc={drag.pc} s={cell} x={pad + Math.round((drag.x - pad) / cell) * cell} y={pad + Math.round((drag.y - pad) / cell) * cell} ghost />}
          {[...marks.focus].filter((i) => !marks.hl.has(i)).map((i) => <rect key={`f${i}`} x={pad + (i % C) * cell + 3} y={pad + Math.floor(i / C) * cell + 3} width={cell - 6} height={cell - 6} rx={5} fill="none" stroke="var(--accent)" strokeOpacity={0.7} strokeWidth={2} strokeDasharray="4 4" />)}
          {[...marks.hl].map((i) => <rect key={`h${i}`} className="hl" x={pad + (i % C) * cell + 3} y={pad + Math.floor(i / C) * cell + 3} width={cell - 6} height={cell - 6} rx={5} fill="none" stroke="var(--accent)" strokeWidth={3} />)}
          {!readOnly && p.pieces.map((pc) => {
            const q = home(pc), out = !onBoard(pc) && drag?.pc !== pc, c = lying(pc), [h, w] = span(c);
            return (
              <g key={`t${pc}`}>
                <rect x={q.x + 3} y={q.y + 3} width={slot - 6} height={slot - 6} rx={12} fill={sel === pc && out ? 'var(--pk-pick)' : 'var(--pk-slot)'} style={{ cursor: out ? 'grab' : 'default' }} />
                {out && <Piece cells={c} pc={pc} s={small} x={q.x + (slot - w * small) / 2} y={q.y + (slot - h * small) / 2} />}
              </g>
            );
          })}
          {drag && <Piece cells={drag.cells} pc={drag.pc} s={cell} x={drag.x} y={drag.y} lift />}
        </svg>
      </div>
      {!readOnly && (
        <div className="numpad"><div className="numpad-actions">
          <button className="small" disabled={!loose} onClick={() => change(sel!, turned)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 11-2.2-5.3M19.5 4v4h-4" /></svg>Turn</button>
          <button className="small" disabled={!loose} onClick={() => change(sel!, flipped)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v18M9 7L3.5 17H9zM15 7l5.5 10H15z" /></svg>Flip</button>
        </div></div>
      )}
    </>
  );
}

/** Scenes: capitals A–L are pieces 1–12, "#" a block. */
function Rules() {
  const S = ({ frames, cell = 30 }: { frames: string[]; cell?: number }) => (
    <Scene bare bed="var(--pk-bed)" lines="var(--pk-rim)" gap={0} cell={cell} frames={frames}
      draw={(ch, s) => (ch === '#' ? <rect width={s} height={s} fill="var(--pk-rim)" /> : null)}
      over={(k, s) => {
        const by = new Map<string, Cells>();
        frames[k].split('/').forEach((row, r) => [...row].forEach((ch, c) => { if (ch >= 'A' && ch <= 'L') by.set(ch, [...(by.get(ch) ?? []), [r, c]]); }));
        return [...by].map(([ch, cells]) => <Piece key={ch} cells={cells} pc={ch.charCodeAt(0) - 64} s={s} />);
      }} />
  );
  return (
    <HowTo
      goal="Fit every piece into the tray so that it is completely full."
      rules={[
        { show: <S frames={['...../...../.....', 'H..../H..../HHH..', 'HEE../HEEE./HHH..', 'HEEGG/HEEEG/HHHGG']} />, text: 'Lay the pieces side by side. They can’t overlap or stick out.' },
        { show: <S frames={['C.../C.../C.../CC..', '..../..../CCCC/C...', '..../..../CCCC/...C']} />, text: 'You may turn a piece or flip it over.' },
        { text: 'Every piece is used, and no square of the tray stays empty.' },
      ]}
      controls={[['drag', 'Drag a piece onto the tray'], ['tap', 'Turn a loose piece, or take one off the tray'], ['hold', 'Flip a loose piece over'], ['button', 'Turn and Flip do the same for the chosen piece']]}
    />
  );
}

function About() {
  return (
    <>
      <p>There are twelve ways to join five squares edge to edge. The English puzzle-maker Henry Dudeney set the first puzzle with all of them in 1907, as the pieces of a broken chessboard.</p>
      <p>Begin with the awkward corners and narrow gaps. Few pieces can reach into them, and every hole you leave has to be filled by a whole piece.</p>
    </>
  );
}

export const packing: PuzzleDef<PackingData, Packing> = {
  id: 'packing',
  name: 'Packing',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.pieces.length} pieces`,
  empty: (p) => ({ v: new Uint8Array(p.rows * p.cols) }),
  // A piece lies right or wrong as a whole.
  wrong: (p, st, sol) => p.pieces.flatMap((pc) => { const at = p.cover.cells.filter((i) => st.v[i] === pc); return at.every((i) => sol[i] === pc) ? [] : at; }),
  solved: (p, st, sol) => p.cover.cells.every((i) => st.v[i] === sol[i]),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  creditMax: 5,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--packing)', tint: 'var(--packing-tint)', ink: 'var(--packing-ink)', sky: 'var(--packing-sky)', fade: 'var(--packing-fade)' },
  kicker: 'England · 1907',
  intro: 'A wooden tray and a handful of odd-shaped pieces. Turn them, flip them and fit them all in with nothing left over.',
};
