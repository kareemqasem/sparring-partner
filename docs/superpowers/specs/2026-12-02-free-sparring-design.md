# Free sparring: design

Status: ready for owner approval · 2026-12-02

Mockup (private page): https://claude.ai/artifact/N8VFPqHTWDj7bJovqRvVnD

## Intent

A sparring section outside the Path: the owner picks **who** to fight, **where**,
and **how hard**, and gets an opponent that goes after their weak spots. It
replaces today's "Mode / Level / Round / Start round" controls. Built before the
Path (owner's choice, approach A); the Path then reuses its arenas.

## Decisions the owner made

- **Opponent:** **The Ronin** now: an all-rounder that hunts the boxer's
  habits. Path opponents join the roster once they're beaten on the Path (that
  part arrives with the Path; until then they show locked).
- **Arenas:** the five places (Bangkok ring, riverside pier, underground gym,
  mountain temple, night dojo), in the cyber look. **Each arena changes the
  fight itself**, not only the look.
- **Difficulty:** Easy, Medium, Hard, and a new **Master**.
- **The Ronin is the same fighter everywhere**, changed by each arena's
  conditions (designer's call, owner didn't object).
- **Approach A:** the whole sparring section now, then the Path.
- **Arenas are drawn by the app itself** (no image files).

## Goals

1. A setup screen: opponent, arena, difficulty, round length, Start (as in the
   mockup).
2. Five arenas drawn behind the opponent, each with its own fight rules.
3. A Master difficulty.
4. The Ronin's habit-hunting, driven by the guard tracking from project 1.
5. A results card naming the habit it hunted and what that cost the boxer.

## Non-goals

- The Path and its opponents (next project). Their roster cards show locked.
- The opponent's face (project 4); the Ronin is drawn as today's opponent.
- Fight footage (project 7).

## Anti-goals

- **Unreadable fights.** The scenery must never compete with the opponent's
  signals: incoming punch white, open target red. Scenes are dark greys; red
  only for small accents far from the opponent.
- **Habit-hunting that feels like cheating.** The Ronin may aim at a habit and
  attack sooner, but every punch still gets a warning (except where the arena
  itself removes the warning tone, see Night dojo), and it never punches through
  a real block or slip.
- **Breaking free training for people without calibration.** Without a saved
  guard, the Ronin still fights; it just can't hunt guard habits.

## Constraints

- Plain web page, no build step, ES modules in `src/`, tests in `tests/`
  (`npm test`). Versioned imports (`?v=`) bumped together.
- The opponent is configured with `LEVELS` (`src/opponent.js`) plus setting
  overrides; `setLevel(name)` currently only takes a level name.
- The opponent is drawn on `#ring` (cleared to transparent each frame); the
  stage background today is a CSS gradient behind it.
- Guard events come from `createGuardWatcher` (`src/guard.js`): `guard down`,
  `other hand down`, `slow return`, `chin up`, `square`, each with a hand where
  it has one. It only exists when a calibrated guard is saved.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Whole sparring section now (screen, arenas, Master, Ronin with habit-hunting), then the Path, which reuses the arenas. | Something new to train with straight away; Path waits. |
| B | Path first, then sparring. | Original order; sparring and arenas wait. |
| C | Sparring without habit-hunting, then the Path, then habit-hunting. | Quickest first version, but the Ronin starts ordinary. |

---

## How it fits together

```mermaid
flowchart LR
  setup[Setup screen<br/>opponent · arena · difficulty · length] --> fight
  arenas[(arenas.js<br/>scene drawing + fight rules)] --> bg[Arena canvas<br/>behind the opponent]
  arenas -- rules --> fight[Round]
  levels[(LEVELS<br/>Easy · Medium · Hard · Master)] --> fight
  fight --> opp[opponent.js<br/>level + arena overrides]
  guard[guard.js<br/>habits seen] --> ronin[ronin.js<br/>pick a habit to hunt]
  ronin -- aim next attack --> opp
  opp -- events --> results[Results<br/>+ the habit it hunted]
  ronin --> results
```

## How the Ronin hunts a habit

```mermaid
flowchart TD
  H[Guard watcher sees a habit] --> D{Hunt it this time?<br/>Easy 1 in 3 · Medium 1 in 2<br/>Hard and Master always}
  D -- no --> N[Fights normally]
  D -- yes --> A[Next attack is aimed at the habit]
  A --> W[Wind-up as usual: the warning still comes]
  W --> R{Did the boxer defend?}
  R -- yes --> C[Counted: habit punished 0]
  R -- no --> P[Counted: habit punished +1]
```

---

## 1. Arenas

Each arena is a scene drawn once to a canvas behind `#ring` (redrawn only when
the stage size changes), in the cyber look: dark greys, small dark-red
accents. Scene designs follow the grounds mockup
(https://claude.ai/artifact/49kVrUXRaMi2Yjav9evfFo) and the sparring mockup.

Each arena also changes the fight, applied as setting overrides on top of the
difficulty, using only settings the opponent already has:

| Arena | Ring | Fight rules (on top of the difficulty) |
|---|---|---|
| Bangkok ring | Earth | None. The honest baseline. |
| Riverside pier | Water | Wind-up 20% shorter; body-shot chance +0.25. |
| Underground gym | Fire | Open targets change 30% faster; counter chance +0.25. |
| Mountain temple | Wind | Guard pauses 30% shorter; combination chance +0.3. |
| Night dojo | Void | Wind-up 30% shorter; **no wind-up warning tone** (the white glove still shows). |

Chances are capped at 0.9; durations never below 200 ms. Exact numbers are
first guesses, kept in one table so they can be tuned.

## 2. Difficulty

Easy, Medium and Hard as today. **Master** is a new `LEVELS` entry: Hard with a
400 ms wind-up, guard pauses 25% shorter, counter and combination chances 0.6,
and the Ronin hunts every time with its hunted attacks coming a little sooner.

## 3. The Ronin

The Ronin is today's opponent plus a hunting layer (`ronin.js`, pure and
tested). It listens to guard events during the round and, when it decides to
hunt, asks the opponent to aim its **next** attack:

| Habit seen | What the Ronin does next |
|---|---|
| Other hand down while punching (e.g. right hand drops on the jab) | Hook to the head on that side. |
| Guard down (one hand low for 0.6 s) | Straight to the head on that side. |
| Slow hands back after a punch | Fires straight back after the boxer's next punch (a counter). |
| Punch rate falls in the last third (tiring) | Guard pauses shorten for the rest of the round. |
| Same target hit again and again | Covers it sooner (today's "learns what you keep hitting", stronger). |

- **Hunting chance** by difficulty: Easy 1 in 3, Medium 1 in 2, Hard and
  Master always. Master's hunted punches have a 25% shorter wind-up.
- An aimed attack still has its normal wind-up and warning, and is defended
  exactly like any other punch.
- **Without a calibrated guard** the Ronin fights as an all-rounder; the
  results card says "Calibrate so the Ronin can read your guard."
- **Opponent change needed:** a way to aim the next attack (target, hand,
  straight or hook, and optionally start it sooner), and `setLevel` taking
  overrides.

## 4. Screens

As in the mockup:

- **Setup:** opponent roster (Ronin selectable; Path opponents locked with
  "Beat <ring> to unlock"), arena preview with five thumbnails and its fight
  rules listed, difficulty chips with a one-line note each, round length (1, 2,
  3 min), **Mode** (Sparring or Defense, as today; designer's call so nothing
  is lost), and Start. The last choices are remembered on the device.
- **During the round:** today's fight view with the arena behind the opponent.
- **Results:** today's rows, guard rows (project 1), and **"The habit it
  hunted"**: the habit it went after most, how many times, and how many of
  those attacks landed, with one line of advice. If it hunted nothing: "Clean
  guard. The Ronin found nothing to hunt."

## Designer's calls (from the builder check)

- **Order of settings:** difficulty (including Master's own values) first,
  then the arena's rules on top of the result. The 0.9 cap and 200 ms floor
  apply to the final values. An arena's wind-up change applies to all three
  wind-ups: `windupMs`, `counterWindupMs`, `comboWindupMs`.
- **Defense mode:** arenas and hunting apply in both modes through the same
  overrides. Rules that only matter when you can punch (open targets, counters,
  combinations) simply have no effect in Defense; the Defense-only settings
  (`defenseGap`, `defenseBodyChance`, staging, 5-hit stop) are untouched.
- **"Sooner" for Master** means a hunted attack's wind-up is 25% shorter. The
  Ronin never cuts a guard pause short.
- **A hunt is aimed at the next attack only.** A newer habit replaces a pending
  hunt. A hunt not used within 3 seconds expires, including a "slow hands back"
  counter when the boxer doesn't punch again.
- **Defended** means the same rules as any punch today (slip, block or duck in
  time). "Habit punished" counts hunted attacks that hit.
- **Night dojo:** the wind-up tone is the only sound warning there is; the
  dojo removes it, for hunted punches too. The white glove still shows, so the
  fight stays readable with sound off; the dojo is simply hardest with sound on.
- **Without calibration** the Ronin still hunts the two habits that don't need
  a guard (tiring late in the round, hitting the same target). The results card
  then adds "Calibrate so the Ronin can read your guard too."
- **Remembered choices** use their own key (`codeOfWar.sparring`). Anything
  saved that's no longer valid (a locked opponent, an unknown arena) falls back
  to the Ronin, Bangkok ring, Hard, 3 minutes, Sparring.

## Left to the builder

- Module boundaries (suggested `arenas.js`, `ronin.js`, changes to
  `opponent.js`, `ring.js`/`main.js` wiring).
- How each scene is drawn, within the mockups and the anti-goal on readability.
- The advice line for each habit.
