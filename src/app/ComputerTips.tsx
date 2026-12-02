import { finePointer } from './keys';

/** A short note under the rules, on computers only. */
export function ComputerTips({ kind }: { kind: 'puzzle' | 'game' }) {
  if (!finePointer()) return null;
  return (
    <div className="rules" style={{ marginTop: 4 }}>
      <h3>On a computer</h3>
      {kind === 'puzzle' ? (
        <p>Right-click (or Shift-click) does a cell’s other mark: the cross, dot or second colour you’d get from a long press or a second tap. Ctrl+Z undoes and Ctrl+Shift+Z redoes (⌘ on a Mac). H shows a hint, C checks your work, and Esc closes a panel.</p>
      ) : (
        <p>Ctrl+Z (⌘+Z on a Mac) takes back your last move. In dice games, Space throws. Esc closes a panel.</p>
      )}
    </div>
  );
}
