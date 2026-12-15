import type { ReactNode } from 'react';
import { GRADE_NAMES } from '../packs/types';
import { Back } from './icons';
import { LEVEL_COLOURS } from './GameHome';

const BANDS = ['Easy', 'Medium', 'Hard', 'Expert'];

/** The grade's band colour, shared with the difficulty blocks. */
export const gradeColour = (grade: number) => LEVEL_COLOURS[Math.max(0, BANDS.indexOf(GRADE_NAMES[grade]))] ?? LEVEL_COLOURS[3];

/**
 * The header over every puzzle and game, on one line: back, then "Tents #12"
 * on the left, with the number in its level's colour; the timer on the right.
 * Two-player games show the opponent's level instead of a number.
 */
export function PlayHeader({ back, backLabel, lead, tone, name, level, right }: {
  back: string; backLabel: string; lead?: ReactNode; tone?: string; name: string; level?: ReactNode; right: ReactNode;
}) {
  return (
    <nav className="play-nav">
      <a className="round-btn" href={back} aria-label={backLabel}><Back /></a>
      <h1 className="mid">
        <span className="name">{name}</span>
        {lead && <span className="lead num" style={tone ? { color: tone } : undefined}>{lead}</span>}
      </h1>
      <div className="nav-actions">
        {level && <span className="level">{level}</span>}
        {right}
      </div>
    </nav>
  );
}

/** A puzzle's grade ("Easy") in its colour. */
export const GradeName = ({ grade }: { grade: number }) => (
  <span style={{ color: gradeColour(grade) }}>{GRADE_NAMES[grade]}</span>
);
