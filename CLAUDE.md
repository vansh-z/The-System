# The System

Offline Android app: daily expense tracker + self-improvement RPG + daily to-dos, styled as the System from Solo Leveling. Single player, no backend.

**`plan.md` is the spec.** Read the sections relevant to your task before coding. If a decision changes, update `plan.md` in the same change.

@AGENTS.md

## Commands

```bash
npm start                 # Expo dev server; open in Expo Go on the phone
npm test                  # Vitest (engine + lib)
npm run apk               # signed release APK in dist/ (needs the setup in plan.md §19)
npm run typecheck         # tsc --noEmit
npm run lint              # expo lint
npx expo export --platform android --output-dir /tmp/the-system-dist   # proves the Android bundle compiles
```

Run test, typecheck and lint before calling any task done.

## Layout

- `src/app/` — Expo Router screens only, kept thin.
- `src/engine/` — the System Engine. **Pure TypeScript**: no React, Expo, database or `Date.now()`. It takes data and `now` as arguments and returns effects.
  - `actions.ts` is the entry point (plus `tick` in `tick.ts` and `status` in `status.ts`). `types.ts` holds the table shapes.
  - `manage.ts` holds the quest editor's actions, pause and archive, and days off.
  - Pay rewards only through `Tx.setReward` / `syncRewards`. They append the difference, so repeats and undo are safe.
  - `reminders.ts` works out the phone notifications still to come. Their wording is `reminderText` in `src/ui/messages.ts`.
  - `log.ts` and `charts.ts` rebuild the history for the Log tab. A new audit action or reward source needs its wording in `src/ui/logText.ts`.
  - `testkit.ts` (`Game`, `template`, `state`) is for tests only.
- `src/config/` — fixed rules (`rules.ts`), achievements and rank trials (`achievements.ts`), the judge's instructions (`judge.ts`), and seed data (`seed.ts`, the whole quest list from plan §8).
- `src/db/` — `schema.ts` (Drizzle), `repo.ts` (load and save), `game.ts` (state in memory, saved on every action), `client.ts` (opens it on the phone).
  - `backup.ts` writes and checks backup files. It rejects a file whose columns differ, so every migration also needs its line in `upgrade`.
  - After changing `schema.ts`, run `npm run db:generate` and commit the migration. Never edit a migration that has been merged.
  - Screens read with `useGameState()` and act with `useAction().act((state, now) => someAction(state, now, …))`, which also explains a refused action. Take today's date from `state.settings.lastTickAt`, not from the clock.
- `src/lib/` — `clock.ts` (the only instant → local date/time conversion, Asia/Kolkata), `money.ts` (paise, `formatINR`, `parseRupees`, `parseBalance`), `measures.ts` (record values: `parseMeasure`, `formatMeasure`), `sounds.ts` (made by `scripts/make-sounds.mjs`, except `complete.wav`, plan §14.6; screens use `useSound` and `useSoundOnOpen`), `schedule.ts` (how a schedule reads), `csv.ts`, `files.ts` (share sheet and file picker), `notifications.ts` (makes the phone's list match the wanted one), `lock.ts` (fingerprint or PIN), `judge.ts` and `verdict.ts` (the judge of feats, plan §7.11).
- `plugins/judge.js` — what the judge's engine (`llama.rn`) needs in the generated Android project. The engine is missing in Expo Go, so the app must work without it.
- `src/ui/` — `theme.ts` tokens, `Panel` (the System window), `Screen`, `QuestPanel` (QUEST INFO), `SystemWindows` (level-up, penalty, morning report and the banner), `AppLock` (covers everything; a new `Modal` must not open above it), `messages.ts` (all wording for notices and refused actions).
- Tests sit next to the code as `*.test.ts`. A bug found in the engine gets its test in `src/engine/regressions.test.ts`.

## Rules

- Money is **integer paise** everywhere. Format and parse only through `src/lib/money.ts`.
- Local dates and times come only from `src/lib/clock.ts`. Inside the engine, dates are `YYYY-MM-DD` strings.
- History is append-only (XP, stat, transaction, penalty and record events). Derive levels, stats and balances; never overwrite totals.
- Every reward and money write carries an idempotency key with a `UNIQUE` constraint.
- Stats: HP, INT and CHA come from quest attribute XP. **STR points come only from PRs, DET points only from streak milestones. Wealth changes only through transactions the user enters.** There are no free stat points. The one exception is a feat (plan §7.11): the judge's verdict adds or takes XP on any stat except Wealth.
- Quest schedules are seed data (`src/config/seed.ts`), never hard-coded logic.
- No network calls in V1. Only Expo SDK modules and plain-JS libraries, so the app keeps running in Expo Go; `llama.rn` is the one optional exception. Add packages with `npx expo install`.
- Use the colours in `src/ui/theme.ts`: neon blue on true black. Red (`danger`) is only for penalties, FAIL, the Penalty Zone and over-budget figures.
- Never ship Solo Leveling names, quotes, logos, artwork, fonts or sounds. All wording is original. The player's own recordings live in `sound/`, which git ignores: never commit them or an APK built with them.
- Write engine tests first (TDD). Every engine rule in `plan.md` §18 needs a test.

## Workflow

One phase per session (`plan.md` §20). Phases 0 (foundation), 1 (System Engine), 2 (storage, seed data, onboarding), 3 (quest loop UI), 4 (wallet, backup, first APK) and 5 (records and streaks), 6 (quest management), 7 (progression and the Log) and 8 (notifications, app lock, release) are done. Phase 9 is in progress: two weeks of real use, then tuning, with no new features. A game begun before 1 January 2027 is a trial, which `src/db/game.ts` replaces with a new game that day (plan §13). The app holds real data: bump `version` and `android.versionCode` in `app.json` for each APK, never change the signing key, and never ship a schema change without a migration.

Work on a branch and open a PR. CI (`.github/workflows/ci.yml`) must pass before a merge to `main`.
