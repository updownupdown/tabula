import type { PuzzleRecord } from './store';
import { GRADE_NAMES } from '../packs/types';
import { LEVEL_COLOURS } from './GameHome';

const BANDS = ['Easy', 'Medium', 'Hard', 'Expert'];

function fmt(ms: number) {
  const s = Math.round(ms / 1000);
  if (s >= 3600) return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function median(xs: number[]) {
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Personal stats for one puzzle type: per difficulty, how many are solved,
 * how many of those were clean (no hints, no failed check), and the best and
 * median solve times. Shown only once something has been solved.
 */
export function PuzzleStats({ puzzles, recs }: { puzzles: { n: number; grade: number }[]; recs: Record<number, PuzzleRecord> }) {
  const rows = BANDS.map((name, i) => {
    const ps = puzzles.filter((p) => GRADE_NAMES[p.grade] === name);
    const done = ps.map((p) => recs[p.n]).filter((r): r is PuzzleRecord => !!r?.solved);
    const times = done.map((r) => r.bestMs).filter((t): t is number => !!t);
    return { name, colour: LEVEL_COLOURS[i], total: ps.length, solved: done.length, clean: done.filter((r) => r.clean).length, best: times.length ? Math.min(...times) : null, med: times.length ? median(times) : null };
  }).filter((r) => r.total);
  if (!rows.some((r) => r.solved)) return null;
  return (
    <section className="gh-stats" aria-label="Your stats">
      <h2>Your stats</h2>
      <table>
        <thead>
          <tr><th scope="col"><span className="sr-only">Difficulty</span></th><th scope="col">Solved</th><th scope="col">Clean</th><th scope="col">Best</th><th scope="col">Median</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className={r.solved ? undefined : 'none'}>
              <th scope="row" style={{ color: r.colour }}>{r.name}</th>
              <td className="num">{r.solved}</td>
              <td className="num">{r.solved ? r.clean : '–'}</td>
              <td className="num">{r.best != null ? fmt(r.best) : '–'}</td>
              <td className="num">{r.med != null ? fmt(r.med) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">Clean means no hints and no failed check.</p>
    </section>
  );
}
