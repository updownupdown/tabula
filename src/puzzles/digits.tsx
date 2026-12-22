/**
 * Shared pieces for puzzles where you write digits into cells: the number
 * pad, pencil marks, and keyboard input.
 */
import { useEffect, type ReactNode } from 'react';
import { cloneSt, St } from './kit';

const Eraser = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8.5 19.5L3.8 14.8a1.6 1.6 0 010-2.3l8.7-8.7a1.6 1.6 0 012.3 0l5.4 5.4a1.6 1.6 0 010 2.3l-8 8z" /><path d="M7 10l7.5 7.5" /><path d="M9 19.5h11" />
  </svg>
);
const Pencil = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 20l1-4.5L16 4.5a2 2 0 012.8 0l.7.7a2 2 0 010 2.8L8.5 19z" /><path d="M14 7l3 3" />
  </svg>
);

export function NumPad({ digits, onDigit, onErase, notes, onNotes, done, disabled, label = String, face, left, cols }: {
  digits: number[];
  /** Keys per row (all in one row unless set). */
  cols?: number;
  /** How to show each value on its key: letters, say, instead of digits. */
  label?: (d: number) => string;
  /** A picture to put on each key in place of its label. */
  face?: (d: number) => ReactNode;
  /** How many of each value are still to place, shown small under it. */
  left?: (d: number) => number;
  onDigit: (d: number) => void;
  onErase: () => void;
  notes: boolean;
  onNotes: () => void;
  /** Digits already placed everywhere they can go: shown faded. */
  done?: Set<number>;
  disabled?: boolean;
}) {
  return (
    <div className="numpad" style={{ gridTemplateColumns: `repeat(${cols ?? Math.max(digits.length, 4)}, 1fr)` }}>
      {digits.map((d) => (
        <button key={d} className={`num${done?.has(d) ? ' done' : ''}${notes ? ' noting' : ''}${face || left ? ' tall' : ''}`} disabled={disabled} onClick={() => onDigit(d)} aria-label={`${notes ? 'Note' : 'Write'} ${label(d)}${left ? `, ${left(d)} left` : ''}`}>
          {face ? face(d) : label(d)}
          {left && <small aria-hidden="true">{left(d) || ''}</small>}
        </button>
      ))}
      <div className="numpad-actions" style={{ gridColumn: '1 / -1' }}>
        <button className={`small${notes ? ' on' : ''}`} aria-pressed={notes} onClick={onNotes}><Pencil />Notes {notes ? 'on' : 'off'}</button>
        <button className="small" disabled={disabled} onClick={onErase}><Eraser />Erase</button>
      </div>
    </div>
  );
}

/**
 * Write (or toggle) digit d in cell i. With notes on it toggles a pencil mark
 * instead. With tidy on, writing a digit removes it from the notes of peers.
 * Returns null when nothing changes.
 */
export function writeDigit(st: St, i: number, d: number, notes: boolean, peers: number[], tidy: boolean): { next: St; how: 'place' | 'soft' } | null {
  const next = cloneSt(st);
  if (notes) {
    if (st.v[i]) return null;
    next.notes![i] ^= 1 << d;
    return { next, how: 'soft' };
  }
  if (st.v[i] === d) { next.v[i] = 0; return { next, how: 'soft' }; }
  next.v[i] = d;
  next.notes![i] = 0;
  if (tidy) for (const k of peers) next.notes![k] &= ~(1 << d);
  return { next, how: 'place' };
}

export function eraseCell(st: St, i: number): St | null {
  if (!st.v[i] && !st.notes?.[i]) return null;
  const next = cloneSt(st);
  next.v[i] = 0;
  next.notes![i] = 0;
  return next;
}

/** Pencil marks laid out in a 3×3 keypad pattern inside a cell. */
export function NoteMarks({ x, y, size, mask, max, color, label = String }: { x: number; y: number; size: number; mask: number; max: number; color: string; label?: (d: number) => string }) {
  if (!mask) return null;
  const out = [];
  const g = max <= 4 ? 2 : 3;
  for (let d = 1; d <= max; d++) {
    if (!(mask & (1 << d))) continue;
    const k = d - 1;
    const cx = x + size * (0.5 + ((k % g) - (g - 1) / 2) * (g === 2 ? 0.36 : 0.29));
    const cy = y + size * (0.5 + (Math.floor(k / g) - (g - 1) / 2) * (g === 2 ? 0.36 : 0.29));
    out.push(<text key={d} className="note-in" x={cx} y={cy} fontSize={size * (g === 2 ? 0.27 : 0.23)} fill={color} textAnchor="middle" dominantBaseline="central" fontWeight={500}>{label(d)}</text>);
  }
  return <g className="num">{out}</g>;
}

/** Arrow keys move, digits write, Backspace erases, N toggles notes. */
export function useDigitKeys(enabled: boolean, h: { move: (dr: number, dc: number) => void; digit: (d: number) => void; erase: () => void; notes: () => void; /** Where 0 is a digit too, rather than erasing. */ zero?: () => void }) {
  useEffect(() => {
    if (!enabled) return;
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (/^[1-9]$/.test(k)) h.digit(+k);
      else if (k === '0' && h.zero) h.zero();
      else if (k === 'Backspace' || k === 'Delete' || k === '0') h.erase();
      else if (k === 'ArrowUp') h.move(-1, 0);
      else if (k === 'ArrowDown') h.move(1, 0);
      else if (k === 'ArrowLeft') h.move(0, -1);
      else if (k === 'ArrowRight') h.move(0, 1);
      else if (k === 'n' || k === 'N') h.notes();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });
}
