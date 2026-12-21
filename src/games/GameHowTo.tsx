import { HowToModal } from '../app/HowToModal';
import { GameDemo } from '../app/Demo';
import type { GameDef } from './kit';

/**
 * How to play for a game: its own rules, plus a card saying who opens, which
 * every game shares (you swap sides each new game, so you open every other one).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function GameHowTo({ def, onClose }: { def: GameDef<any, any>; onClose: () => void }) {
  const first = def.sides[def.firstSide];
  const extra = (
    <div className="ht-card ht-first">
      <div className="ht-label">Who starts</div>
      <p>The first move goes to {first}. You swap sides each new game, so you open every other game.</p>
    </div>
  );
  const tools = (
    <div className="ht-card ht-first">
      <div className="ht-label">Stuck?</div>
      <p>Hint shows a strong move on the board; play it or go back. Undo takes back your last move. After a game, Review steps through it and shows where it turned.</p>
    </div>
  );
  return (
    <HowToModal controlsExtra={tools} name={def.name} theme={def.theme} kind="game" onClose={onClose} example={<GameDemo def={def} />} rulesExtra={extra}>
      <def.Rules />
    </HowToModal>
  );
}
