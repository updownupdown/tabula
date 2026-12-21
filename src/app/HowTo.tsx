import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

/**
 * How to play: the goal, in one sentence; the rules, each with its own little animation
 * (or a side-by-side "yes / no" pair); the controls, one gesture icon each;
 * and notes. Text stays short: the pictures do the teaching.
 */

/** Advances 0..n-1 on a timer, lingering on the last frame, then starts over. */
export function useLoop(n: number, step: number, hold: number) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (n <= 1) return;
    const t = setTimeout(() => setK((x) => (x + 1) % n), k === n - 1 ? hold : k === 0 ? step * 1.4 : step);
    return () => clearTimeout(t);
  }, [k, n, step, hold]);
  return Math.min(k, Math.max(0, n - 1));
}

export type Gesture = 'tap' | 'hold' | 'drag' | 'pick' | 'notes' | 'turn' | 'switch' | 'line' | 'erase' | 'move' | 'roll' | 'button';
export type Control = [Gesture, ReactNode];

/** The name shown above each control's words, so the gesture is named as well as drawn. */
const GESTURE_LABEL: Record<Gesture, string> = {
  tap: 'Tap', hold: 'Hold', drag: 'Drag', pick: 'Pick', notes: 'Notes', turn: 'Turn', switch: 'Mode',
  line: 'Lines', erase: 'Erase', move: 'Move', roll: 'Roll', button: 'Buttons',
};
export interface Rule { show?: ReactNode; text: ReactNode }

export type HowToTab = 'rules' | 'example' | 'controls';
const TabCtx = createContext<HowToTab | null>(null);

/**
 * How to play, split into three tabs: the rules (goal, then one card per
 * rule), a worked example to step through, and the controls. The rules
 * component (each puzzle's own <HowTo>) reads the open tab and draws only
 * its part; the example and anything extra are passed in here.
 */
export function HowToSheet({ example, controlsExtra, exampleExtra, rulesExtra, children }: { example?: ReactNode; controlsExtra?: ReactNode; exampleExtra?: ReactNode; rulesExtra?: ReactNode; children: ReactNode }) {
  const [tab, setTab] = useState<HowToTab>('rules');
  const tabs: [HowToTab, string][] = [['rules', 'Rules'], ['example', 'Example'], ['controls', 'Controls']];
  return (
    <div className="ht-sheet">
      <div className="ht-tabs">
        <div className="seg" role="tablist">
          {tabs.map(([t, l]) => <button key={t} role="tab" aria-selected={tab === t} aria-pressed={tab === t} onClick={() => setTab(t)}>{l}</button>)}
        </div>
      </div>
      <TabCtx.Provider value={tab}>
        <div className="howto-tab" key={tab}>
          {tab === 'example' && <>{example}{exampleExtra}</>}
          {children}
          {tab === 'rules' && rulesExtra}
          {tab === 'controls' && controlsExtra}
        </div>
      </TabCtx.Provider>
    </div>
  );
}

export function HowTo({ goal, rules, controls, notes, puzzle = true, style }: { goal?: ReactNode; rules: Rule[]; controls: Control[]; notes?: ReactNode[]; puzzle?: boolean; style?: React.CSSProperties }) {
  const tab = useContext(TabCtx);
  const all = [...(notes ?? [])];
  if (puzzle) all.push('Every puzzle has exactly one answer, reached by logic alone. No guessing needed.');
  const showRules = tab === null || tab === 'rules';
  const showControls = tab === null || tab === 'controls';
  if (!showRules && !showControls) return null;
  return (
    <div className="howto" style={style}>
      {showRules && (
        <>
          {goal && (
            <div className="ht-card ht-goal">
              <div className="ht-label">Goal</div>
              <p>{goal}</p>
            </div>
          )}
          <ol className="ht-rules">
            {rules.map((r, k) => (
              <li key={k} className="ht-card">
                <div className="ht-rule-text"><span className="ht-num num">{k + 1}</span><p>{r.text}</p></div>
                {r.show && <div className="ht-stage">{r.show}</div>}
              </li>
            ))}
          </ol>
          {all.length > 0 && <div className="ht-notes">{all.map((n, k) => <p key={k}>{n}</p>)}</div>}
        </>
      )}
      {showControls && (
        <ul className="ht-card ht-controls">
          {controls.map(([g, t], k) => (
            <li key={k}>
              <span className="ht-gesture" aria-hidden="true"><GestureIcon g={g} /></span>
              <span className="ht-control-text"><b>{GESTURE_LABEL[g]}</b><span>{typeof t === 'string' ? t.replace(new RegExp(`^${GESTURE_LABEL[g]}: `), '') : t}</span></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A worked example: a board you step through, with what each step did. */
export function Stepper({ n, caption, label = 'Step', children }: { n: number; caption: (k: number) => ReactNode; label?: string; children: (k: number) => ReactNode }) {
  const [k, setK] = useState(0);
  const last = n - 1;
  return (
    <div className="ht-card ht-stepper">
      <div className="ht-step-board">{children(k)}</div>
      <p className="ht-step-caption" aria-live="polite">{caption(k)}</p>
      <div className="ht-step-nav">
        <button className="ht-step-btn" aria-label={`Previous ${label.toLowerCase()}`} disabled={k === 0} onClick={() => setK(k - 1)}><Chevron d="l" /></button>
        <span className="num">{k === 0 ? 'Start' : `${label} ${k} of ${last}`}</span>
        {k < last
          ? <button className="ht-step-btn next" aria-label={`Next ${label.toLowerCase()}`} onClick={() => setK(k + 1)}><Chevron d="r" /></button>
          : <button className="ht-step-btn" aria-label="Start again" onClick={() => setK(0)}><Again /></button>}
      </div>
    </div>
  );
}
const Chevron = ({ d }: { d: 'l' | 'r' }) => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d={d === 'r' ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const Again = () => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4h4" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** A right way and a wrong way, side by side. */
export function Pair({ good, bad, goodLabel = 'Yes', badLabel = 'No' }: { good: ReactNode; bad: ReactNode; goodLabel?: string; badLabel?: string }) {
  return (
    <div className="ht-pair">
      <figure><div className="ht-pair-box">{good}</div><figcaption className="ok"><Tick />{goodLabel}</figcaption></figure>
      <figure><div className="ht-pair-box">{bad}</div><figcaption className="no"><Cross />{badLabel}</figcaption></figure>
    </div>
  );
}

const Tick = () => <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="var(--ok)" /><path d="M5 9.3l2.6 2.5L13 6.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const Cross = () => <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="var(--error)" /><path d="M6 6l6 6M12 6l-6 6" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /></svg>;

/** One frame of a scene: cells as rows split by "/", one character per cell; optional marks in the same shape. */
export type Frame = string | { g: string; m?: string; t?: (string | number)[]; l?: (string | number)[]; r?: (string | number)[]; b?: (string | number)[] };

export interface SceneProps {
  frames: Frame[];
  /** Draws a cell's content in cell-local coordinates (0..s). "." is always empty. */
  draw?: (ch: string, s: number, i: number) => ReactNode;
  /** A cell's background. */
  fill?: (ch: string, i: number) => string | undefined;
  /** Clues around the grid (a frame can override them). */
  top?: (string | number)[];
  left?: (string | number)[];
  right?: (string | number)[];
  bottom?: (string | number)[];
  /** Clue colour: e.g. fade a finished clue. */
  clue?: (side: 't' | 'l' | 'r' | 'b', k: number, frame: number) => string | undefined;
  /** Extra drawing over the grid (board coordinates; s is the cell size), per frame. */
  over?: (frame: number, s: number) => ReactNode;
  /** Extra drawing under the cell contents but over the backgrounds. */
  under?: (frame: number, s: number) => ReactNode;
  cell?: number;
  /** With bare: the board's own background colour, its edge, and thin lines between cells, to match the real board. */
  bed?: string;
  edge?: string;
  lines?: string;
  step?: number;
  hold?: number;
  /** No cell tiles, just a plain board (for line puzzles that draw everything themselves). */
  bare?: boolean;
  /** Gap between cells. */
  gap?: number;
}

const parse = (f: Frame) => (typeof f === 'string' ? { g: f } : f);

/**
 * A little board that plays a few frames on a loop. Cell contents that
 * change pop in, so the eye goes to what just happened.
 */
export function Scene({ frames, draw, fill, top, left, right, bottom, clue, over, under, cell, step = 1150, hold = 2000, bare, gap = 2, bed, edge, lines }: SceneProps) {
  const k = useLoop(frames.length, step, hold);
  const f = parse(frames[k]);
  const prev = parse(frames[(k + frames.length - 1) % frames.length]);
  const rows = f.g.split('/');
  const R = rows.length, C = Math.max(...rows.map((r) => r.length));
  const T = f.t ?? top, L = f.l ?? left, Rt = f.r ?? right, B = f.b ?? bottom;
  const s = cell ?? Math.min(40, Math.floor(220 / Math.max(C + (L ? 0.8 : 0) + (Rt ? 0.8 : 0), R)));
  const band = s * 0.8;
  const ox = (L ? band : 0) + 6, oy = (T ? band : 0) + 6;
  const W = ox + C * s + (Rt ? band : 0) + 6, H = oy + R * s + (B ? band : 0) + 6;
  const marks = f.m?.split('/');
  const before = prev.g.split('/');
  const els: ReactNode[] = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const ch = rows[r][c] ?? '.', i = r * C + c, x = ox + c * s, y = oy + r * s;
    if (!bare) els.push(<rect key={`b${i}`} x={x + gap / 2} y={y + gap / 2} width={s - gap} height={s - gap} rx={s * 0.18} fill={fill?.(ch, i) ?? 'var(--card)'} style={{ transition: 'fill 300ms' }} />);
    const m = marks?.[r]?.[c];
    if (m === 'r') els.push(<rect key={`m${i}`} x={x + gap / 2} y={y + gap / 2} width={s - gap} height={s - gap} rx={s * 0.18} fill="var(--error)" opacity={0.16} />);
    if (m === 'g') els.push(<rect key={`m${i}`} x={x + gap / 2} y={y + gap / 2} width={s - gap} height={s - gap} rx={s * 0.18} fill="var(--ok)" opacity={0.16} />);
    if (m === 'a') els.push(<rect key={`m${i}`} x={x + gap / 2} y={y + gap / 2} width={s - gap} height={s - gap} rx={s * 0.18} fill="var(--accent)" opacity={0.18} />);
  }
  const content: ReactNode[] = [];
  if (draw) for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const ch = rows[r][c] ?? '.', i = r * C + c;
    if (ch === '.') continue;
    const changed = k > 0 && (before[r]?.[c] ?? '.') !== ch;
    content.push(<g key={`c${i}${ch}${changed ? k : ''}`} transform={`translate(${ox + c * s} ${oy + r * s})`}><g className={changed ? 'ht-pop' : undefined} style={{ transformOrigin: `${s / 2}px ${s / 2}px` }}>{draw(ch, s, i)}</g></g>);
  }
  const rings: ReactNode[] = [];
  if (marks) for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const m = marks[r]?.[c], x = ox + c * s, y = oy + r * s;
    if (m === 'r' || m === 'g' || m === 'a') rings.push(<rect key={`q${r}-${c}`} x={x + gap / 2 + 1} y={y + gap / 2 + 1} width={s - gap - 2} height={s - gap - 2} rx={s * 0.16} fill="none" stroke={m === 'r' ? 'var(--error)' : m === 'g' ? 'var(--ok)' : 'var(--accent)'} strokeWidth={2.2} />);
  }
  const lab = (v: string | number, x: number, y: number, key: string, col?: string) => <text key={key} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.42} fontWeight={650} fill={col ?? 'var(--accent-ink, var(--ink))'} className="num" style={{ transition: 'fill 300ms' }}>{v}</text>;
  const clues: ReactNode[] = [];
  T?.forEach((v, c) => v !== '' && clues.push(lab(v, ox + c * s + s / 2, oy - band / 2, `t${c}`, clue?.('t', c, k))));
  B?.forEach((v, c) => v !== '' && clues.push(lab(v, ox + c * s + s / 2, oy + R * s + band / 2, `bo${c}`, clue?.('b', c, k))));
  L?.forEach((v, r) => v !== '' && clues.push(lab(v, ox - band / 2, oy + r * s + s / 2, `l${r}`, clue?.('l', r, k))));
  Rt?.forEach((v, r) => v !== '' && clues.push(lab(v, ox + C * s + band / 2, oy + r * s + s / 2, `ri${r}`, clue?.('r', r, k))));
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="ht-scene" aria-hidden="true">
      <rect x={ox - 3} y={oy - 3} width={C * s + 6} height={R * s + 6} rx={bed ? Math.min(10, s * 0.24) : s * 0.24} fill={bed ?? (bare ? 'var(--card)' : 'var(--line)')} opacity={bare || bed ? 1 : 0.55} stroke={edge} strokeWidth={edge ? 1 : undefined} />
      {els}
      {lines && <path d={[...Array.from({ length: C - 1 }, (_, c) => `M${ox + (c + 1) * s} ${oy}v${R * s}`), ...Array.from({ length: R - 1 }, (_, r) => `M${ox} ${oy + (r + 1) * s}h${C * s}`)].join('')} stroke={lines} strokeWidth={1} fill="none" />}
      <g transform={`translate(${ox} ${oy})`}>{under?.(k, s)}</g>
      {content}
      <g transform={`translate(${ox} ${oy})`}>{over?.(k, s)}</g>
      {rings}
      {clues}
    </svg>
  );
}

/** A finger pressing, drawn small, with what the gesture adds around it. */
function GestureIcon({ g }: { g: Gesture }) {
  const finger = (x: number, y: number) => (
    <path d={`M${x} ${y}c0-1.6 2.6-1.6 2.6 0v6.2l.9-.2c1.4-.3 2.6.6 2.6 2l.1 4.8c0 2.6-1.8 4.6-4.4 4.6h-1.6c-1.5 0-2.8-.8-3.6-2l-2.5-3.9c-.7-1.1.6-2.3 1.7-1.6l1.6 1.1z`} fill="var(--card)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" />
  );
  switch (g) {
    case 'tap': return <svg width="40" height="40" viewBox="0 0 40 40"><path d="M10 6.5l-2.5-2M18.3 3V0.5M26.5 6.5l2.5-2" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" /><circle className="gi-ripple" cx="18.3" cy="12" r="5" fill="none" stroke="var(--accent)" strokeWidth="1.8" />{finger(17, 12)}</svg>;
    case 'hold': return <svg width="40" height="40" viewBox="0 0 40 40"><circle cx="18.3" cy="12" r="7.5" fill="none" stroke="var(--accent)" strokeOpacity=".25" strokeWidth="2.4" /><circle className="gi-hold" cx="18.3" cy="12" r="7.5" fill="none" stroke="var(--accent)" strokeWidth="2.4" pathLength="1" strokeDasharray="1 1" transform="rotate(-90 18.3 12)" />{finger(17, 12)}</svg>;
    case 'drag': return <svg width="40" height="40" viewBox="0 0 40 40"><path d="M4 7h22" stroke="var(--accent)" strokeWidth="2" strokeDasharray="2.5 3" strokeLinecap="round" /><path d="M26 3.5l4 3.5-4 3.5" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><g className="gi-drag">{finger(16, 13)}</g></svg>;
    case 'pick': return <svg width="40" height="40" viewBox="0 0 40 40"><rect x="3" y="4" width="15" height="15" rx="4" fill="var(--accent)" fillOpacity=".18" stroke="var(--accent)" strokeWidth="1.8" />{[0, 1, 2].map((k) => <rect key={k} x={4 + k * 11.5} y="28" width="9.5" height="9" rx="2.5" fill="var(--card)" stroke="var(--ink)" strokeWidth="1.3" />)}<text x="20.25" y="33" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="var(--ink)">2</text><path d="M10.5 19.5c3 4 6.5 6 9.5 7.5" fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeDasharray="2 2" /></svg>;
    case 'notes': return <svg width="40" height="40" viewBox="0 0 40 40"><rect x="5" y="5" width="24" height="24" rx="6" fill="var(--card)" stroke="var(--ink)" strokeWidth="1.4" />{['1', '3', '4'].map((d, k) => <text key={d} x={11 + (k % 2) * 11} y={13 + Math.floor(k / 2) * 10} textAnchor="middle" dominantBaseline="central" fontSize="7.5" fontWeight="600" fill="var(--muted)">{d}</text>)}<path d="M26 34l9-9 2.5 2.5-9 9H26z" fill="var(--accent)" /></svg>;
    case 'turn': return <svg width="40" height="40" viewBox="0 0 40 40"><path d="M30 14a11 11 0 1 0 1.5 9" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" /><path d="M31.5 7.5L30.5 14l-6.3-1.2" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><g transform="translate(3 6) scale(.8)">{finger(17, 12)}</g></svg>;
    case 'switch': return <svg width="40" height="40" viewBox="0 0 40 40"><rect x="3" y="12" width="34" height="16" rx="5" fill="var(--chip)" /><rect className="gi-switch" x="5" y="14" width="15" height="12" rx="3.5" fill="var(--card)" stroke="var(--line)" /><rect x="8.5" y="17.5" width="8" height="5" rx="1.5" fill="var(--accent)" /></svg>;
    case 'line': return <svg width="40" height="40" viewBox="0 0 40 40">{[[6, 8], [22, 8], [6, 24], [22, 24]].map(([x, y], k) => <circle key={k} cx={x} cy={y} r="2" fill="var(--ink)" />)}<path className="gi-line" d="M6 8H22" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" pathLength="1" strokeDasharray="1 1" /><g transform="translate(6 10) scale(.8)">{finger(17, 12)}</g></svg>;
    case 'move': return <svg width="40" height="40" viewBox="0 0 40 40"><circle cx="9" cy="27" r="6" fill="var(--ink)" /><circle cx="31" cy="11" r="3" fill="var(--accent)" /><circle cx="31" cy="11" r="6.5" fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeDasharray="2.4 2.4" /><path className="gi-line" d="M13 21Q16 9 25 10" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" pathLength="1" strokeDasharray="1 1" /><path d="M22.5 7.2L25.6 10l-3.4 2.4" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
    case 'roll': return <svg width="40" height="40" viewBox="0 0 40 40"><g className="gi-roll" style={{ transformOrigin: '20px 20px' }}><rect x="8" y="8" width="24" height="24" rx="6" fill="var(--card)" stroke="var(--ink)" strokeWidth="1.6" />{[[14, 14], [20, 20], [26, 26], [26, 14], [14, 26]].map(([x, y], k) => <circle key={k} cx={x} cy={y} r="2.1" fill="var(--ink)" />)}</g></svg>;
    case 'button': return <svg width="40" height="40" viewBox="0 0 40 40"><rect x="4" y="12" width="32" height="16" rx="8" fill="var(--accent)" /><path d="M12 20h16" stroke="var(--card)" strokeWidth="2.2" strokeLinecap="round" /></svg>;
    case 'erase': return <svg width="40" height="40" viewBox="0 0 40 40"><path d="M8 26l12-12 9 9-8 8h-9z" fill="var(--card)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" /><path d="M14 20l9 9" stroke="var(--ink)" strokeWidth="1.5" /><path d="M12 34h22" stroke="var(--muted)" strokeWidth="1.5" strokeLinecap="round" /></svg>;
  }
}

/**
 * The usual cell legend for scenes: "0"–"9" printed digits, "a"–"i" digits you
 * wrote (1–9, in the pen colour), "#" a shaded cell, "+" a dot, "x" a cross,
 * "*" a star, "o" a white circle, "@" a black circle. extra() can draw more.
 */
export function std(o: { shade?: string; pen?: string; extra?: (ch: string, s: number) => ReactNode | undefined; fillExtra?: (ch: string) => string | undefined } = {}) {
  const shade = o.shade ?? 'var(--ink)';
  const draw = (ch: string, s: number): ReactNode => {
    const ex = o.extra?.(ch, s);
    if (ex !== undefined) return ex;
    const c = s / 2;
    if (ch >= '0' && ch <= '9') return <text x={c} y={c + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.5} fontWeight={650} fill="var(--ink)" className="num">{ch}</text>;
    if (ch >= 'a' && ch <= 'i') return <text x={c} y={c + 1} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.5} fontWeight={500} fill={o.pen ?? 'var(--pen, var(--accent))'} className="num">{ch.charCodeAt(0) - 96}</text>;
    if (ch === '+') return <circle cx={c} cy={c} r={Math.max(2, s * 0.08)} fill="var(--muted)" />;
    if (ch === 'x') return <path d={`M${c - s * 0.13} ${c - s * 0.13}l${s * 0.26} ${s * 0.26}M${c + s * 0.13} ${c - s * 0.13}l${-s * 0.26} ${s * 0.26}`} stroke="var(--muted)" strokeWidth={2} strokeLinecap="round" />;
    if (ch === '*') return <path d={starD(c, c, s * 0.34)} fill="var(--accent)" />;
    if (ch === 'o') return <circle cx={c} cy={c} r={s * 0.3} fill="var(--card)" stroke="var(--ink)" strokeWidth={1.6} />;
    if (ch === '@') return <circle cx={c} cy={c} r={s * 0.3} fill="var(--ink)" />;
    return null;
  };
  const fill = (ch: string) => o.fillExtra?.(ch) ?? (ch === '#' ? shade : undefined);
  return { draw, fill };
}

export function starD(cx: number, cy: number, r: number) {
  let d = '';
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r;
    d += `${k ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`;
  }
  return d + 'Z';
}

/** Standard control lines, so the same gesture reads the same everywhere. */
export const DIGIT_CONTROLS: Control[] = [
  ['pick', 'Tap a cell, then a digit. The same digit again clears it.'],
  ['notes', 'Notes: pencil in what a cell could be.'],
];
export const SHADE_CONTROLS = (a: string, b: string): Control[] => [
  ['tap', `${a[0].toUpperCase()}${a.slice(1)}, then ${b}, then clear`],
  ['hold', `${b[0].toUpperCase()}${b.slice(1)} straight away`],
  ['drag', 'Paint the same along the way'],
];

/** Thick walls between cells of different regions (letters in rows split by "/"), and round the outside. */
export function Walls({ map, s, color = 'var(--ink)', dashed }: { map: string; s: number; color?: string; dashed?: boolean }) {
  const rows = map.split('/');
  const R = rows.length, C = rows[0].length;
  let d = '';
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const ch = rows[r][c];
    if (c + 1 < C && rows[r][c + 1] !== ch) d += `M${(c + 1) * s} ${r * s}v${s}`;
    if (r + 1 < R && rows[r + 1][c] !== ch) d += `M${c * s} ${(r + 1) * s}h${s}`;
  }
  return (
    <g fill="none" stroke={color} strokeLinecap="round">
      <path d={d} strokeWidth={dashed ? 1.6 : 2.4} strokeDasharray={dashed ? '4 3' : undefined} />
      {!dashed && <rect x={0} y={0} width={C * s} height={R * s} rx={s * 0.16} strokeWidth={2.4} />}
    </g>
  );
}

/** A path through cell centres, given as [row, col] pairs. */
export const through = (cells: [number, number][], s: number, close = false) =>
  cells.map(([r, c], k) => `${k ? 'L' : 'M'}${c * s + s / 2} ${r * s + s / 2}`).join('') + (close ? 'Z' : '');

/** A path along grid lines, through the given corner points [row, col]. */
export const along = (pts: [number, number][], s: number, close = false) =>
  pts.map(([r, c], k) => `${k ? 'L' : 'M'}${c * s} ${r * s}`).join('') + (close ? 'Z' : '');

/** A small label in a cell's top-left corner (cage totals and the like). */
export const Corner = ({ r, c, s, t, color = 'var(--ink)' }: { r: number; c: number; s: number; t: string | number; color?: string }) =>
  <text x={c * s + s * 0.17} y={r * s + s * 0.25} fontSize={s * 0.24} fontWeight={650} fill={color} dominantBaseline="central" className="num">{t}</text>;

/** For puzzles with a mark switch under the board. */
export const PAINT_CONTROLS: Control[] = [
  ['switch', 'Pick the mark under the board'],
  ['tap', 'Put that mark. Tap again to clear.'],
  ['hold', 'The other mark'],
  ['drag', 'Paint along the way'],
];
