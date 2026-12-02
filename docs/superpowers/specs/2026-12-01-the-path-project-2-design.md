# The Path (project 2): design

Status: approved 2026-12-01 · updated 2026-12-02 for free sparring (needs owner OK)

Builds on: `docs/superpowers/specs/2026-11-30-the-path-design.md` (section 2,
"The Path") and project 1 (calibration and guard tracking, PR #2).

Mockup (private page): https://claude.ai/artifact/VA7gnzwKcqnVctkDpR2DnP

## Intent

Turn the app's separate modes into one disciplined path you train through.
Each training day the app tells you what today is, a lesson or a trial,
runs the whole 15-minute session for you, and moves you forward only when you
pass a trial. The rings repeat as circles that get trickier, with a new
opponent in every ring of every circle, so the path keeps going.

It is for the owner's own training (see the main design). Sharing comes later.

## Decisions the owner made

- **15 minutes per session**, kept as one setting so it can change later.
- **One Path session per day.**
- **One lesson and one trial per ring.** About 10 training days per circle
  (roughly 3½ weeks at three days a week).
- **Trials at medium difficulty:** a solid, focused effort passes about three
  times in four.
- **A new, trickier opponent in every ring of every circle.**
- **The mockup** (home map, lesson timeline, trial result, opponents) looks
  right.
- **Approach A:** content as data, a small path engine, a session runner that
  reuses the existing round, drill and opponent code.

## Goals

1. A home screen that shows where you are on the Path and what today is.
2. A 15-minute lesson session that runs itself: warm-up, teaching, two drills,
   one round, results.
3. A trial session with two or three targets that must all be met.
4. Progress that moves on the right rules and is saved on the device.
5. Content for Circles I to III: 15 lessons, 15 trials, 15 opponents.
6. A path that keeps going after Circle III.

## Non-goals (later projects)

- The three-days-a-week schedule, missed days, re-pass rule, breaks, calendar
  reminders and backup file (project 3).
- The opponent's face, the composure score and the spoken coach beyond reading
  the lesson's teaching (project 4).
- New scenery per ring (project 5).
- Opponent behaviour the existing settings can't produce (project 6).
- Fight footage (project 7).

## Anti-goals

- **An unfair trial.** A trial must not fail you because the camera misread
  you (protection below).
- **Losing progress.** A half-finished session or a closed tab must never move
  you backwards or corrupt saved progress.
- **Promising what the opponent can't do.** Opponent descriptions only
  describe behaviour its settings really produce.
- **Copied wording.** Quotes follow `CLAUDE.md`: Giles's 1910 *Art of War*, or
  fresh translations of Musashi's original Japanese, credited
  "Miyamoto Musashi (our translation)".

## Constraints

- Plain web page, no build step, ES modules in `src/`, tests in `tests/`
  (`npm test`).
- Video never leaves the device. Progress is saved in `localStorage`, reached
  through a guarded `storage` like project 1's profile.
- Opponents are built from `LEVELS` in `src/opponent.js` plus setting
  overrides. Today `setLevel(name)` only applies the overrides given when the
  opponent was created, so the session runner needs a way to apply a level
  plus per-session overrides.
- Opponent events already available: `landed` (with `counter` when it was a
  counter), `blocked`, `strike` (with `result`: hit, slipped, blocked,
  ducked), `recover`, `open`, `stopped`. `score()` gives landed, avoided,
  taken. The guard watcher (project 1) gives guard-drop counts when the boxer
  is calibrated.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Lessons, trials and opponents as data; a small tested path engine; a session runner reusing existing code; the Path becomes the home screen. | Most structure up front, but new circles are data edits and the session length is one setting. |
| B | Each lesson written as its own code. | Most flexible, but code grows with every lesson and circle; changing timing touches every lesson. |
| C | A separate Path page. | Leaves the current page untouched, but camera, tracking and calibration are set up twice and the flow jumps between pages. |

---

## How it fits together

```mermaid
flowchart LR
  data[(path-content.js<br/>circles, rings, lessons,<br/>trials, opponents)] --> engine
  store[(saved progress<br/>codeOfWar.path)] <--> engine[path.js<br/>where am I, what's today,<br/>record a result]
  engine --> home[Home screen<br/>Path map + today]
  home -- Begin --> runner[runner.js<br/>15-minute timeline]
  data --> runner
  runner --> opp[opponent.js<br/>level + overrides]
  runner --> det[moves.js + guard.js<br/>from project 1]
  runner -- result --> engine
```

## What today is

```mermaid
flowchart TD
  S[Open the app] --> C{Calibrated?}
  C -- no --> CAL[Ask to calibrate first] --> S
  C -- yes --> T{Where am I?}
  T -- lesson not done --> L[Today: lesson]
  T -- lesson done --> TR[Today: trial]
  T -- failed this trial twice in a row --> L2[Today: lesson again]
  TR --> R{Trial result}
  R -- passed --> N[Next ring's lesson<br/>after Void: next circle, Earth]
  R -- failed --> F[Retry trial next time]
  R -- no result --> TR
```

## The rings, round and round

```mermaid
flowchart LR
  E[Earth] --> W[Water] --> F[Fire] --> Wi[Wind] --> V[Void]
  V -- next circle, trickier --> E
```

---

## 1. Content (data)

One data module holds everything. Each circle has five rings, each ring has
one lesson, one trial and one opponent.

**Opponent:** `{ id, name, description, level, overrides, mode }`, where
`level` is a `LEVELS` key and `overrides` are setting changes (speed, warning
time, counter and combination chances, body shots, open-target timing).
`mode` is `"spar"` or `"defense"`.

**Lesson:** a title, a quote with its source, a one-to-two sentence teaching in
plain words (read aloud by the existing voice), two drills and the round. A
drill names what it practises and which opponent setup it uses (often the
ring's opponent with tweaks, e.g. longer open targets for a first drill).

**Trial:** number of rounds and their length, the opponent, the moves it
relies on (for the readiness check), and 2 or 3 targets. A target is a metric,
a comparison and a value, e.g. "counters ≥ 6", "hits taken ≤ 5".

**Metrics a target can use** (all from existing events):

| Metric | From |
|---|---|
| landed | opponent `landed` events |
| counters | `landed` with `counter` |
| accuracy | landed ÷ (landed + blocked) |
| avoided, taken | opponent `score()` |
| defence | avoided ÷ (avoided + taken) |
| guard drops | guard watcher `guard down` count (skipped if no guard was measured) |
| specific punches | move detector calls, e.g. jabs thrown |

### Circle I opponents

| Ring | Opponent | Built from |
|---|---|---|
| Earth | **The Sentinel**: full guard, slow and honest | Easy |
| Water | **The Tide**: only attacks, singles then body shots | Easy, Defense mode |
| Fire | **The Mirror**: one open target at a time, counters misses | Medium |
| Wind | **The Bull**: pressure fighter, short pauses, two-punch combinations | Hard, shorter guard times, higher combination chance |
| Void | **The Shade**: almost no warning before it punches | Hard, wind-up shortened |

Circles II and III bring five new opponents each, each a step trickier than
the one in the same ring before it (shorter warnings, faster target changes,
more counters and combinations, more body shots). Example for Circle II:
**The Undertow** (Water: head and body in combinations) and **The Trap**
(Fire: the open target closes fast and it counters hard when you miss).

### Trial targets

Starting point for Circle I, to be tuned so a solid effort passes about three
times in four:

| Ring | Trial | Targets (all must be met) |
|---|---|---|
| Earth | 2 × 2 min vs The Sentinel | landed ≥ 12 · accuracy ≥ 50% · guard drops ≤ 3 |
| Water | 2 × 2 min Defense vs The Tide | defence ≥ 70% · taken ≤ 4 |
| Fire | 2 × 3 min vs The Mirror | counters ≥ 6 · accuracy ≥ 45% · taken ≤ 5 |
| Wind | 2 × 3 min vs The Bull | landed ≥ 10 · defence ≥ 60% |
| Void | 2 × 2 min vs The Shade | defence ≥ 50% · landed ≥ 8 |

Each later circle raises the bar a little (designer's call: about +10% on
"at least" targets, −10% on "at most" targets) on top of its harder opponents.

**Designer's calls on trial scoring:**
- **Targets are totals across all of a trial's rounds**, not per round.
- **A Defense round stopped at 5 hits** just ends that round early; its numbers
  count toward the totals and the next round still runs.
- **All numbers are first guesses, kept in one data table** (like `LEVELS`)
  so they can be tuned without code changes. Every session's metrics are
  saved in the history, so the real pass rate can be checked after a few weeks
  and the numbers adjusted.
- **Circles II and III opponents** are made by scaling the Circle I settings
  step by step (shorter warnings, faster target changes, more counters,
  combinations and body shots). Each description is written to match its
  settings.

## 2. The path engine

Pure, tested functions over a saved progress object:

- **Progress:** circle, ring, step (lesson or trial), failures in a row on the
  current trial, and a session history (date, circle, ring, kind, result,
  metrics).
- **What's today:** lesson if the ring's lesson isn't done; trial if it is;
  the lesson again after two failures in a row on that trial.
- **Recording a result:**
  - Lesson completed → step becomes trial.
  - Trial passed → next ring's lesson (after Void, the next circle's Earth);
    failure count resets.
  - Trial failed → stays on the trial, failures +1; at 2, the next day is the
    lesson, and passing that lesson's day sends you back to the trial with the
    count reset.
  - **No result** (tracking lost) and **abandoned** sessions change nothing
    except the history.

**One Path session per day (owner's choice).** Once a lesson or trial session
has been completed or failed today (local date), the home screen says
"Today's training is done. Next: <ring> <lesson|trial>" and only free training
is open until tomorrow. Abandoned and no-result sessions don't use up the day,
so you can start again. A "training day" on the home screen is a calendar day
with a completed or failed session.

**Designer's calls:**
- **A lesson is completed by reaching the end of its timeline.** No score is
  needed to move on: the lesson is for learning, the trial is the test. A
  lesson round stopped early in Defense mode still completes the lesson.
- **"Calibrated" means a saved profile exists.** Whether each move reads well
  enough is checked per trial (5 of 6). Free training works without
  calibrating.
- **Saved progress** uses its own key (`codeOfWar.path`) with a version
  number, like the profile.
- **A "Reset the Path" button** sits in the existing Tuning tools section, with
  a confirm step built into the page, for testing.

**After the last written circle** (designer's call): the path keeps going by
reusing Circle III's content with every opponent a little faster and every
target a little higher for each extra circle, until more circles are written.

## 3. The session runner

Plays a session as a timeline of blocks. The lesson timeline is fixed in shape
and scaled to the session length setting (15 minutes now):

```
 0:00  Warm-up     2 min   shadowbox; guard watcher on
 2:00  Teaching    1 min   quote and teaching, read aloud
 3:00  Drill 1     3 min
 6:00  Rest        1 min
 7:00  Drill 2     3 min
10:00  Rest        1 min
11:00  Round       3 min   vs the ring's opponent, scored
14:00  Results     1 min
```

A trial session is: warm-up (2 min), then the trial's rounds with 1 minute
rests, then results. The trial's own round lengths are not scaled.

The runner sets up the opponent for each block (level, overrides, mode), uses
the existing bell, clock and score display, collects the metrics, and hands
the engine one result at the end.

**Protecting trials** (from the main design):
- A trial won't start while any move it relies on reads below 5 of 6 in the
  latest calibration; the app names the move and offers to recalibrate. Each
  trial lists its moves in the data: punching trials list the punches they
  score; Water and Void also list slip left, slip right and block.
- If tracking is lost for more than 5 seconds during a trial round, the round
  pauses with a message. If it isn't back within 20 seconds, the trial ends
  with no result.

**Stopping early:** a Stop button ends the session; it's recorded as
abandoned and changes nothing.

## 4. Screens

As in the mockup:

- **Home:** the five rings as a loop (done, today, ahead), the circle and
  training-day count, today's lesson or trial with its quote and opponent,
  Begin, and Calibrate. The free modes (Sparring, Defense, level picker) move
  into a "Free training" section below; they don't count toward the Path.
- **Session:** the existing fight view, with the timeline's current block and
  time left shown above it.
- **Trial result:** each target with your number and the bar, pass or "Not
  yet" with what happens next, and a quote.
- **Lesson result:** the round's numbers and "Next training day: <ring>
  trial".

---

## Left to the builder

- File names and module boundaries (suggested: `path-content.js`, `path.js`,
  `runner.js` for the session runner (`session.js` is already the replay recorder), keeping `main.js` changes to wiring).
- Exact drill definitions and opponent override numbers for all 15 lessons and
  opponents, within the shapes and the Circle I table above.
- Writing the teachings, and choosing quotes within the copyright rule.
- How the Path map is drawn (SVG like the mockup is fine).

---

## Changes after free sparring (2026-12-02)

Free sparring (`docs/superpowers/specs/2026-12-02-free-sparring-design.md`)
was built before the Path, so the Path now builds on it.

**Owner decisions:**
- **Each ring's sessions take place in its arena, look only.** Earth in the
  Bangkok ring, Water on the riverside pier, Fire in the underground gym,
  Wind in the mountain temple, Void in the night dojo. The arena's scene is
  drawn behind the opponent; its fight rules are **not** applied, because each
  ring's opponent already carries that ring's character and the trial targets
  were set for it.
- **Beating a ring's trial unlocks that ring's opponent in sparring** (e.g. pass
  the Earth trial in Circle I → The Sentinel unlocks; Circle II opponents unlock
  the same way). In sparring the unlocked opponent can be fought in any arena,
  at any difficulty.

**Designer's calls:**
- **Home screen:** the Path panel (ring map, today's card, Begin) sits above
  the sparring setup, replacing the earlier "Free training" fold. Sparring
  stays fully available and never counts toward the Path.
- **Already built by sparring:** `opponent.setLevel(name, overrides)`, the
  arenas and their drawing, the voice picker (the teaching is read in the
  chosen voice).
- **An unlocked opponent in sparring:** the chosen difficulty's level first,
  then the opponent's own overrides (its character), then the arena's rules.
  Only the Ronin hunts habits.
- **Saved choices:** an opponent that isn't unlocked falls back to the Ronin.
