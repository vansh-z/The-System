# System Guide

The player's handbook for The System: what the six stats are, which quests you get, what they pay, and what failing costs.

This guide explains [plan.md](plan.md), which is still the spec. If the two ever disagree, `plan.md` wins. Status as of 27 Dec 2026.

**Contents:** [Status](#1-current-status) · [Basics](#2-how-it-works) · [Stats](#3-the-six-stats) · [XP, levels, ranks](#4-xp-levels-ranks-and-job) · [Quests](#5-quests) · [Rewards](#6-rewards) · [Penalties](#7-penalties) · [Money](#8-money-and-wealth) · [Open points](#9-open-points)

---

## 1. Current status

**Phases 0 to 8 are done. Every planned feature is in the app:** quests, money, backups, reminders, and an APK for your phone. Now come two weeks of real use, then tuning.

**Day 1 is Friday 1 January 2027. Until then you play a trial.** It works exactly like the real game: quests, XP, penalties, money and reminders. Use it to learn the app.

**On 1 January everything starts again by itself**, at midnight or when you next open the app:

| Starts again | Stays |
|---|---|
| Level, XP, stats, titles and records | Your name |
| Quests, and every change you made to them | Opening balances and pay dates |
| Penalties, streaks, expenses and history | Sound, notifications and app lock |

- Expenses you log in the trial disappear, and the balances go back to the ones you entered at the start. If your real balances differ on day 1, set them with *Reconcile* in the Wallet.
- No copy of the trial is kept. To keep one, export a backup before 1 January.
- Weekly goals of the real game start on Monday 4 January, the first full week.

| Working today |
|---|
| Onboarding, live Status window, alerts and the morning report |
| Quest lists, week schedule, quest editor, urgent quests and days off |
| Phone notifications and the app lock |
| COMPLETE, FAIL, Undo, one Reschedule, corrections and notes |
| To-dos for today and tomorrow |
| Feats: report something good or bad, and the strict judge on your phone decides what it gives or costs |
| Personal records, streaks and sounds |
| Titles, ranks, job and skills with their progress |
| History of everything, and charts |
| Expense tracker, budgets, savings goals, reconcile and CSV |
| Backup and restore |

**Use the APK for real data, not Expo Go.** They keep separate data. To move from one to the other, export a backup in the first and restore it on the first screen of the second.

| Phase | What it adds | State |
|---|---|---|
| P0 | Foundation | Done |
| P1 | System Engine: all the rules in this guide | Done |
| P2 | Database, seed quests, onboarding | Done |
| P3 | Quest screens: COMPLETE, FAIL, level-up and penalty windows | Done |
| P4 | Wallet, backup, first APK. Daily use with real data starts here. | Done |
| P5 | Personal records, streaks, Glow Up | Done |
| P6 | Quest editor, week schedule, main chains, urgent quests, days off | Done |
| P7 | Achievements, titles, skills, ranks, job, history, charts | Done |
| P8 | Notifications, app lock, release | Done |
| **P9** | **Two weeks of real use, then tuning** | **In progress** |

---

## 2. How it works

1. Each day the System gives you a list of quests.
2. You open a quest and tap **COMPLETE** or **FAIL**.
3. COMPLETE pays XP. Most quests also feed HP, INT or CHA.
4. Personal records raise STR. Streaks raise DET. Real savings raise Wealth.
5. Failing certain quests creates a ₹100 penalty, which moves your own money from Spending into Savings.

Three rules never change:

- **A miss never takes what you earned.** It cannot remove XP, levels, stats, titles, rank or job. Only a lapse that you report yourself costs XP and stats.
- **There are no free stat points.** Levelling up does not raise stats. Only real actions do.
- **The app never moves real money.** It keeps records, and you make the actual bank transfer.

A day's quests stay open until **12:00 the next day**, in the *Still open* group at the top of Today. Anything still untouched then fails on its own.

---

## 3. The six stats

Five stats start at **1**. Wealth starts at **₹1,000**.

| Stat | Meaning | What raises it | Rate |
|---|---|---|---|
| **HP** | Body | Food, swimming, gym attendance, walking, sleep, waking on time | 500 HP XP = +1 |
| **INT** | Mind and work | Study, startup and office work, research, German, new skills | 500 INT XP = +1, and each skill = +1 |
| **CHA** | Self-care | Brushing, face and body wash, hair care | 500 CHA XP = +1, and each Glow Up week = +1 |
| **STR** | Strength | **Personal records only** | Each qualifying PR = +1 |
| **DET** | Determination | **Streak milestones only** | Each milestone = +1 |
| **Wealth** | Real savings | **Money entries you make** | Shown in ₹ |

"HP XP" means the XP from quests tagged HP. That XP counts twice: once toward your level, and once toward the stat.

No stat ever drops because you missed a quest. Wealth is the exception to "never drops", because it follows your real savings: it falls if you spend from them.

### HP
Fed by Awaken, Swim, Morning Fuel, Strength Training, Evening Fuel, Marinate Chicken, Evening Walk, Easy Swim, Lights Out, the weekly gym and swim minimums, and the weekend bonus quests.

A perfect week gives about **750 HP XP**, or 1.5 points, without bonus quests.

### INT
Fed by Morning DSA, Startup Execution, AI/ML Study, LTM Office Work, Deep Study, Research Evening, Duolingo, German Practice, Weekend Project, their weekly minimums, contests and papers.

With one medium DSA problem a day, a perfect week gives about **855 INT XP** now (1.7 points) and **1,060** once German classes start (2.1 points).

Each skill unlocked adds **+1**: German A1, A2 and B1, ML Foundations, PyTorch, Transformers, LLMs & RAG, Agents & MCP, Evaluation & LLMOps, plus any you add.

### CHA
Fed by the six self-care quests, Self-Care Week and Glow Up. A perfect week gives **245 CHA XP**, so the faster route is the **Glow Up** bonus.

**Glow Up gives +1 CHA** in any week where you do all three:
- Strength Training at least 3 times
- Swim at least 3 times
- **Every** self-care quest that week. One missed brushing blocks it.

### STR
Gym attendance raises HP, not STR. STR moves when you beat your own best, and a little through feats:

| Record | You need at least |
|---|---|
| Squat, Bench Press, Deadlift, Overhead Press, Barbell Row | +2.5 kg estimated one-rep max |
| Pull-ups | +1 rep |
| Longest continuous swim | +50 m |
| 50 m, 100 m, 400 m freestyle | 1 second faster |

- The **first entry** for each record is your baseline and gives no point.
- Each PR gives **+1 STR and +20 XP**, at most once per record per week.
- Estimated one-rep max = `weight × (1 + reps ÷ 30)`. Example: 100 kg × 5 reps = 116.67 kg. Sets above 10 reps don't count for a weight PR.
- The step is measured from the last record that gave STR, or from your baseline. Small gains add up: from 100 kg, a 101.5 kg lift gives nothing yet, and 102.5 kg gives the point. Repeating your best never pays.

**Log it** from the Strength Training or Swim quest, or from the **Records** tab. Enter only your best set or time.

Tap a record in the list to see the value that gives the next STR point, remove today's wrong entry, or edit it. You can rename a record, change its step, archive it, or add your own.

### DET
Milestones: **3, 7, 10, 21, 30, 45, 60, 90** days, then every 30 days. Each gives **+1 DET and +20 XP**.

| Streak | Counts when | Scheduled |
|---|---|---|
| Wake at 06:00 | Awaken completed | Mon–Sat |
| Sleep before 00:00 | Lights Out completed | Daily |
| Morning DSA | Morning DSA completed | Mon–Sat |
| German | German Practice completed | Mon–Sat, once classes start (expected March 2027) |
| Self-care day | All five daily self-care quests completed | Daily |
| Expense log | Expense Log completed | Daily |

- Unscheduled, excused and rescheduled days are skipped and don't break a streak. A failed day resets it to 0.
- The **Streaks** view in the Records tab shows each streak, your best and the next milestone. **New streak** tracks any other daily quest, and past days count.
- Each milestone pays **once ever per habit**. If you break a 10-day streak, days 3, 7 and 10 don't pay again. Your next point comes at 21.
- Example: waking on time for 21 scheduled days gives **+4 DET** (at 3, 7, 10 and 21).

### Wealth
Wealth is the total of your **savings wallets**. Money in the Spending wallet is not Wealth.

| Action | Wealth |
|---|---|
| Income into Savings, or Spending → Savings | Up |
| Confirming a penalty | Up by the penalty amount |
| Savings → Spending, or an expense paid from Savings | Down |
| Ordinary expense from Spending | No change |
| Reconcile adjustment to a savings wallet | Up or down |

---

## 4. XP, levels, ranks and job

### XP per quest

| Difficulty | XP | Typical use |
|---|---|---|
| Micro | 5 | Two-minute self-care, Duolingo |
| Easy | 10 | Small habits, money tasks, to-dos |
| Normal | 20 | 30–60 minute sessions |
| Hard | 40 | Deep work, training, German |
| Major | 100+ | Milestones |

**Morning DSA pays by difficulty.** You enter how many of each you solved, and the XP adds up:

| Problem | XP each |
|---|---|
| Easy | 5 |
| Medium | 10 |
| Hard | 30 |

Revision with no new problem pays 5. Example: 1 easy + 1 medium = 15 XP.

### Levels
Going from level L to the next costs `3600 + 10 × L − 1800 ÷ L` XP, rounded to the nearest 10. The second level costs 1.5 times the first, then the growth eases off. Every level still costs a little more than the one before.

At 75% completion:

| Level-up | XP needed | Time for that level |
|---|---|---|
| 1 → 2 | 1,810 | 6.5 days |
| 2 → 3 | 2,720 | 10 days |
| 3 → 4 | 3,030 | 11 days |
| 5 → 6 | 3,290 | 12 days |
| 10 → 11 | 3,520 | 13 days |
| 50 → 51 | 4,060 | 15 days |
| 99 → 100 | 4,570 | 16 days |

| Reach level | Total XP | At 75% completion |
|---|---|---|
| 10 | 27,760 | Week 14 |
| 20 | 63,920 | Week 33 |
| 30 | 101,630 | 1 year |
| 40 | 140,550 | 1.4 years |
| 45 | 160,450 | 1.6 years |
| 60 | 221,730 | 2.2 years |
| 75 | 285,360 | 2.8 years |
| **100** | **396,610** | **3.9 years** |

At 90% completion you reach level 100 in about 3.2 years, and at 60% in about 4.9. Milestone XP comes on top and speeds this up a little.

### Ranks
You need **both** the level and the trial. You can pass a trial early, and rank never drops.

| Rank | Level | Trial |
|---|---|---|
| **E** | 1 | None |
| **D** | 10 | 14 days in a row with at least 80% of mandatory quests done |
| **C** | 20 | 21-day wake streak **and** 5 PRs |
| **B** | 30 | Wealth ₹1,00,000 **and** German A1 |
| **A** | 45 | 12 weeks in a row of Hold the Line **and** Technical Report #1 |
| **S** | 60 | Wealth ₹2,00,000 **and** (German B1 **or** first university application) |

### Job
You start with **Job: None**. At level 40 you get the **Job Change Quest**: clear the Daily Quest 14 days in a row. The reward is the job **Ascendant**, a title and 200 XP.

**Target: summer to winter 2028**, around when you leave for your master's in Germany. If daily use starts between January and March 2027, the earliest finish, including the 14-day trial, is:

| Completion | Job Change |
|---|---|
| 90% | March–May 2028 |
| 75% | June–July 2028 |
| 60% | October–December 2028 |

### See your progress
- **Records → Rank** shows how far each part of every trial is, the Job Change, and your skills.
- **Records → Titles** shows what you unlocked and what the rest still need.
- **Log → History** lists everything that happened, newest first. A stat change stands on the line of the quest, record or streak that caused it. Filter it by quests, stats, levels and titles, money, or changes.
- **Log → Charts** shows quests done per week, XP per day, your stats, Wealth against both goals, and spending per category. Tap or slide on a chart to read a column.

For a count of days or weeks in a row, you see your current run. Once you reach the goal, it stays done, even if the run breaks later.

---

## 5. Quests

### 5.1 Quest types

| Type | What it is | Can cost money? |
|---|---|---|
| Daily | Repeats on set weekdays | Awaken, Lights Out and German only |
| Weekly | Monday to Sunday goals, mostly checked automatically | Five minimums only |
| Monthly | Money tasks and reviews | No |
| Main | Long-term milestones. They show as overdue but never fail. | No |
| Urgent | One-off with a hard deadline | Yes |
| Side | Optional extras | No |
| To-do | Your own tasks | No |
| System | Created by the System: penalty, recovery, Job Change | No |

You can edit times, days, notes and penalties in the app. **Rewards are fixed.**

### 5.2 Daily quests

| Quest | Time | Days | XP | Stat | If failed |
|---|---|---|---|---|---|
| **Awaken**: out of bed, no social feed | by 06:00 | Mon–Sat | 10 | HP | **₹100**, wake streak resets |
| **Morning DSA**: one problem or revision set, with a note | 06:30–07:30 | Mon–Sat | 5 easy, 10 medium, 30 hard | INT | DSA streak resets; weekly minimum |
| **Swim**: 45–60 min | 07:30–08:30 | Mon–Sat | 20 | HP | Counts toward weekly minimum |
| **Morning Fuel**: 5 eggs + 500 ml milk | 08:30–09:00 | Daily | 10 | HP | No money |
| **Office Tap-in** | 09:00–10:30 | Mon–Fri | 10 | — | No money |
| **Startup Execution**: ship and note it | 10:30–12:30 | Mon–Fri | 40 | INT | Weekly minimum |
| **AI/ML Study**: one topic, with a note | 12:30–13:15 | Mon–Fri | 20 | INT | Weekly minimum |
| **LTM Office Work**: one outcome, no company data | 14:30–17:30 | Mon–Fri | 20 | INT | No money |
| **Strength Training**: at least 30 min | 17:30–19:00 | Mon–Fri | 40 | HP | Weekly minimum |
| **Evening Fuel**: 250 g chicken + 500 ml milk | 19:00–20:30 | Daily | 5 | HP | No money |
| **Evening Walk**: 30 min | 20:30–21:00 | Mon–Sat | 10 | HP | No money |
| **Close Work / Deep Study** *(optional)* | 21:00–22:15 | Mon–Fri | 20 | INT | Nothing |
| **Research Evening**: paper notes | 22:15–22:45 | Mon, Wed, Fri | 20 | INT | Counts toward weekly minimum |
| **Expense Log**: enter expenses or tap *No spend* | 22:45 | Daily | 10 | — | Expense streak resets |
| **Plan Tomorrow**: completes at 3 to-dos | 22:45 | Daily | 10 | — | No money |
| **Marinate Chicken**: curd and marinade, enough for 2 days | 22:45 | Every 2nd night, starting 1 January | 5 | HP | No money |
| **Lights Out**: in bed, screens off | before 00:00 | Daily | 20 | HP | **₹100**, sleep streak resets |
| **Duolingo**: one German lesson | Any time | Daily, until classes start | 5 | INT | No money |
| **German Practice**: 30–45 min, with a note | To be decided | Mon–Sat, once classes start (expected March 2027) | 40 | INT | **₹100**, German streak resets |
| **Weekend Project**: 60–90 min | 10:00–11:30 | Sat | 40 | INT | Weekly minimum |
| **Easy Swim** *(optional)* | Flexible | Sun | 10 | HP | Nothing |
| **Weekly Review**: 3 goals for next week | 19:00 | Sun | 20 | — | No money |

"Weekly minimum" means that a single miss is free, but you pay ₹100 if you fall short for the whole week (see 5.4).

**Sunday is a rest day.** Its quests still give XP, never cost money and don't count toward adherence. Missing one still breaks its streak, so sleep, self-care and expense log need Sunday too. Sundays are skipped in "days in a row" counts for ranks, the Job Change and the System streak.

### 5.3 Self-care quests (CHA)

| Quest | Time | XP |
|---|---|---|
| Brush (morning) | 06:00 | 5 |
| Face Wash | 06:00 | 5 |
| Body Wash | 08:30, after the swim | 5 |
| Hair Oil | 22:45 | 5 |
| Brush (night) | 23:15 | 5 |
| Shampoo | Once a week, any day | 10 |

The first five are daily, including Sunday. None of them costs money.

### 5.4 Weekly quests
Weeks run Monday to Sunday and lock on Monday at 12:00.

| Quest | Goal | XP | Stat | If failed |
|---|---|---|---|---|
| **DSA Minimum** | 3 Morning DSA | 20 | INT | **₹100** |
| **AI Minimum** | 2 AI/ML Study | 20 | INT | **₹100** |
| **Weekend Project** | 1 Weekend Project | 20 | INT | **₹100** |
| **Gym Minimum** | 3 Strength Training | 20 | HP | **₹100** |
| **Startup Minimum** | 3 Startup Execution | 20 | INT | **₹100** |
| Research Minimum | 2 Research Evening | 20 | INT | No money |
| Swim Minimum | 3 Swim | 20 | HP | No money |
| Hold the Line | At least 85% of the week's mandatory quests | 40 | — | No money |
| Self-Care Week | Every self-care quest done | 20 | CHA | No money |
| Glow Up | 3 gym + 3 swim + Self-Care Week | 40, **+1 CHA** | CHA | No money |
| Under Budget Week | Diet + Misc at most ₹1,675 | 20 | — | No money |
| Seal the Records | Export a backup | 10 | — | No money |
| Arena: Codeforces *(optional)* | 1 contest + 1 upsolve | 40 | INT | Nothing |
| LeetCode Focus *(optional)* | 2 focused sessions | 20 | INT | Nothing |

All five paid minimums share Sunday's daily cap, so together they cost **at most ₹100 a week**.

### 5.5 Monthly and fortnightly quests
None of these has a penalty.

| Quest | What you do | XP |
|---|---|---|
| Paper Complete (every 2 weeks) | One paper fully noted | 40 (INT) |
| Payday: Salary | Record ₹26,700 into Spending | 10 |
| Startup Pay Saved | Record ₹20,000 into Savings | 20 |
| Pay Yourself First | Move ₹5,020 to Savings | 20 |
| Send Home | ₹8,000 by the 5th | 20 |
| Pay Rent | ₹4,000 by the 5th | 10 |
| Home & Wi-Fi | ₹2,000 by the 5th | 10 |
| Electricity Bill | About ₹500 by its due date | 10 |
| Savings: Minimum | Wealth grew at least ₹17,000 | 40 |
| Savings: Planned | Wealth grew at least ₹25,000 | 100 |
| Budget Discipline | Diet at most ₹6,180 and Misc at most ₹1,000 | 20 |
| Sweep the Leftovers *(optional)* | Move unspent Diet + Misc to Savings | 10 |
| Reconcile | Enter your real balances | 10 |
| Clean Month | Zero penalties | 40 |
| Monthly Review | Last Sunday | 20 |
| CodeChef Practice *(optional)* | Any time | 20 (INT) |

### 5.6 Main quests

**1. Operation Germany** (top priority)

| Milestone | XP | Also gives |
|---|---|---|
| Start the German course, by **31 Mar 2027** | 100 | German Practice replaces Duolingo the next day |
| German A1 / A2 complete | 100 each | +1 INT each |
| German B1 complete | 200 | +1 INT, title *Sprachbrücke* |
| Intake decided · 10+ programs shortlisted · APS documents gathered | 40 each | |
| APS application submitted | 40 | |
| APS certificate received | 100 | Title *Verified* |
| CV · Statement of Purpose · recommendation letters | 40 each | |
| First application submitted | 40 | Title *Applicant* |
| All applications submitted | 100 | |
| Admission letter | 200 | Title *Admitted* |
| Financing secured | 100 | |
| Visa appointment / visa granted | 40 / 100 | |
| **Whole chain complete** | **500** | Title *Gatebreaker* |

Course installments and further applications or reports have dates only you know. Add each one yourself in **Quests → Urgent** or **Quests → Edit**.

**2. Annual Treasury:** save ₹2,00,000 (base) or ₹3,00,000 (stretch) by 31 Dec 2027. See the ladder in section 8.

**3. Engineer's Path**

| Milestone | XP | Also gives |
|---|---|---|
| 50 / 150 / 300 DSA sessions | 40 / 100 / 200 | *Pattern Seeker* / *Problem Slayer* / *Code Sage* |
| Codeforces 1200 / 1400 / 1600 | 100 / 100 / 200 | *Arena Veteran* at 1600 |
| Six AI stages, Foundations to Evaluation & LLMOps | 100 each | +1 INT each |
| First paper / 10 papers noted | 40 / 100 | *Deep Diver* / *Scholar* |
| First baseline reproduced | 100 | *Reproducer* |
| First technical report | 200 | *Author* |

**4. Physical Development**

| Milestone | XP | Also gives |
|---|---|---|
| Baseline week: one entry per record type | 20 | Starts STR tracking |
| 12 weeks in a row of Gym Minimum | 100 | *Iron Will* |
| 10 / 50 PRs | 100 / 200 | *Record Breaker* / *Limit Breaker* |
| Deadlift estimated max 120 kg | 100 | |
| Continuous swim 1 km / 2 km | 40 / 100 | *Tidebreaker* at 2 km |

**5. Startup Ascension:** milestones you define, 100 XP each.
**6. LTM Professional:** delivery milestones you define, 40 XP each, with no confidential data.

### 5.7 Urgent, side and to-do quests
- **Urgent:** a real deadline, such as an installment or an application. 20 XP, or 40 for Germany items. Missing it costs **₹100** and adds a Recovery quest worth 20 XP. Add one in **Quests → Urgent**. Status shows it from 3 days before the deadline.
- **Side:** each is offered once a month. An online course, technical blog post, merged open-source PR and mock interview give 40 INT XP each. Portfolio update and full-stack practice give 20 INT XP each. A haircut or grooming gives 10 CHA XP.
- **Bonus (Saturday and Sunday):** enter your distance, and go further for more. Never a penalty, and ignoring one costs nothing. The secret level also unlocks a hidden title.

| Bonus quest | 40 XP | 70 XP | Secret |
|---|---|---|---|
| **Long Run** | 10 km | 15 km | 20 km |
| **Long Swim** | 1.5 km | 2 km | 3 km |
| **Long Ride** | 30 km | 50 km | 80 km |

- **To-do:** 10 XP each, for the first **5 a day** only. You can tag one with HP, INT or CHA.

- **Feat:** something you did that no quest asked for. See below.

**Report a feat.** You beat a friend in a race, or reached 1000 on chess.com? Open **Quests → Today → Report a feat** and say what you did. Report bad things too, such as an ice cream. The judge is strict. It gives a rank and picks one or two stats. They share a gain evenly. A lapse hurts mostly the first one.

| Rank | Meaning | XP |
|---|---|---|
| E | A small useful effort | 10 |
| D | A small win | 25 |
| C | Weeks of practice | 50 |
| B | Months of steady work | 100 |
| A | Years of work | 200 |
| S | Once in a lifetime | 400 |
| No reward | Ordinary life, luck, or a quest that is paid already | 0 |
| Minor lapse | A small slip, such as sweets | −10 (and −1 for a second stat) |
| Serious lapse | Hours lost, or a duty skipped | −50 (or −40 and −10) |
| Severe lapse | Dangerous, dishonest, or a collapse of discipline | −100 (or −75 and −25) |

Examples: backstroke learned gives +10 XP: INT +5 XP and STR +5 XP. A bag of chips costs 11 XP: DET −10 XP and HP −1 XP. These are steps on the way to a point, and 500 XP make one point. A lapse can lower a stat or a level, but never below 1. What it took below that has to be earned back first.

- The judge is Qwen, an open AI model that runs on your phone. It needs no key and works without internet.
- It needs a one-time download of 1.3 GB. Tap **Download the model**, wait until your browser has finished, then tap **Choose the model file** and pick it from Downloads. Afterwards you can delete the file in Downloads.
- It remembers your earlier feats of the same activity. Progress pays more than a repeat.
- You get 3 verdicts a day. A verdict is final and is recorded at once.
- Tapped it by mistake, or is the verdict clearly wrong? Open the feat in Today and use **Undo**. The feat disappears and its XP is reversed. The verdict still counts as one of the 3.

### 5.8 Buttons on a quest

| Action | Result |
|---|---|
| **COMPLETE** | Pays XP once. Some quests need a note first, Morning DSA asks for your problem counts, and bills open a prefilled money form. |
| **FAIL** | Asks once to confirm, then fails the quest. Any penalty appears immediately. |
| **Reschedule once** | Bonus quests and to-dos: up to 7 days later. Main quests: moves the due date. Daily quests can't move. |
| **Undo** | Available until the quest locks. Reverses the XP or the penalty. |
| **Correction** | Up to 7 days after locking, with a reason. For a quest that you did and forgot to tap: changes it from failed to completed. |

To correct a quest of a past day, open **Quests → Week**, tap the day, and tap the quest.

### 5.9 Change your quests

| You want to | Do this |
|---|---|
| Change a time, day, note or penalty | **Quests → Edit**, or **Edit quest** in the quest window |
| Add a quest | **Quests → Edit → New quest**. Milestones: **Main**. Deadlines: **Urgent**. |
| Stop a quest for a while | **Pause** in the editor |
| Remove a quest | **Archive** in the editor. Its history stays, and it can come back from **Edit → Archived**. |
| Change a goal's number, such as *Budget Discipline* or *Gym Minimum* | Open it in the editor |

- A reward never changes. You choose it once, when you add your own quest.
- Did you marinate on another night? Open *Marinate Chicken* in the editor and choose its next day.
- A change starts with the next day, week or month. Quests already on your list stay as they are.
- Milestones and urgent quests change at once, because there is only one of each.
- If you pause a quest that a goal counts, such as Strength Training, the app offers to pause *Gym Minimum* and *Glow Up* too. Otherwise the goal fails, and *Gym Minimum* costs ₹100.
- *Startup Ascension* and *LTM Professional* start empty. Add your own milestones.
- A milestone can teach a skill: choose **A skill: INT +1** in its form. The skill has the name of the milestone.

### 5.10 Days off
For illness, travel or holidays, open **Quests → Week → Plan days off**. Mandatory quests on those days are excused: no penalty, and streaks don't break.

- A weekly goal is excused only when the days off cover Monday to Sunday. A shorter break doesn't excuse it.
- An urgent quest can still be done until its deadline. If the deadline passes during days off, it costs nothing.
- You can end days off early. Today's quests come back.

---

## 6. Rewards

### 6.1 Summary

| You do this | XP | Extra |
|---|---|---|
| Complete a quest | 5–100 | HP, INT or CHA progress |
| **Daily Quest clear** | **+20** | Counts toward the Job Change and Penalty Zone survival |
| Set a PR | +20 | **+1 STR** |
| Reach a streak milestone | +20 | **+1 DET** |
| Complete a Glow Up week | 40 | **+1 CHA** |
| Unlock a skill | From its milestone | **+1 INT** |
| Finish a main milestone | 20–500 | Often a title |
| Reach a Wealth step | 100–1,000 | Title |
| Report a feat (3 a day) | −100 to 400 | Progress up or down in one or two stats |
| Survive the Penalty Zone | 40 | First time: title *Comeback* |

**Daily Quest clear** means every mandatory **daily** quest that day is done. Bills, reviews and goals don't count towards it. Days off are allowed, but no quest may fail. That is **20–21 quests on a weekday**, 16 on Saturday and 12 on Sunday (11 once German classes start), and one more on a marinating night.

**A perfect weekday** with one medium DSA problem is worth 305 XP on Monday, Wednesday and Friday, and 285 XP on Tuesday and Thursday, plus 5 on a marinating night and the 20 XP clear bonus. Once German Practice replaces Duolingo, add 35.

### 6.2 Titles and achievements
Titles are cosmetic. Tap **Wear** in **Records → Titles** and it shows on your Status window.

| Area | Titles and conditions |
|---|---|
| Start | *The Awakened* (onboarding) · *First Step* (first quest) |
| Daily Quest | *Daily Clear* (first clear) · *Clean Sweep* (7 clears in a row) |
| System streak: days with 80%+ of mandatory quests | *Spark* 7 · *Ember* 30 · *Wildfire* 100 · *Eternal Flame* 365 |
| Wake and sleep | *Early Riser* (wake 30) · *Guardian of Sleep* (sleep 30) · *Dawn Walker* (wake 90, hidden) |
| Self-care | *Well Kept* (first Self-Care Week) · *Glow Up* (first) · *Charismatic* (CHA 25) · *Magnetic* (12 Glow Ups, hidden) |
| Records | *First Record* · *Record Breaker* (10) · *Limit Breaker* (50) · *Hundred Club* (any lift 100 kg estimated max, hidden) |
| Gym and swim | Iron titles (10 sessions, 50 sessions, 12 weeks) · *Tide Walker* (25 swims) · *Tidebreaker* (2 km) |
| Bonus | *Horizon Breaker* (run 20 km) · *Deep Current* (swim 3 km) · *Endless Road* (ride 80 km), all hidden |
| Coding | *Pattern Seeker*, *Problem Slayer*, *Code Sage* · Arena titles (first contest, 10 contests, rating 1600) |
| Startup | *Builder* (50 blocks) · *Founder's Grind* (200 blocks) |
| Research | *Deep Diver* · *Scholar* · *Reproducer* · *Author* |
| Germany | *Sprachbrücke* · *Verified* · *Applicant* · *Admitted* · *Gatebreaker* |
| Discipline | *Comeback* · *Clean Month* (0 penalties and 80%+ adherence, repeatable) |
| Budget | *Frugal Strategist* (Budget Discipline 3 months in a row) · *Under the Line* (4 Under Budget Weeks in a row, hidden) |
| Progress | Rank titles E to S · *Ascendant* · badges at levels 10, 25, 50, 75, 100 |

Hidden ones show as "???" in the app until you unlock them.

---

## 7. Penalties

### 7.1 What costs money

| Failure | Cost | Also |
|---|---|---|
| Awaken | ₹100 | Wake streak resets |
| Lights Out | ₹100 | Sleep streak resets |
| German Practice | ₹100 | German streak resets |
| A weekly minimum: DSA, AI, Weekend Project, Gym or Startup | ₹100 | Dated Sunday |
| An urgent quest | ₹100 | Adds a Recovery quest |
| Your own quest with a penalty switched on | Your amount | Same caps |
| Any other mandatory quest | **₹0** | Any linked streak resets, adherence drops |

**Never penalized:** optional, side and to-do quests, rest-day quests, quests on days off, rescheduled quests, main milestones, and money or review quests.

### 7.2 Caps

| Limit | Amount |
|---|---|
| Per quest | ₹100 |
| Per day | ₹100 |
| Per month | ₹500, or 10% of that month's Spending budget if lower. A ₹2,500 survival month caps at **₹250**. |

Example: failing Awaken and Lights Out on the same day costs ₹100, not ₹200. The second failure is recorded as *capped*. Waived penalties still use up the caps.

### 7.3 What happens
1. The red **[PENALTY]** window appears: ₹100, Spending → Savings.
2. **CONFIRM** records the transfer. Spending drops by ₹100 and Wealth rises by ₹100. The money is not lost, but you can't spend it.
3. **WAIVE** needs a reason (emergency, illness, wrong status or other) and is listed in the Log.
4. If Spending is too low, CONFIRM stays disabled until payday.

### 7.4 Penalty Zone
- **Trigger:** on a non-rest day, 2 or more penalty quests fail, **or** you complete less than 50% of mandatory quests.
- **Effect:** your next non-rest day shows a red **[WARNING] PENALTY ZONE**.
- **Survive:** clear that day's Daily Quest completely for 40 XP.
- **If you fail:** it is recorded. There is no extra charge, and zones don't stack.

---

## 8. Money and Wealth

### Wallets

| Wallet | Opening balance | Counts as Wealth? | Used for |
|---|---|---|---|
| **Spending** | ₹2,500 | No | Salary, bills, food, daily expenses |
| **Savings** | ₹1,000 | **Yes** | Salary savings, startup pay, penalties, leftovers |

Taking money out of Savings needs a second confirmation and a reason.

### Using the Wallet tab
| View | What you do there |
|---|---|
| **Today** | Type an amount, pick a category, tap **Add**. See today's Diet + Misc against ₹239.33, your balances and your savings goals. |
| **Month** | See each category against its budget. The tick on a bar marks where spending should be today. Tap a line to change its budget from this month on. |
| **History** | See every entry. Tap one to reverse a mistake, then enter it again. Export a CSV for a spreadsheet. |
| **Reconcile** | Enter your real balances. The difference is recorded, and at month end this completes the Reconcile quest. |

Taking money out of Savings needs a reason and a second tap, because it lowers your Wealth.

### Notifications
The phone reminds you, also when the app is closed:

| When | What |
|---|---|
| 06:00 | The Daily Quest has arrived |
| 06:30, 10:30, 17:30, 22:15 | Morning DSA, Startup Execution, Strength Training, Research Evening |
| 21:30 | How many mandatory quests are still pending |
| 22:45 | Expense Log, Plan Tomorrow, Hair Oil |
| 23:30 | Lights Out in 30 minutes |
| Pay date and the 5th, 09:00 | Payday, and the bills |
| Last day of the month, 20:00 | Sweep the leftovers and reconcile |
| Sunday 19:00 | Weekly Review, and a backup if this week has none |
| 3 days, 1 day and 3 hours before | An urgent deadline |

- A quest that has its answer stays silent. So do days off, except for money and deadlines.
- **Choose your own reminders:** Quests → Edit → a daily quest with a start time → *Remind me at the start*. A to-do with a time always reminds you.
- Tap a notification to open the right screen. The gear on Status shows the next one, and switches them all off.
- Open the app at least once every two weeks, because it plans 14 days ahead.
- **If reminders come late or not at all**, your phone is saving battery. Open the gear on Status → *Phone settings* → battery use. Allow background activity, and auto-launch if the phone has it (OnePlus does on some versions). In the list of recent apps you can also lock The System, so that *Clear all* leaves it alone.

### App lock
The gear on Status → **App lock** is off until you switch it on. Then the app asks for your fingerprint when it starts, and after 5 minutes away. The phone's PIN works too, and is the only choice when the phone has no fingerprint saved. Your phone needs a screen lock for it. While it is on, screenshots are blocked and the list of recent apps shows a blank screen.

### Sounds
The start of the app, tabs, QUEST INFO, banners, completed quests, the morning report, level-ups and penalties each have their own sound. They stay silent when your phone is on silent or vibrate. Switch them off with the gear on Status. The sound of phone notifications is separate: change it in the phone's settings.

### Backup
**Export a backup every week** from the gear on Status. **Send or upload** puts the file in Google Drive, for example. **Save to this phone** puts it in a folder you choose, but then copy it elsewhere too: a file on this phone is lost with the phone. It also completes *Seal the Records*. The file is readable text, so keep it private.

**The System has no date setting.** It always uses Indian time (IST), whatever time zone the phone is in. It works offline, so it reads the time from the phone's clock. Keep the phone's *automatic date and time* on. If the clock was ahead once and is right again, the game goes back by itself. Only if you entered something in the meantime, STATUS asks you to choose in Settings.

Android also makes its own copy as a second safety net, about once a day, in a private folder of your Google Drive. It needs *Backup* switched on in your phone's settings, a Google account and Wi-Fi. Set a screen lock, because the copy is encrypted with it. After a reinstall or on a new phone, Android puts the latest copy back by itself. You can't open or check this copy, so keep exporting.

To restore, open the same screen, or use **Choose a file** on the first screen of a new install. The app checks the file and shows what is inside before it replaces anything.

**Move to a new phone:**

1. Old phone: **Status → gear**. Tap **Send or upload** for Google Drive or Quick Share, or **Save to this phone** and copy the file over yourself.
2. New phone: install the same or a newer version of The System and open it.
3. On the first screen, under *Restore*, tap **Choose a file** and pick the backup.
4. Check the summary and confirm. Level, stats, quests, streaks, records and money are all back.
5. The judge's model is not in the backup. Download it again under **Report a feat**.

Don't play on both phones afterwards. They don't sync.

**Never uninstall the app without a fresh backup.** Uninstalling deletes everything on the phone, and Android's own copy can be missing or a day old.

### Monthly budget

| Item | Amount |
|---|---|
| Salary → Spending | ₹26,700 |
| Startup pay → Savings | ₹20,000 |
| Fixed: home ₹8,000, rent ₹4,000, home and Wi-Fi ₹2,000, electricity ₹500 | ₹14,500 |
| Diet | ₹6,180 (₹206 a day) |
| Miscellaneous | ₹1,000 (₹33.33 a day) |
| Moved from salary to Savings | ₹5,020 |
| **Total saved each month** | **₹25,020** |

Your daily target for Diet + Misc is **₹239.33**.

If you begin after this month's payday, you are in a **survival month** until the next one: one ₹2,500 budget that covers everything.

### Wealth ladder

| Wealth | XP | Title | Planned month |
|---|---|---|---|
| ₹25,000 | 100 | First Reserve | 1 |
| ₹40,000 | 150 | Wealth Builder | 2 |
| ₹50,000 | 200 | Financial Discipline | 2 |
| ₹75,000 | 250 | Steady Hand | 3 |
| ₹1,00,000 | 300 | Lakh Club | 4 |
| ₹1,50,000 | 400 | Treasury Keeper | 6 |
| ₹2,00,000 | 500 | Vault Warden *(base goal)* | 8 |
| ₹2,50,000 | 600 | Iron Vault | 10 |
| ₹3,00,000 | 1,000 | Sovereign Treasury *(stretch goal)* | 12 |

Month 1 is January 2027. Each step pays once. The plan ends 2027 at about ₹3,01,000, but only with the startup pay. On salary savings alone it would be about ₹61,000.

---

## 9. Open points

**Not decided yet** (from `plan.md` §25):
- Salary and startup pay dates. Default: the 1st.
- German class start date (March 2027), class time and installment dates.
- Target university intake: summer or winter 2028. The choice sets most Germany deadlines.

**Strict by design, worth watching once you play:**
- **A Daily Quest clear is strict.** One missed face wash on a 20-quest day blocks it, and the Job Change needs 14 clears in a row.
- **Weekend Project has one chance a week.** It is scheduled only on Saturday and its weekly minimum is 1, so missing that session leads to the ₹100 penalty unless days off cover the whole week. It can't be moved.
