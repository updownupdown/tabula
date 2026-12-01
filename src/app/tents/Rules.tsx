import { Grass, Tent, Tree } from '../icons';

export function TentsRules() {
  const item = (icon: React.ReactNode, text: string) => (
    <li style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      <span style={{ width: 60, height: 60, borderRadius: 16, background: 'var(--tents-grass)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icon}</span>
      <span style={{ fontSize: 17, lineHeight: 1.4 }}>{text}</span>
    </li>
  );
  return (
    <div>
      <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {item(<Tree size={46} />, 'Every tree gets exactly one tent, directly above, below, left or right of it.')}
        {item(<Tent size={44} />, 'Tents never touch each other, not even at a corner.')}
        {item(<span className="num" style={{ fontWeight: 600, fontSize: 22 }}>3</span>, 'The numbers say how many tents are in each row and column.')}
        {item(<Grass size={40} />, 'Mark cells you know are empty as grass. It helps you see what is left.')}
      </ul>
      <h3 style={{ fontSize: 18, fontWeight: 600, marginTop: 18 }}>Controls</h3>
      <p className="muted" style={{ fontSize: 16, lineHeight: 1.5, marginTop: 6 }}>
        Tap a cell for a tent, tap again for grass, and once more to clear it. Press and hold a cell to mark it as grass. Drag across empty cells to paint grass (you can start the drag beside the board), or start a drag on grass to erase it.
      </p>
      <p className="muted" style={{ fontSize: 16, lineHeight: 1.5, marginTop: 8 }}>
        Every puzzle has exactly one solution and can be solved by reasoning alone. No guessing needed.
      </p>
    </div>
  );
}
