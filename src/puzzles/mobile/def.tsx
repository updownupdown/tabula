import { useState, type ReactNode } from 'react';
import { NoteMarks, NumPad, eraseCell, useDigitKeys, writeDigit } from '../digits';
import { Num } from '../frame';
import { BoardProps, cloneSt, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Pair } from '../../app/HowTo';
import { Bar, deductions, hooksOf, load, Mobile, MobileData, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<MobileData>('mobile', () => import('../../packs/mobile.json'));

/** Sizes in hook-widths: how far a thing hangs, and the least room between two notches. */
const DROP = 0.62, SUB = 1.1, NOTCH = 0.3, GAP = 0.12;
/** How much bigger a heavy weight is drawn. */
const radius = (w: number, n: number) => 0.33 + (0.13 * (w - 1)) / Math.max(1, n - 1);

interface Plan { unit: number; l: number; r: number; h: number; bar?: Bar; kids: Plan[]; hook: number }
/** Give each bar just enough room that nothing hanging from it overlaps. Distances stay true along a bar. */
function plan(b: number | Bar): Plan {
  if (typeof b === 'number') return { unit: 0, l: 0.5, r: 0.5, h: DROP + 0.5, kids: [], hook: b };
  const kids = b.on.map(plan);
  let unit = NOTCH;
  for (let k = 1; k < kids.length; k++) unit = Math.max(unit, (kids[k - 1].r + kids[k].l + GAP) / (b.at[k] - b.at[k - 1]));
  return {
    unit, bar: b, kids, hook: -1,
    l: Math.max(0.2, ...kids.map((x, k) => x.l - b.at[k] * unit)), r: Math.max(0.2, ...kids.map((x, k) => x.r + b.at[k] * unit)),
    h: SUB + Math.max(...kids.map((x) => x.h)),
  };
}

export function Weight({ s, w, n, wrong }: { s: number; w: number; n: number; wrong?: boolean }) {
  const r = s * radius(w, n);
  return (
    <g pointerEvents="none">
      <circle cy={r * 0.12} r={r} fill="var(--mb-shadow)" />
      <circle r={r} fill={wrong ? 'var(--error)' : `var(--mb-${w})`} />
      <path d={`M${-r * 0.6} ${-r * 0.42}A${r * 0.74} ${r * 0.74} 0 0 1 ${r * 0.12} ${-r * 0.73}`} fill="none" stroke="var(--mb-shine)" strokeWidth={r * 0.13} strokeLinecap="round" />
      <Num x={0} y={0} size={r * 1.12} fill={wrong ? '#fff' : `var(--mb-ink-${w})`} weight={700}>{w}</Num>
    </g>
  );
}

/** Draws a bar and all below it. leaf draws what is on each hook. */
function Hang({ q, s, v, leaf, still, sway }: { q: Plan; s: number; v: ArrayLike<number>; leaf: (hook: number) => ReactNode; still?: boolean; sway?: boolean }) {
  const move = still ? undefined : 'transform 620ms cubic-bezier(.3, 1.5, .5, 1)';
  if (!q.bar) return <><line y2={DROP * s} stroke="var(--mb-string)" strokeWidth={1.6} /><g transform={`translate(0 ${(DROP + 0.38) * s})`}>{leaf(q.hook)}</g></>;
  const b = q.bar;
  // A bar tips only once everything below it is hung: then it shows its own sum.
  const load = b.on.map((x) => hooksOf(x));
  const full = load.every((hs) => hs.every((h) => v[h]));
  const pull = full ? load.reduce((a, hs, k) => a + b.at[k] * hs.reduce((t, h) => t + v[h], 0), 0) : 0;
  const deg = pull ? Math.sign(pull) * Math.min(13, 4 + Math.abs(pull)) : 0, rad = (deg * Math.PI) / 180;
  const lo = Math.min(...b.at) * q.unit * s, hi = Math.max(...b.at) * q.unit * s, y = SUB * 0.55 * s;
  const notches: ReactNode[] = [];
  for (let d = Math.min(...b.at); d <= Math.max(...b.at); d++) if (d && !b.at.includes(d)) notches.push(<circle key={d} cx={d * q.unit * s} r={s * 0.045} fill="var(--mb-notch)" />);
  return (
    <>
      <line y2={y} stroke="var(--mb-string)" strokeWidth={1.6} />
      <g style={{ transform: `translate(0px, ${y}px)` }}>
        <g className={sway ? 'mb-sway' : undefined}>
          <g style={{ transform: `rotate(${deg}deg)`, transition: move }}>
            <line x1={lo - s * 0.1} x2={hi + s * 0.1} stroke={full && !pull ? 'var(--mb-level)' : 'var(--mb-bar)'} strokeWidth={s * 0.13} strokeLinecap="round" style={{ transition: 'stroke 300ms ease' }} />
            {notches}
            <circle r={s * 0.1} fill="var(--mb-pivot)" />
            {b.at.map((d) => <g key={d} transform={`translate(${d * q.unit * s} ${-s * 0.25})`}><Num x={0} y={0} size={s * 0.27} fill="var(--mb-dist)" weight={600}>{Math.abs(d)}</Num></g>)}
          </g>
          {q.kids.map((x, k) => {
            const d = b.at[k] * q.unit * s;
            return <g key={k} style={{ transform: `translate(${d * Math.cos(rad)}px, ${d * Math.sin(rad)}px)`, transition: move }}><Hang q={x} s={s} v={v} leaf={leaf} still={still} sway={sway} /></g>;
          })}
        </g>
      </g>
    </>
  );
}

function Board({ p, st, commit, marks, width, readOnly, solved, opts }: BoardProps<Mobile>) {
  const [sel, setSel] = useState<number | null>(null);
  const [notes, setNotes] = useState(false);
  const q = plan(p.top), pad = 10;
  const s = Math.min(58 * useBig(), (width - 2 * pad) / (q.l + q.r)), W = Math.max((q.l + q.r) * s + 2 * pad, Math.min(width, 280)), H = (q.h + 0.45) * s + 2 * pad;
  const left = (W - (q.l + q.r) * s) / 2;

  const write = (w: number) => {
    if (sel === null || readOnly || w > p.n) return;
    if (notes) { const r = writeDigit(st, sel, w, true, [], false); if (r) commit(r.next, r.how); return; }
    // There is one of each weight: hanging one that is already up moves it here, and swaps if need be.
    const next = cloneSt(st), from = st.v.indexOf(w);
    if (from === sel) next.v[sel] = 0;
    else {
      if (from >= 0) next.v[from] = st.v[sel];
      next.v[sel] = w;
      next.notes![sel] = 0;
      if (opts.tidy) for (let i = 0; i < p.n; i++) next.notes![i] &= ~(1 << w);
    }
    commit(next, from === sel ? 'soft' : 'place');
  };
  const erase = () => { if (sel === null || readOnly) return; const n = eraseCell(st, sel); if (n) commit(n, 'soft'); };
  useDigitKeys(!readOnly, {
    move: (dr, dc) => setSel((x) => (x === null ? 0 : (x + (dc || dr) + p.n) % p.n)),
    digit: write, erase, notes: () => setNotes((x) => !x),
  });

  const leaf = (h: number) => {
    const w = st.v[h], on = sel === h && !readOnly, r = s * 0.44;
    return (
      <g onPointerDown={readOnly ? undefined : () => setSel(h)} style={{ cursor: readOnly ? 'default' : 'pointer' }} role="button" aria-label={w ? `Hook with weight ${w}` : 'Empty hook'}>
        <rect x={-s * 0.5} y={-s * 0.7} width={s} height={s * 1.25} fill="transparent" />
        {on && <circle r={s * 0.5} fill="var(--mb-sel)" />}
        {w ? <g key={w} className="th-pop th-piece"><Weight s={s} w={w} n={p.n} wrong={marks.wrong.has(h)} /></g>
          : <><circle r={r * 0.86} fill="var(--mb-hook)" stroke={on ? 'var(--accent)' : 'var(--mb-hook-edge)'} strokeWidth={1.8} strokeDasharray="4 3.5" /><NoteMarks x={-r} y={-r} size={2 * r} mask={st.notes?.[h] ?? 0} max={p.n} color="var(--mb-note)" /></>}
        {on && <circle r={s * 0.5} fill="none" stroke="var(--accent)" strokeWidth={2.4} />}
        {marks.hl.has(h) && <circle className="hl" r={s * 0.5} fill="none" stroke="var(--accent)" strokeWidth={3.4} />}
        {marks.focus.has(h) && !marks.hl.has(h) && <circle r={s * 0.5} fill="none" stroke="var(--accent)" strokeOpacity={0.7} strokeWidth={2} strokeDasharray="4 4" />}
      </g>
    );
  };
  return (
    <>
      <div className="pz-board" style={{ width: W, padding: 0 }}>
        <svg className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Mobile with ${p.n} hooks`} style={{ borderRadius: 14 }}>
          <rect width={W} height={H} rx={14} fill="var(--mb-wall)" />
          <rect x={0} y={0} width={W} height={7} fill="var(--mb-beam)" />
          <g transform={`translate(${left + q.l * s} 7)`}><Hang q={q} s={s} v={st.v} leaf={leaf} sway={solved} /></g>
        </svg>
      </div>
      {!readOnly && (
        <NumPad digits={Array.from({ length: p.n }, (_, k) => k + 1)} onDigit={write} onErase={erase} notes={notes} onNotes={() => setNotes((x) => !x)}
          done={new Set(Array.from(st.v).filter((x) => x))} disabled={sel === null}
          face={(d) => <svg width={36} height={40} viewBox="-19 -20 38 40" aria-hidden="true"><Weight s={38} w={d} n={p.n} /></svg>} />
      )}
    </>
  );
}

function Rules() {
  const S = ({ top, v, n = 6 }: { top: Bar; v: number[]; n?: number }) => {
    const q = plan(top), s = 38, W = (q.l + q.r) * s + 16, H = (q.h + 0.4) * s + 6;
    return <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="ht-scene" aria-hidden="true"><rect width={W} height={H} rx={10} fill="var(--mb-wall)" /><g transform={`translate(${8 + q.l * s} 0)`}><Hang q={q} s={s} v={v} still leaf={(h) => <Weight s={s} w={v[h]} n={n} />} /></g></svg>;
  };
  return (
    <HowTo
      goal="Hang every weight, one on each hook, so that every bar balances."
      rules={[
        { show: <Pair good={<S top={{ at: [-2, 1], on: [0, 1] }} v={[2, 4]} />} bad={<S top={{ at: [-2, 1], on: [0, 1] }} v={[3, 4]} />} goodLabel="2×2 = 4×1" badLabel="3×2 beats 4×1" />, text: 'A weight pulls by its size times its distance from the string. Both sides of a bar must pull the same.' },
        { show: <S top={{ at: [-1, 1], on: [0, { at: [-1, 2], on: [1, 2] }] }} v={[6, 4, 2]} />, text: 'A bar that hangs from another counts as all its weights added up. Here 4 + 2 balances the 6.' },
        { text: 'Use each weight exactly once.' },
      ]}
      controls={[['pick', 'Tap a hook, then a weight. The same weight again takes it off.'], ['notes', 'Notes: pencil in what a hook could hold.']]}
      notes={['The small numbers on a bar are the distances. A bar tips or settles once every hook below it is full.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Balance puzzles come from the old arithmetic of levers and scales. The hanging version nods to the wire mobiles that sculptors have made since the 1930s.</p>
      <p>Start at the bottom. A small bar with two weights fixes how they compare: at distances 2 and 1, one weight must be double the other.</p>
    </>
  );
}

export const mobile: PuzzleDef<MobileData, Mobile> = {
  id: 'mobile',
  name: 'Mobile',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.n} weights`,
  empty: (p) => ({ v: new Uint8Array(p.n), notes: new Uint16Array(p.n) }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  solved: (_p, st, sol) => sol.every((x, i) => st.v[i] === x),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol), notes: new Uint16Array(sol.length) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  options: [{ key: 'tidy', label: 'Tidy notes', sub: 'Hanging a weight clears it from the notes', def: true }],
  theme: { accent: 'var(--mobile)', tint: 'var(--mobile-tint)', ink: 'var(--mobile-ink)', sky: 'var(--mobile-sky)', fade: 'var(--mobile-fade)' },
  kicker: 'Balance',
  intro: 'Hang the weights so that every bar of the mobile balances. A light weight far out can hold up a heavy one close in.',
};
