# The System

[![CI](https://github.com/vansh-z/The-System/actions/workflows/ci.yml/badge.svg)](https://github.com/vansh-z/The-System/actions/workflows/ci.yml)

An offline Android app that turns daily life into an RPG: quests, levels, six stats, streaks, personal records and an expense tracker. One player, one phone, no server.

Built with Expo (React Native), Expo Router, SQLite with Drizzle ORM and strict TypeScript, and tested with Vitest. An open language model runs on the phone itself, through llama.cpp.

<p align="center">
  <img src="docs/screenshots/start.png" width="19%" alt="First screen: You have been chosen by the System">
  <img src="docs/screenshots/status.png" width="19%" alt="Status window with level and six stats">
  <img src="docs/screenshots/quests.png" width="19%" alt="Quests of today">
  <img src="docs/screenshots/bonus.png" width="19%" alt="A bonus quest with rewards by distance">
  <img src="docs/screenshots/verdict.png" width="19%" alt="The verdict of the on-device AI on an achievement">
</p>

**New here? [PROJECT_EXPLAIN.md](PROJECT_EXPLAIN.md) explains the whole project**: the idea, the architecture with diagrams, how the AI works, the challenges and what comes next.

## Features

- **Quests** every day, week and month, with streaks, weekend bonus quests, main quest lines and to-dos.
- **Six stats that can't be bought.** Each one rises only through real actions: training, study, self-care, personal records, streaks and savings.
- **Levels, ranks, titles and a job change**, on a curve planned for about four years.
- **An expense tracker** with budgets, a daily target and a savings goal. A failed quest asks you to move money from spending to savings.
- **An AI judge without a cloud.** Report what you did in your own words, and a strict model on the phone rewards it, ignores it or takes XP away.
- **Backups** in one file that moves the whole game to a new phone.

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
- **On-device AI.** An open language model (Qwen 3.5 2B through llama.cpp) judges what no quest covers. It uses a small, keyword-based RAG step: earlier feats of the same activity are looked up in the database and added to the prompt, so nothing is rewarded twice. A grammar limits the form of its answer, the engine decides the XP, and nothing leaves the phone.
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

## Status

Version 1.2. Phases 0 to 8 of the [plan](plan.md) are done; phase 9 is real use and tuning.

## Documents

- [PROJECT_EXPLAIN.md](PROJECT_EXPLAIN.md): the project explained from start to end, for readers and reviewers
- [plan.md](plan.md): the full specification
- [SYSTEM_GUIDE.md](SYSTEM_GUIDE.md): the player's handbook

The style is inspired by the "System" in *Solo Leveling*. This is a personal fan-style project with original wording, and it uses no names, artwork or other assets from the series.
