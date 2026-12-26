import { createContext, use, useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Text } from 'react-native';

import { isFromAhead, parseBackup } from '@/db/backup';
import { openGame } from '@/db/client';
import type { Game } from '@/db/game';
import { dateOf } from '@/engine/dates';
import type { Notice, State } from '@/engine/types';
import { localTime } from '@/lib/clock';
import { readBeforeGap } from '@/lib/files';

import { AppLock } from './AppLock';
import { ExportPanel, ImportPanel } from './BackupPanels';
import { bannerText, problemText } from './messages';
import { Panel } from './Panel';
import { Screen } from './Screen';
import { text } from './theme';

type Inbox = {
  /** Shown one at a time, and each needs an answer. */
  windows: Notice[];
  /** The latest small news. It hides by itself. */
  banner: string[];
};
type Notices = Inbox & {
  /** The game as it was before a phone clock that was ahead played it forward. Null when that did not happen. */
  beforeGap: string | null;
  show: (notices: Notice[]) => void;
  closeWindows: (match: (notice: Notice) => boolean) => void;
  hideBanner: () => void;
};

const GameContext = createContext<Game | null>(null);
const NoticesContext = createContext<Notices | null>(null);

function useProvided<T>(context: React.Context<T | null>): T {
  const value = use(context);
  if (!value) throw new Error('This needs a GameProvider');
  return value;
}

export const useGame = () => useProvided(GameContext);
export const useNotices = () => useProvided(NoticesContext);

/** Current state. The screen re-renders after every saved action. */
export function useGameState(): State {
  const game = useGame();
  return useSyncExternalStore(game.subscribe, game.getState);
}

/** Runs an action from a form. Returns false and explains the problem when the System refuses it. */
export function useAction() {
  const game = useGame();
  const [problem, setProblem] = useState<string | null>(null);
  const act = (action: Parameters<Game['run']>[0]): boolean => {
    try {
      game.run(action);
      setProblem(null);
      return true;
    } catch (error) {
      setProblem(problemText(error));
      return false;
    }
  };
  return { act, problem };
}

function findBeforeGap({ settings: { lastTickAt } }: State): string | null {
  const now = localTime(new Date());
  if (lastTickAt === null || dateOf(lastTickAt) <= now.date) return null;
  const copy = readBeforeGap();
  return copy !== null && isFromAhead(copy, now) ? copy : null;
}

/** Takes back what a phone clock that was ahead did, when that costs the player nothing. */
function rewound(game: Game): boolean {
  const copy = findBeforeGap(game.getState());
  try {
    return copy !== null && game.rewind(parseBackup(copy, localTime(new Date())));
  } catch {
    return false; // Settings still offers the copy, and explains what is wrong with it.
  }
}

// ponytail: a tick per minute rescans all history. Tick only at midnight, noon and deadlines if phones lag.
const TICK_MS = 60_000;

/** Opens the game once, keeps it in step with the clock, and passes on what the System announces. */
export function GameProvider({ children, onReady }: { children: ReactNode; onReady: () => void }) {
  const [opened, setOpened] = useState<Game | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [{ windows, banner }, setInbox] = useState<Inbox>({ windows: [], banner: [] });

  const [beforeGap, setBeforeGap] = useState<string | null>(null);

  const show = useCallback((notices: Notice[]) => {
    if (notices.length === 0) return;
    // After days away the same line can come up for each day.
    const lines = [...new Set(notices.map(bannerText).filter((line) => line !== null))];
    const next = notices.filter((notice) => bannerText(notice) === null);
    // A new morning report replaces one that was never answered.
    const newDay = next.some(({ kind }) => kind === 'new_day');
    setInbox((inbox) => ({ windows: [...inbox.windows.filter(({ kind }) => !newDay || kind !== 'new_day'), ...next], banner: lines.length ? lines : inbox.banner }));
  }, []);

  /** The same game, with every notice passed on to the screen. */
  const game = useMemo<Game | null>(() => {
    if (!opened) return null;
    const announce = (notices: Notice[]) => {
      setBeforeGap(findBeforeGap(opened.getState()));
      show(notices);
      return notices;
    };
    return {
      ...opened,
      run: (action) => announce(opened.run(action)),
      tick: () => {
        if (rewound(opened)) setInbox({ windows: [], banner: [] });
        return announce(opened.tick());
      },
      restore: (backup) => {
        const notices = opened.restore(backup);
        setError(null);
        // Windows of the replaced game would show days and penalties that are gone.
        setInbox({ windows: [], banner: [] });
        return announce(notices);
      },
    };
  }, [opened, show]);

  const notices = useMemo<Notices>(
    () => ({
      windows,
      banner,
      beforeGap,
      show,
      closeWindows: (match) => setInbox((inbox) => ({ ...inbox, windows: inbox.windows.filter((w) => !match(w)) })),
      hideBanner: () => setInbox((inbox) => ({ ...inbox, banner: [] })),
    }),
    [windows, banner, beforeGap, show],
  );

  useEffect(() => {
    openGame()
      .then(setOpened)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason)))
      .finally(onReady);
  }, [onReady]);

  useEffect(() => {
    if (!game) return;
    const catchUp = () => {
      try {
        game.tick();
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason));
      }
    };
    catchUp();
    const timer = setInterval(catchUp, TICK_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') catchUp();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [game]);

  const warning = error && (
    <Panel title="Warning" alert tone="danger">
      <Text style={text.body}>The System could not read or save its records. Restart the app.</Text>
      {game && <Text style={text.body}>If this comes back, export a backup, then restore an older one.</Text>}
      <Text style={text.muted}>{error}</Text>
    </Panel>
  );
  if (!game) return warning && <Screen>{warning}</Screen>;
  return (
    <GameContext value={game}>
      <NoticesContext value={notices}>
        {warning ? (
          <AppLock windows={null}>
            <Screen>
              {warning}
              <ExportPanel />
              <ImportPanel />
            </Screen>
          </AppLock>
        ) : (
          children
        )}
      </NoticesContext>
    </GameContext>
  );
}
