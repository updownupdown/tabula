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
  /** Null when the player hides the timer. */
  time: string | null;
  hints: number;
  mistakes: number;
  /** Techniques mastered for the first time on this solve. */
  newMastered: number;
  theme: { accent: string; tint: string; ink: string };
  listHref: string;
  /** The back button's words (default "All puzzles"). */
  listLabel?: string;
  /** The main button: a link or an action. */
  next: { label: string; href?: string; onClick?: () => void } | null;
}

export function ResultCard({ cardRef, ...r }: ResultProps & { cardRef: RefObject<HTMLElement | null> }) {
  const stats = ([[r.time, 'Time'], [String(r.hints), r.hints === 1 ? 'Hint' : 'Hints'], [String(r.mistakes), r.mistakes === 1 ? 'Mistake' : 'Mistakes']] as [string | null, string][]).filter(([v]) => v !== null);
  return (
    <section ref={cardRef} className="result-card" style={{ ['--rc-accent' as string]: r.theme.accent, ['--rc-tint' as string]: r.theme.tint }}>
      <div className="rc-top">
        <h2>Solved</h2>
        <svg className="rc-check" width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
          <circle className="p" cx="24" cy="24" r="22" />
          <circle className="c" cx="24" cy="24" r="22" />
          <path className="k" d="M14 24.5l6.5 6.5L34 17.5" />
        </svg>
      </div>
      <div className="rc-stats">
        {stats.map(([v, l]) => <div key={l}><b className="num">{v}</b><span>{l}</span></div>)}
      </div>
      {r.newMastered > 0 && <div className="rc-mast">{r.newMastered === 1 ? '1 new technique mastered' : `${r.newMastered} new techniques mastered`}</div>}
      <div style={{ display: 'flex', gap: 10 }}>
        <a href={r.listHref} className="big-btn" style={{ background: 'var(--sunk)', fontWeight: 500 }}><ArrowLeft />{r.listLabel ?? 'All puzzles'}</a>
        {r.next?.href && <a href={r.next.href} className="big-btn" style={{ background: r.theme.accent, color: '#fff', flex: 1.4 }}>{r.next.label} <Arrow /></a>}
        {r.next?.onClick && <button onClick={r.next.onClick} className="big-btn" style={{ background: r.theme.accent, color: '#fff', flex: 1.4 }}>{r.next.label} <Arrow /></button>}
      </div>
    </section>
  );
}

const ArrowLeft = () => <span style={{ display: 'inline-flex', transform: 'scaleX(-1)' }}><Arrow /></span>;

export const WinNote = ({ children }: { children: ReactNode }) => <>{children}</>;
