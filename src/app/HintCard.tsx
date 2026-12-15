/**
 * One hint, in one card: the board shows where (the cells to change, and the
 * clues that decide them), and the card says why in a sentence. Two buttons:
 * fill it in, or close it and do it yourself.
 */
export function HintCard({ title, body, accent, apply, onApply, onClose }: {
  title: string; body: string; accent: string; apply?: string; onApply?: () => void; onClose: () => void;
}) {
  return (
    <section aria-label="Hint" className="hint-panel" aria-live="polite">
      <h2 className="hint-title">{title}</h2>
      <p className="hint-body">{body}</p>
      <div className="hint-btns">
        <button className="big-btn hint-close" onClick={onClose}>Close</button>
        {onApply && <button className="big-btn hint-apply" style={{ background: accent }} onClick={onApply}>{apply ?? 'Fill it in'}</button>}
      </div>
    </section>
  );
}
