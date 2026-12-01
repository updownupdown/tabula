import { ReactNode, RefObject, useLayoutEffect, useRef } from 'react';
import { Arrow } from './icons';

/**
 * When a puzzle is solved, the board the player was using stays on screen:
 * it glides from where it was to its place above the result card, shrinking
 * only as much as it needs to fit. No copy of the board is ever shown.
 */
export function useWinFlip(solved: boolean, board: RefObject<HTMLElement | null>, card: RefObject<HTMLElement | null>) {
  const before = useRef<DOMRect | null>(null);
  useLayoutEffect(() => {
    if (!solved && board.current) before.current = board.current.getBoundingClientRect();
  });
  useLayoutEffect(() => {
    const el = board.current;
    if (!solved || !el) return;
    const from = before.current;
    const r = el.getBoundingClientRect();
    const cardH = card.current?.offsetHeight ?? 280;
    const bottomPad = 20 + 14 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sab')) || 0);
    const wrapTop = (el.parentElement ?? el).getBoundingClientRect().top;
    const room = window.innerHeight - wrapTop - cardH - bottomPad - 14;
    const s = Math.max(0.5, Math.min(1, room / r.height));
    el.style.transformOrigin = 'top center';
    el.style.marginBottom = `${-(1 - s) * r.height}px`;
    const to = el.getBoundingClientRect();
    const dx = from ? from.left + from.width / 2 - (to.left + to.width / 2) : 0;
    const dy = from ? from.top - to.top : 0;
    el.style.transition = 'none';
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    void el.offsetHeight;
    el.style.transition = 'transform 700ms cubic-bezier(.2, .8, .2, 1)';
    el.style.transform = `scale(${s})`;
  }, [solved, board, card]);
}

export interface ResultProps {
  name: string;
  n: number;
  /** Null when the player hides the timer. */
  time: string | null;
  hints: number;
  mistakes: number;
  /** A line about techniques mastered, or null. */
  mastered: { title: string; sub: string } | null;
  theme: { accent: string; tint: string; ink: string };
  listHref: string;
  nextHref: string | null;
  next: number | null;
}

export function ResultCard({ cardRef, ...r }: ResultProps & { cardRef: RefObject<HTMLElement | null> }) {
  const clean = r.hints === 0 && r.mistakes === 0;
  const badge: { title: string; sub: string } | null = r.mastered ?? (clean ? { title: 'Clean solve', sub: 'No hints, no mistakes' } : null);
  return (
    <section ref={cardRef} className="result-card">
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <h2 style={{ fontSize: 30, fontWeight: 600, letterSpacing: '-0.02em' }}>Solved</h2>
        <span style={{ fontSize: 14, color: r.theme.ink, fontWeight: 500 }}>{r.name} · No. {r.n}</span>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        {([[r.time, 'Time'], [String(r.hints), 'Hints'], [String(r.mistakes), 'Mistakes']].filter(([v]) => v !== null) as string[][]).map(([v, l]) => (
          <div key={l} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '10px 0', borderRadius: 16, background: 'var(--sunk)' }}>
            <span className="num" style={{ fontSize: 21, fontWeight: 600 }}>{v}</span>
            <span className="muted" style={{ fontSize: 12 }}>{l}</span>
          </div>
        ))}
      </div>
      {badge && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 16, background: r.theme.tint }}>
          <svg width="30" height="30" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="16" fill={r.theme.accent} /><path d="M10 17.5l4.5 4.5L24 12.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>{badge.title}</div>
            <div style={{ fontSize: 13, color: r.theme.ink }}>{badge.sub}</div>
          </div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 10 }}>
        <a href={r.listHref} className="big-btn" style={{ background: 'var(--sunk)', fontWeight: 500 }}>All puzzles</a>
        {r.nextHref && <a href={r.nextHref} className="big-btn" style={{ background: r.theme.accent, color: '#fff', flex: 1.4 }}>Next: No. {r.next} <Arrow /></a>}
      </div>
    </section>
  );
}

export const WinNote = ({ children }: { children: ReactNode }) => <>{children}</>;
