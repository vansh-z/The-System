# The System: Final Plan (V1, offline Android app)

> Final plan, 13 Dec 2026. It replaces drafts 1 and 2.
> Inputs: *Daily Execution Plan* (PDF), the *Project: The System* concept doc, *Monthly Budget & Savings Plan* (PDF), and your rules for the six stats.
> Every number is a default, and every number is editable in the app. Tune them after two weeks of real use (Phase 9).

---

## 0. Decisions at a glance

| Topic | Decision |
|---|---|
| What it is | One Android app that combines three things: a **daily expense tracker**, a **self-improvement RPG** and a **daily to-do list**. Everything is presented as "the System" from Solo Leveling. |
| Platform | Android only. Offline. No backend, no server, no login. |
| Stack | Expo (React Native) + TypeScript + Expo Router + expo-sqlite + Drizzle ORM. Vitest tests the engine. |
| Distribution | APK installed directly on the phone. No Play Store. |
| Data | One SQLite database on the phone, backed up by exporting a JSON file. |
| Stats | **HP · INT · CHA · STR · DET · Wealth**. Each stat rises only through the real actions you defined (§5). There are no free stat points. |
| Quests | A list. Tap a quest to open **QUEST INFO**, then tap **COMPLETE** or **FAIL**. |
| Money | Salary ₹26,700 + startup ₹20,000 a month. The budget follows your sheet: ₹14,500 fixed, ₹6,180 diet, ₹1,000 misc, **₹25,020 saved**. |
| Wealth | Savings only. It starts at **₹1,000**. The ₹2,500 for the opening month is spending money and does **not** count as Wealth. You enter every rupee yourself. |
| Day 1 | **Friday 1 January 2027.** Before that date the app runs as a full trial. On day 1 everything resets and the real game starts (§13). |
| Money goal | ₹2,00,000 (base) / ₹3,00,000 (stretch) by 31 Dec 2027. Saving ₹25,020 a month reaches ≈ ₹3,01,000. |
| Penalties | ₹100 moves Spending → Savings, only after you confirm it. Caps: ₹100/day and ₹500/month (₹250 in a survival month). A missed quest never costs XP or stats. Only a lapse that you report yourself does (§7.11). |
| Time | Asia/Kolkata. A day's quests stay open until 12:00 the next day. |
| Look | Solo Leveling System windows: true black, neon blue borders that glow, white uppercase text. Red only for penalties. |
| Judge of feats | **Qwen 3.5 2B**, an open AI model, judges what you did outside the quest list, good or bad (§7.11). It runs inside the app on the phone: no key, no account, no internet. |
| Not in V1 | Cloud AI, voice, bank, SMS or fitness integrations, cloud sync, web, iOS. |

---

## 1. What the app does in one day

1. **06:00**: the [NOTIFICATION] *Daily Quest has arrived* opens today's list. You wake (+HP, and your wake-up streak grows: DET), brush and wash your face (+CHA), then solve DSA (+INT).
2. Through the day you tap each quest and choose **COMPLETE** or **FAIL**. XP and stats update at once, and a level-up opens the LEVEL UP window.
3. At the gym or pool you log your best set or time. A new personal record raises **STR**.
4. You add each expense in two taps (amount + category). The Wallet shows today's spend against the **₹239 daily target** and the month's budget per category.
5. **22:45**: log expenses, write tomorrow's 3 to-dos (they become tomorrow's quests), oil your hair, brush.
6. **Before 00:00**: Lights Out. Missed penalty quests become a pending ₹100 transfer into Savings, which you confirm or waive.
7. Monthly: on payday, the bill and savings quests record rent, send-home and savings in one tap each.

---

## 2. Solo Leveling's System and how the app maps it

**Sources.** Points marked [B] come from Beebom, [S] from Sportskeeda, [E] from Epicstream, and [G] from guides to the *Solo Leveling: ARISE* game. The fan wiki refused automated reading, so points marked † come from general knowledge of the series and were **not** checked against a source.

| System element | In Solo Leveling | In this app |
|---|---|---|
| The Player | The System picks Jin-Woo as its only Player and gives him a game-like interface with quests, levels and stats [S][B] | You. Onboarding opens with *"You have been chosen by the System."* |
| Status Window | Name, Level, Job, Title, HP, MP, Fatigue, five stats, available ability points † | **STATUS**: Name, Level, Job, Title, Rank, XP, then HP, INT, CHA, STR, DET and Wealth (§13) |
| Stats | Strength, Vitality, Agility, Intelligence, Perception † (in ARISE: STR raises attack, VIT HP and defence, AGI crits, INT MP, PER precision [G]) | Six real-life stats, each with its own earning rule (§5) |
| Ability points | Each level-up gives points that the player assigns freely (ARISE: 5 per level [G]) | **Not used.** You decided that each stat reflects real actions, so a free point would break that rule. Level-ups give titles, rank and job progress instead. |
| Daily Quest | *"Preparation to Become Powerful"*: 100 push-ups, 100 sit-ups, 100 squats and a 10 km run, every day, with rewards for completion [E] | **DAILY QUEST** window: today's mandatory quests with a countdown. Clearing them all gives a bonus (§6.5). |
| Penalty Zone | Failing the daily quest sends him to the Penalty Zone, where he must survive four hours [E] | A ₹ penalty moved into savings, plus a **Penalty Zone** day: you "survive" by clearing the next Daily Quest completely (§10.4) |
| Urgent Quest | A sudden quest with severe consequences for failure † | **Urgent** quests: hard deadline, ₹ penalty, and a recovery quest if failed |
| Job Change | A major trial after heavy levelling; Jin-Woo became a Necromancer [search summary]. The quest arrived at level 40 † | A **Job Change Quest** at level 40 (§6.4) |
| Titles | Earned for feats; some grant effects † | Titles earned from achievements. You equip one and it shows on STATUS. Cosmetic only. |
| Skills | Active and passive skills; the System switches passives on itself [S] | **Skills** = proven competencies (German A1, PyTorch, …). Each one gives +1 INT. |
| Store | Sells consumables and weapons for gold earned in quests [S][B] | **Parked.** A fake currency would muddle a real expense tracker. |
| Inventory | Unlimited storage space [B][S] | The **Records** tab acts as the inventory: PRs, papers, certificates, titles |
| Fatigue and recovery | A level-up fully restores HP, MP and fatigue [search summary] | Parked. Could become a sleep-debt meter with Health Connect in V3. |
| Hidden quests | Secret objectives and rewards † | **Hidden achievements**: shown as "???" until unlocked |
| Hunter ranks | Hunters are ranked E (weakest) to S; Jin-Woo started at E † | **Player rank** E → S, each gated by a level and a trial (§6.3) |
| System messages | Short bracketed messages and alerts † | `[NOTIFICATION]`, `[QUEST COMPLETE]`, `[LEVEL UP]`, `[WARNING]`, `[PENALTY]`. All wording is original (§14). |

The app copies the System's **structure and style** only. It ships no Solo Leveling names, quotes, logos, artwork, fonts or sounds.

---

## 3. Tech stack

| Layer | Choice | Why |
|---|---|---|
| App | **Expo (latest stable SDK) + React Native** | Android APK from TypeScript, which you already use with Next.js |
| Language | **TypeScript (strict)** | One language for engine, database and UI |
| Navigation | **Expo Router** | File-based routes, the same idea as the Next.js App Router |
| Database | **expo-sqlite** | Real SQL with transactions, stored on the phone |
| ORM | **Drizzle ORM + drizzle-kit** | Typed schema and migrations. |
| Validation | The engine's own checks for forms; the Drizzle schema for backup imports | One source of truth, no extra library |
| Sound | **expo-audio** (in Expo Go) | Short local sound effects; recording and background playback are switched off |
| Motion | **react-native-reanimated** (bundled with Expo) | Window open, level-up glow |
| Charts | **react-native-svg** + small custom charts | A few bar and line charts; no chart library needed |
| Notifications | **expo-notifications**, local only | Reminders with no push server |
| Backup | **expo-file-system + expo-sharing** | Export JSON to Drive or Files, and import it back |
| App lock | **expo-local-authentication**, **expo-screen-capture** | Fingerprint or PIN before showing money, and a blank screen in the list of recent apps |
| Feedback | **expo-haptics** | Vibration on COMPLETE and level-up. Not built yet. |
| Font | **Rajdhani** (OFL, via expo-font) for headers and numbers; Roboto for body text | Game-like look, free licence |
| Tests | **Vitest**, plus **better-sqlite3** for one database test | The engine is plain TypeScript |

Deliberately not used: a state library, a date library, an RRULE library, a UI kit. V1 uses only Expo SDK modules and plain-JS libraries, so it runs in **Expo Go** during development with no Android SDK. The one exception is **llama.rn**, which runs the judge of feats (§7.11). It is optional: Expo Go doesn't have it, and there the app says that the judge can't run.

Alternatives rejected: Kotlin + Compose (new language, slower to review), Flutter (Dart), a PWA (needs hosting, weak notifications, browser storage can be wiped), Supabase or any backend (one player on one phone doesn't need one).

---

## 4. Architecture

```
UI screens (Expo Router)  ◀── useGameState (re-renders after every saved action)
      │ actions: completeQuest · failQuest · rescheduleQuest · undo
      │          addTransaction · confirmPenalty · waivePenalty · logRecord · addTodo · saveTemplate · tick
      ▼
game (src/db/game.ts)   state in memory → engine → save effects in one transaction → new state
      │ loads once at launch, through repo (src/db/repo.ts) ──▶  SQLite
      ▼
System Engine (src/engine, pure TypeScript, no React / DB / clock)
      stats · progression · quests · rules · streaks · records · penalties · ledger · budget · achievements · tick
```

- **Pure engine.** It receives data and `now` as arguments and returns *effects* (rows to write). The same input always gives the same output.
- **Append-only history.** `xp_events`, `stat_events`, `transactions`, `penalties`, `record_entries` and `audit_log` are never edited. Level, stats, balances and streaks are calculated from them.
- **Idempotency keys** (for example `xp:instance:42`, `det:awaken:21`, `str:record:17`) carry `UNIQUE` constraints, so a double tap can never reward twice.

### 4.1 The System tick (no server, so it runs when the app opens)
`tick(now)` runs on launch, when the app returns to the foreground, and after every action. It is idempotent.

1. Generate quest instances for every day from the last tick until today, plus the current week and month.
2. Apply day overrides (rest, sick, travel, pause).
3. Auto-evaluate rule quests (weekly minimums, budget, savings, Glow Up).
4. Fail every still-pending instance whose lock time has passed.
5. Create penalties for failed penalty quests, applying the caps.
6. Award XP and attribute XP for completions.
7. Update streaks and award DET milestones. Check Daily Quest clears, the Penalty Zone, achievements, rank and job trials.
8. Return the notices for the UI: level-ups, stat-ups, unlocks, penalties.

All of it runs in **one SQLite transaction**.

A catch-up replays every missed midnight and noon in order, so one tick after a week away gives exactly the same result as opening the app every hour. If the phone clock moves backwards, the engine keeps its last known time (§16 has the way back).

### 4.2 Time
- Asia/Kolkata (UTC+05:30, no daylight saving). `src/lib/clock.ts` is the only module that turns an instant into a local date and time. It uses a fixed +05:30 offset, so it needs no device time-zone support. If the time zone ever becomes configurable (Germany has daylight saving), switch it to `Intl` time zones.
- A day locks at **12:00 the next day**. A week runs Monday to Sunday and locks Monday 12:00. A month locks on the 1st at 12:00.
- Quest times are guidance for order and reminders. You can complete a quest at any time on its day. Awaken and Lights Out are self-reported times.

---

## 5. The six stats

Every stat starts at **1**. Wealth starts at **₹1,000**.

| Stat | Rises from (your rule) | How it is calculated |
|---|---|---|
| **HP** | What you eat (diet quests), swimming, gym attendance, the evening walk, **sleeping before 00:00**, **waking at 06:00** | `1 + floor(HP attribute XP ÷ 500)` |
| **INT** | Study (DSA, AI/ML, German, research, papers), work done (startup, LTM), **skills acquired** | `1 + floor(INT attribute XP ÷ 500) + skills unlocked` |
| **CHA** | Self-care: brushing twice a day, face wash, body wash, hair oil, weekly shampoo; **Glow Up** weeks | `1 + floor(CHA attribute XP ÷ 500) + Glow Up weeks` |
| **STR** | **Personal records** in the gym and the pool. No quest feeds it. | `1 + number of qualifying PRs`, plus or minus XP from feats |
| **DET** | **Consistency streaks**: wake-up 3 → 7 → 10 → 21 days, and so on (§5.5) | `1 + streak milestones reached`, plus or minus XP from feats |
| **Wealth** | Money you actually save. **Managed by you**: it changes only through transactions you enter. | `Σ savings-wallet balances` in ₹ |

**Why 500 attribute XP per point** (draft 1 used 100): routine quests produce far more attribute XP than PRs or streaks produce points. At 500, all five stats grow at a similar speed, roughly 60–90 points a year each at 75% completion. At 100, INT would reach about 440 while STR sat near 50.

**Feats can move every stat except Wealth** (§7.11), up or down. A point counts as the 500 XP it is worth. So a lapse of −10 DET at DET 2 with no progress gives DET 1 with 490/500. A stat never shows less than 1, and a level never less than 1, but what a lapse took below that has to be earned back first.

### 5.1 HP: body
- Attribute XP comes from Awaken (D01), Morning Fuel (D04), Swim (D03, D19), Strength Training (D09, attendance), Evening Fuel (D10), Evening Walk (D11), Lights Out (D16), plus the weekly gym and swim minimums.
- The diet quests match your budget sheet: **5 eggs + 500 ml milk** in the morning, and **250 g chicken (with curd) + 500 ml milk** in the evening.
- HP is a game score built from healthy routines. It is not a medical measure.

### 5.2 INT: mind and work
- Attribute XP comes from DSA (by problem difficulty, §6.1), AI/ML study, Duolingo, German, research, papers, the startup block, LTM work, deep study, the weekend project, contests, side courses and study to-dos.
- **Skill unlocks give +1 INT each.** Examples: German A1, A2 and B1, ML Foundations, PyTorch, Transformers, LLMs & RAG, Agents & MCP, Evaluation & LLMOps. You can add more.

### 5.3 CHA: self-care
- Attribute XP comes from self-care quests C01–C06, Self-Care Week (W13) and Glow Up (W12).
- **Glow Up: +1 CHA point** in any week where Strength Training is done ≥ 3 times **and** Swim ≥ 3 times **and** every self-care quest that week was completed.

### 5.4 STR: personal records
Log your **best set or time** for a session from the gym or swim quest window, or from the Records tab. You don't need to log the whole workout.

| Record type (seed) | Measure | A PR needs | Unit stored |
|---|---|---|---|
| Squat, Bench Press, Deadlift, Overhead Press, Barbell Row | Estimated 1-rep max (e1RM) | ≥ **+2.5 kg** e1RM | grams |
| Pull-up | Max reps (bodyweight) | ≥ **+1 rep** | reps |
| Longest continuous swim | Distance | ≥ **+50 m** | metres |
| 50 m, 100 m, 400 m freestyle | Time | ≥ **1 s faster** | centiseconds |

- **e1RM** (Epley): 1 rep = the weight itself; 2–10 reps = `weight × (1 + reps ÷ 30)`. Sets above 10 reps are logged but can't count for a weight PR.
- The **first entry** of each record type is your baseline and gives no point (the P1 baseline week).
- The step is measured **from the last record that gave STR**, or from the baseline. Small gains add up: 100 → 101.5 → 102.5 kg pays at 102.5. The entry must also be a new best.
- Each qualifying PR gives **+1 STR** and **+20 XP**, at most **once per record type per week**, so bursts of tiny increments can't be farmed.
- You can add, rename or archive record types, and change their minimum steps (for example cable rows, or 200 m times).
- A wrong entry can be voided the same day, which also removes its STR point.
- An entry above 500 kg, 500 reps, 50 km or 4 hours is refused as a typing mistake.
- An archived type keeps its history and takes no new entries. What a type measures never changes.

### 5.5 DET: consistency streaks
**Streak milestones:** 3 · 7 · 10 · 21 · 30 · 45 · 60 · 90 days, then every 30 days (120, 150, 180, …).
Each milestone on each habit gives **+1 DET** and **+20 XP**, and pays **once ever per habit**. A milestone works like a personal record for consistency. If a streak breaks, you start counting again, and the next DET point comes when you pass your best. This stops a break-and-restart pattern from earning more than real consistency.

| Habit (seed) | A day counts when | Scheduled |
|---|---|---|
| **Wake at 06:00** | Awaken (D01) completed | Mon–Sat |
| **Sleep before 00:00** | Lights Out (D16) completed | Daily |
| **Morning DSA** | D02 completed | Mon–Sat |
| **German** | D17 completed | Mon–Sat, once classes start (expected March 2027) |
| **Self-care day** | All of C01–C05 completed that day | Daily |
| **Expense log** | D14 completed | Daily |

- A streak counts **scheduled days only**. An unscheduled day (for example Sunday for Wake at 06:00) skips without breaking it. EXCUSED and RESCHEDULED days skip. FAILED resets it to 0.
- You can turn any daily quest, or set of daily quests, into a tracked habit in the app. Past days count. A quest belongs to one habit only, also when that habit is switched off, so the same days never pay DET twice. The quests of a habit don't change afterwards.

Example: wake at 06:00 for 21 days in a row gives +4 DET (at 3, 7, 10 and 21 days).

### 5.6 Wealth: managed by you
- Wealth = the total of your **savings wallets**. It starts at **₹1,000**.
- The **Spending** wallet holds money for living costs (₹2,500 right now). It shows as *Budget left* and is **not** part of Wealth.
- Wealth changes only through entries you make: income into savings, a transfer into or out of savings, an expense paid from savings, or a reconcile adjustment. XP never creates money, and money never becomes stat points.

---

## 6. XP, levels, ranks, job and titles

### 6.1 Quest XP
| Difficulty | XP | Use |
|---|---|---|
| Micro | 5 | Two-minute self-care, Duolingo |
| Easy | 10 | Small habits, money tasks, to-dos |
| Normal | 20 | Focused 30–60 minute sessions |
| Hard | 40 | Deep work, training, Germany work |
| Major (Boss) | 100+ | Milestones. Main milestones may set a higher value. |

Germany quests sit one tier above their size, because Germany is the top priority. Duolingo (D21) is the exception: it is a small daily habit, so it stays at Micro.

**DSA pays by problem difficulty.** Morning DSA (D02) has no fixed XP. You enter how many problems of each difficulty you solved, and the quest pays the sum:

| Problem | XP each |
|---|---|
| Easy | 5 |
| Medium | 10 (2 × Easy) |
| Hard | 30 (3 × Medium) |

**Bonus quests pay by distance** (§8.8): each level reached replaces the one below.

A revision-only session, with no new problem, pays 5. Example: 1 easy + 1 medium = 15 XP. The same XP goes to INT.

A completed quest gives its XP to the global total. If the quest has a stat, the same XP also goes to that stat as attribute XP. Quests without a stat (money tasks, reviews, office tap-in) give global XP only.

### 6.2 Levels
- XP to go from level L to L+1 = **`3600 + 10 × L − 1800 ÷ L`**, rounded to the nearest 10 (halves up): 1,810, 2,720, 3,030, 3,190, 3,290, … 4,570 at level 99.
- The level is calculated from total XP. The curve is fixed in code, so past levels never shift.

**Goal:** about a week for the first level, 1.5 times that for the second, and level 100 in 3–4 years.

**Why this shape.** Weekly XP from real life stays roughly flat, unlike in a game where stronger characters earn more. A steep curve would therefore stall. The `1800 ÷ L` part gives the 1.5× jump at the start and then fades out. The `10 × L` part keeps every level slightly dearer than the one before.

On a scale where total XP growing as `(L − 1)^1` is linear and `(L − 1)^2` is quadratic, this curve averages about 1.3 over the first few levels, 1.2 by level 20–30 and 1.17 by level 100. Fixed powers were rejected at 75% completion: 1.2 takes 4.9 years to reach level 100, and 1.3 takes 7.7. A constant 1.2× per level would be exponential, and level 99 alone would cost tens of millions of times level 1.

**Pacing** (the seed list is about 2,600 XP a week at 100%, including roughly 3 to-dos a day; milestone XP comes on top and speeds this up a little):

| Completion | Level after 4 wk | 13 wk | 26 wk | 1 yr | 2 yr | 3 yr | 4 yr | Level 100 in |
|---|---|---|---|---|---|---|---|---|
| 60% | 3 | 7 | 13 | 24 | 45 | 65 | 83 | 4.9 years |
| 75% | 4 | 9 | 16 | 29 | 55 | 79 | 101 | **3.9 years** |
| 90% | 4 | 10 | 19 | 35 | 65 | 93 | 119 | 3.2 years |

At 75%, level 2 takes about 6.5 days and level 3 another 10. After that a level takes 11–13 days up to level 20, and 16 days near level 100. You reach level 10 in about week 14, level 20 in week 33, level 30 in week 52, level 40 (Job Change) in week 72, level 45 in week 82, level 60 in week 114 and level 75 in week 146.

### 6.3 Player rank, E → S (level + trial)
Your rank is the highest one whose level **and** trial are both met. A trial can be passed early. Rank never drops.

| Rank | Level | Trial | Reward |
|---|---|---|---|
| E | 1 | none | Title *E-Rank* |
| D | 10 | **First Gate**: 14 days in a row with ≥ 80% of mandatory quests done | Title *D-Rank* |
| C | 20 | Wake at 06:00 streak reaches 21 **and** 5 PRs logged | Title *C-Rank* |
| B | 30 | Wealth ≥ ₹1,00,000 **and** German A1 | Title *B-Rank* |
| A | 45 | 12 weeks in a row of Hold the Line (W08) **and** Technical Report #1 | Title *A-Rank* |
| S | 60 | Wealth ≥ ₹2,00,000 **and** (German B1 **or** first university application) | Title *S-Rank* |

### 6.4 Job
- **Job: None** at the start, as in the story.
- At **level 40**, the System issues the **Job Change Quest**: *clear the Daily Quest 14 days in a row*. Only days from the moment it is issued count.
- **Target: summer to winter 2028**, to line up with leaving for the master's in Germany. Level 40 fits this. Including the 14-day trial, and with daily use starting in January to March 2027, the Job Change lands in June–July 2028 at 75% completion, or October–December 2028 at 60%. If the curve is tuned in P9, keep this target.
- Reward: Job **"Ascendant"**, a title, and 200 XP.
- More job changes are parked until V2.

### 6.5 Daily Quest clear (the "Preparation" equivalent)
- The **DAILY QUEST** is the set of all mandatory **daily** quests scheduled today. Bills, reviews, goals and urgent quests are not part of it.
- **Clear** means every one of them is completed. Excused quests are allowed; at least one must be completed, and none failed.
- Reward: **+20 XP** and the `[DAILY QUEST CLEAR]` notification. A clear also counts toward the Job Change and the Penalty Zone.
- The **System streak** counts days with ≥ 80% of mandatory quests done. It feeds the D-rank trial and some achievements.
- **Rest days are skipped** in every "days in a row" count (Daily Quest clears, System streak, D-rank trial, Job Change): they neither add to a run nor break it. A cleared Sunday still pays its +20 XP.

### 6.6 What never happens
A missed quest **never** removes XP, levels, stat points, titles, rank or job. The only negative events are your own **undo** or a **correction**, each recorded with a reason, and a **lapse** that you report to the judge (§7.11). A lapse can lower a level or a stat. Titles, rank and job stay.

---

## 7. Quest rules

### 7.1 Categories
| Category | What it is |
|---|---|
| **Daily** | Recurring quests on chosen weekdays |
| **Weekly** | Monday–Sunday goals, usually checked automatically |
| **Monthly** | Money and review tasks for the calendar month (also used for fortnightly) |
| **Main** | One-off milestones grouped into chains, such as Operation Germany |
| **Urgent** | One-off with a hard deadline |
| **Side** | Optional extras. One that is offered on single days is a **bonus quest** (§8.8). |
| **To-do** | Your own quick tasks for a day (§7.9) |
| **System** | Created by the System: penalty, Penalty Zone, recovery, Job Change |

### 7.2 Quest fields
`name, description, category, chain + order, priority, difficulty, XP, stat (none / HP / INT / CHA), recurrence, start and end date, time start and end, deadline, deadline policy (soft or hard), mandatory, penalty on/off and amount, note required, note prompt, XP tiers (D02 only: XP per easy, medium and hard problem), auto-rule, money action, reminders, origin (seed / user / system / ai), status (active / paused / archived), sort order`.

STR and DET cannot be chosen as a quest's stat. They come only from records and streaks.

### 7.3 Statuses and the COMPLETE / FAIL buttons
| Status | Set by | XP | Penalty | Counts in adherence |
|---|---|---|---|---|
| `PENDING` | Generation | none | none | not yet |
| `COMPLETED` | **COMPLETE** tap, or a rule being met | once | none | yes, as done |
| `FAILED` | **FAIL** tap, the lock time passing, or a missed hard deadline | none | if it is a mandatory penalty quest | yes, as missed |
| `EXCUSED` | A rest, sick or pause day (§7.6). There is no excuse button. | none | none | no |
| `RESCHEDULED` | **Reschedule once**, for bonus quests and to-dos, at most 7 days later | none | none | no |

- **FAIL** asks for confirmation once, then fails the quest immediately. Any penalty appears straight away. A quest you never tap fails on its own at the lock time.
- **Undo** (until the lock time, or noon the next day for quests that never lock) returns a COMPLETED or FAILED quest to PENDING. It reverses the XP or voids the penalty, including a confirmed transfer. It takes back a Daily Quest clear only if the quest belongs to the Daily Quest, and a milestone only from a streak that the quest belongs to. A feat is the exception: its undo withdraws it (§7.11).
- **Correction** (up to 7 days after lock, reason required) changes FAILED to COMPLETED. It is recorded in `audit_log`. Past days are in the Week schedule.

- A quest that never locks (main milestones, Recovery, Job Change) can't be failed, because nothing could bring it back.
- **Reschedule** exists only for main quests with a due date, bonus quests and to-dos, and only **once** each. **Daily quests never move**, also not the optional ones. For a main quest it moves the due date to any later day. The editor can set a first due date, but not change one.

### 7.4 Recurrence
`once` · `weekly(days)` (daily = all 7 days) · `everyNDays(n, anchor)` · `everyNWeeks(n, anchor, day)` · `monthly(day | 'last')` · `period(week | month)`, each with optional start and end dates.

### 7.5 Generation and locking
- The tick creates instances lazily: today's quests plus the current week and month. Future days are projected for the schedule view and never stored.
- `UNIQUE(template_id, period_key)` prevents duplicate instances.
- Lock times: daily quests at 12:00 the next day, weekly on Monday 12:00, monthly on the 1st at 12:00, urgent at the deadline. Main milestones have soft deadlines: when overdue they show as *Overdue* and never fail.
- A weekly or monthly goal starts with the first **full** week or month after the quest is added or resumed, so installing the app on a Friday can't cost a weekly minimum. A side quest can't fail, so it is offered at once, and withdrawn when its month ends.
- A new or resumed daily quest starts today, or tomorrow when its time has already passed.

### 7.6 Rest days and overrides
- The default rest day is **Sunday**. Quests on a rest day give XP if done, never cost money, and don't count toward adherence. A missed rest-day quest still breaks its streak.
- **Overrides** (`rest`, `sick`, `emergency`, `travel`, `pause`) cover a date range and excuse the mandatory quests inside it. A weekly or monthly quest is excused only when the range covers its whole period. *Pause System* is for holidays. Days entered afterwards, for example after an illness, also excuse the quests that failed by themselves, for as long as those can still be corrected.
- An **urgent** quest keeps its real deadline: it can still be done during days off, and is excused only if the deadline passes inside them.
- Days off can end early. Today's quests come back, and the days already passed stay excused. Cancelled on the first day, everything comes back.

### 7.7 Auto-rules
`manual` · `count_completed(templates, min, period)` · `all_completed(templates, period)` · `all_of(rules)` · `adherence_at_least(pct, period)` · `wealth_at_least(₹)` · `savings_in_period_at_least(₹, period)` · `category_spend_at_most(categories, ₹, period)` · `penalties_at_most(n, period)` · `todos_planned(date, min)` · `export_done(period)` · `reconcile_done` (from the quest's own day) · `expense_logged(date)` · `daily_clear(date)` · `clears_in_a_row(n)` · `run_at_least(quest, n)` · `records_at_least(n)` · `best_at_least(record, value)` · `all_baselines` · `chain_completed` (every other milestone of the quest's own chain, without archived ones).

Limits (`adherence_at_least`, `category_spend_at_most`, `penalties_at_most`) look met from the first minute, so they are judged only at the lock. A quest that a rule completed reopens if an undo breaks the rule before the lock. Nothing else reopens it: a course fee paid from Savings later in the month leaves *Savings: Planned* complete.

A period quest completes as soon as its rule is met, and fails at lock if it is still unmet.

### 7.8 Money-action quests
Some quests carry a **money action**, such as *expense ₹4,000 Rent from Spending*. Tapping **COMPLETE** opens a prefilled form (amount, wallet, category, date), and saving it records the transaction and completes the quest in one step. Bills, send-home, pay-yourself-first, startup income and the month-end sweep all work this way (§8.6).

### 7.9 To-dos
- Add one with the **+ To-do** field at the top of Today: title, optional time, optional stat (HP, INT or CHA).
- To-dos are optional, **Easy 10 XP**, and never penalized. Only the first **5 to-dos a day** give XP, so trivial ones can't be farmed.
- Unfinished to-dos fail at lock, with no cost. You can also use *Move to tomorrow* (a reschedule).
- **Plan Tomorrow** (D15) completes itself as soon as tomorrow has ≥ 3 to-dos.

### 7.10 Editing
- Every instance **snapshots** its XP, stat, mandatory and penalty settings when it is created. Editing a template only changes future instances.
- A **milestone or urgent quest** has only one instance, so an edit, or archiving it, reaches that instance while it is still open. A resolved one never changes.
- Pause stops generation. Archive does the same and also hides the quest from the lists. A quest that is already on the list stays, and history always stays. There is no delete.
- Pausing a quest that a goal counts (gym → *Gym Minimum*, *Glow Up*) offers to pause those goals too, because they could no longer be met.
- What kind of quest it is never changes. Penalties are possible only on mandatory daily and weekly quests and on urgent quests.
- **Rewards are fixed.** XP, stat, skill and bonus point are chosen when a quest is added, and no edit changes them. The engine enforces it, not only the form.
- Every edit writes `audit_log`.

### 7.11 Feats: what no quest asked for
You beat a friend in a swimming race, reach 1000 on chess.com, or eat an ice cream. No quest covers it, so you report it: **Quests → Today → Report a feat**. A strict judge decides if it is a gain, nothing or a lapse, ranks it, and picks one or two stats.

| Rank | Meaning | XP |
|---|---|---|
| E | A small useful effort, an hour or a day | 10 |
| D | A small win or a new basic skill | 25 |
| C | A clear achievement, weeks of practice | 50 |
| B | Hard, months of steady work | 100 |
| A | Exceptional, years of work | 200 |
| S | Once in a lifetime | 400 |
| No reward | Ordinary life, chores, rest, luck, or a daily quest that is paid already | 0 |
| Minor lapse | One small slip, such as sweets | −10, or −10 and −1 |
| Serious lapse | Hours lost, or a duty skipped | −50, or −40 and −10 |
| Severe lapse | Dangerous, dishonest, or a collapse of discipline | −100, or −75 and −25 |

- **Two stats share a gain evenly.** Backstroke learned at rank E: +10 XP, INT +5 XP, STR +5 XP.
- **A lapse hurts mostly one stat.** The judge names first what really failed, and that stat pays almost everything. One bag of chips hardly changes the body, but it is weak willpower: −11 XP, DET −10 XP, HP −1 XP. The numbers are progress, and 500 XP make one point, so the app always writes "XP" behind them. The instance keeps the shares in `stat_xp`.
- **The instructions are `src/config/judge.ts`**: the player's life and goals, what counts as a lapse, how strict to be, and examples. They are the place to change its character. The model follows examples more than rules.
- **The judge is Qwen 3.5 2B** (Alibaba, Apache 2.0), an open model that runs in the app through `llama.rn`, the React Native version of llama.cpp. It needs no API key, no account and no internet.
- **Why this one.** Qwen 4 exists only with 35 billion parameters, about 20 GB, which no phone can hold. Virtual RAM doesn't help, because it is storage and far too slow for a model. The 2B file is 1.3 GB, and the phone needs that much free memory only while the judge thinks.
- **Installing the model.** It is too large for the APK, and the app has no internet permission. So the app opens the download in the browser, and you pick the finished file once. The app checks its size and keeps its own copy, and offers to replace it when the judge fails. The copy stays out of backups and of Android's cloud copy (`plugins/judge.js`). A new phone needs the download again.
- **The model chooses only the rank and the stats** (HP, INT, CHA, STR, DET). The XP per rank is fixed in `rules.ts` (`VERDICTS`), and the engine checks both. A feat never moves Wealth, and never gives a whole stat point directly.
- **At most 3 a day**, and one that you take back still counts. The verdict is recorded at once and is final, so nobody can ask again for a better one. Undo withdraws the feat. It can't be completed again, because a second report of the same thing would then pay twice.
- The judge believes what you write. It can't check it.
- **Context.** With the achievement, the judge gets your last three feats *of the same activity*, so that one thing isn't paid twice, and progress is. A shared word decides what is the same activity. Records and stats are left out: in tests they made this small model rank worse. That was tried again in 1.2.1 with the current level and stats, and reaching 1000 on chess.com became "No reward". So the instructions explain the scale once: everybody starts at 1, nothing falls below 1, what a point is worth, and what each size of lapse takes.
- **Practice time first.** Before the rank of a gain, the model writes how long an ordinary person must practise for this. That fixed most of the wrong ranks in a test with typical feats.
- **How good it is.** On 94 test reports, 86 verdicts were as expected and every lapse was found. Most of the others were one step too low, or a real effort that it called ordinary. Undo is there for that.
- A feat is a completed quest instance with the template id `FEAT` and the verdict as its note. It shows in Today and in the Log, can be undone until noon the next day, and is in every backup. It can't be rescheduled.
- The question and the reading of the answer are in `src/lib/verdict.ts`. A grammar lets the model write only a reason, a kind, the stats and a rank. An answer that still doesn't fit is refused, and nothing is recorded.

---

## 8. Daily schedule and quest catalogue (seed data)

This is seed data: inserted once at onboarding, then edited in the app. **Pen** = penalty-enabled. "via Wxx" = no daily penalty; the weekly minimum carries the penalty. **—** in the Stat column = global XP only.

### 8.1 Weekday and Saturday quests
| ID | Quest | Time | Days | XP | Stat | Mand. | Pen | Done when |
|---|---|---|---|---|---|---|---|---|
| D01 | **Awaken** | by 06:00 | Mon–Sat | Easy 10 | HP | Yes | **₹100** | Out of bed by 06:00. No social feed in the first block. *Streak: Wake at 06:00.* |
| D02 | **Morning DSA** | 06:30–07:30 | Mon–Sat | **By problem:** Easy 5, Medium 10, Hard 30 | INT | Yes | via W01 | At least one problem, or a revision set (5 XP). Enter the count per difficulty (§6.1). **Note:** pattern · complexity · mistake. *Streak.* |
| D03 | **Swim** | 07:30–08:30 | Mon–Sat | Normal 20 | HP | Yes | via W07 | 45–60 min. Option to log a swim record. |
| D04 | **Morning Fuel** | 08:30–09:00 | Daily | Easy 10 | HP | Yes | No | 5 eggs + 500 ml milk |
| D05 | **Office Tap-in** | 09:00–10:30 | Mon–Fri | Easy 10 | — | Yes | No | Attendance visit done |
| D06 | **Startup Execution** | 10:30–12:30 | Mon–Fri | Hard 40 | INT | Yes | via W05 | Task defined, Claude Code implemented, you reviewed, tested and committed. **Note:** what shipped. |
| D07 | **AI/ML Study** | 12:30–13:15 | Mon–Fri | Normal 20 | INT | Yes | via W02 | One roadmap topic. **Note:** the artifact (notes, code, diagram, experiment). |
| D08 | **LTM Office Work** | 14:30–17:30 | Mon–Fri | Normal 20 | INT | Yes | No | One measurable outcome noted, with **no company data** |
| D09 | **Strength Training** | 17:30–19:00 | Mon–Fri | Hard 40 | HP | Yes | via W04 | ≥ 30 min session (shortened sessions count). Option to log lift records. |
| D10 | **Evening Fuel** | 19:00–20:30 | Daily | Micro 5 | HP | Yes | No | 250 g chicken + 500 ml milk |
| D11 | **Evening Walk** | 20:30–21:00 | Mon–Sat | Easy 10 | HP | Yes | No | 30 min easy walk |
| D12 | **Close Work / Deep Study** | 21:00–22:15 | Mon–Fri | Normal 20 | INT | **Optional** | No | Pending work closed, or an AI project or research block |
| D13 | **Research Evening** | 22:15–22:45 | Mon, Wed, Fri | Normal 20 | INT | Yes | No | Paper notebook updated: problem · method · dataset · metrics · results · limitations |
| D14 | **Expense Log** | 22:45 | Daily | Easy 10 | — | Yes | No | Today's expenses entered, or *No spend* tapped. *Streak.* |
| D15 | **Plan Tomorrow** | 22:45 | Daily | Easy 10 | — | Yes | No | Auto: tomorrow has ≥ 3 to-dos |
| D16 | **Lights Out** | before 00:00 | Daily | Normal 20 | HP | Yes | **₹100** | In bed with screens off before midnight. The reminder fires at 23:30. *Streak: Sleep before 00:00.* |
| D17 | **German Practice** | TBD, 30–45 min | Mon–Sat, **from the day after G01** (expected March 2027) | Hard 40 | INT | Yes | **₹100** | Class, homework, vocab or listening. **Note:** what you covered. *Streak.* |
| D18 | **Weekend Project** | Sat 10:00–11:30 | Sat | Hard 40 | INT | Yes | via W03 | 60–90 min on the AI or startup project. **Note:** what changed. |
| D19 | **Easy Swim** | flexible | Sun | Easy 10 | HP | Optional | No | Recovery pace |
| D20 | **Weekly Review** | 19:00 | Sun | Normal 20 | — | Yes (rest day) | No | Week reviewed, templates adjusted, 3 goals set for next week |
| D21 | **Duolingo** | any time | Daily, **until G01 is completed** | Micro 5 | INT | Yes | No | One German lesson done. Stands in for D17 until classes start. |
| D22 | **Marinate Chicken** | 22:45 | Every 2 days, from 1 Jan 2027 | Micro 5 | HP | Yes | No | Curd and marinade, enough for the next 2 days. The editor can shift the nights. |

### 8.2 Self-care quests (CHA), every day including Sunday
| ID | Quest | Time | Days | XP | Stat | Mand. | Pen |
|---|---|---|---|---|---|---|---|
| C01 | **Brush (morning)** | 06:00 | Daily | Micro 5 | CHA | Yes | No |
| C02 | **Face Wash** | 06:00 | Daily | Micro 5 | CHA | Yes | No |
| C03 | **Body Wash** | 08:30 (shower after the swim) | Daily | Micro 5 | CHA | Yes | No |
| C04 | **Hair Oil** | 22:45 | Daily | Micro 5 | CHA | Yes | No |
| C05 | **Brush (night)** | 23:15 | Daily | Micro 5 | CHA | Yes | No |
| C06 | **Shampoo** | any day (suggested Sunday) | Weekly | Easy 10 | CHA | Yes | No |

### 8.3 Daily timeline as it appears in Today
`06:00` Awaken · Brush · Face Wash → `06:30` Morning DSA → `07:30` Swim → `08:30` Body Wash · Morning Fuel → `09:00` Office Tap-in → `10:30` Startup → `12:30` AI/ML → `14:30` LTM Work → `17:30` Strength Training → `19:00` Evening Fuel → `20:30` Walk → `21:00` Deep Study → `22:15` Research → `22:45` Expense Log · Plan Tomorrow · Hair Oil · Marinate Chicken (every 2nd night) → `23:15` Brush → `before 00:00` Lights Out. Duolingo appears under *Anytime*. To-dos appear at their own time, or under *Anytime*.

Sunday (rest day): self-care, Morning Fuel, Evening Fuel, Easy Swim, Weekly Review, Expense Log, Plan Tomorrow, Lights Out, and Duolingo until classes start. No penalties.

### 8.4 Weekly quests (Mon–Sun, lock Monday 12:00)
| ID | Quest | Rule | XP | Stat | Mand. | Pen |
|---|---|---|---|---|---|---|
| W01 | **DSA Minimum** | ≥ 3 × D02 | Normal 20 | INT | Yes | **₹100** |
| W02 | **AI Minimum** | ≥ 2 × D07 | Normal 20 | INT | Yes | **₹100** |
| W03 | **Weekend Project** | ≥ 1 × D18 | Normal 20 | INT | Yes | **₹100** |
| W04 | **Gym Minimum** | ≥ 3 × D09 | Normal 20 | HP | Yes | **₹100** |
| W05 | **Startup Minimum** | ≥ 3 × D06 | Normal 20 | INT | Yes | **₹100** |
| W06 | **Research Minimum** | ≥ 2 × D13 | Normal 20 | INT | Yes | No |
| W07 | **Swim Minimum** | ≥ 3 × D03 | Normal 20 | HP | Yes | No |
| W08 | **Hold the Line** | Week's mandatory adherence ≥ 85% | Hard 40 | — | Yes | No |
| W09 | **Arena: Codeforces** | 1 contest or virtual + upsolve ≥ 1 problem (manual) | Hard 40 | INT | Optional | No |
| W10 | **LeetCode Focus** | ≥ 2 focused LeetCode sessions (manual) | Normal 20 | INT | Optional | No |
| W11 | **Seal the Records** | Backup exported this week (auto) | Easy 10 | — | Yes | No |
| W12 | **Glow Up** | D09 ≥ 3 **and** D03 ≥ 3 **and** W13 complete | Hard 40 + **+1 CHA point** | CHA | Yes | No |
| W13 | **Self-Care Week** | Every C01–C06 instance this week completed | Normal 20 | CHA | Yes | No |
| W14 | **Under Budget Week** | Diet + Misc spend ≤ **₹1,675** (7 × ₹239.33) | Normal 20 | — | Yes | No |

Weekly penalties are dated Sunday. Under the daily cap, weekly minimums can cost at most ₹100 a week.

### 8.5 Fortnightly and monthly quests (money quests use money actions, §7.8)
| ID | Quest | When / rule | Money action | XP | Mand. | Pen |
|---|---|---|---|---|---|---|
| B01 | **Paper Complete** | Every 2 weeks: one paper fully noted | none | Hard 40 (INT) | Yes | No |
| M01 | **Payday: Salary** | Salary day | Income ₹26,700 → Spending | Easy 10 | Yes | No |
| M02 | **Startup Pay Saved** | Startup pay day | Income ₹20,000 → **Savings** | Normal 20 | Yes | No |
| M03 | **Pay Yourself First** | Salary day | Transfer ₹5,020 Spending → Savings | Normal 20 | Yes | No |
| M04 | **Send Home** | by the 5th | Expense ₹8,000, category *Send Home* | Normal 20 | Yes | No |
| M05 | **Pay Rent** | by the 5th | Expense ₹4,000, category *Rent* | Easy 10 | Yes | No |
| M06 | **Home & Wi-Fi** | by the 5th | Expense ₹2,000, category *Home & Wi-Fi* | Easy 10 | Yes | No |
| M07 | **Electricity Bill** | by its due date | Expense ₹500 (enter the actual amount), category *Electricity* | Easy 10 | Yes | No |
| M08 | **Savings: Planned** | Wealth grew ≥ **₹25,000** this month (auto) | none | Major 100 | Yes | No |
| M09 | **Savings: Minimum** | Wealth grew ≥ **₹17,000** this month (auto) | none | Hard 40 | Yes | No |
| M10 | **Budget Discipline** | Diet ≤ ₹6,180 **and** Misc ≤ ₹1,000 (auto) | none | Normal 20 | Yes | No |
| M11 | **Sweep the Leftovers** | Month end | Transfer the unspent Diet + Misc budget, Spending → Savings | Easy 10 | Optional | No |
| M12 | **Reconcile** | Month end | Enter real bank and cash balances; differences become adjustments | Easy 10 | Yes | No |
| M13 | **Clean Month** | Zero penalties this month (auto) | none | Hard 40 | Yes | No |
| M14 | **Monthly Review** | Last Sunday | none | Normal 20 | Yes | No |
| M15 | **CodeChef Practice** | Any time (manual) | none | Normal 20 (INT) | Optional | No |

### 8.6 Main quest chains
Main milestones have **soft** deadlines: an overdue one shows as overdue and never fails or costs money.

**MQ1 · Operation Germany** (Critical, always shown first)
| # | Milestone | Deadline | XP | Unlocks |
|---|---|---|---|---|
| G01 | Start the German course | **31 Mar 2027** | 100 | Activates D17 and retires D21 (Duolingo) |
| G02 | Pay each course installment (not in the seed data: add an urgent quest for each) | per installment | 20 each | none |
| G03 | German **A1** complete | TBD | 100 | Skill *German A1* (+1 INT) |
| G04 | German **A2** complete | TBD | 100 | Skill *German A2* (+1 INT) |
| G05 | German **B1** complete (Goethe, telc or ÖSD) | TBD | 200 | Skill *German B1* (+1 INT), title *Sprachbrücke* |
| G06 | Target intake decided (semester and year) | TBD | 40 | none |
| G07 | Shortlist ≥ 10 programs with a requirements sheet | TBD | 40 | none |
| G08 | APS documents gathered | TBD | 40 | none |
| G09 | APS application submitted (a milestone, because the date is not known yet; add an urgent quest once it is) | TBD | 40 | none |
| G10 | APS certificate received | TBD | 100 | Title *Verified* |
| G11 | CV in German/Europass format | TBD | 40 | none |
| G12 | Statement of Purpose final | TBD | 40 | none |
| G13 | Letters of recommendation secured | TBD | 40 | none |
| G14 | Each application submitted (repeatable) | per program | 40 | First one: title *Applicant* |
| G15 | All applications submitted | TBD | 100 | none |
| G16 | Admission letter | — | 200 | Title *Admitted* |
| G17 | Education financing secured (loan and/or blocked account) | TBD | 100 | none |
| G18 | Visa appointment booked | TBD | 40 | none |
| G19 | Visa granted | — | 100 | none |
| — | **Chain complete: Departure** (every milestone in this chain, also ones you add) | — | **500** | Title *Gatebreaker* |

**MQ2 · Annual Treasury**: the Wealth ladder in §11.6. Target ₹2L (base) or ₹3L (stretch) by 31 Dec 2027.

**MQ3 · Engineer's Path**
| Milestone | XP | Unlocks |
|---|---|---|
| 50 / 150 / 300 DSA sessions | 40 / 100 / 200 | Titles *Pattern Seeker* / *Problem Slayer* / *Code Sage* |
| Codeforces rating ≥ 1200 / 1400 / 1600 | 100 / 100 / 200 | Last one: title *Arena Veteran* |
| AI stages 1–6, each with an artifact: Foundations, PyTorch, Transformers, LLMs & RAG, Agents & MCP, Evaluation & LLMOps | 100 each | One skill each (+1 INT) |
| First paper noted / 10 papers | 40 / 100 | Titles *Deep Diver* / *Scholar* |
| First baseline reproduced | 100 | Title *Reproducer* |
| Technical Report #1 (within 12 weeks), then one every 8–12 weeks | 200 each | First one: title *Author* |

**MQ4 · Physical Development**
| Milestone | XP | Unlocks |
|---|---|---|
| P1 Baseline week: one entry for every record type | 20 | Starts STR tracking |
| P2 12 weeks in a row of W04 | 100 | Title *Iron Will* |
| P3 10 PRs / 50 PRs | 100 / 200 | Titles *Record Breaker* / *Limit Breaker* |
| P4 Deadlift e1RM ≥ 120 kg | 100 | none |
| P5 Continuous swim ≥ 1 km / 2 km | 40 / 100 | Title *Tidebreaker* at 2 km |

**MQ5 · Startup Ascension**: milestones you define (MVP, first user, first revenue), 100 XP each.
**MQ6 · LTM Professional**: delivery milestones you define (for example Azure SRE Agent work), 40 XP each. No confidential data.

### 8.7 Urgent quests
Created when a deadline appears. Default: Normal 20 (Hard 40 for Germany items), **penalty ₹100**, reminders 3 days, 1 day and 3 hours before (§15). STATUS also shows it from 3 days before. If failed, the System adds a **Recovery** quest. Examples: a course installment, an APS or university deadline, a fee or bill, a document renewal.

### 8.8 Side quests (optional, never penalized, each offered once a month)
Finish an online course (Hard 40, INT) · Portfolio or GitHub update (Normal 20, INT) · Technical blog post (Hard 40, INT) · Open-source PR merged (Hard 40, INT) · Full-stack practice (Normal 20, INT) · Mock interview (Hard 40, INT) · Haircut or grooming (Easy 10, CHA).

**Bonus quests** are side quests offered on **Saturday and Sunday**, listed under *Bonus* in Today. You enter the distance, and the XP (HP) follows from the level it reaches. Unanswered ones are withdrawn without a trace. The last level shows as *???* until you reach it once, and unlocks a hidden title. The levels are fixed in `BONUS_LEVELS`.

| ID | Quest | 40 XP | 70 XP | Secret: 120 XP and a title |
|---|---|---|---|---|
| Q01 | **Long Run** | 10 km | 15 km | 20 km |
| Q02 | **Long Swim** (one session) | 1.5 km | 2 km | 3 km |
| Q03 | **Long Ride** | 30 km | 50 km | 80 km |

### 8.9 System quests
| ID | Quest | Trigger | Reward |
|---|---|---|---|
| X01 | **Penalty Transfer** | A penalty is created | Confirm or waive. No XP. |
| X02 | **Survive the Penalty Zone** | Penalty Zone (§10.4) | Clear the Daily Quest: Hard 40. First time: title *Comeback*. |
| X03 | **Recovery: \<urgent name\>** | An urgent quest failed | Normal 20, no penalty |
| X04 | **Job Change Quest** | Level 40 | Job *Ascendant* + 200 XP |

---

## 9. Rewards catalogue

### 9.1 Where XP and stat points come from
| Source | XP | Stat effect |
|---|---|---|
| Daily, weekly and monthly quests | 5–100 | Attribute XP for HP, INT or CHA (500 = +1) |
| Weekend bonus quests | 40–120, by distance | The same XP to HP |
| To-dos (first 5 a day) | 10 | Optional HP, INT or CHA attribute XP |
| Feats (at most 3 a day, §7.11) | 10–400 by rank, 0, or −10 to −100 for a lapse | The same XP, shared by one or two of the five stats |
| Daily Quest clear | 20 | none |
| **PR** | 20 | **+1 STR** |
| **Streak milestone** | 20 | **+1 DET** |
| **Glow Up week** | 40 | **+1 CHA** |
| **Skill unlocked** | from its milestone | **+1 INT** |
| Main milestones | 20–500 | per milestone |
| Wealth ladder | 100–1,000 | none (Wealth is money) |

### 9.2 Achievements and titles
Each unlocks once, except ↻ (repeatable). 🔒 = hidden quest, shown as "???" until unlocked. Titles are cosmetic: equip one to show it on STATUS.

| Key | Title | Condition |
|---|---|---|
| AWAKENED | The Awakened | Onboarding done |
| FIRST_STEP | First Step | First quest completed |
| FIRST_CLEAR | Daily Clear | First Daily Quest clear |
| CLEAN_SWEEP | Clean Sweep | 7 Daily Quest clears in a row |
| SPARK / EMBER / WILDFIRE / ETERNAL_FLAME | streak titles | System streak 7 / 30 / 100 / 365 |
| EARLY_RISER | Early Riser | Wake at 06:00 streak 30 |
| SLEEP_GUARDIAN | Guardian of Sleep | Sleep before 00:00 streak 30 |
| 🔒 DAWN_WALKER | Dawn Walker | Wake at 06:00 streak 90 |
| WELL_KEPT | Well Kept | First Self-Care Week |
| GLOW_UP | Glow Up | First Glow Up week |
| 🔒 MAGNETIC | Magnetic | 12 Glow Up weeks |
| CHARISMATIC | Charismatic | CHA 25 |
| FIRST_RECORD | First Record | First PR |
| RECORD_BREAKER / LIMIT_BREAKER | Record Breaker / Limit Breaker | 10 / 50 PRs |
| 🔒 HUNDRED_CLUB | Hundred Club | Any lift e1RM ≥ 100 kg |
| IRON_INITIATE / IRON_BODY / IRON_WILL | Iron titles | 10 / 50 gym sessions / 12 weeks of W04 |
| TIDE_WALKER / TIDEBREAKER | Swim titles | 25 swims / 2 km continuous |
| 🔒 HORIZON_BREAKER / DEEP_CURRENT / ENDLESS_ROAD | Bonus titles | Run 20 km / swim 3 km / ride 80 km |
| PATTERN_SEEKER / PROBLEM_SLAYER / CODE_SAGE | DSA titles | 50 / 150 / 300 DSA sessions |
| INTO_THE_ARENA / ARENA_REGULAR / ARENA_VETERAN | Arena titles | First contest / 10 contests / rating 1600 |
| BUILDER / FOUNDERS_GRIND | Startup titles | 50 / 200 startup blocks |
| DEEP_DIVER / SCHOLAR / REPRODUCER / AUTHOR | Research titles | MQ3 milestones |
| SPRACHBRUECKE / VERIFIED / APPLICANT / ADMITTED / GATEBREAKER | Germany titles | MQ1 milestones |
| COMEBACK | Comeback | First Penalty Zone survived |
| CLEAN_MONTH ↻ | Clean Month | A month with 0 penalties and ≥ 80% adherence |
| FRUGAL | Frugal Strategist | 3 months in a row of M10 |
| 🔒 UNDER_THE_LINE | Under the Line | 4 Under Budget Weeks in a row |
| Wealth titles | First Reserve … Sovereign Treasury | §11.6 |
| E_RANK … S_RANK | Rank titles | §6.3 |
| ASCENDANT | Ascendant | Job Change |
| LEVEL_10 / 25 / 50 / 75 / 100 | Level badges | Level reached |

### 9.3 Skills (each gives +1 INT)
German A1, German A2, German B1, ML Foundations, PyTorch, Transformers, LLMs & RAG, Agents & MCP, Evaluation & LLMOps, plus any skill you add as a milestone.

---

## 10. Penalties catalogue

### 10.1 Every penalty
| ID | Trigger | Money | Other effect |
|---|---|---|---|
| P1 | Awaken (D01) failed | ₹100 | Wake streak resets |
| P2 | Lights Out (D16) failed | ₹100 | Sleep streak resets |
| P3 | German Practice (D17) failed | ₹100 | German streak resets |
| P4–P8 | W01 DSA, W02 AI, W03 Weekend Project, W04 Gym or W05 Startup minimum failed | ₹100 (dated Sunday) | none |
| P9 | An urgent quest missed its deadline | ₹100 | Recovery quest X03 |
| P10 | Any other mandatory quest failed (self-care, diet, money tasks, …) | ₹0 | Its streak resets, adherence drops, and it can trigger the Penalty Zone |
| P11 | Penalty Zone | ₹0 extra | Red banner + X02 |
| P12 | Your own quest with the penalty switched on | your amount | Same caps |

### 10.2 Caps
| Setting | Default |
|---|---|
| Per failed penalty quest | ₹100 |
| Per day | ₹100 |
| Per month | **min(₹500, 10% of that month's Spending budget)**: ₹500 in a normal month (budget ₹21,680), **₹250** in the current ₹2,500 survival month |
| Optional quests, rest days, days off, rescheduled | ₹0, always |

- `amount = min(₹100, day room, month room)`. It is fixed when created. Room counts **every** penalty created that day or month, waived ones included, so history never shifts.
- A ₹0 result is stored as `capped`, so the miss stays visible.
- Catch-up order: date, then sort order, then id. That keeps results deterministic.

### 10.3 Flow
1. A **FAIL** tap or the tick creates the penalty as `pending`. The red **[PENALTY]** window appears: *"₹100 · Transfer Spending → Savings"*.
2. **CONFIRM** records the transfer. Your spending money drops by ₹100 (that is the sting), and Wealth rises by ₹100 (the money is forced into savings, not lost).
3. **WAIVE** needs a reason: emergency, illness, wrong status, or other. Waives are listed in the Log.
4. If Spending has less than the amount, CONFIRM is disabled until the next payday.
5. The app **never moves real money** and never moves recorded money without your tap. You make the real bank transfer yourself.
6. An undo or correction voids the penalty and reverses a confirmed transfer.

### 10.4 Penalty Zone
- **Trigger:** on a non-rest day, ≥ 2 penalty quests fail, or mandatory adherence falls below 50%.
- **Effect:** the next non-rest day shows **[WARNING] PENALTY ZONE** in red, and adds X02. To survive, clear that day's Daily Quest.
- **Survive:** Hard 40 XP. The first survival gives the title *Comeback*.
- **Fail:** it is recorded. No extra money is taken, and zones don't stack.

### 10.5 Never penalized
Optional, side and to-do quests; rest days; excused or rescheduled quests; main milestones; money and review quests; anything over the caps. Nothing already earned is ever taken away.

---

## 11. Money: expense tracker and Wealth

### 11.1 Wallets
| Wallet | Kind | Counts in Wealth | Purpose | Opening balance |
|---|---|---|---|---|
| **Spending** | spending | No | Salary lands here. Bills, send-home, diet and misc are paid from it, and so are penalties. | **₹2,500** (what is left this month; enter the real figure on launch day) |
| **Savings** | savings | **Yes** | All savings: ₹5,020 from salary, ₹20,000 from the startup, penalties, leftover sweeps | **₹1,000** |
| *Optional, add when needed:* Germany Fund, Emergency, Investments (FD/RD/MF) | savings | Yes | Earmarks inside your savings. **Not built:** the app has the two wallets above. | ₹0 |

Savings wallets are **locked**: spending from them or moving money out asks for a second confirmation and a reason.

### 11.2 Monthly budget (from your sheet, 30-day month)
| Item | Monthly | Per day | Paid from | Category kind |
|---|---|---|---|---|
| **Income: salary** (take-home) | **₹26,700** | | → Spending | income |
| **Income: startup** | **₹20,000** | | → **Savings** | income |
| Send home (mandatory) | ₹8,000 | | Spending | fixed |
| Rent | ₹4,000 | | Spending | fixed |
| Furniture + Wi-Fi + home essentials | ₹2,000 | | Spending | fixed |
| Electricity | ₹500 | | Spending | fixed |
| **Fixed commitments** | **₹14,500** | | | |
| Diet (5 eggs ₹35 + milk ₹66 + 250 g chicken and curd ₹105) | ₹6,180 | **₹206** | Spending | daily |
| Miscellaneous reserve | ₹1,000 | **₹33.33** | Spending | daily |
| **Daily spending target (diet + misc)** | | **₹239.33** | | |
| **Planned savings from salary** | **₹5,020** | ₹167.33 | Spending → Savings | transfer |
| **Planned savings from startup** | **₹20,000** | | straight into Savings | income |
| **Total saved per month** | **₹25,020** | | | |
| Budget check (salary − fixed − diet − misc − salary savings) | **₹0** | | | |

- Every amount is editable per month in the `budgets` table. A month you don't edit copies the previous one.
- **Survival month (now):** when you begin after this month's payday, the budget until the next one is one *Survival* line of **₹2,500** covering every category.
- Extra categories that are not budgeted: *Germany/Education* (usually paid from Savings or a Germany Fund) and *Other*.

### 11.3 The daily expense tracker (Wallet tab)
- **Quick add:** an amount keypad, category chips (Diet and Misc first), optional note, date defaults to today. Two taps for a normal expense.
- **Today:** spent on Diet + Misc against **₹239**, shown as *"₹X under target, saved"* or *"₹X over target"* (over uses the red colour).
- **This month:** a bar per category, spent against budget with a pace marker (budget × days passed ÷ days in the month), and **projected month-end savings** = planned ₹25,020 + (variable budget so far − variable spend so far).
- **Wealth** (savings), **Budget left** (Spending), and the transaction list with filters, **Reconcile** and **CSV export**.
- Logging an expense completes **D14 Expense Log** for the day. You can also tap *No spend*.

**As built in P4:** the Wallet has four views. *Today* holds quick add, the daily target, balances and the Wealth goals. *Month* holds the category bars and the budget editor. *History* holds the transactions, reversals and CSV export. *Reconcile* sets the real balances, and doing that on or after the last day of the month completes M12. An edited budget applies from the current month on. A quest's own thresholds, such as M10 and W14, stay as seeded until the template editor in P6. STATUS shows a reminder when the last backup is 7 or more days old.

The on-track meter follows a straight line by day from the opening Wealth on 1 January to each goal on 31 December 2027.

### 11.4 Monthly money loop
1. **Payday:** M01 records salary into Spending. M03 moves ₹5,020 to Savings. M02 records the startup ₹20,000 straight into Savings.
2. **By the 5th:** M04 Send Home ₹8,000, M05 Rent, M06 Home & Wi-Fi, M07 Electricity, one tap each (money actions).
3. **Every day:** quick-add expenses, and D14 Expense Log at night.
4. **Every week:** W14 Under Budget Week.
5. **Month end:** M11 sweeps leftover Diet + Misc into Savings, M12 reconciles, M08, M09, M10 and M13 evaluate themselves, and M14 Monthly Review.

### 11.5 Money rules
- **Integer paise** only (`₹100 = 10000`). Display uses Indian grouping (`₹1,00,000`).
- Transactions are **immutable**. To fix one, add a reversal and enter it again.
- Wallet balance = money in − money out. **Wealth = sum of savings wallets.** Total tracked money = sum of all wallets, and no transfer ever changes it.
- Effect on Wealth: income into Savings **+**, Spending → Savings transfer **+**, Savings → Spending transfer **−**, expense from Savings **−**, transfer between two savings wallets 0, adjustment ±.
- **Monthly savings** = Wealth at month end − Wealth at month start. M08 and M09 use this.
- Amount check: > ₹0 and ≤ ₹1,00,00,000. The app refuses a future date.

### 11.6 Wealth goal and ladder (MQ2)
- At ₹25,020 a month from ₹1,000 (first full month January 2027): ₹1L in month 4, ₹2L in month 8, and **₹3L by month 12 (≈ ₹3,01,000 by Dec 2027)**.
- Base ₹2L needs ≥ ₹16,584 a month (M09 minimum: ₹17,000). Stretch ₹3L needs ≥ ₹24,917 a month (M08 planned: ₹25,000). The planned ₹25,020 clears it with ₹103 a month to spare.
- If the startup pay stops, salary savings alone are ₹5,020 a month, so Wealth would only reach ≈ ₹61,000 by Dec 2027. The on-track meter will show this.
- STATUS and Wallet show an **on-track meter**: expected = `1,000 + (target − 1,000) × months passed ÷ 12`, compared with actual Wealth.

| Wealth reaches | XP | Title | Planned month |
|---|---|---|---|
| ₹25,000 | 100 | First Reserve | 1 |
| ₹40,000 | 150 | Wealth Builder | 2 |
| ₹50,000 | 200 | Financial Discipline | 2 |
| ₹75,000 | 250 | Steady Hand | 3 |
| ₹1,00,000 | 300 | Lakh Club | 4 |
| ₹1,50,000 | 400 | Treasury Keeper | 6 |
| ₹2,00,000 | 500 | Vault Warden *(base)* | 8 |
| ₹2,50,000 | 600 | Iron Vault | 10 |
| ₹3,00,000 | 1,000 | Sovereign Treasury *(stretch)* | 12 |

Each milestone fires **once**. Dropping below it and rising again does nothing.

---

## 12. Data model (SQLite via Drizzle)

Static definitions live in code (`src/config`): the XP curve, streak ladder, achievements, ranks and job. Everything you edit or earn lives in the database.

| Table | Key columns | Notes |
|---|---|---|
| `settings` | key PK, value JSON | Name, timezone, grace hour (12), rest days, penalty settings, notifications, equipped title, onboarding, `last_tick_date`, seed version |
| `quest_chains` | id, key, name, priority, sort_order, completion_xp, completion_achievement, status | MQ1–MQ6 |
| `quest_templates` | id, key, chain_id, name, description, category, priority, difficulty, xp, stat, recurrence JSON, start_date, end_date, time_start, time_end, deadline_at, deadline_policy, mandatory, penalty_enabled, penalty_paise, requires_note, note_prompt, xp_tiers JSON NULL, rule JSON, money_action JSON, reminders JSON, origin, status, sort_order, timestamps | Seed data from §8. To-dos are `category = todo`, `recurrence = once`. |
| `quest_instances` | id, template_id, chain_id, period_key, scheduled_date, time_start, lock_at, *snapshot:* name, category, difficulty, xp, stat, mandatory, penalty_enabled, penalty_paise, requires_note, xp_tiers; tier_counts JSON NULL, distance_m NULL, stat_xp JSON NULL (feats), status, status_reason, note, completed_at, resolved_at, rescheduled_from_id, on_rest_day, transaction_id | `UNIQUE(template_id, period_key)` |
| `streak_habits` | id, name, template_ids JSON, active | Seed data from §5.5 |
| `record_types` | id, name, measure (e1rm/reps/distance/time), min_step, active | Seed data from §5.4 |
| `record_entries` | id, record_type_id, date, weight_g, reps, distance_m, time_cs, voided, created_at | Append-only. A PR is calculated, not stored. |
| `xp_events` | id, at, day, amount, source_type, source_id, **idem_key UNIQUE**, reason | Append-only |
| `stat_events` | id, at, day, stat (HP/INT/CHA/STR/DET), kind (`attr_xp` · `point`), amount, source_type, source_id, **idem_key UNIQUE**, reason | Points come from PRs, streak milestones, Glow Up and skills |
| `wallets` | id, key, name, kind (`spending` · `savings`), locked, target_paise, sort_order, archived | Seed data: Spending, Savings |
| `budget_categories` | key PK, name, kind (fixed/daily/income/transfer/unbudgeted), default_paise, sort_order | Seed data from §11.2 |
| `budgets` | month, category_key, limit_paise; PK(month, category_key) | The survival month uses one `all` line |
| `transactions` | id, occurred_on, created_at, type, amount_paise > 0, from_wallet_id, to_wallet_id, category_key, note, reverses_id, penalty_id, instance_id, idem_key UNIQUE NULL | Never updated or deleted |
| `penalties` | id, instance_id **UNIQUE**, incurred_on, amount_paise, status (pending/confirmed/waived/capped/voided), waive_reason, transaction_id, timestamps | none |
| `achievement_unlocks` | id, key UNIQUE (`CLEAN_MONTH#3` for repeats), unlocked_at, source | none |
| `day_overrides` | id, start_date, end_date, kind, reason | none |
| `audit_log` | id, at, entity, entity_id, action, before, after, reason | Edits, corrections, waives, imports, voids |

**Calculated, never stored:** level, XP within the level, all six stats, balances, Wealth, budget left, streaks, best streaks, PRs, adherence, rank, job.

**Ready for V2 and V3:** `origin = ai` on templates, `source_type` such as `health_connect` or `voice` on events, and new rule kinds through the rule registry. A `quest_proposals` table is added only in V2.

**As built in P2:** ids are readable text (`D01:2027-01-04`), so the primary key is also the idempotency key. Column names follow the engine types in `src/engine/types.ts`, and the build fails if the two drift apart. A quest's chain is a plain column (`germany`, `engineer`, `physical`), so there is no `quest_chains` table. Timestamps are local `YYYY-MM-DDTHH:MM` text.

The app keeps the whole state in memory and saves each action before showing it. If a save fails, nothing changes.

---

## 13. Screens

Bottom tabs: **STATUS · QUESTS · WALLET · RECORDS · LOG**. The gear icon on STATUS opens Settings.

**Onboarding:** *"You have been chosen by the System."*, what the System is for, and the question whether you accept being a Player. **Refuse** answers that a coward does not become a Player, with an **Exit** button that closes the app. The next start asks again. The same first screen restores a backup, for a new phone. **Accept** → *Welcome, Player* → name → opening balances (**Savings ₹1,000** = Wealth, **Spending ₹2,500** = survival budget until payday) → pay dates → review of the quest rules and rest day → title *The Awakened*. The app asks for the notification permission right after it. The app lock is in Settings.

- **The journey starts on 1 January 2027** (`JOURNEY_START` in `rules.ts`). Weekly goals follow on Monday 4 January, the first full week.
- **A game begun before that date is a trial.** It plays by all the normal rules, from the first day. STATUS shows the days left.
- **On day 1 the trial is replaced by a new game**, at midnight or whenever the app is next opened. XP, stats, quests and their edits, records, streaks, money and history all go. Four things stay: the name, the opening balances, the pay dates, and the phone settings (sound, notifications, app lock). It happens once, by itself, and no copy of the trial is kept. A game begun on or after day 1 can never be reset this way, and neither can one that an older version already played past that date (`newJourney` in `onboarding.ts`, run by `db/game.ts`).
- Reminders for day 1 and later are planned from the new game, so they are right even if the app stays closed that morning.
- A trial backup restored after day 1 also becomes a new game.
- Quests whose time has already passed today start tomorrow, so installing in the evening can't fail Awaken.
- If this month's payday has passed, what is left in Spending becomes the survival budget for the month.

**STATUS**
- The Status window: NAME · LEVEL · JOB · TITLE · RANK, the XP bar, and the six stats (HP · INT · CHA · STR · DET · **WEALTH ₹**). Each stat shows a small *next point* hint: attribute XP progress, the next streak milestone, or the latest PR.
- **DAILY QUEST** summary: `[7/14]` mandatory quests done, countdown to midnight, next quest.
- **Wallet strip:** today's spend vs ₹239, budget left, Wealth on-track.
- **Alerts:** pending penalties, Penalty Zone, urgent quests due within 3 days, backup due, Job Change available.
- **Main quests:** chain progress, Operation Germany first.
- **Morning report** (first open of the day): yesterday's result, XP, money and streaks.

**QUESTS**
- **Today** (default): **+ To-do** field at the top, then the full list (daily, self-care, to-dos, money tasks due) grouped by Morning, Midday, Evening, Night and Anytime. Each row shows time, name, XP, stat icon, red ₹ tag for penalty quests, and status.
- **Tap a row → QUEST INFO → COMPLETE or FAIL** (§14.4).
- Other segments: **Week** (7-day schedule with rest days and overrides) · **Weekly** · **Monthly** · **Main** · **Urgent** · **Side** · **Templates** (create, edit, pause, archive).

**As built in P3:** Today also has a **Still open** group for earlier quests that can still be answered: last night's until noon, and money tasks until the month ends. The Week, Month, Main and Side lists already work, because their quests need COMPLETE too. Week schedule, Urgent and Templates arrive in P6. A money quest asks for its amount; wallet, category and date arrive with the full form in P4. The Wallet strip arrives in P4, and main-quest progress on STATUS in P6.

**As built in P6:** eight lists: *Today · Week · Goals · Month · Main · Urgent · Side · Edit*. *Week* shows seven days, past or ahead, with rest days and days off; days ahead are worked out and never stored. *Edit* holds the repeating quests. Milestones and urgent quests are edited from QUEST INFO, and archived ones come back from *Edit → Archived*. The editor covers name, details, days, day of the month, times, reward, stat, mandatory, penalty, note prompt, due date, deadline, usual amount and the numbers of a goal. Not editable: XP per DSA problem, fortnightly schedules, and what a goal counts. A new weekly or monthly goal is ticked by hand. STATUS shows progress per chain, urgent quests from 3 days before, and running days off.

New windows open one at a time (morning report, LEVEL UP, RANK UP, JOB CHANGE, PENALTY). Smaller news shows for 5 seconds in a banner that never blocks taps.

**WALLET**: §11.3.

**RECORDS** (the inventory)
- **Records:** a *+ Log record* button, a card per record type (best, last, history sparkline), and a PR badge on new bests.
- **Streaks:** each habit with its current streak, best streak and next DET milestone.
- **Achievements, titles** (equip one) and **skills**. Hidden achievements show as "???".
- **Rank and Job:** trial progress.

**As built in P5:** the tab has two views, *Records* and *Streaks*. Record types and habits are edited there, not in Settings. The gym quest offers the lifts and the pool quest offers distances and times (`RECORD_QUESTS`). QUEST INFO shows the count of a weekly goal such as Glow Up. 

**As built in P7:** four views: *Records · Streaks · Titles · Rank*. *Titles* lists what is unlocked, to wear one, and what is locked, with its progress. A count of days or weeks in a row shows the current run until its goal was reached once. Any unlock can be worn, also a level badge. *Rank* shows each part of every trial, the Job Change and the skills. A milestone you add can be marked as a skill, which then has the name of the milestone. A new rank or job opens its own window.

**LOG** (System history)
- A filterable timeline of everything: quests, XP, level-ups, stat changes with their reasons, PRs, streak milestones, penalties, transactions, achievements, corrections.
- Charts: weekly adherence (12 weeks), XP per day (30 days), the six stats over time, Wealth against the ₹2L and ₹3L paths, monthly spend by category.

**As built in P7:** two views, *History* and *Charts*. The history is rebuilt from the stored events (`log.ts`) and never stored itself. It shows 3 days at a time, newest first, with the filters All, Quests, Stats, Levels & titles, Money and Changes. A stat change is on the line of the quest, record or streak that caused it. The charts are columns drawn with plain views, so no chart library is needed; tap or slide to read one. They begin on the first day of the game.

**Settings:** name, timezone, grace hour, rest days, pay dates, budgets, penalty settings, record types, streak habits, notifications, app lock, **Export/Import**, version. *Reset all* needs you to type `RESET` and makes a backup first.

**As built in P8:** Settings holds the backup, the restore, notifications, the app lock and sound. Pay dates and quest penalties are edited on the quests, budgets in the Wallet, record types and streaks in Records. **Not built:** changing the name, time zone, grace hour, rest days and penalty caps, and *Reset all* (Android's *Clear storage* does that).

---

## 14. Visual design: the System window

### 14.1 Palette (neon blue on true black)
| Token | Hex | Use |
|---|---|---|
| `void` | `#000000` | App background (true black) |
| `navy` | `#020720` | Panel fill |
| `navyDeep` | `#08206E` | Header bar, pressed state, bar track |
| `systemBlue` | `#1F51FF` | Borders, glow, bar fill, primary buttons |
| `glowBlue` | `#4F9BFF` | Headings, numbers, icons |
| `text` | `#EAF1FF` | Body text |
| `muted` | `#8FA6DC` | Secondary text |
| `danger` | `#FF5468` | **Only** for penalties, FAIL, the Penalty Zone, overdue urgent quests and over-budget figures |

Contrast on `navy`: text 17.6 · muted 8.2 · glowBlue 7.1 · danger 6.4 · systemBlue 3.5 (`systemBlue` is for borders and fills, never for text). Button text on `systemBlue`: 5.0.

All stats share the blue colour, as in a monochrome status window. Each stat is told apart by **label and icon**: HP heart, INT book, CHA sparkle, STR dumbbell, DET flame, Wealth ₹.

### 14.2 The window (`Panel`, used everywhere)
- Thin 1 px `systemBlue` border with 2–4 px corners and a neon glow: a bright rim, a wide halo and a little light inside (`glow` in `theme.ts`, a `boxShadow`). Primary buttons, chosen options and bars glow too. Headings and numbers have the same light behind them (`textGlow`).
- A `navyDeep` header bar with an **UPPERCASE** title and wide letter spacing: STATUS, QUEST INFO, NOTIFICATION, DAILY QUEST, WARNING, PENALTY. Alert windows put a boxed **!** at the left of the header.
- Body: `navy`.
- Corner brackets on the big windows (STATUS, LEVEL UP).
- Rajdhani for headers and numbers, Roboto for body text.

### 14.3 Messages (original wording, System format)
`[NOTIFICATION] The Daily Quest has arrived.` · `[QUEST COMPLETE] Morning DSA. +10 XP` · `[LEVEL UP] Level 12 → 13` · `[NOTIFICATION] Wake at 06:00: 7 days.` · `[NOTIFICATION] DET 1 → 2` · `[NOTIFICATION] New record: Deadlift 102.5 kg.` · `[WARNING] Lights Out is due in 30 minutes. Failing it results in a penalty.` · `[PENALTY] ₹100 · Transfer Spending → Savings` · `[NOTIFICATION] Job Change Quest is available.`

### 14.4 Quest list and QUEST INFO
```
┌─[!] QUEST INFO ──────────────────────────────┐
│  AWAKEN                         DAILY · 06:00 │
│  Get out of bed by 06:00. No social feed.     │
│                                               │
│  REWARD    +10 XP · HP                        │
│  STREAK    Wake at 06:00 · 6 days → 7 = DET+1 │
│  ON FAIL   ₹100 penalty · streak resets       │
│  STATUS    PENDING · locks tomorrow 12:00     │
│                                               │
│   [    COMPLETE    ]      [      FAIL      ]  │
│   [  RESCHEDULE ONCE  ]  (never on a daily)   │
└───────────────────────────────────────────────┘
```
- **COMPLETE** (filled `systemBlue`). It stays disabled until the note is filled, when a note is required. A money-action quest opens its prefilled form first. Morning DSA first asks for the number of easy, medium and hard problems, or *Revision only*.
- **FAIL** (`danger` outline). It asks *"Mark Awaken as failed? ₹100 penalty."*, then fails the quest at once.
- A resolved quest shows **UNDO** (until lock) in place of COMPLETE and FAIL.
- Buttons are at least 48 dp tall, and COMPLETE and FAIL are spaced apart so a mis-tap is unlikely.
- Row status markers: empty box = pending, blue ✓ = done, red ✕ = failed, grey – = excused or rescheduled.

### 14.5 Motion and accessibility
- Window open: fade + scale 0.96 → 1, 180 ms. Notifications slide in. Level-up glow under 1.2 s. Stat pulse. All skipped when Android *Remove animations* is on.
- Touch targets ≥ 48 dp. Labels on every icon and status marker (for example "Awaken, completed"). System font scaling is respected. Screen-reader text such as "Level 12, 340 of 3,570 XP".

### 14.6 Sounds
Each kind of window has its own short sound, as in a game menu. `scripts/make-sounds.mjs` makes them from plain waves, so they are original.

The one for a completed quest (`complete.wav`) is different, so that finishing something feels good: a quick rising run of notes that ends in a soft ringing bell. The run is `confirmation_001` from [Interface Sounds by Kenney](https://kenney.nl/assets/interface-sounds), which is in the public domain (CC0). The bell is made from plain waves in the same key.

**Your own sounds:** a `.wav` in the folder `sound/` replaces the one with the same name in the next APK (`metro.config.js`, `scripts/build-apk.sh`). Git ignores the folder. Recordings from a show belong to its makers, so they stay on your laptop and your phone, and never go to GitHub or into an APK that you give to others. A sound needs at least 1 second, with silence at the end if it is shorter, because Android skips the first play of a very short one. Recorded sounds need the hiss above 5 kHz removed and a gentle start, or they sting on a phone speaker.

| Sound | Plays when |
|---|---|
| `panel` | The app starts or comes back after a minute, or a tab or Settings opens |
| `quest` | QUEST INFO opens |
| `notice` | A banner appears |
| `complete` | A banner reports a completed quest |
| `window` | The morning report opens |
| `level_up` | LEVEL UP opens |
| `penalty` | PENALTY opens |

A window that opens together with a banner plays only its own sound. News at the start replaces the sound of the start, so the first launch of a day sounds like the morning report. Sounds mix with other apps' music, stay silent when the phone is on silent or vibrate, and can be switched off in Settings.

---

## 15. Notifications (on the phone, no server)

| Notification | When |
|---|---|
| `[NOTIFICATION] The Daily Quest has arrived.` | 06:00, when the day has quests |
| Quest start reminders | At the quest's own start time. By default D02 06:30, D06 10:30, D09 17:30, D13 22:15, D17 once it has a time |
| Evening check: "N quests pending" (mandatory ones; none when all are done) | 21:30 |
| Night routine: expense log, plan tomorrow, hair oil | 22:45 |
| `[WARNING] Lights Out in 30 minutes` | 23:30 |
| Money: payday, bills by the 5th, month-end sweep and reconcile | 09:00 on the pay date and the 5th; 20:00 on the last day of the month |
| Urgent deadlines | 3 days, 1 day and 3 hours before |
| Weekly review, and a backup if this week has none | Sunday 19:00 |
| A to-do with a time | At that time |

**As built in P8:**
- `src/engine/reminders.ts` works out the list from the quests, so it follows every edit, pause and answer. Quests that start together share one notification. Nothing is stored except three settings: `notifications`, `reminderQuests` (which quests remind you, set in the quest editor) and `appLock`.
- After each change the app plans the next 14 days again and changes only what differs. If you don't open it for two weeks, the reminders stop, apart from urgent deadlines.
- Days off silence everything except money and deadlines.
- A tap opens the right screen: Today, the urgent quest, or Settings for a backup. Opening the app clears old notifications.
- The app asks Android for permission at launch, from the end of onboarding on. After two refusals Android stops the question. Settings shows when the permission is missing.
- Exact times need `USE_EXACT_ALARM` (Android 13 and later) and `SCHEDULE_EXACT_ALARM` (Android 12). Google Play allows the first only for alarm and calendar apps, which does not matter for an APK you install yourself. Some phone makers still delay or stop alarms to save battery. Then set the app's battery use to *Unrestricted* in the phone settings.
- `expo-notifications` brings Firebase along for push messages. It stays unused, and the APK has neither the internet nor the push permission.

---

## 16. Backup and data safety (no server means no automatic copy)

1. **Export:** all tables to one JSON file named `the-system-backup-YYYY-MM-DD.json`. *Save to this phone* writes it into a folder you pick and reads it back to be sure. *Send or upload* opens the share sheet (Drive, mail, Quick Share), which can't tell whether the file arrived.
2. **Import:** check every row against the schema, the links between rows, and a trial tick → show a summary → keep a copy of the current data in the app → replace everything in one transaction → `audit_log` entry. *Undo the last restore* brings that copy back. The first screen can import too: this is how the game moves to a **new phone**. Install the APK there, copy the file over, choose it on the first screen, and everything is back.
   - Money amounts, settings and dates outside what the app can write are refused. A backup that is ahead of the phone's date is allowed with a warning.
   - **A phone clock that was ahead** plays the game forward for good, because time never runs backwards. So before a catch-up of more than a day, and before the trial is replaced, the app keeps a copy (`before-gap.json`). Once the phone's date is right again, the app goes back to that copy by itself if you entered nothing in the meantime. Otherwise STATUS says so and Settings offers *Go back to before the clock change*.
   - If the game can't be saved or shown, the warning screen offers export and restore, behind the app lock. That includes a screen that can't draw a strange backup. If the database itself can't be opened, the way back is to clear the app's storage and choose the backup on the first screen.
  - A restore never switches the app lock off.
3. **W11 Seal the Records** completes itself when you export during the week.
4. **Before every database migration**, the app copies the database to `the-system-before-N.db` next to the original.
5. **Android Auto Backup is on** (`allowBackup: true`) since P6, as a second safety net. Android copies the app's data (up to 25 MB) to a private folder in your Google Drive about once a day, when the phone is idle and on Wi-Fi, if backup is on in the phone's settings. With a screen lock set, the copy is encrypted with it. A reinstall or a new phone gets the latest copy back before the first launch. Android skips an app that was force-stopped until you open it again. It can be a day old and you can't open it, so keep exporting.
6. **CSV export** of transactions.
7. **Never uninstall the app, or install a build signed with a different key, without a fresh export.** Uninstalling deletes all data, and Android's own copy may be missing or old.

---

## 17. Security and privacy
- No accounts, no analytics, no crash-reporting SDKs, no network calls in V1.
- Optional app lock, off by default (fingerprint or face, with the phone's PIN as the fallback) at launch and after 5 minutes in the background. While it is on, the list of recent apps shows a blank screen and Android blocks screenshots (`expo-screen-capture`). A phone without a screen lock can't use it, and removing the phone's screen lock opens the app, so nobody is shut out of their own records. It hides the app from someone holding the unlocked phone; it does not encrypt the data.
- Data sits in the app's private storage, protected by Android's encryption. Export files are plain JSON, and the app warns you before you export.
- LTM notes show a hint: *"Outcome only. No confidential company data."*
- The engine validates every form. An import is checked column by column against the database schema, then played once in memory before it replaces anything.
- The release APK has no internet permission. The judge of feats (§7.11) runs on the phone, so what you write there doesn't leave it.

---

## 18. Testing

**Engine unit tests (Vitest), all written before the engine counts as done:**
- **Levels:** `xpToNext(1)=1810, (2)=2720, (5)=3290, (99)=4570`, and each level costs more than the one before. Level boundaries (1,809 → L1, 1,810 → L2, 4,530 → L3, 396,610 → L100).
- **Attribute XP:** 499 → stat 1, 500 → stat 2. A quest with no stat gives global XP only. STR and DET can't be a quest's stat.
- **STR:** Epley e1RM (1 rep = weight; 100 kg × 5 = 116.67). The first entry is a baseline with no point. +2.5 kg qualifies and +2 kg doesn't. Small gains add up to a step, and repeating a best never pays. Reps +1, distance +50 m, time −1 s. At most 1 point per record type per week. A voided entry removes its point.
- **DET:** reaching 3, 7, 10 and 21 gives 4 points. Break and restart does not re-pay 3/7/10/21. Passing the best streak pays the next milestones. Unscheduled and excused days skip. A failed day resets the streak.
- **CHA:** Glow Up needs gym ≥ 3, swim ≥ 3 and every self-care instance done. A failed Sunday self-care quest blocks it. At most one per week.
- **INT:** each skill unlock gives +1, once.
- **Quests:** recurrence dates; a double COMPLETE gives one XP event; FAIL creates the penalty at once; undoing a FAIL voids it; the lock auto-fails; a template edit doesn't change snapshots, and never a reward; one reschedule only, and none for daily quests; a feat pays by its rank, three a day, undone ones included, and an undone one can't be completed again; an undo leaves clears and streaks alone that don't depend on the quest; a lapse costs XP and stats, two stats share the XP, and nothing shows less than level 1 or stat 1; bonus levels by distance, with a secret one; to-dos stop giving XP after 5 a day; Plan Tomorrow completes at 3 to-dos; DSA pays 5 / 10 / 30 per easy / medium / hard problem (1 easy + 1 medium = 15), 5 for revision only, and can't complete with neither; completing G01 stops D21 and starts D17 the next day; the Daily Quest clear needs 0 failed and ≥ 1 completed.
- **Money actions:** COMPLETE records exactly one transaction (idempotency key). Undo reverses it.
- **Penalties:** ₹100; second one the same day is `capped`; monthly cap is ₹500 in a normal month and ₹250 in a ₹2,500 month (third penalty ₹50, fourth capped); a waive doesn't free room; CONFIRM moves Spending → Savings and raises Wealth while total tracked money stays the same; low Spending blocks CONFIRM; Penalty Zone triggers.
- **Ledger and budget:** opening state Wealth ₹1,000 and Spending ₹2,500; the sheet budget balances to ₹0; Wealth effect of each transfer direction; monthly savings = Wealth difference; the ₹25,020 path crosses ₹3L in month 12; daily target ₹239.33; Under Budget Week ₹1,675.33; each ladder step fires once; `formatINR(10000000) = "₹1,00,000"`.
- **Tick:** idempotent; 3-day catch-up is correct; deterministic, with no `Date.now()` in `src/engine` (a test greps for it).
- **Progression and Log:** every unlock has a name; only an unlocked title can be worn; a hidden one stays secret; each trial part reports its progress, and a passed one stays passed; the Job Change counts from its issue date; the Log gives every stat change a cause, shows an undo once and is in order; the charts invent no weeks before day 1.
- **Reminders:** the times of §15 on a normal Monday; nothing for an answered quest, a day off or a time that has passed; the evening count; paydays, bills and the end of the month; deadlines; the weekly backup; edited times; silence before day 1.
- **Trial:** quests start at once; on 1 January only the name, opening balances, pay dates and phone settings remain; a game begun in January is never reset; a second launch does not reset again.
- **Quest management:** an edit leaves history alone; every seeded quest passes the editor's checks; pause, archive and resume; a withdrawn urgent quest costs nothing; an urgent quest fails at its deadline with a penalty and a Recovery; days off that end early; the schedule for days ahead stores nothing; Departure waits for the whole chain.

**One database integration test** (better-sqlite3): migrate → seed → run a day → export → import → the same STATUS.

**Regression tests** (`src/engine/regressions.test.ts`): one for each engine bug found in the audit before 1.0.
**Phone checklist for each phase:** onboarding, a full day, COMPLETE and FAIL, a level-up, a penalty, an expense, a PR, a streak milestone, backup and restore.

---

## 19. Build and install (no server)

**Laptop (Fedora):** Node LTS and git. **Phone:** Expo Go, the same Wi-Fi network, and *Install unknown apps* allowed.

```bash
npx expo start            # scan the QR code in Expo Go; changes reload live
npm test                  # vitest
```

**Release APK, built on the laptop:** `npm run apk`. It generates `android/`, builds with Gradle and signs `dist/the-system-<version>-<versionCode>-arm64-v8a.apk`. Copy the file to the phone and open it, or use `adb install -r`.

It needs these once, all in the home folder and without admin rights:
- **JDK 17** in `~/Android/jdk-17`.
- **Android SDK** in `~/Android/Sdk`: platform 37, build-tools 37.0.0, NDK 27.1.12297006, CMake 3.22.1 and platform-tools.
- **The signing key** in `~/.the-system-keys` (`release.p12` and `password`). It was made once and is never in the repository. **Keep a copy somewhere safe.** Without it no update can be installed over the app.

The APK asks for no internet permission (`blockedPermissions` in `app.json`), so Android itself keeps the app offline. Data leaves the phone in two ways only: a file you export, and Android's own backup to your Google account (§16).

**Test in an emulator before each release:** `npm run apk -- x86_64`, then `adb install -r`. Expo Go and the browser hide problems with the system bars, the keyboard, the share sheet and the file picker.

If the Gradle download times out, fetch the zip named in `android/gradle/wrapper/gradle-wrapper.properties` with `curl`, check its published SHA-256, and put it in the matching folder under `~/.gradle/wrapper/dists`. The build then uses it.

**Updates:** bump `versionCode` and install over the old app. **The same signing key keeps your data.** Package id: `com.vanshz.thesystem`.

---

## 20. Build phases (one Claude Code session each, in your 10:30–12:30 block)

For each phase: define the task, have Claude Code implement it, **review the diff, run the tests, try it on the phone**, then commit. Don't start the next phase until the acceptance check passes.

| Phase | Scope | Acceptance check |
|---|---|---|
| **P0 Foundation** ✅ | Expo SDK 58 app (default template, reset), strict TS, ESLint, Vitest, `CLAUDE.md`, folders (§21), theme tokens, `Panel` and `Screen`, 5-tab shell with a STATUS preview, `clock.ts` and `money.ts` with tests | Themed 5-tab app runs on the phone in Expo Go. `npm test` passes. |
| **P1 System Engine** ✅ (TDD) | stats, progression, quests and rules, streaks, records, penalties, ledger and budget, achievements, rank and job, tick | Every test in §18 passes. The engine has no React, Expo or clock imports. |
| **P2 Storage + seed** ✅ | Drizzle schema (§12), migrations, pre-migration copy, seed data (§5, §8, §11), repo layer, onboarding | Fresh install shows Level 1, Wealth ₹1,000, Spending ₹2,500 and today's quests. A relaunch creates no duplicates. |
| **P3 Quest loop UI** ✅ | STATUS window, Today list, **QUEST INFO with COMPLETE / FAIL**, to-dos, undo, excuse, reschedule, notes, notifications in the app, LEVEL UP window, PENALTY window, morning report | A full real day works on the phone. FAIL shows the penalty at once. An untouched quest fails at noon the next day. |
| **P4 Wallet + first APK** ✅ | Quick add, daily target, category budgets and pace, money-action quests (M01–M07, M11), Wealth and on-track meter, ladder, reconcile, CSV, **JSON export and import**, first signed APK | One month of sample data checked by hand against your sheet. Export and import give an identical state. **Daily use with real data starts here.** |
| **P5 Records** ✅ | Record types, PR logging from the gym and swim windows, STR points, streak habits and DET milestones, Glow Up, Records tab | Logging +2.5 kg gives STR +1. A 3-day wake streak gives DET +1. A full Glow Up week gives CHA +1. |
| **P6 Quest management** ✅ | Template editor, Week schedule, overrides and Pause, main chains, urgent quests with recovery, side quests, corrections | Changing the gym time leaves history untouched. An urgent quest fails at its deadline and creates a recovery quest. |
| **P7 Progression and Log** ✅ | Achievements, hidden quests, titles, skills, ranks, Job Change, LOG timeline, charts | Each stat change shows its reason. Trials show their progress. Charts render. |
| **P8 Notifications + release** ✅ | Local notifications (§15), app lock, polish, release APK | Reminders fire on time. An update installs over the old app with data intact. |
| **P9 Two weeks of real use** (in progress) | A trial until 31 December, then an automatic new game on 1 January 2027 (§13). No other new features. Write down friction, then tune XP, the curve, caps and thresholds | Top 5 frictions fixed. Final numbers recorded in this file. |

**V1.1 (optional, after P9):** home-screen widget showing today's Daily Quest and spending (needs a development build), quick-add expense from a notification, encrypted backups.

---

## 21. Repository layout

```
The-System/
├── src/
│   ├── app/                    # Expo Router screens only (thin)
│   │   ├── _layout.tsx  onboarding.tsx  settings.tsx
│   │   ├── (tabs)/ _layout.tsx index.tsx(status) quests.tsx wallet.tsx records.tsx log.tsx
│   │   ├── quest/[id].tsx      # QUEST INFO
│   │   └── template/[id].tsx   # template editor (P6)
│   ├── engine/                 # PURE: no React/Expo/DB/Date.now
│   │   ├── progression.ts      # XP curve, levels, ranks
│   │   ├── quests.ts           # recurrence, generation, locking, statuses, to-dos
│   │   ├── rules.ts            # auto-rules
│   │   ├── streaks.ts          # habits, ladder → DET
│   │   ├── records.ts          # e1RM, PR detection → STR
│   │   ├── penalties.ts        # caps, Penalty Zone
│   │   ├── ledger.ts           # balances, Wealth, budget, savings, ladder
│   │   ├── budget.ts           # month summary, pace, on-track meter, backup age
│   │   ├── achievements.ts     # facts, unlocks, progress of titles, ranks, job and skills
│   │   ├── log.ts              # the history, rebuilt from events
│   │   ├── charts.ts           # numbers over time
│   │   ├── reminders.ts        # the phone notifications still to come
│   │   ├── status.ts           # the derived STATUS window
│   │   ├── report.ts           # yesterday in numbers, for the morning report
│   │   ├── tick.ts             # orchestrator → effects
│   │   ├── actions.ts          # everything the player can do
│   │   ├── store.ts            # working copy: records effects, idempotent rewards
│   │   ├── dates.ts  types.ts  testkit.ts
│   │   └── *.test.ts
│   ├── config/  rules.ts  achievements.ts  judge.ts  seed.ts
│   ├── db/      schema.ts  migrations/  migrate.ts  client.ts  repo.ts  game.ts  backup.ts
│   ├── ui/      GameProvider, SystemWindows, Panel, QuestPanel, QuestRow, TodoForm, MoneyForm, Wallet*, ReconcileForm, Record*, StreakList, Sparkline, TitleList, RankPanels, LogTimeline, logText.ts, Charts, Columns, BackupPanels, PhonePanels, AppLock, useReminders.ts, Bar, Field, Choices, SystemButton, messages.ts, theme.ts
│   └── lib/     clock.ts  money.ts  csv.ts  measures.ts  files.ts  id.ts  notifications.ts  lock.ts  judge.ts  verdict.ts
├── plugins/judge.js            # what the judge needs in the Android project (§7.11)
├── scripts/  build-apk.sh  make-sounds.mjs  make-icons.sh
├── tests/integration.test.ts
├── PROJECT_EXPLAIN.md  plan.md  SYSTEM_GUIDE.md  README.md  CLAUDE.md  AGENTS.md  vitest.config.ts
```

---

## 22. Rules that never bend
1. A quest instance gives XP **once**, at most.
2. Edits never rewrite history.
3. Misses never take away XP, stats, titles, rank or job. Only a lapse that the player reports takes XP and stats (§7.11).
4. Rest days, excused quests and rescheduled quests never cost money.
5. STR points come **only** from PRs and DET points **only** from streak milestones. A verdict on a feat can move the XP of both (§7.11). Wealth changes **only** through your money entries. No free stat points exist.
6. Wealth = savings wallets, and can always be rebuilt from transactions.
7. No transfer changes total tracked money.
8. Every ladder step, milestone and once-only achievement fires once.
9. The engine is pure and deterministic, and the tick is idempotent.
10. Every stat change and every rupee has a recorded reason.
11. Money is stored as integer paise only.
12. No real money moves, and no recorded money moves without your tap.
13. V1 makes no network calls.
14. A backup is made before any migration, import or reset. The end of the trial (§13) is the one exception.

---

## 23. Roadmap after V1 (still no backend)
- **V2 (Intelligent System):** the phone calls the Claude API with *your own* key (kept in `expo-secure-store`). The AI proposes quests, a weekly analysis and training progressions (for example a plan after a failed 120 kg deadlift). Proposals land in an inbox and you approve each one. The AI never writes XP, stats or money. Only summaries are sent unless you opt in.
- **V3 (Autonomous System):** Health Connect with a smartwatch (workouts, steps, heart rate and sleep as *evidence*, so quests can complete themselves), calendar-based rest days, voice logging with on-device speech recognition. Later an **opt-in listening mode**: speech is turned into text on the phone, the audio is deleted at once, and the judge can issue an urgent quest on the spot, within the engine's limits. It needs a visible indicator, and the consent of the people around you. Also bank-statement CSV import, a home-screen widget.

## 24. Parked
Store with a game currency · Fatigue meter · title effects on stats · more job changes · random "Gate" challenge events · database encryption (SQLCipher) · sync or a second device · web, iOS, Wear OS.

---

## 25. Open questions (defaults apply until you change them)
| # | Question | Default |
|---|---|---|
| 1 | Salary and startup pay dates | Both on the 1st |
| 2 | Bill due dates (send home, rent, Wi-Fi, electricity) | By the 5th |
| 3 | Is the startup ₹20,000 fixed every month? | Yes |
| 4 | Streak milestones: once ever per habit, or re-earnable after a break? | Once ever (stops farming) |
| 5 | Eggs: your budget says 5, the old timetable says 6 | 5, as in the budget |
| 6 | Sleeping just before 00:00 and waking at 06:00 gives about 6 hours | Quest deadline is 00:00, reminder at 23:30 |
| 7 | German class time and installment dates | Classes start in March 2027, exact date open. D17 time TBD; installments added as urgent quests. |
| 8 | Target intake for Germany: summer or winter 2028 | Not chosen yet; G06 settles it, and it sets the G06–G19 deadlines |
| 9 | Hair oil daily? Shampoo on a set day? | Daily at 22:45; shampoo any day of the week |
