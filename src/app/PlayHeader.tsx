import type { ReactNode } from 'react';
import { GRADE_NAMES } from '../packs/types';
import { Back } from './icons';
import { LEVEL_COLOURS } from './GameHome';

const BANDS = ['Easy', 'Medium', 'Hard', 'Expert'];

/** The grade's band colour, shared with the difficulty blocks. */
export const gradeColour = (grade: number) => LEVEL_COLOURS[Math.max(0, BANDS.indexOf(GRADE_NAMES[grade]))] ?? LEVEL_COLOURS[3];

/**
 * The header over every puzzle and game: bare icon buttons, the name small
 * and muted, and one line under it ("No. 12 · Easy", or the opponent).
 */
export function PlayHeader({ back, backLabel, name, title, right }: { back: string; backLabel: string; name: string; title: ReactNode; right: ReactNode }) {
  return (
    <nav className="play-nav">
      <a className="round-btn" href={back} aria-label={backLabel}><Back /></a>
      <div className="mid">
        <div className="kind">{name}</div>
        <div className="title">{title}</div>
      </div>
      <div className="nav-actions">{right}</div>
    </nav>
  );
}

/** "No. 12 · Easy" with the grade in its colour. */
export const PuzzleTitle = ({ n, grade }: { n: number; grade: number }) => (
  <>No. <span className="num">{n}</span> <span className="muted">·</span> <span style={{ color: gradeColour(grade) }}>{GRADE_NAMES[grade]}</span></>
);
