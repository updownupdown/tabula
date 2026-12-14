import type { ReactNode } from 'react';
import { GRADE_NAMES } from '../packs/types';
import { Back } from './icons';
import { LEVEL_COLOURS } from './GameHome';

const BANDS = ['Easy', 'Medium', 'Hard', 'Expert'];

/** The grade's band colour, shared with the difficulty blocks. */
export const gradeColour = (grade: number) => LEVEL_COLOURS[Math.max(0, BANDS.indexOf(GRADE_NAMES[grade]))] ?? LEVEL_COLOURS[3];

/**
 * The header over every puzzle and game, on one line: back, then "Tents #12"
 * on the left; the level (in its colour), the timer and the buttons on the right.
 */
export function PlayHeader({ back, backLabel, lead, name, level, right }: {
  back: string; backLabel: string; lead?: ReactNode; name: string; level?: ReactNode; right: ReactNode;
}) {
  return (
    <nav className="play-nav">
      <a className="round-btn" href={back} aria-label={backLabel}><Back /></a>
      <h1 className="mid">
        <span className="name">{name}</span>
        {lead && <span className="lead num">{lead}</span>}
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
