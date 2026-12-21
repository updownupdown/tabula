/**
 * Small shared marks for game boards, so every game shows the last move the
 * same way: a dashed ring where a piece came from, a faint ghost of anything
 * it took (it fades in and stays until the next move), and one line of words
 * under the board.
 */
import type { ReactNode } from 'react';
import type { Side } from './kit';

/** A dashed ring where the last move started. */
export const FromMark = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <circle cx={x} cy={y} r={r} fill="none" stroke="var(--accent)" strokeWidth={1.8} strokeDasharray="3.5 3" opacity={0.75} pointerEvents="none" />
);

/** What the last move took: draw the piece inside, and it shows faded, with a small cross. */
export const Ghost = ({ children, x, y, r }: { children: ReactNode; x?: number; y?: number; r?: number }) => (
  <g className="gm-ghost" pointerEvents="none">
    <g opacity={0.3}>{children}</g>
    {x !== undefined && y !== undefined && r !== undefined && (
      <path d={`M${x - r * 0.32} ${y - r * 0.32}L${x + r * 0.32} ${y + r * 0.32}M${x + r * 0.32} ${y - r * 0.32}L${x - r * 0.32} ${y + r * 0.32}`} stroke="var(--error)" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
    )}
  </g>
);

/** The line of words under a board: what to do now, or what just happened. */
export const Prompt = ({ children }: { children?: ReactNode }) => (
  <div className="muted gm-prompt" style={{ fontSize: 14, minHeight: 20, textAlign: 'center' }}>{children}</div>
);

/** "You" or "They", for words about the side that made a move. */
export const who = (side: Side | number, you: Side) => (side === you ? 'You' : 'They');
