import { createContext, use, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Text } from 'react-native';

import { openGame } from '@/db/client';
import type { Game } from '@/db/game';
import type { State } from '@/engine/types';

import { Panel } from './Panel';
import { Screen } from './Screen';
import { text } from './theme';

const GameContext = createContext<Game | null>(null);

export function useGame(): Game {
  const game = use(GameContext);
  if (!game) throw new Error('useGame needs a GameProvider');
  return game;
}

/** Current state. The screen re-renders after every saved action. */
export function useGameState(): State {
  const game = useGame();
  return useSyncExternalStore(game.subscribe, game.getState);
}

/** Opens the game once, and catches up each time the app returns to the foreground. */
export function GameProvider({ children, onReady }: { children: ReactNode; onReady: () => void }) {
  const [game, setGame] = useState<Game | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    openGame()
      .then(setGame)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason)))
      .finally(onReady);
  }, [onReady]);

  useEffect(() => {
    if (!game) return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') game.tick();
    });
    return () => subscription.remove();
  }, [game]);

  if (error) {
    return (
      <Screen>
        <Panel title="Warning" alert tone="danger">
          <Text style={text.body}>The System could not open its records. Nothing was changed.</Text>
          <Text style={text.muted}>{error}</Text>
        </Panel>
      </Screen>
    );
  }
  return game && <GameContext value={game}>{children}</GameContext>;
}
