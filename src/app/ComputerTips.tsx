import { finePointer } from './keys';

/** Keys and mouse, on computers only: a card under the controls. */
export function ComputerTips({ kind }: { kind: 'puzzle' | 'game' }) {
  if (!finePointer()) return null;
  return (
    <div className="ht-card ht-computer">
      <div className="ht-label">On a computer</div>
      {kind === 'puzzle' ? (
        <p>Right-click (or Shift-click) does a cell’s other mark: the cross, dot or second colour you’d get from a long press or a second tap. Ctrl+Z undoes and Ctrl+Shift+Z redoes (⌘ on a Mac). H shows a hint, C checks your work, and Esc closes a panel.</p>
      ) : (
        <p>Ctrl+Z (⌘+Z on a Mac) takes back your last move, and H suggests one. In dice games, Space throws. Esc closes a panel.</p>
      )}
    </div>
  );
}
