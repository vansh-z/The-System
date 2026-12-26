# The System

[![CI](https://github.com/vansh-z/The-System/actions/workflows/ci.yml/badge.svg)](https://github.com/vansh-z/The-System/actions/workflows/ci.yml)

An offline Android app that turns daily life into an RPG: quests, levels, six stats, streaks, personal records and an expense tracker. One player, one phone, no server.

Built with Expo (React Native), Expo Router, SQLite with Drizzle ORM and strict TypeScript, and tested with Vitest.

## Status

| Phase | State |
|---|---|
| 0. Foundation: app shell, theme, money and time helpers | Done |
| 1. System Engine: every game and money rule | Done |
| 2. SQLite storage, seed data, onboarding | Done |
| 3. Quest screens: complete, fail, level up | Done |
| 4. Wallet, backup, first APK | Done |
| 5. Personal records and streaks | Done |
| 6. Quest editor, schedule, urgent quests, days off | Done |
| 7. Achievements, ranks, history and charts | Done |
| 8. Notifications, app lock and release | Done |
| 9. Two weeks of real use, then tuning | In progress |

## How it works

```
Screens (Expo Router)
   │  player action                ▲ new state
   ▼                               │
Game: state in memory → engine → save effects in one SQLite transaction
   ▼
System Engine: (state, now, action) → { effects, notices }
```

The engine in [`src/engine`](src/engine) is pure TypeScript. It has no React, no database and no clock: it takes the data and the current time, and returns the rows to write.

- **Derived, never stored.** Levels, stats, balances and streaks are calculated from append-only events, so they cannot drift from history.
- **Safe to repeat.** Every reward has a deterministic id, so a double tap pays once. An undo appends the difference instead of deleting anything.
- **Correct after days offline.** With no server, a tick replays each missed midnight and noon. A test proves that one 9-day catch-up equals opening the app every hour.
- **All or nothing.** An action is saved in one transaction before the screen changes. Integration tests run on a real SQLite file.
- **Exact money.** Amounts are integer paise, and transactions are corrected by reversal.
- **Private.** The release APK has no internet permission. Backups are files the player exports, plus Android's own encrypted copy in the player's Google account. An import is checked in full before it replaces anything.

## Run it

You need Node 24 and the **Expo Go** app on an Android phone on the same Wi-Fi.

```bash
npm install
npm start           # scan the QR code with Expo Go
```

`npm run apk` builds a signed release APK on your own machine. The one-time setup is in [plan.md](plan.md), section 19.

## Check it

```bash
npm test            # unit and behaviour tests
npm run typecheck   # TypeScript
npm run lint        # ESLint
```

GitHub Actions runs these on every pull request, builds the Android bundle and audits the dependencies. `main` accepts a change only when they pass.

## Documents

- [plan.md](plan.md): the full specification
- [SYSTEM_GUIDE.md](SYSTEM_GUIDE.md): the player's handbook

The style is inspired by the "System" in *Solo Leveling*. This is a personal fan-style project with original wording, and it uses no names, artwork or other assets from the series.
