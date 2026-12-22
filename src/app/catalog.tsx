import type { ReactNode } from 'react';
import { Tent, Tree } from './icons';

export interface CatalogEntry {
  id: string;
  name: string;
  kind: 'puzzle' | 'game';
  family: string;
  tagline: string;
  color: string; // CSS var
  tint: string;
  /** Text colour on the tint. */
  inkColor: string;
  icon: ReactNode;
  ready: boolean;
  /** Where and when it comes from, for sorting and the About screen. */
  origin: { place: string; region: Region; year: number };
}

export type Region = 'Africa' | 'Americas' | 'Asia' | 'Europe' | 'Middle East' | 'Oceania';
export const REGIONS: Region[] = ['Africa', 'Americas', 'Asia', 'Europe', 'Middle East', 'Oceania'];

/** Broad periods for sorting by date. Years before 0 are BCE. */
export const ERAS: { name: string; until: number }[] = [
  { name: 'Ancient', until: 500 },
  { name: 'Medieval', until: 1500 },
  { name: '1500 to 1900', until: 1900 },
  { name: '20th century', until: 2000 },
  { name: 'Since 2000', until: Infinity },
];
export const eraOf = (year: number) => ERAS.find((e) => year < e.until)!.name;
export const yearLabel = (y: number) => (y < 0 ? `${-y} BCE` : y < 1000 ? `${y} CE` : String(y));

const TentsIcon = ({ size = 34 }: { size?: number }) => (
  <span style={{ position: 'relative', width: size, height: size, display: 'inline-block' }} aria-hidden="true">
    <span style={{ position: 'absolute', left: 0, bottom: 0 }}><Tent size={size * 0.72} /></span>
    <span style={{ position: 'absolute', right: -size * 0.06, top: 0 }}><Tree size={size * 0.62} /></span>
  </span>
);

export const ICONS = { TentsIcon };

export const CATALOG: CatalogEntry[] = [
  {
    id: 'tents', origin: { place: 'Netherlands', region: 'Europe', year: 1989 }, family: 'Placement', name: 'Tents', kind: 'puzzle', tagline: 'A tent beside every tree. Tents never touch.',
    color: 'var(--tents)', tint: 'var(--tents-tint)', inkColor: 'var(--tents-ink)', ready: true, icon: <TentsIcon />,
  },
  {
    id: 'nonograms', origin: { place: 'Japan', region: 'Asia', year: 1987 }, family: 'Shading', name: 'Nonograms', kind: 'puzzle', tagline: 'Paint the cells to match the clues.',
    color: 'var(--nonograms)', tint: 'var(--nonograms-tint)', inkColor: 'var(--nonograms-ink)', ready: true,
    icon: (
      <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
        <g fill="var(--nonograms)">
          <rect x="1" y="1" width="6" height="6" rx="1" /><rect x="8" y="1" width="6" height="6" rx="1" /><rect x="22" y="1" width="6" height="6" rx="1" />
          <rect x="8" y="8" width="6" height="6" rx="1" /><rect x="15" y="8" width="6" height="6" rx="1" /><rect x="1" y="15" width="6" height="6" rx="1" />
          <rect x="15" y="15" width="6" height="6" rx="1" /><rect x="22" y="15" width="6" height="6" rx="1" /><rect x="8" y="22" width="6" height="6" rx="1" />
          <rect x="15" y="22" width="6" height="6" rx="1" />
        </g>
      </svg>
    ),
  },
  {
    id: 'futoshiki', origin: { place: 'Japan', region: 'Asia', year: 2001 }, family: 'Numbers', name: 'Futoshiki', kind: 'puzzle', tagline: 'Fill the square; respect every sign.',
    color: 'var(--futoshiki)', tint: 'var(--futoshiki-tint)', inkColor: 'var(--futoshiki-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="10" width="15" height="15" rx="4" fill="var(--futoshiki)" />
        <rect x="23" y="10" width="15" height="15" rx="4" fill="none" stroke="var(--futoshiki)" strokeWidth="2" />
        <path d="M18.5 14.5 L21.5 17.5 L18.5 20.5" fill="none" stroke="var(--futoshiki)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'cross-sums', origin: { place: 'United States', region: 'Americas', year: 1950 }, family: 'Numbers', name: 'Cross Sums', kind: 'puzzle', tagline: 'Digits that add up, never repeating.',
    color: 'var(--kakuro)', tint: 'var(--crosssums-tint)', inkColor: 'var(--crosssums-ink)', ready: true,
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="1" y="1" width="14" height="14" rx="3" fill="var(--kakuro)" />
        <path d="M2 2 L14 14" stroke="var(--card)" strokeWidth="1.4" />
        <rect x="17" y="1" width="14" height="14" rx="3" fill="none" stroke="var(--kakuro)" strokeWidth="1.6" />
        <rect x="1" y="17" width="14" height="14" rx="3" fill="none" stroke="var(--kakuro)" strokeWidth="1.6" />
        <rect x="17" y="17" width="14" height="14" rx="3" fill="none" stroke="var(--kakuro)" strokeWidth="1.6" />
      </svg>
    ),
  },
  {
    id: 'towers', origin: { place: 'Japan', region: 'Asia', year: 1992 }, family: 'Numbers', name: 'Towers', kind: 'puzzle', tagline: 'Count the rooftops you can see.',
    color: 'var(--towers)', tint: 'var(--towers-tint)', inkColor: 'var(--towers-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="5" y="22" width="8" height="14" rx="2" fill="var(--towers)" opacity="0.45" />
        <rect x="16" y="8" width="8" height="28" rx="2" fill="var(--towers)" />
        <rect x="27" y="16" width="8" height="20" rx="2" fill="var(--towers)" opacity="0.7" />
      </svg>
    ),
  },
  {
    id: 'lights', origin: { place: 'Japan', region: 'Asia', year: 2001 }, family: 'Placement', name: 'Lights', kind: 'puzzle', tagline: 'Light every cell; no lamp sees another.',
    color: 'var(--lights)', tint: 'var(--lights-tint)', inkColor: 'var(--lights-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="15" width="34" height="10" rx="3" fill="var(--lights)" opacity="0.25" />
        <rect x="15" y="3" width="10" height="34" rx="3" fill="var(--lights)" opacity="0.25" />
        <circle cx="20" cy="20" r="6.5" fill="var(--lights)" />
      </svg>
    ),
  },
  {
    id: 'shade', origin: { place: 'Japan', region: 'Asia', year: 1990 }, family: 'Shading', name: 'Shade', kind: 'puzzle', tagline: 'Black out repeats; keep the whites joined.',
    color: 'var(--hush)', tint: 'var(--hush-tint)', inkColor: 'var(--hush-ink-text)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="15" height="15" rx="4" fill="var(--hush)" />
        <rect x="22" y="3" width="15" height="15" rx="4" fill="var(--hush)" opacity="0.22" />
        <rect x="3" y="22" width="15" height="15" rx="4" fill="var(--hush)" opacity="0.22" />
        <rect x="22" y="22" width="15" height="15" rx="4" fill="var(--hush)" />
      </svg>
    ),
  },
  {
    id: 'mines', origin: { place: 'United States', region: 'Americas', year: 1990 }, family: 'Deduction', name: 'Mines', kind: 'puzzle', tagline: 'Clear the field. No guessing, ever.',
    color: 'var(--mines)', tint: 'var(--mines-tint)', inkColor: 'var(--mines-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="15" height="15" rx="4" fill="var(--mines)" opacity="0.3" />
        <rect x="22" y="3" width="15" height="15" rx="4" fill="var(--mines)" />
        <rect x="3" y="22" width="15" height="15" rx="4" fill="var(--mines)" />
        <rect x="22" y="22" width="15" height="15" rx="4" fill="var(--mines)" opacity="0.3" />
        <path d="M10.5 6.5v8M11 6.5l4.5 2-4.5 2" stroke="var(--mines)" strokeWidth="1.6" fill="var(--mines)" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'stars', origin: { place: 'Netherlands', region: 'Europe', year: 2003 }, family: 'Placement', name: 'Stars', kind: 'puzzle', tagline: 'A star in every row, column and region.',
    color: 'var(--stars)', tint: 'var(--stars-tint)', inkColor: 'var(--stars-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="7" fill="none" stroke="var(--stars)" strokeWidth="2.4" />
        <path d="M3 20h17V3" fill="none" stroke="var(--stars)" strokeWidth="2.4" />
        <path d="M11.5 6.6l1.6 3.4 3.7.4-2.8 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.8-2.5 3.7-.4z" fill="var(--stars)" />
        <path d="M28.5 23.6l1.6 3.4 3.7.4-2.8 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.8-2.5 3.7-.4z" fill="var(--stars)" />
      </svg>
    ),
  },
  {
    id: 'bridges', origin: { place: 'Japan', region: 'Asia', year: 1990 }, family: 'Loops and lines', name: 'Bridges', kind: 'puzzle', tagline: 'Link every island with the right bridges.',
    color: 'var(--bridges)', tint: 'var(--bridges-tint)', inkColor: 'var(--bridges-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M10 13 H30 M10 17 H30" stroke="var(--hashi)" strokeWidth="2" />
        <path d="M10 15 V32" stroke="var(--hashi)" strokeWidth="2" />
        <circle cx="10" cy="15" r="7" fill="var(--hashi)" />
        <circle cx="30" cy="15" r="7" fill="var(--card)" stroke="var(--hashi)" strokeWidth="2" />
        <circle cx="10" cy="32" r="6" fill="var(--card)" stroke="var(--hashi)" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'loop', origin: { place: 'Japan', region: 'Asia', year: 1989 }, family: 'Loops and lines', name: 'Loop', kind: 'puzzle', tagline: 'Draw one loop that fits every number.',
    color: 'var(--loop)', tint: 'var(--loop-tint)', inkColor: 'var(--loop-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <g fill="var(--faint)">
          <circle cx="6" cy="6" r="1.6" /><circle cx="20" cy="6" r="1.6" /><circle cx="34" cy="6" r="1.6" />
          <circle cx="6" cy="20" r="1.6" /><circle cx="20" cy="20" r="1.6" /><circle cx="34" cy="20" r="1.6" />
          <circle cx="6" cy="34" r="1.6" /><circle cx="20" cy="34" r="1.6" /><circle cx="34" cy="34" r="1.6" />
        </g>
        <path d="M6 6 H20 V20 H34 V34 H6 Z" fill="none" stroke="var(--loop)" strokeWidth="3" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'morris', origin: { place: 'Roman Empire', region: 'Europe', year: 100 }, family: 'Morris', name: "Nine Men's Morris", kind: 'game', tagline: 'Form mills, take stones. Roman era.',
    color: 'var(--morris)', tint: 'var(--morris-tint)', inkColor: 'var(--morris-ink)', ready: true,
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <g fill="none" stroke="var(--muted)" strokeWidth="1.6">
          <rect x="2" y="2" width="28" height="28" /><rect x="8" y="8" width="16" height="16" /><rect x="13" y="13" width="6" height="6" />
          <path d="M16 2v11M16 19v11M2 16h11M19 16h11" />
        </g>
        <circle cx="2" cy="2" r="3" fill="var(--ink)" /><circle cx="16" cy="2" r="3" fill="var(--ink)" /><circle cx="30" cy="2" r="3" fill="var(--ink)" />
        <circle cx="8" cy="24" r="3" fill="var(--card)" stroke="var(--muted)" />
      </svg>
    ),
  },
  {
    id: 'oware', origin: { place: 'Ghana', region: 'Africa', year: 1600 }, family: 'Mancala', name: 'Oware', kind: 'game', tagline: 'Sow seeds, capture twos and threes.',
    color: 'var(--oware)', tint: 'var(--oware-tint)', inkColor: 'var(--oware-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="1" y="8" width="38" height="24" rx="12" fill="#7a4a26" />
        <g fill="#5a3519"><circle cx="11" cy="15" r="4.5" /><circle cx="20" cy="15" r="4.5" /><circle cx="29" cy="15" r="4.5" /><circle cx="11" cy="25" r="4.5" /><circle cx="20" cy="25" r="4.5" /><circle cx="29" cy="25" r="4.5" /></g>
        <g fill="#e9e0cf"><circle cx="10" cy="14" r="1.3" /><circle cx="12.5" cy="16" r="1.3" /><circle cx="20" cy="25" r="1.3" /><circle cx="28" cy="24" r="1.3" /></g>
      </svg>
    ),
  },
  {
    id: 'draughts', origin: { place: 'England', region: 'Europe', year: 1550 }, family: 'Draughts', name: 'English draughts', kind: 'game', tagline: 'Jump, crown, and clear the board.',
    color: 'var(--draughts)', tint: 'var(--draughts-tint)', inkColor: 'var(--draughts-ink)', ready: true,
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <g fill="#e9d9c2"><rect x="0" y="0" width="8" height="8" /><rect x="16" y="0" width="8" height="8" /><rect x="8" y="8" width="8" height="8" /><rect x="24" y="8" width="8" height="8" /><rect x="0" y="16" width="8" height="8" /><rect x="16" y="16" width="8" height="8" /><rect x="8" y="24" width="8" height="8" /><rect x="24" y="24" width="8" height="8" /></g>
        <circle cx="12" cy="12" r="5.5" fill="#7e2a2a" /><circle cx="28" cy="12" r="5.5" fill="#7e2a2a" />
        <circle cx="20" cy="28" r="5.5" fill="#f7efe2" stroke="#7e2a2a" strokeWidth="1.2" />
      </svg>
    ),
  },
  {
    id: 'four-in-a-row', origin: { place: 'United States', region: 'Americas', year: 1974 }, family: 'Lines', name: 'Four in a Row', kind: 'game', tagline: 'Drop discs; line up four first.',
    color: 'var(--fourrow)', tint: 'var(--fourrow-tint)', inkColor: 'var(--fourrow-ink)', ready: true,
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="1" y="3" width="30" height="26" rx="6" fill="var(--fourrow-frame)" />
        {[0, 1, 2].map((r) => [0, 1, 2].map((c) => <circle key={`${r}${c}`} cx={8 + c * 8} cy={9 + r * 7} r="2.9" fill={r === 2 && c < 2 ? 'var(--fourrow-a)' : r === 1 && c === 1 ? 'var(--fourrow-b)' : 'var(--fourrow-hole)'} />))}
      </svg>
    ),
  },
  {
    id: 'reversi', origin: { place: 'England', region: 'Europe', year: 1883 }, family: 'Territory', name: 'Reversi', kind: 'game', tagline: 'Outflank and flip; the most discs wins.',
    color: 'var(--reversi)', tint: 'var(--reversi-tint)', inkColor: 'var(--reversi-ink)', ready: true,
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="1" y="1" width="30" height="30" rx="6" fill="var(--reversi-felt)" />
        <circle cx="11" cy="11" r="5" fill="var(--reversi-light)" /><circle cx="21" cy="11" r="5" fill="var(--reversi-dark)" />
        <circle cx="11" cy="21" r="5" fill="var(--reversi-dark)" /><circle cx="21" cy="21" r="5" fill="var(--reversi-light)" />
      </svg>
    ),
  },
  {
    id: 'mancala', origin: { place: 'United States', region: 'Americas', year: 1940 }, family: 'Mancala', name: "Mancala", kind: 'game', tagline: "Sow to your store; chain extra turns.",
    color: 'var(--mancala)', tint: 'var(--mancala-tint)', inkColor: 'var(--mancala-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="1" y="9" width="38" height="22" rx="11" fill="#c99a62" /><rect x="4" y="12" width="5" height="16" rx="2.5" fill="#9c6a35" /><rect x="31" y="12" width="5" height="16" rx="2.5" fill="#9c6a35" /><g fill="#9c6a35"><circle cx="15" cy="15.5" r="3.6" /><circle cx="25" cy="15.5" r="3.6" /><circle cx="15" cy="24.5" r="3.6" /><circle cx="25" cy="24.5" r="3.6" /></g><circle cx="14.5" cy="15" r="1.4" fill="#3aa6a0" /><circle cx="25.5" cy="24" r="1.4" fill="#e0a13a" /><circle cx="33.5" cy="18" r="1.4" fill="#d06a7a" />
      </svg>
    ),
  },
  {
    id: 'gomoku', origin: { place: 'Japan', region: 'Asia', year: 1850 }, family: 'Lines', name: "Five in a Row", kind: 'game', tagline: "Make five in a line before they do.",
    color: 'var(--gomoku)', tint: 'var(--gomoku-tint)', inkColor: 'var(--gomoku-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="8" fill="#e2b878" /><g stroke="#7a5a2c" strokeWidth="1" opacity="0.6"><path d="M8 2v36M16 2v36M24 2v36M32 2v36M2 8h36M2 16h36M2 24h36M2 32h36" /></g><g fill="#24211e"><circle cx="8" cy="32" r="3.4" /><circle cx="16" cy="24" r="3.4" /><circle cx="24" cy="16" r="3.4" /><circle cx="32" cy="8" r="3.4" /></g><g fill="#faf6ee" stroke="#bfae94" strokeWidth="0.6"><circle cx="16" cy="16" r="3.4" /><circle cx="24" cy="24" r="3.4" /></g>
      </svg>
    ),
  },
  {
    id: 'hex', origin: { place: 'Denmark', region: 'Europe', year: 1942 }, family: 'Connection', name: "Hex", kind: 'game', tagline: "Join your two sides before they join theirs.",
    color: 'var(--hex)', tint: 'var(--hex-tint)', inkColor: 'var(--hex-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <g stroke="var(--card)" strokeWidth="1.4"><path d="M13 4l6 3.5v7L13 18l-6-3.5v-7z" fill="#d6533f" /><path d="M25 4l6 3.5v7L25 18l-6-3.5v-7z" fill="#3d6fb6" opacity="0.35" /><path d="M19 15l6 3.5v7L19 29l-6-3.5v-7z" fill="#d6533f" /><path d="M31 15l6 3.5v7L31 29l-6-3.5v-7z" fill="#3d6fb6" /><path d="M25 26l6 3.5v7L25 40l-6-3.5v-7z" fill="#d6533f" /><path d="M7 15l6 3.5v7L7 29l-6-3.5v-7z" fill="#3d6fb6" opacity="0.35" /></g>
      </svg>
    ),
  },
  {
    id: 'dots', origin: { place: 'France', region: 'Europe', year: 1889 }, family: 'Territory', name: "Dots and Boxes", kind: 'game', tagline: "Close a box, claim it, go again.",
    color: 'var(--dots)', tint: 'var(--dots-tint)', inkColor: 'var(--dots-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="6" y="6" width="14" height="14" rx="2" fill="#f6d3cb" /><g strokeWidth="3" strokeLinecap="round"><path d="M6 6h14M6 6v14" stroke="#df5a45" /><path d="M20 6v14M6 20h14" stroke="#2a8f8a" /><path d="M20 6h14" stroke="#df5a45" /><path d="M20 20v14" stroke="#2a8f8a" /></g><g fill="#3a3632"><circle cx="6" cy="6" r="2.2" /><circle cx="20" cy="6" r="2.2" /><circle cx="34" cy="6" r="2.2" /><circle cx="6" cy="20" r="2.2" /><circle cx="20" cy="20" r="2.2" /><circle cx="34" cy="20" r="2.2" /><circle cx="6" cy="34" r="2.2" /><circle cx="20" cy="34" r="2.2" /><circle cx="34" cy="34" r="2.2" /></g>
      </svg>
    ),
  },
  {
    id: 'numberplace', origin: { place: 'United States', region: 'Americas', year: 1979 }, family: 'Numbers', name: "Number Place", kind: 'puzzle', tagline: "Each digit once in every row, column and box.",
    color: 'var(--np)', tint: 'var(--np-tint)', inkColor: 'var(--np-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="7" fill="none" stroke="var(--np)" strokeWidth="2.2" /><path d="M14.3 3v34M25.7 3v34M3 14.3h34M3 25.7h34" stroke="var(--np)" strokeWidth="1.2" opacity="0.5" /><text x="8.7" y="10" textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="700" fill="var(--np)">5</text><text x="20" y="21" textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="700" fill="var(--np)">3</text><text x="31.3" y="32" textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="700" fill="var(--np)">9</text>
      </svg>
    ),
  },
  {
    id: 'binary', origin: { place: 'Netherlands', region: 'Europe', year: 2005 }, family: 'Placement', name: "Binary", kind: 'puzzle', tagline: "Half 0s, half 1s, never three alike.",
    color: 'var(--bin)', tint: 'var(--bin-tint)', inkColor: 'var(--bin-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="16" height="16" rx="4" fill="#f1a35c" /><rect x="21" y="3" width="16" height="16" rx="4" fill="#4d7fc4" /><rect x="3" y="21" width="16" height="16" rx="4" fill="#4d7fc4" /><rect x="21" y="21" width="16" height="16" rx="4" fill="#f1a35c" /><ellipse cx="11" cy="11" rx="3" ry="4" fill="none" stroke="#fff" strokeWidth="1.6" /><path d="M27.5 8.5l1.6-1.4v8" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'islands', origin: { place: 'Japan', region: 'Asia', year: 1991 }, family: 'Shading', name: "Islands", kind: 'puzzle', tagline: "Shade the sea around numbered islands.",
    color: 'var(--isl)', tint: 'var(--isl-tint)', inkColor: 'var(--isl-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="8" fill="#5b9cc9" /><rect x="7" y="7" width="11" height="11" rx="3" fill="#f3e3bf" /><rect x="7" y="18" width="11" height="6" rx="2" fill="#f3e3bf" /><rect x="24" y="22" width="10" height="10" rx="3" fill="#f3e3bf" /><text x="12.5" y="12.8" textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="700" fill="#2a5677">2</text><text x="29" y="27.3" textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="700" fill="#2a5677">1</text>
      </svg>
    ),
  },
  {
    id: 'konane', origin: { place: 'Hawaiʻi', region: 'Oceania', year: 1700 }, family: 'Others', name: "K\u014dnane", kind: 'game', tagline: "Every move is a jump. Run out and you lose.",
    color: 'var(--konane)', tint: 'var(--konane-tint)', inkColor: 'var(--konane-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#7a6d62" /><circle cx="13" cy="13" r="5.5" fill="#24201d" /><circle cx="27" cy="13" r="5.5" fill="#f1ebdf" /><circle cx="13" cy="27" r="5.5" fill="#f1ebdf" /><circle cx="27" cy="27" r="4" fill="#5d534b" />
      </svg>
    ),
  },
  {
    id: 'fox-and-geese', origin: { place: 'Northern Europe', region: 'Europe', year: 1450 }, family: 'Tafl', name: "Fox and Geese", kind: 'game', tagline: "One fox against thirteen geese.",
    color: 'var(--foxgeese)', tint: 'var(--foxgeese-tint)', inkColor: 'var(--foxgeese-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M14 3h12v11h11v12H26v11H14V26H3V14h11z" fill="#e7efe0" stroke="#a9b99a" strokeWidth="1" /><circle cx="20" cy="9" r="4.2" fill="#fffdf6" stroke="#c9c2b2" /><circle cx="14" cy="14.5" r="4.2" fill="#fffdf6" stroke="#c9c2b2" /><circle cx="26" cy="14.5" r="4.2" fill="#fffdf6" stroke="#c9c2b2" /><path d="M15.5 23l1-4 3 2.4zM24.5 23l-1-4-3 2.4z" fill="#9a4a1c" /><circle cx="20" cy="25.5" r="5" fill="#d9752f" />
      </svg>
    ),
  },
  {
    id: 'brandubh', origin: { place: 'Ireland', region: 'Europe', year: 950 }, family: 'Tafl', name: "Brandubh", kind: 'game', tagline: "Get the king to a corner. Irish tafl.",
    color: 'var(--brandubh)', tint: 'var(--brandubh-tint)', inkColor: 'var(--brandubh-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="8" fill="#c9a978" /><rect x="15" y="15" width="10" height="10" rx="2.5" fill="#a9875a" /><circle cx="20" cy="20" r="4.6" fill="#f4ecdc" stroke="#a08a64" /><path d="M17.4 21.2l-.2-3 1.6 1.3 1.2-2.2 1.2 2.2 1.6-1.3-.2 3z" fill="#d9a52e" /><circle cx="20" cy="8.5" r="3.6" fill="#2d3a2f" /><circle cx="20" cy="31.5" r="3.6" fill="#2d3a2f" /><circle cx="8.5" cy="20" r="3.6" fill="#2d3a2f" /><circle cx="31.5" cy="20" r="3.6" fill="#2d3a2f" />
      </svg>
    ),
  },
  {
    id: 'cages', origin: { place: 'Japan', region: 'Asia', year: 2004 }, family: 'Numbers', name: "Cages", kind: 'puzzle', tagline: "A Latin square with sums and products.",
    color: 'var(--cages)', tint: 'var(--cages-tint)', inkColor: 'var(--cages-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="8" fill="#8a5a2b" /><rect x="5" y="5" width="18" height="14" rx="5" fill="#fffdf8" /><rect x="25" y="5" width="10" height="30" rx="5" fill="#fffdf8" /><rect x="5" y="21" width="18" height="14" rx="5" fill="#fffdf8" /><text x="7.5" y="11.5" fontSize="6" fontWeight="700" fill="#b0602a">7+</text><text x="26.5" y="11.5" fontSize="6" fontWeight="700" fill="#b0602a">2÷</text><text x="7.5" y="27.5" fontSize="6" fontWeight="700" fill="#b0602a">6×</text>
      </svg>
    ),
  },
  {
    id: 'tablut', origin: { place: 'Lapland', region: 'Europe', year: 1732 }, family: 'Tafl', name: "Tablut", kind: 'game', tagline: "The king runs for the edge. S\u00e1mi tafl.",
    color: 'var(--tablut)', tint: 'var(--tablut-tint)', inkColor: 'var(--tablut-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="8" fill="#c9a978" /><rect x="16" y="16" width="8" height="8" rx="2" fill="#a9875a" /><circle cx="20" cy="20" r="3.6" fill="#f4ecdc" stroke="#a08a64" /><circle cx="20" cy="12.5" r="2.8" fill="#f4ecdc" /><circle cx="20" cy="27.5" r="2.8" fill="#f4ecdc" /><circle cx="12.5" cy="20" r="2.8" fill="#f4ecdc" /><circle cx="27.5" cy="20" r="2.8" fill="#f4ecdc" /><circle cx="14" cy="6.5" r="2.6" fill="#2d3a2f" /><circle cx="20" cy="6.5" r="2.6" fill="#2d3a2f" /><circle cx="26" cy="6.5" r="2.6" fill="#2d3a2f" /><circle cx="14" cy="33.5" r="2.6" fill="#2d3a2f" /><circle cx="20" cy="33.5" r="2.6" fill="#2d3a2f" /><circle cx="26" cy="33.5" r="2.6" fill="#2d3a2f" /><circle cx="6.5" cy="20" r="2.6" fill="#2d3a2f" /><circle cx="33.5" cy="20" r="2.6" fill="#2d3a2f" />
      </svg>
    ),
  },
  {
    id: 'twelve-morris', origin: { place: 'England', region: 'Europe', year: 1300 }, family: 'Morris', name: "Twelve Men's Morris", kind: 'game', tagline: "Morris with diagonals and twelve stones.",
    color: 'var(--twelve)', tint: 'var(--twelve-tint)', inkColor: 'var(--twelve-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="7" fill="#e9dcc0" /><g stroke="#7a6446" strokeWidth="1.6" fill="none"><rect x="7" y="7" width="26" height="26" /><rect x="14" y="14" width="12" height="12" /><path d="M7 7l7 7M33 7l-7 7M7 33l7-7M33 33l-7-7M20 7v7M20 26v7M7 20h7M26 20h7" /></g><circle cx="7" cy="7" r="3.4" fill="#2d2b29" /><circle cx="14" cy="14" r="3.4" fill="#2d2b29" /><circle cx="33" cy="33" r="3.4" fill="#fbf8f1" stroke="#cfc6b4" /><circle cx="20" cy="33" r="3.4" fill="#fbf8f1" stroke="#cfc6b4" />
      </svg>
    ),
  },
  {
    id: 'alquerque', origin: { place: 'Moorish Spain', region: 'Europe', year: 1283 }, family: 'Draughts', name: "Alquerque", kind: 'game', tagline: "The jumping game that became draughts.",
    color: 'var(--alquerque)', tint: 'var(--alquerque-tint)', inkColor: 'var(--alquerque-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="8" fill="#efe1c4" /><path d="M8 8h24v24H8zM20 8v24M8 20h24M8 8l24 24M32 8L8 32" stroke="#9a7a50" strokeWidth="1.5" fill="none" /><circle cx="8" cy="8" r="3.6" fill="#3d5a9a" /><circle cx="20" cy="8" r="3.6" fill="#3d5a9a" /><circle cx="32" cy="8" r="3.6" fill="#3d5a9a" /><circle cx="8" cy="32" r="3.6" fill="#c2503a" /><circle cx="20" cy="32" r="3.6" fill="#c2503a" /><circle cx="32" cy="32" r="3.6" fill="#c2503a" /><circle cx="32" cy="20" r="3.6" fill="#c2503a" />
      </svg>
    ),
  },
  {
    id: 'thermo', origin: { place: 'Europe', region: 'Europe', year: 2005 }, family: 'Shading', name: "Thermometers", kind: 'puzzle', tagline: "Fill from the bulb up to match the counts.",
    color: 'var(--thermo)', tint: 'var(--thermo-tint)', inkColor: 'var(--thermo-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#fbf8f2" stroke="#e3ddd0" /><path d="M10 12h20M12 22v8" stroke="#aebcc6" strokeWidth="7" strokeLinecap="round" /><circle cx="10" cy="12" r="5" fill="#aebcc6" /><circle cx="12" cy="22" r="5" fill="#aebcc6" /><path d="M10 12h12" stroke="#d9483b" strokeWidth="3.6" strokeLinecap="round" /><circle cx="10" cy="12" r="3.5" fill="#d9483b" /><circle cx="12" cy="22" r="3.5" fill="#d9483b" /><path d="M24 22v8" stroke="#aebcc6" strokeWidth="7" strokeLinecap="round" /><circle cx="24" cy="22" r="5" fill="#aebcc6" />
      </svg>
    ),
  },
  {
    id: 'regions', origin: { place: 'Japan', region: 'Asia', year: 2001 }, family: 'Numbers', name: "Regions", kind: 'puzzle', tagline: "Number each region; no digit touches its twin.",
    color: 'var(--regions)', tint: 'var(--regions-tint)', inkColor: 'var(--regions-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#d9d4c8" /><rect x="5" y="5" width="16" height="14" rx="5" fill="#e2f0ec" /><rect x="23" y="5" width="12" height="30" rx="5" fill="#f3ead9" /><rect x="5" y="21" width="16" height="14" rx="5" fill="#e6eaf5" /><text x="13" y="16" textAnchor="middle" fontSize="10" fontWeight="700" fill="#22695f">1</text><text x="29" y="24" textAnchor="middle" fontSize="10" fontWeight="700" fill="#22695f">3</text><text x="13" y="32" textAnchor="middle" fontSize="10" fontWeight="700" fill="#22695f">2</text>
      </svg>
    ),
  },
  {
    id: 'fleet', origin: { place: 'Europe', region: 'Europe', year: 1982 }, family: 'Placement', name: "Fleet", kind: 'puzzle', tagline: "Find the hidden ships from the counts.",
    color: 'var(--fleet)', tint: 'var(--fleet-tint)', inkColor: 'var(--fleet-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e4eef5" /><rect x="8" y="9" width="20" height="8" rx="4" fill="#2d5d80" /><circle cx="29" cy="29" r="4" fill="#2d5d80" /><rect x="8" y="22" width="8" height="12" rx="4" fill="#5d8fb3" /><path d="M22 26q2 -2 4 0" fill="none" stroke="#8fb3cc" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'pearls', origin: { place: 'Japan', region: 'Asia', year: 1999 }, family: 'Loops and lines', name: "Pearls", kind: 'puzzle', tagline: "One loop, straight through white, turning on black.",
    color: 'var(--pearls)', tint: 'var(--pearls-tint)', inkColor: 'var(--pearls-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f1ecf4" /><path d="M10 10H30V30H18V20H10Z" fill="none" stroke="#7b4a91" strokeWidth="2.6" strokeLinejoin="round" /><circle cx="10" cy="10" r="4.2" fill="#2b2430" /><circle cx="20" cy="10" r="4.2" fill="#fff" stroke="#9c8aa6" strokeWidth="1.3" /><circle cx="30" cy="22" r="4.2" fill="#fff" stroke="#9c8aa6" strokeWidth="1.3" />
      </svg>
    ),
  },
  {
    id: 'ur', origin: { place: 'Mesopotamia', region: 'Middle East', year: -2500 }, family: 'Race games', name: "Royal Game of Ur", kind: 'game', tagline: "The race game from the royal tombs.",
    color: 'var(--ur)', tint: 'var(--ur-tint)', inkColor: 'var(--ur-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="9" width="34" height="22" rx="6" fill="#28457e" /><rect x="6" y="12" width="8" height="8" rx="2" fill="#efe3c8" /><rect x="16" y="12" width="8" height="8" rx="2" fill="#e9d9b8" /><rect x="26" y="12" width="8" height="8" rx="2" fill="#efe3c8" /><rect x="6" y="21" width="8" height="8" rx="2" fill="#e9d9b8" /><rect x="16" y="21" width="8" height="8" rx="2" fill="#c4472f" /><rect x="26" y="21" width="8" height="8" rx="2" fill="#e9d9b8" /><circle cx="20" cy="25" r="2" fill="#f6e7c4" /><circle cx="10" cy="16" r="2.6" fill="#fbf8f1" stroke="#28457e" strokeWidth="0.8" />
      </svg>
    ),
  },
  {
    id: 'backgammon', origin: { place: 'Rome and Persia', region: 'Middle East', year: 100 }, family: 'Race games', name: "Backgammon", kind: 'game', tagline: "Race your fifteen checkers home with the dice.",
    color: 'var(--backgammon)', tint: 'var(--backgammon-tint)', inkColor: 'var(--backgammon-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="5" width="34" height="30" rx="6" fill="#2f5d4a" /><path d="M6 8l3 11 3-11zM14 8l3 11 3-11zM22 8l3 11 3-11zM30 8l2.5 9 1.5-9z" fill="#e9dcc0" /><path d="M6 32l3-11 3 11zM14 32l3-11 3 11zM22 32l3-11 3 11z" fill="#b8553a" /><circle cx="9" cy="28" r="3.4" fill="#f7f2e7" stroke="#9c917c" strokeWidth="0.8" /><circle cx="25" cy="12" r="3.4" fill="#2b2622" stroke="#000" strokeWidth="0.8" />
      </svg>
    ),
  },
  {
    id: 'mu-torere', origin: { place: 'Aotearoa New Zealand', region: 'Oceania', year: 1800 }, family: 'Others', name: "M\u016b T\u014drere", kind: 'game', tagline: "Four pieces each on an eight-pointed star.",
    color: 'var(--mutorere)', tint: 'var(--mutorere-tint)', inkColor: 'var(--mutorere-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#efe2cf" /><path d="M20 5L22 18L35 20L22 22L20 35L18 22L5 20L18 18ZM9.4 9.4L21 19L30.6 9.4L21 21L30.6 30.6L19 21L9.4 30.6L19 19Z" fill="#d9c3a3" stroke="#8a5a3c" strokeWidth="0.9" strokeLinejoin="round" /><circle cx="20" cy="6" r="3.3" fill="#b5362a" /><circle cx="30" cy="10" r="3.3" fill="#b5362a" /><circle cx="20" cy="34" r="3.3" fill="#24201d" /><circle cx="10" cy="30" r="3.3" fill="#24201d" />
      </svg>
    ),
  },
  {
    id: 'nine-holes', origin: { place: 'England', region: 'Europe', year: 1200 }, family: 'Morris', name: "Nine Holes", kind: 'game', tagline: "Three stones each, three in a row wins.",
    color: 'var(--nineholes)', tint: 'var(--nineholes-tint)', inkColor: 'var(--nineholes-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#d8c7a8" /><path d="M10 10h20M10 20h20M10 30h20M10 10v20M20 10v20M30 10v20" stroke="#8c7656" strokeWidth="1.8" strokeLinecap="round" /><circle cx="10" cy="10" r="4" fill="#f6f0e4" stroke="#a69476" strokeWidth="0.8" /><circle cx="20" cy="20" r="4" fill="#f6f0e4" stroke="#a69476" strokeWidth="0.8" /><circle cx="30" cy="10" r="4" fill="#3a332c" /><circle cx="10" cy="30" r="4" fill="#3a332c" />
      </svg>
    ),
  },
  {
    id: 'senet', origin: { place: 'Egypt', region: 'Africa', year: -3000 }, family: 'Race games', name: "Senet", kind: 'game', tagline: "The game of the pharaohs.",
    color: 'var(--senet)', tint: 'var(--senet-tint)', inkColor: 'var(--senet-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="10" width="34" height="20" rx="4" fill="#3d6f8e" /><rect x="5" y="12" width="6" height="5" rx="1" fill="#f0dfb8" /><rect x="12" y="12" width="6" height="5" rx="1" fill="#e6cf9e" /><rect x="19" y="12" width="6" height="5" rx="1" fill="#f0dfb8" /><rect x="26" y="12" width="9" height="5" rx="1" fill="#e6cf9e" /><rect x="5" y="18" width="30" height="4" rx="1" fill="#f0dfb8" /><rect x="5" y="23" width="30" height="5" rx="1" fill="#e6cf9e" /><path d="M8 16.5l1.5-4 1.5 4z" fill="#c9a24a" /><path d="M27 13h4l-1 2 1 2h-4l1-2z" fill="#2a3a52" />
      </svg>
    ),
  },
  {
    id: 'blocks', origin: { place: 'Japan', region: 'Asia', year: 1980 }, family: 'Regions', name: "Number Blocks", kind: 'puzzle', tagline: "Every block as big as its number.",
    color: 'var(--blocks)', tint: 'var(--blocks-tint)', inkColor: 'var(--blocks-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#ddd5c8" /><rect x="5" y="5" width="20" height="9" rx="4" fill="#f6e3c4" /><rect x="5" y="5" width="9" height="20" rx="4" fill="#f6e3c4" /><rect x="27" y="5" width="8" height="9" rx="4" fill="#e4eedb" /><rect x="16" y="16" width="19" height="19" rx="5" fill="#f3dcd6" /><rect x="5" y="27" width="9" height="8" rx="4" fill="#e4eedb" /><text x="10" y="12.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="#8a4d14">3</text><text x="31" y="12.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="#8a4d14">1</text><text x="25.5" y="28.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="#8a4d14">4</text>
      </svg>
    ),
  },
  {
    id: 'fanorona', origin: { place: 'Madagascar', region: 'Africa', year: 1680 }, family: 'Draughts', name: "Fanorona", kind: 'game', tagline: "Capture by approach and by withdrawal.",
    color: 'var(--fanorona)', tint: 'var(--fanorona-tint)', inkColor: 'var(--fanorona-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="9" width="36" height="22" rx="6" fill="#c98e5c" /><path d="M7 14h26M7 20h26M7 26h26M7 14v12M13.5 14v12M20 14v12M26.5 14v12M33 14v12M7 14l12 12M7 26l12-12M20 14l13 12M20 26l13-12" stroke="#6e3f22" strokeWidth="0.9" strokeLinecap="round" /><circle cx="7" cy="14" r="2.6" fill="#2a211c" /><circle cx="13.5" cy="14" r="2.6" fill="#2a211c" /><circle cx="26.5" cy="14" r="2.6" fill="#2a211c" /><circle cx="13.5" cy="26" r="2.6" fill="#f5ecdc" /><circle cx="26.5" cy="26" r="2.6" fill="#f5ecdc" /><circle cx="33" cy="26" r="2.6" fill="#f5ecdc" /><circle cx="7" cy="20" r="2.6" fill="#f5ecdc" /><circle cx="33" cy="20" r="2.6" fill="#2a211c" />
      </svg>
    ),
  },
  {
    id: 'hare-and-hounds', origin: { place: 'France', region: 'Europe', year: 1850 }, family: 'Others', name: "Hare and Hounds", kind: 'game', tagline: "Three hounds corner one quick hare.",
    color: 'var(--harehounds)', tint: 'var(--harehounds-tint)', inkColor: 'var(--harehounds-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="8" width="36" height="24" rx="7" fill="#cfdcb8" /><path d="M5 20L12 13H28L35 20L28 27H12ZM12 13v14M20 13v14M28 13v14M12 20h16M12 20l8-7 8 7-8 7z" fill="none" stroke="#5d6b40" strokeWidth="1" strokeLinejoin="round" /><circle cx="5" cy="20" r="3" fill="#a5643a" /><circle cx="12" cy="13" r="3" fill="#a5643a" /><circle cx="12" cy="27" r="3" fill="#a5643a" /><circle cx="28" cy="20" r="3" fill="#f4efe4" stroke="#7a6e5b" strokeWidth="0.8" />
      </svg>
    ),
  },
  {
    id: 'rects', origin: { place: 'Japan', region: 'Asia', year: 1989 }, family: 'Regions', name: "Fields", kind: 'puzzle', tagline: "Split the grid into fields of the right size.",
    color: 'var(--rects)', tint: 'var(--rects-tint)', inkColor: 'var(--rects-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#d8d3ca" /><rect x="5" y="5" width="18" height="12" rx="4" fill="#d9e8f3" /><rect x="25" y="5" width="10" height="30" rx="4" fill="#f4e0d2" /><rect x="5" y="19" width="18" height="16" rx="4" fill="#e3eedc" /><text x="14" y="14" textAnchor="middle" fontSize="8" fontWeight="700" fill="#2c5878">6</text><text x="30" y="23" textAnchor="middle" fontSize="8" fontWeight="700" fill="#2c5878">5</text><text x="14" y="30" textAnchor="middle" fontSize="8" fontWeight="700" fill="#2c5878">8</text>
      </svg>
    ),
  },
  {
    id: 'surakarta', origin: { place: 'Java, Indonesia', region: 'Asia', year: 1800 }, family: 'Others', name: "Surakarta", kind: 'game', tagline: "Capture by riding the corner loops.",
    color: 'var(--surakarta)', tint: 'var(--surakarta-tint)', inkColor: 'var(--surakarta-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="9" fill="#e6d2b0" /><path d="M13 15v15M27 15v15M10 18h20M10 27h20" stroke="#a34a2b" strokeWidth="1.6" strokeLinecap="round" /><path d="M13 15A3 3 0 1 0 10 18M27 15A3 3 0 1 1 30 18M13 30A3 3 0 1 1 10 27M27 30A3 3 0 1 0 30 27" fill="none" stroke="#a34a2b" strokeWidth="1.6" /><circle cx="13" cy="18" r="3" fill="#f4ead8" stroke="#9b8565" strokeWidth="0.8" /><circle cx="27" cy="27" r="3" fill="#2e2722" />
      </svg>
    ),
  },
  {
    id: 'yote', origin: { place: 'Senegal', region: 'Africa', year: 1800 }, family: 'Others', name: "Yot\u00e9", kind: 'game', tagline: "Place, step and jump; every capture takes two.",
    color: 'var(--yote)', tint: 'var(--yote-tint)', inkColor: 'var(--yote-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="6" width="36" height="28" rx="8" fill="#e8cf9c" /><g fill="#cfae74"><circle cx="9" cy="13" r="3.4" /><circle cx="20" cy="13" r="3.4" /><circle cx="31" cy="13" r="3.4" /><circle cx="9" cy="27" r="3.4" /><circle cx="20" cy="27" r="3.4" /><circle cx="31" cy="27" r="3.4" /></g><ellipse cx="9" cy="13" rx="3.4" ry="2.8" fill="#f0ece4" stroke="#9a9286" strokeWidth="0.7" /><ellipse cx="20" cy="27" rx="3.4" ry="2.8" fill="#f0ece4" stroke="#9a9286" strokeWidth="0.7" /><rect x="27" y="11.8" width="8" height="2.6" rx="1.3" fill="#7a4a22" transform="rotate(-35 31 13)" /><rect x="16" y="11.8" width="8" height="2.6" rx="1.3" fill="#7a4a22" transform="rotate(-35 20 13)" />
      </svg>
    ),
  },
  {
    id: 'numpath', origin: { place: 'Israel', region: 'Middle East', year: 2008 }, family: 'Loops and lines', name: "Number Path", kind: 'puzzle', tagline: "One chain of numbers, each touching the next.",
    color: 'var(--numpath)', tint: 'var(--numpath-tint)', inkColor: 'var(--numpath-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#dcd6cc" /><path d="M11 11L20 11L29 20L20 29L11 29" fill="none" stroke="#9fd0b8" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /><circle cx="11" cy="11" r="5" fill="#2e7d63" /><circle cx="29" cy="20" r="5" fill="#d8ece2" /><circle cx="11" cy="29" r="5" fill="#2e7d63" /><text x="11" y="14" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff">1</text><text x="29" y="23" textAnchor="middle" fontSize="8" fontWeight="700" fill="#1f5a46">3</text><text x="11" y="32" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff">5</text>
      </svg>
    ),
  },
  {
    id: 'hnefatafl', origin: { place: 'Scandinavia', region: 'Europe', year: 800 }, family: 'Tafl', name: "Hnefatafl", kind: 'game', tagline: "The king's table: escape to a corner. Norse tafl.",
    color: 'var(--hnefatafl)', tint: 'var(--hnefatafl-tint)', inkColor: 'var(--hnefatafl-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="8" fill="#d8bd8f" /><rect x="3.5" y="3.5" width="6" height="6" rx="1.5" fill="#b99566" /><rect x="30.5" y="3.5" width="6" height="6" rx="1.5" fill="#b99566" /><rect x="3.5" y="30.5" width="6" height="6" rx="1.5" fill="#b99566" /><rect x="30.5" y="30.5" width="6" height="6" rx="1.5" fill="#b99566" /><circle cx="20" cy="20" r="4.6" fill="#e2b23d" stroke="#9c7414" strokeWidth="0.8" /><circle cx="20" cy="13" r="2.8" fill="#f4ecdc" /><circle cx="20" cy="27" r="2.8" fill="#f4ecdc" /><circle cx="13" cy="20" r="2.8" fill="#f4ecdc" /><circle cx="27" cy="20" r="2.8" fill="#f4ecdc" /><circle cx="20" cy="5" r="2.8" fill="#2d3a2f" /><circle cx="5" cy="20" r="2.8" fill="#2d3a2f" /><circle cx="35" cy="20" r="2.8" fill="#2d3a2f" /><circle cx="20" cy="35" r="2.8" fill="#2d3a2f" />
      </svg>
    ),
  },
  {
    id: 'sight', origin: { place: 'Japan', region: 'Asia', year: 1991 }, family: 'Shading', name: "Sightlines", kind: 'puzzle', tagline: "Each number sees exactly that many white cells.",
    color: 'var(--sight)', tint: 'var(--sight-tint)', inkColor: 'var(--sight-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#dcd7cf" /><rect x="5" y="5" width="9" height="9" rx="2.5" fill="#fbf8f2" /><rect x="15.5" y="5" width="9" height="9" rx="2.5" fill="#3e3a5c" /><rect x="26" y="5" width="9" height="9" rx="2.5" fill="#fbf8f2" /><rect x="5" y="15.5" width="9" height="9" rx="2.5" fill="#fbf8f2" /><rect x="15.5" y="15.5" width="9" height="9" rx="2.5" fill="#e5e1f3" /><rect x="26" y="15.5" width="9" height="9" rx="2.5" fill="#fbf8f2" /><rect x="5" y="26" width="9" height="9" rx="2.5" fill="#3e3a5c" /><rect x="15.5" y="26" width="9" height="9" rx="2.5" fill="#fbf8f2" /><rect x="26" y="26" width="9" height="9" rx="2.5" fill="#fbf8f2" /><text x="20" y="23" textAnchor="middle" fontSize="8" fontWeight="700" fill="#4a3f8c">4</text>
      </svg>
    ),
  },
  {
    id: 'toguz', origin: { place: 'Kyrgyzstan and Kazakhstan', region: 'Asia', year: 1500 }, family: 'Mancala', name: "Toguz Korgool", kind: 'game', tagline: "Nine holes, nine stones, and a tuzdyk to claim.",
    color: 'var(--toguz)', tint: 'var(--toguz-tint)', inkColor: 'var(--toguz-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="6" width="36" height="28" rx="10" fill="#b9804c" /><g fill="#7a4a24"><rect x="5" y="9" width="5" height="9" rx="2.5" /><rect x="12" y="9" width="5" height="9" rx="2.5" /><rect x="19" y="9" width="5" height="9" rx="2.5" /><rect x="26" y="9" width="5" height="9" rx="2.5" /><rect x="5" y="22" width="5" height="9" rx="2.5" /><rect x="12" y="22" width="5" height="9" rx="2.5" /><rect x="19" y="22" width="5" height="9" rx="2.5" /><rect x="26" y="22" width="5" height="9" rx="2.5" /></g><g fill="#f2ead9"><circle cx="7.5" cy="12" r="1.3" /><circle cx="7.5" cy="15" r="1.3" /><circle cx="21.5" cy="13.5" r="1.3" /><circle cx="14.5" cy="26.5" r="1.3" /><circle cx="28.5" cy="25" r="1.3" /><circle cx="28.5" cy="28" r="1.3" /></g><path d="M35 15l1 2 2 .3-1.5 1.4.4 2.2-1.9-1-1.9 1 .4-2.2-1.5-1.4 2-.3z" fill="#f2c14e" />
      </svg>
    ),
  },
  {
    id: 'achi', origin: { place: 'Ghana', region: 'Africa', year: 1900 }, family: 'Morris', name: "Achi", kind: 'game', tagline: "Four pieces each, slide into the one gap.",
    color: 'var(--achi)', tint: 'var(--achi-tint)', inkColor: 'var(--achi-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e4b98f" /><path d="M10 10h20M10 20h20M10 30h20M10 10v20M20 10v20M30 10v20M10 10L30 30M30 10L10 30" stroke="#8a4a2a" strokeWidth="1.6" strokeLinecap="round" /><circle cx="10" cy="10" r="4" fill="#f5ece0" stroke="#a48d76" strokeWidth="0.8" /><circle cx="20" cy="20" r="4" fill="#f5ece0" stroke="#a48d76" strokeWidth="0.8" /><ellipse cx="30" cy="10" rx="3.4" ry="4" fill="#5a2a1a" /><ellipse cx="10" cy="30" rx="3.4" ry="4" fill="#5a2a1a" />
      </svg>
    ),
  },
  {
    id: 'tetro', origin: { place: 'Japan', region: 'Asia', year: 2005 }, family: 'Shading', name: "Tetrominoes", kind: 'puzzle', tagline: "One four-cell shape in every region.",
    color: 'var(--tetro)', tint: 'var(--tetro-tint)', inkColor: 'var(--tetro-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f4f1ea" /><rect x="6" y="6" width="6.5" height="6.5" rx="1.8" fill="#2f8f8a" /><rect x="6" y="13.5" width="6.5" height="6.5" rx="1.8" fill="#2f8f8a" /><rect x="6" y="21" width="6.5" height="6.5" rx="1.8" fill="#2f8f8a" /><rect x="13.5" y="21" width="6.5" height="6.5" rx="1.8" fill="#2f8f8a" /><rect x="21" y="6" width="6.5" height="6.5" rx="1.8" fill="#e0a33a" /><rect x="28.5" y="6" width="6.5" height="6.5" rx="1.8" fill="#e0a33a" /><rect x="21" y="13.5" width="6.5" height="6.5" rx="1.8" fill="#e0a33a" /><rect x="21" y="28.5" width="6.5" height="6.5" rx="1.8" fill="#d0604a" /><rect x="28.5" y="28.5" width="6.5" height="6.5" rx="1.8" fill="#d0604a" /><rect x="28.5" y="21" width="6.5" height="6.5" rx="1.8" fill="#d0604a" /><path d="M17 3v15H37M3 18h14" stroke="#3b4a48" strokeWidth="1.4" fill="none" />
      </svg>
    ),
  },
  {
    id: 'shisima', origin: { place: 'Kenya', region: 'Africa', year: 1900 }, family: 'Morris', name: "Shisima", kind: 'game', tagline: "Three water bugs each, line up through the centre.",
    color: 'var(--shisima)', tint: 'var(--shisima-tint)', inkColor: 'var(--shisima-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#cfe6e4" /><path d="M20 7L29.2 10.8L33 20L29.2 29.2L20 33L10.8 29.2L7 20L10.8 10.8ZM20 7V33M7 20H33M10.8 10.8L29.2 29.2M29.2 10.8L10.8 29.2" fill="none" stroke="#2f6f74" strokeWidth="1.4" strokeLinejoin="round" /><circle cx="20" cy="33" r="3.4" fill="#f4f1e8" stroke="#8a9a98" strokeWidth="0.8" /><circle cx="10.8" cy="29.2" r="3.4" fill="#f4f1e8" stroke="#8a9a98" strokeWidth="0.8" /><circle cx="20" cy="7" r="3.4" fill="#1f3a3d" /><circle cx="29.2" cy="10.8" r="3.4" fill="#1f3a3d" />
      </svg>
    ),
  },
  {
    id: 'rooms', origin: { place: 'Japan', region: 'Asia', year: 1992 }, family: 'Shading', name: "Rooms", kind: 'puzzle', tagline: "Shade by room; no white line through three rooms.",
    color: 'var(--rooms)', tint: 'var(--rooms-tint)', inkColor: 'var(--rooms-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f7f2ea" stroke="#5b4636" strokeWidth="2" /><path d="M18 3v17M3 20h34M26 20v17" stroke="#5b4636" strokeWidth="2" /><rect x="8" y="8" width="7" height="7" rx="2" fill="#5b4636" /><rect x="28" y="11" width="7" height="7" rx="2" fill="#5b4636" /><rect x="15" y="28" width="7" height="7" rx="2" fill="#5b4636" /><text x="22" y="9.5" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#b0532e">1</text>
      </svg>
    ),
  },
  {
    id: 'tanks', origin: { place: 'Online', region: 'Europe', year: 2010 }, family: 'Shading', name: "Water Tanks", kind: 'puzzle', tagline: "Fill the tanks; water always settles flat.",
    color: 'var(--tanks)', tint: 'var(--tanks-tint)', inkColor: 'var(--tanks-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f3f7f9" /><rect x="3" y="21" width="16" height="16" fill="#4a9fd0" /><rect x="19" y="12" width="18" height="25" fill="#4a9fd0" /><rect x="3" y="3" width="34" height="34" rx="9" fill="none" stroke="#2d4a5a" strokeWidth="2" /><path d="M19 3v34M3 14h16" stroke="#2d4a5a" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'dara', origin: { place: 'Nigeria', region: 'Africa', year: 1800 }, family: 'Morris', name: "Dara", kind: 'game', tagline: "Drop twelve, then line up exactly three to capture.",
    color: 'var(--dara)', tint: 'var(--dara-tint)', inkColor: 'var(--dara-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e2c9a0" /><g fill="#c9ab7c"><circle cx="11" cy="11" r="4.2" /><circle cx="20" cy="11" r="4.2" /><circle cx="29" cy="11" r="4.2" /><circle cx="11" cy="20" r="4.2" /><circle cx="20" cy="20" r="4.2" /><circle cx="29" cy="20" r="4.2" /><circle cx="11" cy="29" r="4.2" /><circle cx="20" cy="29" r="4.2" /><circle cx="29" cy="29" r="4.2" /></g><ellipse cx="11" cy="11" rx="3" ry="3.8" fill="#f7eedf" stroke="#a08060" strokeWidth="0.7" /><ellipse cx="11" cy="20" rx="3" ry="3.8" fill="#f7eedf" stroke="#a08060" strokeWidth="0.7" /><ellipse cx="11" cy="29" rx="3" ry="3.8" fill="#f7eedf" stroke="#a08060" strokeWidth="0.7" /><circle cx="29" cy="11" r="3.6" fill="#3a3430" /><circle cx="20" cy="29" r="3.6" fill="#3a3430" />
      </svg>
    ),
  },
  {
    id: 'slant', origin: { place: 'Japan', region: 'Asia', year: 1990 }, family: 'Loops and lines', name: "Slant", kind: 'puzzle', tagline: "A diagonal in every cell, and never a loop.",
    color: 'var(--slant)', tint: 'var(--slant-tint)', inkColor: 'var(--slant-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f6f1ea" /><path d="M20 3v34M3 20h34" stroke="#ddd2c2" strokeWidth="1.4" /><path d="M7 7l10 10M33 7L23 17M7 33l10-10M23 23l10 10" stroke="#7a3e6a" strokeWidth="3" strokeLinecap="round" /><circle cx="20" cy="20" r="5.5" fill="#f6f1ea" stroke="#9b7b90" strokeWidth="1.3" /><text x="20" y="20.6" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#5c2a4f">0</text>
      </svg>
    ),
  },
  {
    id: 'seega', origin: { place: 'Egypt', region: 'Africa', year: 1800 }, family: 'Others', name: "Seega", kind: 'game', tagline: "Fill the board two at a time, then trap pieces between two of yours.",
    color: 'var(--seega)', tint: 'var(--seega-tint)', inkColor: 'var(--seega-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e6d3ac" /><path d="M10 3v34M17 3v34M24 3v34M31 3v34M3 10h34M3 17h34M3 24h34M3 31h34" stroke="#b89a68" strokeWidth="1" /><circle cx="13.5" cy="20.5" r="3" fill="#f6efe2" stroke="#a88f6a" strokeWidth=".8" /><circle cx="20.5" cy="20.5" r="3" fill="#3b3a38" /><circle cx="27.5" cy="20.5" r="3" fill="#f6efe2" stroke="#a88f6a" strokeWidth=".8" /><circle cx="20.5" cy="13.5" r="3" fill="#3b3a38" /><circle cx="13.5" cy="27.5" r="3" fill="#3b3a38" />
      </svg>
    ),
  },
  {
    id: 'weights', origin: { place: 'Japan', region: 'Asia', year: 2000 }, family: 'Shading', name: "Weights", kind: 'puzzle', tagline: "Shade cells so every row and column adds up.",
    color: 'var(--weights)', tint: 'var(--weights-tint)', inkColor: 'var(--weights-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f4f2ea" /><rect x="8" y="8" width="7" height="7" rx="2" fill="#3d6b4f" /><rect x="17" y="8" width="7" height="7" rx="2" fill="#dfe6da" /><rect x="8" y="17" width="7" height="7" rx="2" fill="#dfe6da" /><rect x="17" y="17" width="7" height="7" rx="2" fill="#3d6b4f" /><rect x="8" y="26" width="7" height="7" rx="2" fill="#3d6b4f" /><rect x="17" y="26" width="7" height="7" rx="2" fill="#dfe6da" /><text x="31" y="12" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#2b5a3d">1</text><text x="31" y="21" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#2b5a3d">2</text><text x="31" y="30" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#2b5a3d">1</text>
      </svg>
    ),
  },
  {
    id: 'dominoes', origin: { place: 'Europe', region: 'Europe', year: 1990 }, family: 'Regions', name: "Dominoes", kind: 'puzzle', tagline: "Find where every domino of a full set lies.",
    color: 'var(--dominoes)', tint: 'var(--dominoes-tint)', inkColor: 'var(--dominoes-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e7ebf3" /><rect x="7" y="8" width="26" height="11" rx="3.5" fill="#fbf8f0" stroke="#2f3d55" strokeWidth="1.6" /><line x1="20" y1="10" x2="20" y2="17" stroke="#2f3d55" strokeWidth="1" /><circle cx="13.5" cy="13.5" r="1.6" fill="#2f3d55" /><circle cx="24" cy="11.5" r="1.4" fill="#2f3d55" /><circle cx="29" cy="15.5" r="1.4" fill="#2f3d55" /><rect x="7" y="22" width="11" height="11" rx="3" fill="#d5dcea" /><rect x="21" y="22" width="12" height="11" rx="3" fill="#d5dcea" /><text x="12.5" y="28" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#22314d">5</text><text x="27" y="28" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#22314d">2</text>
      </svg>
    ),
  },
  {
    id: 'dotpairs', origin: { place: 'Poland', region: 'Europe', year: 2005 }, family: 'Numbers', name: "Dot Pairs", kind: 'puzzle', tagline: "White dots join neighbours, black dots join doubles.",
    color: 'var(--dotpairs)', tint: 'var(--dotpairs-tint)', inkColor: 'var(--dotpairs-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e4efef" /><rect x="7" y="8" width="11" height="11" rx="3" fill="#ffffff" /><rect x="22" y="8" width="11" height="11" rx="3" fill="#ffffff" /><rect x="7" y="22" width="11" height="11" rx="3" fill="#ffffff" /><rect x="22" y="22" width="11" height="11" rx="3" fill="#ffffff" /><text x="12.5" y="14" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#1f555c">3</text><text x="27.5" y="14" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#1f555c">6</text><text x="12.5" y="28" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#1f555c">4</text><text x="27.5" y="28" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#1f555c">5</text><circle cx="20" cy="13.5" r="2.6" fill="#26282c" /><circle cx="20" cy="27.5" r="2.6" fill="#ffffff" stroke="#26282c" strokeWidth="1.2" /><circle cx="27.5" cy="20.5" r="2.6" fill="#ffffff" stroke="#26282c" strokeWidth="1.2" />
      </svg>
    ),
  },
  {
    id: 'letters', origin: { place: 'Japan', region: 'Asia', year: 1995 }, family: 'Placement', name: "Letters", kind: 'puzzle', tagline: "Each letter once per line; the edge says which comes first.",
    color: 'var(--letters)', tint: 'var(--letters-tint)', inkColor: 'var(--letters-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#ece8f5" /><text x="14" y="8.5" textAnchor="middle" dominantBaseline="central" fontSize="6.5" fontWeight="700" fill="#4a3a80">B</text><text x="27" y="8.5" textAnchor="middle" dominantBaseline="central" fontSize="6.5" fontWeight="700" fill="#4a3a80">A</text><rect x="8" y="13" width="11" height="10" rx="3" fill="#ffffff" /><rect x="21" y="13" width="11" height="10" rx="3" fill="#ffffff" /><rect x="8" y="25" width="11" height="10" rx="3" fill="#ffffff" /><rect x="21" y="25" width="11" height="10" rx="3" fill="#ffffff" /><text x="13.5" y="18.5" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#2a2540">B</text><text x="26.5" y="18.5" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#2a2540">A</text><text x="13.5" y="30.5" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#2a2540">A</text><path d="M24.5 28l4 4m0-4l-4 4" stroke="#9a93b0" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'magnets', origin: { place: 'Europe', region: 'Europe', year: 1995 }, family: 'Placement', name: "Magnets", kind: 'puzzle', tagline: "Place magnets to match the counts; like poles never touch.",
    color: 'var(--magnets)', tint: 'var(--magnets-tint)', inkColor: 'var(--magnets-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f1ece6" /><rect x="7" y="7" width="26" height="12" rx="3.5" fill="#e4ddd3" stroke="#5a5048" strokeWidth="1.2" /><rect x="9" y="9" width="10" height="8" rx="2" fill="#d4553f" /><rect x="21" y="9" width="10" height="8" rx="2" fill="#3f6aa8" /><path d="M11.5 13h5M14 10.5v5M23.5 13h5" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" /><rect x="7" y="21" width="26" height="12" rx="3.5" fill="#e4ddd3" stroke="#5a5048" strokeWidth="1.2" /><rect x="9" y="23" width="10" height="8" rx="2" fill="#3f6aa8" /><rect x="21" y="23" width="10" height="8" rx="2" fill="#d4553f" /><path d="M11.5 27h5M23.5 27h5M26 24.5v5" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'yinyang', origin: { place: 'Japan', region: 'Asia', year: 2005 }, family: 'Shading', name: "Yin and Yang", kind: 'puzzle', tagline: "Black and white, each in one piece. No 2\u00d72 of one colour.",
    color: 'var(--yinyang)', tint: 'var(--yinyang-tint)', inkColor: 'var(--yinyang-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#ebe7df" /><circle cx="13" cy="13" r="5" fill="#2b2a28" /><circle cx="27" cy="13" r="4.4" fill="#ffffff" stroke="#8a8378" strokeWidth="1.2" /><circle cx="13" cy="27" r="5" fill="#2b2a28" /><circle cx="27" cy="27" r="5" fill="#2b2a28" />
      </svg>
    ),
  },
  {
    id: 'between', origin: { place: 'Europe', region: 'Europe', year: 2015 }, family: 'Numbers', name: "Between", kind: 'puzzle', tagline: "Sum the digits between the 1 and the biggest.",
    color: 'var(--between)', tint: 'var(--between-tint)', inkColor: 'var(--between-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f3ece0" /><rect x="13" y="14" width="14" height="12" rx="3" fill="#f1dcb9" /><rect x="6" y="15" width="7" height="10" rx="2" fill="#ffffff" /><rect x="27" y="15" width="7" height="10" rx="2" fill="#ffffff" /><text x="9.5" y="20.5" textAnchor="middle" dominantBaseline="central" fontSize="6.5" fontWeight="700" fill="#a35d12">1</text><text x="30.5" y="20.5" textAnchor="middle" dominantBaseline="central" fontSize="6.5" fontWeight="700" fill="#a35d12">5</text><text x="16.5" y="20.5" textAnchor="middle" dominantBaseline="central" fontSize="6.5" fontWeight="600" fill="#3a2a1a">3</text><text x="23.5" y="20.5" textAnchor="middle" dominantBaseline="central" fontSize="6.5" fontWeight="600" fill="#3a2a1a">2</text><text x="20" y="9.5" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#7a4510">5</text>
      </svg>
    ),
  },
  {
    id: 'ripples', origin: { place: 'Japan', region: 'Asia', year: 1998 }, family: 'Numbers', name: "Ripples", kind: 'puzzle', tagline: "Equal digits keep that many cells apart.",
    color: 'var(--ripples)', tint: 'var(--ripples-tint)', inkColor: 'var(--ripples-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e6eef6" /><circle cx="12" cy="20" r="13" fill="none" stroke="#2f78b0" strokeOpacity=".18" strokeWidth="2" /><circle cx="12" cy="20" r="8.5" fill="none" stroke="#2f78b0" strokeOpacity=".3" strokeWidth="2" /><rect x="6" y="14" width="12" height="12" rx="3" fill="#ffffff" /><text x="12" y="20.5" textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="700" fill="#2f78b0">2</text><rect x="25" y="14" width="10" height="12" rx="3" fill="#ffffff" /><text x="30" y="20.5" textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="700" fill="#2f78b0">2</text>
      </svg>
    ),
  },
  {
    id: 'arrows', origin: { place: 'Europe', region: 'Europe', year: 2005 }, family: 'Placement', name: "Arrows", kind: 'puzzle', tagline: "Aim the edge arrows so every number counts its hits.",
    color: 'var(--arrows)', tint: 'var(--arrows-tint)', inkColor: 'var(--arrows-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#ecebf2" /><rect x="14" y="14" width="8" height="8" rx="2" fill="#ffffff" /><rect x="24" y="14" width="8" height="8" rx="2" fill="#ffffff" /><rect x="14" y="24" width="8" height="8" rx="2" fill="#ffffff" /><rect x="24" y="24" width="8" height="8" rx="2" fill="#ffffff" /><text x="18" y="18.5" textAnchor="middle" dominantBaseline="central" fontSize="6" fontWeight="700" fill="#3b3a78">2</text><text x="28" y="28.5" textAnchor="middle" dominantBaseline="central" fontSize="6" fontWeight="700" fill="#3b3a78">1</text><path d="M7 7l5 5M12 8.5V12H8.5" stroke="#5552b8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" /><path d="M18 6v5M15.8 9l2.2 2.2L20.2 9" stroke="#5552b8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    ),
  },
  {
    id: 'signpost', origin: { place: 'Europe', region: 'Europe', year: 2005 }, family: 'Loops and lines', name: "Signpost", kind: 'puzzle', tagline: "Follow the arrows to link every cell in order.",
    color: 'var(--signpost)', tint: 'var(--signpost-tint)', inkColor: 'var(--signpost-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e7f0ea" /><rect x="7" y="7" width="12" height="12" rx="3" fill="#ffffff" /><rect x="21" y="7" width="12" height="12" rx="3" fill="#ffffff" /><rect x="7" y="21" width="12" height="12" rx="3" fill="#ffffff" /><rect x="21" y="21" width="12" height="12" rx="3" fill="#ffffff" /><path d="M13 13H27V27H13" stroke="#2f8a5a" strokeOpacity=".45" strokeWidth="2.5" fill="none" strokeLinecap="round" /><text x="13" y="14" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#1f2a24">1</text><text x="27" y="14" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="600" fill="#22603f">2</text><text x="27" y="28" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="600" fill="#22603f">3</text><text x="13" y="28" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#1f2a24">4</text>
      </svg>
    ),
  },
  {
    id: 'towersums', origin: { place: 'Europe', region: 'Europe', year: 2005 }, family: 'Numbers', name: "Tower Sums", kind: 'puzzle', tagline: "Add up the towers you can see from each side.",
    color: 'var(--towersums)', tint: 'var(--towersums-tint)', inkColor: 'var(--towersums-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f6e9e4" /><rect x="8" y="22" width="5" height="10" rx="1.5" fill="#b5523b" /><rect x="14.5" y="27" width="5" height="5" rx="1.5" fill="#ecc9bd" /><rect x="21" y="16" width="5" height="16" rx="1.5" fill="#b5523b" /><rect x="27.5" y="11" width="5" height="21" rx="1.5" fill="#b5523b" /><text x="12" y="11" textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="700" fill="#7c3324">10</text>
      </svg>
    ),
  },
  {
    id: 'galaxies', origin: { place: 'Japan', region: 'Asia', year: 2000 }, family: 'Regions', name: "Galaxies", kind: 'puzzle', tagline: "Split the grid into shapes that turn around their dots.",
    color: 'var(--galaxies)', tint: 'var(--galaxies-tint)', inkColor: 'var(--galaxies-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#efe8f6" /><path d="M8 8H20V14H14V20H8Z" fill="#e2d4f3" /><path d="M20 8H32V20H26V14H20Z" fill="#d9ecdf" /><path d="M8 20H14V26H20V32H8Z" fill="#fbe0cf" /><path d="M14 14H26V26H14Z" fill="#d6e4f6" /><path d="M26 20H32V32H20V26H26Z" fill="#e2d4f3" /><rect x="8" y="8" width="24" height="24" rx="2" fill="none" stroke="#3b3446" strokeWidth="1.6" /><path d="M14 14H26V26H14Z" fill="none" stroke="#3b3446" strokeWidth="1.4" /><circle cx="20" cy="20" r="2.6" fill="#fff" stroke="#3b3446" strokeWidth="1.2" /><circle cx="11" cy="11" r="2" fill="#fff" stroke="#3b3446" strokeWidth="1.1" /><circle cx="29" cy="29" r="2" fill="#fff" stroke="#3b3446" strokeWidth="1.1" />
      </svg>
    ),
  },
  {
    id: 'mosaic', origin: { place: 'Europe', region: 'Europe', year: 2000 }, family: 'Shading', name: "Mosaic", kind: 'puzzle', tagline: "Count the shaded cells around each clue to reveal a picture.",
    color: 'var(--mosaic)', tint: 'var(--mosaic-tint)', inkColor: 'var(--mosaic-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e6efee" /><rect x="7.00" y="7.00" width="5.75" height="5.75" rx="1.5" fill="#ffffff" /><rect x="13.75" y="7.00" width="5.75" height="5.75" rx="1.5" fill="#2f3e46" /><rect x="20.50" y="7.00" width="5.75" height="5.75" rx="1.5" fill="#ffffff" /><rect x="27.25" y="7.00" width="5.75" height="5.75" rx="1.5" fill="#ffffff" /><rect x="7.00" y="13.75" width="5.75" height="5.75" rx="1.5" fill="#2f3e46" /><rect x="13.75" y="13.75" width="5.75" height="5.75" rx="1.5" fill="#2f3e46" /><rect x="20.50" y="13.75" width="5.75" height="5.75" rx="1.5" fill="#2f3e46" /><rect x="27.25" y="13.75" width="5.75" height="5.75" rx="1.5" fill="#ffffff" /><rect x="7.00" y="20.50" width="5.75" height="5.75" rx="1.5" fill="#ffffff" /><rect x="13.75" y="20.50" width="5.75" height="5.75" rx="1.5" fill="#ffffff" /><rect x="20.50" y="20.50" width="5.75" height="5.75" rx="1.5" fill="#2f3e46" /><rect x="27.25" y="20.50" width="5.75" height="5.75" rx="1.5" fill="#ffffff" /><rect x="7.00" y="27.25" width="5.75" height="5.75" rx="1.5" fill="#2f3e46" /><rect x="13.75" y="27.25" width="5.75" height="5.75" rx="1.5" fill="#2f3e46" /><rect x="20.50" y="27.25" width="5.75" height="5.75" rx="1.5" fill="#ffffff" /><rect x="27.25" y="27.25" width="5.75" height="5.75" rx="1.5" fill="#2f3e46" /><text x="20" y="20.5" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#ffffff">6</text>
      </svg>
    ),
  },
  {
    id: 'links', origin: { place: 'Europe', region: 'Europe', year: 1900 }, family: 'Loops and lines', name: "Links", kind: 'puzzle', tagline: "Join matching numbers with lines that fill the grid.",
    color: 'var(--links)', tint: 'var(--links-tint)', inkColor: 'var(--links-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f6e6ee" /><polyline points="11,11 29,11 29,20" fill="none" stroke="#e0533d" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /><polyline points="11,20 11,29 29,29" fill="none" stroke="#2f7fd1" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /><circle cx="11" cy="11" r="4.2" fill="#e0533d" /><circle cx="29" cy="20" r="4.2" fill="#e0533d" /><circle cx="11" cy="20" r="4.2" fill="#2f7fd1" /><circle cx="29" cy="29" r="4.2" fill="#2f7fd1" />
      </svg>
    ),
  },
  {
    id: 'tracks', origin: { place: 'Europe', region: 'Europe', year: 2005 }, family: 'Loops and lines', name: "Tracks", kind: 'puzzle', tagline: "Lay a railway line that matches the counts on every row and column.",
    color: 'var(--tracks)', tint: 'var(--tracks-tint)', inkColor: 'var(--tracks-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#ecefe0" /><path d="M3 15H24V37" fill="none" stroke="#c9a77c" strokeWidth="9" strokeDasharray="1.6 2.4" /><path d="M3 12.6H26.4V37" fill="none" stroke="#3b4048" strokeWidth="1.6" /><path d="M3 17.4H21.6V37" fill="none" stroke="#3b4048" strokeWidth="1.6" /><text x="12" y="28" textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="700" fill="#4f5e27">3</text>
      </svg>
    ),
  },
  {
    id: 'network', origin: { place: 'Europe', region: 'Europe', year: 1995 }, family: 'Loops and lines', name: "Network", kind: 'puzzle', tagline: "Turn the pipe tiles until everything joins into one network.",
    color: 'var(--network)', tint: 'var(--network-tint)', inkColor: 'var(--network-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e5edf6" /><path d="M20 20V9M20 20H31M20 20V31M9 20H20" stroke="#2c6fb7" strokeWidth="3.4" /><circle cx="20" cy="20" r="4.4" fill="#2c6fb7" stroke="#ffffff" strokeWidth="1.5" /><rect x="6" y="17" width="6" height="6" rx="1.5" fill="#2c6fb7" /><rect x="28" y="6" width="6" height="6" rx="1.5" fill="#ffffff" stroke="#8b97a6" strokeWidth="1.4" /><path d="M31 12V17" stroke="#8b97a6" strokeWidth="3" />
      </svg>
    ),
  },
  {
    id: 'wall', origin: { place: 'Puzzle contests', region: 'Asia', year: 2006 }, family: 'Shading', name: "Wall", kind: 'puzzle', tagline: "Shade one joined wall. Each clue lists the runs of shading around it.",
    color: 'var(--wall)', tint: 'var(--wall-tint)', inkColor: 'var(--wall-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f4e9e2" /><rect x="7" y="7" width="8" height="8" rx="2" fill="#a4492e" /><rect x="16" y="7" width="8" height="8" rx="2" fill="#a4492e" /><rect x="25" y="7" width="8" height="8" rx="2" fill="#a4492e" /><rect x="16" y="16" width="8" height="8" rx="2" fill="#e6d8cc" /><text x="20" y="20.6" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#6e2a17">3 1</text><rect x="7" y="25" width="8" height="8" rx="2" fill="#a4492e" /><rect x="7" y="16" width="8" height="8" rx="2" fill="#fbf7f2" /><rect x="25" y="16" width="8" height="8" rx="2" fill="#fbf7f2" /><rect x="16" y="25" width="8" height="8" rx="2" fill="#fbf7f2" /><rect x="25" y="25" width="8" height="8" rx="2" fill="#fbf7f2" />
      </svg>
    ),
  },
  {
    id: 'detour', origin: { place: 'Japan', region: 'Asia', year: 1999 }, family: 'Loops and lines', name: "Detour", kind: 'puzzle', tagline: "Shade a few cells and run one loop through all the rest.",
    color: 'var(--detour)', tint: 'var(--detour-tint)', inkColor: 'var(--detour-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e6f0ec" /><rect x="23" y="7" width="10" height="10" rx="2.5" fill="#33413c" /><rect x="7" y="23" width="10" height="10" rx="2.5" fill="#cfe0d9" /><path d="M12 17V12H28V28H12" fill="none" stroke="#2a8a6a" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /><path d="M9.5 27.5h4.2M12 25.5l2.2 2-2.2 2" stroke="#1d5f49" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'doubles', origin: { place: 'Japan', region: 'Asia', year: 2004 }, family: 'Shading', name: "Doubles", kind: 'puzzle', tagline: "Shade two cells in every region, as dominoes that never touch.",
    color: 'var(--doubles)', tint: 'var(--doubles-tint)', inkColor: 'var(--doubles-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f1ecf6" /><rect x="7" y="7" width="26" height="26" rx="4" fill="#fbf9fd" stroke="#4b3a63" strokeWidth="2" /><path d="M20 7V20H33" fill="none" stroke="#4b3a63" strokeWidth="2" /><rect x="9" y="9" width="9" height="17" rx="2.5" fill="#6a4c93" /><rect x="22" y="22" width="9" height="9" rx="2.5" fill="#6a4c93" />
      </svg>
    ),
  },
  {
    id: 'statues', origin: { place: 'Puzzle contests', region: 'Asia', year: 2005 }, family: 'Shading', name: "Statues", kind: 'puzzle', tagline: "Place a set of stone pieces in the park, apart from each other.",
    color: 'var(--statues)', tint: 'var(--statues-tint)', inkColor: 'var(--statues-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#eef1e6" /><rect x="8" y="8" width="8" height="16" rx="2.5" fill="#7a7d70" /><rect x="8" y="16" width="14" height="8" rx="2.5" fill="#7a7d70" /><rect x="26" y="20" width="7" height="13" rx="2.5" fill="#7a7d70" /><circle cx="12" cy="12" r="2.2" fill="#f4f2ea" /><circle cx="18" cy="30" r="2.6" fill="#fbfaf5" stroke="#3f4a2c" strokeWidth="1.4" />
      </svg>
    ),
  },
  {
    id: 'go', origin: { place: 'China', region: 'Asia', year: -400 }, family: 'Territory', name: "Go", kind: 'game', tagline: "Surround more of the board than your rival.",
    color: 'var(--go)', tint: 'var(--go-tint)', inkColor: 'var(--go-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="8" fill="#deb878" /><g stroke="#6e4f22" strokeWidth="1" opacity="0.6"><path d="M8 2v36M16 2v36M24 2v36M32 2v36M2 8h36M2 16h36M2 24h36M2 32h36" /></g><g fill="#22201d"><circle cx="16" cy="16" r="3.6" /><circle cx="16" cy="24" r="3.6" /><circle cx="24" cy="32" r="3.6" /></g><g fill="#faf6ee" stroke="#bfae94" strokeWidth="0.6"><circle cx="24" cy="16" r="3.6" /><circle cx="24" cy="24" r="3.6" /></g>
      </svg>
    ),
  },
  {
    id: 'int-draughts', origin: { place: 'France and the Netherlands', region: 'Europe', year: 1720 }, family: 'Draughts', name: "International draughts", kind: 'game', tagline: "Flying kings on a 10\u00d710 board.",
    color: 'var(--intdr)', tint: 'var(--intdr-tint)', inkColor: 'var(--intdr-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="8" fill="#f1e3c8" /><g fill="#9a6a45"><rect x="9" y="2" width="7" height="7" /><rect x="23" y="2" width="7" height="7" /><rect x="2" y="9" width="7" height="7" /><rect x="16" y="9" width="7" height="7" /><rect x="30" y="9" width="8" height="7" /><rect x="9" y="16" width="7" height="7" /><rect x="23" y="16" width="7" height="7" /><rect x="2" y="23" width="7" height="7" /><rect x="16" y="23" width="7" height="7" /><rect x="30" y="23" width="8" height="7" /><rect x="9" y="30" width="7" height="8" /><rect x="23" y="30" width="7" height="8" /></g><circle cx="12.5" cy="19.5" r="3" fill="#2a2522" /><circle cx="19.5" cy="26.5" r="3" fill="#f6f1e6" stroke="#b5aa95" strokeWidth="0.8" />
      </svg>
    ),
  },
  {
    id: 'turkish', origin: { place: 'Turkey', region: 'Middle East', year: 1700 }, family: 'Draughts', name: "Turkish draughts", kind: 'game', tagline: "Straight moves on a crowded board.",
    color: 'var(--turk)', tint: 'var(--turk-tint)', inkColor: 'var(--turk-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="8" fill="#f4ead6" /><g stroke="#8a6a40" strokeWidth="0.8" opacity="0.6"><path d="M11 2v36M20 2v36M29 2v36M2 11h36M2 20h36M2 29h36" /></g><g fill="#2a2522"><circle cx="6.5" cy="6.5" r="3.2" /><circle cx="15.5" cy="6.5" r="3.2" /><circle cx="24.5" cy="15.5" r="3.2" /></g><g fill="#f6f1e6" stroke="#b5aa95" strokeWidth="0.8"><circle cx="15.5" cy="24.5" r="3.2" /><circle cx="24.5" cy="33.5" r="3.2" /><circle cx="33.5" cy="24.5" r="3.2" /></g>
      </svg>
    ),
  },
  {
    id: 'puluc', origin: { place: 'Guatemala', region: 'Americas', year: 1900 }, family: 'Race games', name: "Puluc", kind: 'game', tagline: "March, take prisoners, free your own.",
    color: 'var(--puluc)', tint: 'var(--puluc-tint)', inkColor: 'var(--puluc-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="12" width="36" height="16" rx="5" fill="#c9a46e" /><g fill="#e4cc9c"><rect x="9" y="14" width="5" height="12" rx="2" /><rect x="16" y="14" width="5" height="12" rx="2" /><rect x="23" y="14" width="5" height="12" rx="2" /></g><ellipse cx="18.5" cy="22" rx="5" ry="4" fill="#9e3324" /><ellipse cx="18.5" cy="18" rx="5" ry="4" fill="#f0c94a" stroke="#a07f1c" strokeWidth="0.8" />
      </svg>
    ),
  },
  {
    id: 'pachisi', origin: { place: 'India', region: 'Asia', year: 1550 }, family: 'Race games', name: "Pachisi", kind: 'game', tagline: "Race round the cross with cowrie shells.",
    color: 'var(--pachisi)', tint: 'var(--pachisi-tint)', inkColor: 'var(--pachisi-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="14" y="2" width="12" height="36" rx="3" fill="#b23a48" /><rect x="2" y="14" width="36" height="12" rx="3" fill="#b23a48" /><rect x="15.5" y="15.5" width="9" height="9" rx="2" fill="#e9c46a" /><g fill="#f6e7c8"><rect x="16" y="4" width="8" height="9" rx="1.5" /><rect x="16" y="27" width="8" height="9" rx="1.5" /><rect x="4" y="16" width="9" height="8" rx="1.5" /><rect x="27" y="16" width="9" height="8" rx="1.5" /></g><circle cx="20" cy="31" r="2.6" fill="#f2c230" /><circle cx="31" cy="20" r="2.6" fill="#2f8a4c" />
      </svg>
    ),
  },
  {
    id: 'bao', origin: { place: 'Tanzania', region: 'Africa', year: 1700 }, family: 'Mancala', name: "Bao", kind: 'game', tagline: "Four rows, relay sowing, captures from the ends.",
    color: 'var(--bao)', tint: 'var(--bao-tint)', inkColor: 'var(--bao-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="6" width="34" height="28" rx="6" fill="#9b6a3a" /><g fill="#5e3b1c"><circle cx="10" cy="12" r="3" /><circle cx="17" cy="12" r="3" /><circle cx="24" cy="12" r="3" /><circle cx="31" cy="12" r="3" /><circle cx="10" cy="18" r="3" /><circle cx="17" cy="18" r="3" /><circle cx="24" cy="18" r="3" /><circle cx="31" cy="18" r="3" /><circle cx="10" cy="23" r="3" /><circle cx="17" cy="23" r="3" /><circle cx="24" cy="23" r="3" /><circle cx="31" cy="23" r="3" /><circle cx="10" cy="29" r="3" /><circle cx="17" cy="29" r="3" /><circle cx="24" cy="29" r="3" /><circle cx="31" cy="29" r="3" /></g><circle cx="17" cy="18" r="1.4" fill="#ece0c6" /><circle cx="24" cy="23" r="1.4" fill="#ece0c6" />
      </svg>
    ),
  },
  {
    id: 'killer', origin: { place: 'United Kingdom', region: 'Europe', year: 2005 }, family: 'Numbers', name: "Killer Sums", kind: 'puzzle', tagline: "Number Place with sums instead of printed digits.",
    color: 'var(--killer)', tint: 'var(--killer-tint)', inkColor: 'var(--killer-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#f5ebe8" /><rect x="7" y="7" width="26" height="26" rx="4" fill="#fbf7f4" stroke="#6b5a55" strokeWidth="1.6" /><path d="M10 10H30V19H19V30H10Z" fill="none" stroke="#b2453a" strokeWidth="1.4" strokeDasharray="2.4 1.8" /><text x="11.5" y="16.5" fontSize="7" fontWeight="700" fill="#7e2a22">17</text><text x="25" y="29" fontSize="9" fontWeight="600" fill="#b2453a" textAnchor="middle">9</text>
      </svg>
    ),
  },
  {
    id: 'colournono', origin: { place: 'Netherlands', region: 'Europe', year: 1995 }, family: 'Shading', name: "Colour Nonograms", kind: 'puzzle', tagline: "Paint a picture in colour from the clues.",
    color: 'var(--colournono)', tint: 'var(--colournono-tint)', inkColor: 'var(--colournono-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e9f0f5" /><rect x="9" y="9" width="7" height="7" rx="2" fill="#d0503c" /><rect x="16.5" y="9" width="7" height="7" rx="2" fill="#d0503c" /><rect x="24" y="9" width="7" height="7" rx="2" fill="#c98a12" /><rect x="9" y="16.5" width="7" height="7" rx="2" fill="#2f74b5" /><rect x="24" y="16.5" width="7" height="7" rx="2" fill="#c98a12" /><rect x="9" y="24" width="7" height="7" rx="2" fill="#2f74b5" /><rect x="16.5" y="24" width="7" height="7" rx="2" fill="#2f74b5" /><rect x="24" y="24" width="7" height="7" rx="2" fill="#d0503c" />
      </svg>
    ),
  },
  {
    id: 'lighthouses', origin: { place: 'Puzzle contests', region: 'Europe', year: 2005 }, family: 'Placement', name: "Lighthouses", kind: 'puzzle', tagline: "Moor the boats where the lighthouses can count them.",
    color: 'var(--lighthouses)', tint: 'var(--lighthouses-tint)', inkColor: 'var(--lighthouses-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e4f0f4" /><path d="M15 33L17 16H23L25 33Z" fill="#f8f5ee" stroke="#8f8a80" strokeWidth="1" /><path d="M15.6 28H24.4L24 25H16Z" fill="#c8473b" /><circle cx="20" cy="12" r="5" fill="#f3c34a" stroke="#8f8a80" strokeWidth="1" /><path d="M26 11L35 8M26 13L35 16M14 11L5 8M14 13L5 16" stroke="#f3c34a" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'runs', origin: { place: 'Europe', region: 'Europe', year: 2008 }, family: 'Numbers', name: "Runs", kind: 'puzzle', tagline: "Every stretch of white cells holds digits that follow on.",
    color: 'var(--runs)', tint: 'var(--runs-tint)', inkColor: 'var(--runs-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#e9e2d3" /><rect x="8" y="8" width="11" height="11" rx="3" fill="#fbf8f1" /><rect x="21" y="8" width="11" height="11" rx="3" fill="#26344a" /><rect x="8" y="21" width="11" height="11" rx="3" fill="#dfe9d6" /><rect x="21" y="21" width="11" height="11" rx="3" fill="#dfe9d6" /><text x="13.5" y="14" textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="600" fill="#2f5fa7">3</text><text x="13.5" y="27" textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="700" fill="#1d2430">4</text><text x="26.5" y="27" textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="600" fill="#2f5fa7">5</text>
      </svg>
    ),
  },
  {
    id: 'mirrors', origin: { place: 'Puzzle magazines', region: 'Europe', year: 2006 }, family: 'Deduction', name: "Mirrors", kind: 'puzzle', tagline: "Ghosts show in mirrors, vampires don't. Count what the lookouts see.",
    color: 'var(--mirrors)', tint: 'var(--mirrors-tint)', inkColor: 'var(--mirrors-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="9" fill="#1d2340" /><path d="M9 31L18 22" stroke="#c7d0e6" strokeWidth="2.6" strokeLinecap="round" /><path d="M20 30V22.5a6 6 0 0112 0V30l-2-1.2-2 1.2-2-1.2-2 1.2-2-1.2z" fill="#f2eefb" /><circle cx="24" cy="23" r="1.1" fill="#2a2140" /><circle cx="28" cy="23" r="1.1" fill="#2a2140" /><circle cx="13" cy="12" r="5" fill="#f5c768" /><text x="13" y="12.4" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#3a2600">2</text>
      </svg>
    ),
  },
  {
    id: 'triangles', origin: { place: 'Japan', region: 'Asia', year: 2008 }, family: 'Shading', name: "Triangles", kind: 'puzzle', tagline: "Shade half-cells so every white space left is a rectangle.",
    color: 'var(--triangles)', tint: 'var(--triangles-tint)', inkColor: 'var(--triangles-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="5" y="5" width="30" height="30" rx="5" fill="currentColor" opacity="0.18" /><path d="M5 5h15L5 20zM35 5v15L20 5zM35 35H20l15-15zM5 35V20l15 15z" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'balloons', origin: { place: 'Japan', region: 'Asia', year: 2005 }, family: 'Placement', name: "Balloons", kind: 'puzzle', tagline: "One balloon and one weight in every region. Balloons float, weights sink.",
    color: 'var(--balloons)', tint: 'var(--balloons-tint)', inkColor: 'var(--balloons-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <ellipse cx="14" cy="14" rx="7" ry="8.5" fill="currentColor" /><path d="M14 23q-2 4 0 8" stroke="currentColor" stroke-width="1.6" fill="none" /><circle cx="27" cy="22" r="3" fill="none" stroke="currentColor" stroke-width="2" /><path d="M22.5 25h9l2 10h-13z" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'countryroad', origin: { place: 'Japan', region: 'Asia', year: 1996 }, family: 'Loops and lines', name: "Country Road", kind: 'puzzle', tagline: "One road through every field, once each. No empty cells side by side across a hedge.",
    color: 'var(--countryroad)', tint: 'var(--countryroad-tint)', inkColor: 'var(--countryroad-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="5" y="5" width="30" height="30" rx="5" fill="currentColor" opacity="0.18" /><path d="M20 5v30M5 20h15" stroke="currentColor" stroke-width="2" opacity="0.5" /><path d="M12 12h16v16H12z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" />
      </svg>
    ),
  },
  {
    id: 'golf', origin: { place: 'Japan', region: 'Asia', year: 2008 }, family: 'Loops and lines', name: "Golf", kind: 'puzzle', tagline: "Sink every ball. Each shot is one cell shorter than the last.",
    color: 'var(--golf)', tint: 'var(--golf-tint)', inkColor: 'var(--golf-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="12" cy="28" r="6" fill="currentColor" /><path d="M15 25L27 13" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="3 3" /><path d="M29 32V8l7 3-7 3" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /><ellipse cx="29" cy="33" rx="5" ry="2" fill="currentColor" opacity="0.5" />
      </svg>
    ),
  },
  {
    id: 'fourcolours', origin: { place: 'Britain', region: 'Europe', year: 1852 }, family: 'Regions', name: "Four Colours", kind: 'puzzle', tagline: "Colour the map with four colours; neighbours never match.",
    color: 'var(--fourcolours)', tint: 'var(--fourcolours-tint)', inkColor: 'var(--fourcolours-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M5 5h14v12H5z" fill="currentColor" opacity="0.9" /><path d="M21 5h14v20H21z" fill="currentColor" opacity="0.5" /><path d="M5 19h14v16H5z" fill="currentColor" opacity="0.35" /><path d="M21 27h14v8H21z" fill="currentColor" opacity="0.7" />
      </svg>
    ),
  },
  {
    id: 'stones', origin: { place: 'Japan', region: 'Asia', year: 1350 }, family: 'Loops and lines', name: 'Stones', kind: 'puzzle', tagline: 'Pick up every stone. Never turn back.',
    color: 'var(--stones)', tint: 'var(--stones-tint)', inkColor: 'var(--stones-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="9" cy="10" r="5.5" fill="currentColor" opacity="0.35" /><circle cx="9" cy="30" r="5.5" fill="currentColor" opacity="0.35" /><path d="M9 10V30H29V14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" /><circle cx="29" cy="11" r="6.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'mobile', origin: { place: 'United States', region: 'Americas', year: 1931 }, family: 'Numbers', name: 'Mobile', kind: 'puzzle', tagline: 'Hang the weights so every bar balances.',
    color: 'var(--mobile)', tint: 'var(--mobile-tint)', inkColor: 'var(--mobile-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M20 3v7M7 10h25M7 10v9M32 10v8M25 18h12M25 18v6M37 18v4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /><circle cx="7" cy="25" r="6.5" fill="currentColor" /><circle cx="25" cy="28" r="4.5" fill="currentColor" opacity="0.7" /><circle cx="36" cy="25" r="3.5" fill="currentColor" opacity="0.5" />
      </svg>
    ),
  },
  {
    id: 'packing', origin: { place: 'Britain', region: 'Europe', year: 1907 }, family: 'Placement', name: 'Packing', kind: 'puzzle', tagline: 'Turn, flip and fit every piece in the tray.',
    color: 'var(--packing)', tint: 'var(--packing-tint)', inkColor: 'var(--packing-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M5 5h20v10H15v10H5z" fill="currentColor" opacity="0.9" /><path d="M27 5h8v20H17v-8h10z" fill="currentColor" opacity="0.55" /><path d="M5 27h30v8H5z" fill="currentColor" opacity="0.35" />
      </svg>
    ),
  },
  {
    id: 'lasers', origin: { place: 'Japan', region: 'Asia', year: 2007 }, family: 'Loops and lines', name: 'Lasers', kind: 'puzzle', tagline: 'A mirror in every room, a path for every beam.',
    color: 'var(--lasers)', tint: 'var(--lasers-tint)', inkColor: 'var(--lasers-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M3 12H27V37" fill="none" stroke="currentColor" strokeWidth="2.4" strokeDasharray="4 3" /><path d="M20 5l14 14" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /><circle cx="6" cy="12" r="4.5" fill="currentColor" /><circle cx="27" cy="34" r="4.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'liars', origin: { place: 'United States', region: 'Americas', year: 1978 }, family: 'Deduction', name: 'Liars', kind: 'puzzle', tagline: 'Everyone counts the liars. The liars get it wrong.',
    color: 'var(--liars)', tint: 'var(--liars-tint)', inkColor: 'var(--liars-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="17" cy="20" r="13" fill="currentColor" opacity="0.28" /><circle cx="12.5" cy="17" r="2" fill="currentColor" /><circle cx="21.5" cy="17" r="2" fill="currentColor" /><path d="M17 22h20" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" /><path d="M13 28h8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'code', origin: { place: 'Britain', region: 'Europe', year: 1900 }, family: 'Deduction', name: 'Code', kind: 'puzzle', tagline: 'Read the scored guesses and crack the code.',
    color: 'var(--code)', tint: 'var(--code-tint)', inkColor: 'var(--code-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="4" y="5" width="32" height="13" rx="4" fill="currentColor" opacity="0.3" /><circle cx="11" cy="11.5" r="3" fill="currentColor" /><circle cx="20" cy="11.5" r="3" fill="currentColor" /><circle cx="29" cy="11.5" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" /><rect x="4" y="22" width="32" height="13" rx="4" fill="currentColor" /><path d="M10 31.5h3M18.5 31.5h3M27 31.5h3" stroke="var(--card)" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cipher', origin: { place: 'United States', region: 'Americas', year: 1864 }, family: 'Numbers', name: 'Cipher', kind: 'puzzle', tagline: 'A sum in disguise: every letter hides a digit.',
    color: 'var(--cipher)', tint: 'var(--cipher-tint)', inkColor: 'var(--cipher-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <text x="24" y="13" textAnchor="middle" dominantBaseline="central" fontSize="16" fontWeight="700" fill="currentColor">AB</text><path d="M4 13h8M8 9v8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /><path d="M5 23h30" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /><text x="24" y="32" textAnchor="middle" dominantBaseline="central" fontSize="15" fontWeight="700" fill="currentColor" opacity="0.6">73</text>
      </svg>
    ),
  },
  {
    id: 'winds', origin: { place: 'Germany', region: 'Europe', year: 1990 }, family: 'Loops and lines', name: 'Winds', kind: 'puzzle', tagline: 'Lines from every number, covering every cell.',
    color: 'var(--winds)', tint: 'var(--winds-tint)', inkColor: 'var(--winds-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M20 20H36M20 20V5M20 20H9M20 20V35" stroke="currentColor" strokeWidth="5" strokeLinecap="round" opacity="0.38" /><circle cx="20" cy="20" r="9" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'twins', origin: { place: 'Japan', region: 'Asia', year: 2018 }, family: 'Regions', name: 'Twins', kind: 'puzzle', tagline: 'Break the bar into pieces of matching halves.',
    color: 'var(--twins)', tint: 'var(--twins-tint)', inkColor: 'var(--twins-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M4 6h16v8h-8v8H4z" fill="currentColor" opacity="0.4" /><path d="M36 34H20v-8h8v-8h8z" fill="currentColor" /><path d="M23 6l-5 28" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
      </svg>
    ),
  },
  {
    id: 'numfit', origin: { place: 'United States', region: 'Americas', year: 1950 }, family: 'Numbers', name: 'Number Fit', kind: 'puzzle', tagline: 'Fit the whole list into the grid.',
    color: 'var(--numfit)', tint: 'var(--numfit-tint)', inkColor: 'var(--numfit-ink)', ready: true,
    icon: (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="4" y="4" width="32" height="32" rx="5" fill="currentColor" opacity="0.2" /><path d="M4 15h32M15 4v32" stroke="currentColor" strokeWidth="1.6" opacity="0.5" /><rect x="16" y="16" width="20" height="20" rx="3" fill="currentColor" opacity="0.75" /><text x="9.5" y="10" textAnchor="middle" dominantBaseline="central" fontSize="9" fontWeight="700" fill="currentColor">7</text><text x="25" y="10" textAnchor="middle" dominantBaseline="central" fontSize="9" fontWeight="700" fill="currentColor">3</text><text x="9.5" y="26" textAnchor="middle" dominantBaseline="central" fontSize="9" fontWeight="700" fill="currentColor">4</text>
      </svg>
    ),
  },
];

export const PUZZLE_FAMILIES = ['Placement', 'Shading', 'Deduction', 'Loops and lines', 'Numbers', 'Regions'];
export const GAME_FAMILIES = ['Mancala', 'Morris', 'Draughts', 'Lines', 'Territory', 'Connection', 'Tafl', 'Race games', 'Others'];
export const byId = (id: string) => CATALOG.find((c) => c.id === id);

/** A tagline short enough for a row: a long one is cut to its first sentence. */
export function shortTagline(t: string) {
  if (t.length <= 60) return t;
  const first = t.split(/(?<=[.;:]) /)[0];
  return first.length > 14 ? first.replace(/[;:]$/, '.') : t;
}
