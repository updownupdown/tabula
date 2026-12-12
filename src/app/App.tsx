import { useEffect, useLayoutEffect, useState } from 'react';
import { Home } from './Home';
import { TentsList } from './TentsList';
import { TentsGame } from './tents/TentsGame';
import { restoreScroll, useRoute } from './router';
import { GAMES, KIT } from './registry';
import { GameHomePage } from '../games/GameHomePage';
import { GamePlayer } from '../games/GamePlayer';
import { PuzzleHome } from '../puzzles/PuzzleHome';
import { PuzzlePlayer } from '../puzzles/PuzzlePlayer';
import { EndlessPlayer } from '../endless/EndlessPlayer';
import { prepare } from '../endless/client';
import { applyTheme, getData, keepStorage, noteOpened } from './store';
import { onUpdateReady, applyUpdate } from './pwa';

export function App() {
  const route = useRoute();
  const [updateReady, setUpdateReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [reloading, setReloading] = useState(false);
  useEffect(() => applyTheme(getData().settings.theme), []);
  useEffect(keepStorage, []);
  useEffect(() => onUpdateReady(() => setUpdateReady(true)), []);
  // Endless levels the player has used get their next puzzle made ahead, a moment after the app opens.
  useEffect(() => {
    const t = setTimeout(() => { for (const [type, lv] of Object.entries(getData().endless ?? {})) prepare(type, Object.keys(lv).map(Number)); }, 4000);
    return () => clearTimeout(t);
  }, []);

  // Search lists what was opened lately.
  const opened = route.name === 'home' ? null : route.type;
  useEffect(() => { if (opened) noteOpened(opened); }, [opened]);

  // Coming back up from a puzzle or game lands exactly where the list was left.
  useLayoutEffect(restoreScroll, [route]);

  let screen;
  if (route.name === 'endless') screen = <EndlessPlayer key={`${route.type}/${route.level}`} type={route.type} level={route.level} />;
  else if (route.name === 'play' && route.type === 'tents') screen = <TentsGame n={route.n} />;
  else if (route.name === 'type' && route.type === 'tents') screen = <TentsList />;
  else if (route.name === 'play' && KIT[route.type]) screen = <PuzzlePlayer key={route.type} def={KIT[route.type]} n={route.n} />;
  else if (route.name === 'type' && KIT[route.type]) screen = <PuzzleHome def={KIT[route.type]} />;
  else if (route.name === 'play' && GAMES[route.type]) screen = <GamePlayer def={GAMES[route.type]} level={route.n - 1} />;
  else if (route.name === 'type' && GAMES[route.type]) screen = <GameHomePage def={GAMES[route.type]} />;
  else screen = <Home tab={route.name === 'home' ? route.tab : 'today'} />;

  return (
    <>
      {screen}
      {/* Updates are offered only away from a puzzle, never mid-solve. */}
      {updateReady && !dismissed && route.name !== 'play' && route.name !== 'endless' && (
        <div className="update-banner" role="status">
          <span className="ub-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></svg>
          </span>
          <span className="ub-text"><strong>New version ready</strong><span>Takes a second.</span></span>
          <button className="ub-reload" disabled={reloading} onClick={() => { setReloading(true); applyUpdate(); }}>{reloading ? 'Reloading…' : 'Reload'}</button>
          <button className="ub-close" aria-label="Not now" onClick={() => setDismissed(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      )}
    </>
  );
}
