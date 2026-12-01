import { MASTERY } from '../puzzles/PuzzlePlayer';

type Tech = { id: string; name: string; summary: string; tier: number };

const GROUPS: { name: string; tiers: number[] }[] = [
  { name: 'Basics', tiers: [1] },
  { name: 'Intermediate', tiers: [2, 3] },
  { name: 'Advanced', tiers: [4, 5, 6] },
];

/**
 * The techniques a puzzle teaches, set apart from the rules above by a line,
 * grouped from basic to advanced, with mastery progress on the right.
 */
export function Techniques({ techniques, used, accent }: { techniques: Tech[]; used: Record<string, number>; accent: string }) {
  return (
    <section className="techs">
      <h3>Techniques</h3>
      <p className="muted">Use a technique {MASTERY} times without a hint to master it.</p>
      {GROUPS.map((g) => {
        const list = techniques.filter((t) => g.tiers.includes(t.tier));
        if (!list.length) return null;
        return (
          <div key={g.name} className="tech-group">
            <div className="tech-kicker">{g.name}</div>
            <ul>
              {list.map((t) => {
                const k = Math.min(used[t.id] ?? 0, MASTERY);
                const done = k >= MASTERY;
                return (
                  <li key={t.id}>
                    <div className="tech-head">
                      <span className="tech-name">{t.name}</span>
                      <span className={`tech-count num${done ? ' done' : ''}`} style={done ? { color: accent } : undefined} aria-label={done ? 'Mastered' : `Used ${k} of ${MASTERY} times`}>
                        {done ? 'Mastered' : `${k}/${MASTERY}`}
                      </span>
                    </div>
                    <div className="muted tech-sum">{t.summary}</div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
