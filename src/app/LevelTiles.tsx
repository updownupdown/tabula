import type { Data } from './store';

export interface TilesProps {
  type: string;
  puzzles: { n: number; rows?: number; cols?: number }[];
  recs: Data['puzzles'][string];
  /** The puzzle the bottom button leads to. */
  next: number;
  theme: { accent: string; tint: string; ink: string };
}

/**
 * One level's puzzles by number, seven across so a level of fifty fits the
 * screen. Solved ones sit back in the pale tint (a dot marks a clean solve) and
 * the next one stands out in the full colour.
 */
export function LevelTiles({ type, puzzles, recs, next, theme }: TilesProps) {
  const vars = { ['--tile' as string]: theme.accent, ['--tile-tint' as string]: theme.tint, ['--tile-ink' as string]: theme.ink };
  return (
    <div className="gh-tiles" style={vars}>
      {puzzles.map((p) => {
        const r = recs[p.n];
        const state = r?.solved ? 'solved' : p.n === next ? 'next' : r?.board ? 'open' : undefined;
        const says = [`Puzzle ${p.n}`, p.rows && p.cols ? `${p.rows} by ${p.cols}` : '', r?.solved ? (r.clean ? 'solved clean' : 'solved') : r?.board ? 'in progress' : ''];
        return (
          <a key={p.n} href={`#/${type}/${p.n}`} className={state} aria-label={says.filter(Boolean).join(', ')}>
            {p.n}
            {r?.clean && <span className="clean-dot" aria-hidden="true" />}
          </a>
        );
      })}
    </div>
  );
}
