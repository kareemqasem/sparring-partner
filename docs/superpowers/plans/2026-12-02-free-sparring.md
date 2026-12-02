# Free Sparring Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A sparring section where the boxer picks the opponent (the Ronin), one of five arenas that each change the fight, and Easy, Medium, Hard or Master, and the Ronin hunts their bad habits.

**Architecture:** Three small pure modules do the thinking and are tested with `node --test`: `arenas.js` (each arena's fight rules, plus drawing its scene), `ronin.js` (which habit to hunt and what it cost the boxer) and `sparring-setup.js` (remembered choices). `opponent.js` gains a Master level, per-round overrides and a way to aim its next attack. `main.js` wires the setup screen, the arena behind the opponent, the Ronin and the results card.

**Tech Stack:** Plain JavaScript ES modules, no build step, `node --test`, canvas 2D, `localStorage`.

**Spec:** `docs/superpowers/specs/2026-12-02-free-sparring-design.md`

## The picture

### How the parts connect

```mermaid
flowchart LR
  setup[Setup screen] -- choices --> store[(sparring-setup.js<br/>codeOfWar.sparring)]
  setup -- Start --> round[Round in main.js]
  arenas[(arenas.js)] -- overrides + silent tone --> round
  arenas -- drawArena --> bg[#arena canvas<br/>behind #ring]
  round -- setLevel level + overrides --> opp[opponent.js]
  guard[guard.js events] --> ronin[ronin.js]
  round -- punches, time --> ronin
  ronin -- aim next attack --> opp
  opp -- windup / strike events with aim tag --> ronin
  ronin -- summary --> results[Results card]
```

### One hunted punch

```mermaid
sequenceDiagram
  participant G as Guard watcher
  participant R as Ronin
  participant O as Opponent
  participant B as Boxer
  G->>R: other hand down (right)
  R->>R: hunt it? (Easy 1/3, Medium 1/2, Hard/Master always)
  R->>O: aim(hook to head, its left hand, expires in 3 s)
  O->>B: windup event (aim: "other hand down"), warning as usual
  B-->>O: slips, blocks, or doesn't
  O->>R: strike event (result, aim tag)
  R->>R: hunted +1, punished +1 if it hit
```

### What you'll see

```
 SETUP                                    RESULTS
 ──────────────────────────────           ────────────────────────────────
 OPPONENT                                 Round over · Night dojo · Hard
 [● The Ronin ] [ The Sentinel 🔒 ] …     Landed 11 · Accuracy 49% …
 ARENA                                    Guard dropped 7 …
 ┌────────────────────────────┐           ┌──────────────────────────────┐
 │  big preview: Night dojo   │           │ THE HABIT IT HUNTED          │
 └────────────────────────────┘           │ Right hand down on the jab:  │
 [Bangkok][Pier][Gym][Temple][Dojo]       │ hunted 7 times, 4 landed.    │
 ▸ No warning beep                        │ Keep the right glove on your │
 ▸ Shortest warnings                      │ cheek when you jab.          │
 DIFFICULTY [Easy][Medium][Hard][Master]  └──────────────────────────────┘
 ROUND [1][2][3] min   MODE [Spar][Defense]
 [ Start sparring · Night dojo · Hard · 3 min ]
```

## Global Constraints

- Plain web page, no build step; ES modules in `src/`, tests in `tests/`, `npm test` (`node --test`).
- Bump every `?v=24` to `?v=25` and "Version 24" to "Version 25"; new modules are imported with `?v=25` from `main.js` and between `src/` modules.
- Order of settings: `LEVELS[level]`, then the arena's rules applied to that result. Final chances capped at 0.9; final durations never below 200 ms. An arena's wind-up change applies to `windupMs`, `counterWindupMs` and `comboWindupMs`.
- Every punch still has its wind-up and the white glove. Only the Night dojo removes the wind-up **tone**, for hunted punches too.
- Hunting chance: Easy 1/3, Medium 1/2, Hard and Master always. Master's hunted punches use a 0.75× wind-up. A hunt aims the next attack only and expires after 3000 ms; a newer hunt replaces a pending one.
- Without a saved guard, the Ronin still fights and still hunts tiring; it can't hunt guard habits.
- Remembered choices: key `codeOfWar.sparring`; defaults and fallback: Ronin, Bangkok ring (`earth`), Hard, 3 minutes, Sparring.
- Scenes: cyber look (dark greys, small dark-red accents only), never competing with the white incoming glove or the red open-target ring.
- Free training today (mode, level, round length, Start round) is replaced by the setup screen; Defense mode stays as a choice.

## Review Focus

1. **A saved choice that's no longer valid** (unknown arena, locked opponent, old difficulty name, corrupt JSON, blocked storage) falls back to the defaults without throwing. Pinned in Task 4.
2. **A hunt that never gets used** (the boxer stops punching, or the round ends): it expires and isn't counted as hunted. Pinned in Task 3 (Ronin) and Task 1 (opponent).
3. **Stacking that overflows** (Master plus Mountain temple plus Underground gym values): no chance above 0.9, no wind-up below 200 ms. Pinned in Task 2.
4. **Defense mode with an arena and hunting**: the round still stops at 5 hits, and nothing throws. Pinned in Task 1 (aimed attack in defense mode) and Task 6 (browser check).
5. **The stage resized mid-round** (window resize): the arena redraws to the new size and stays behind the opponent. Pinned in Task 5.

## File Structure

| File | Responsibility |
|---|---|
| `src/opponent.js` (modify) | `LEVELS.master`; `setLevel(name, overrides)`; `aim(aim, time)`; aim tag on events |
| `src/arenas.js` (new) | `ARENAS`, `fightOverrides(level, arenaId)`, `drawArena(ctx, arenaId, width, height)` |
| `src/ronin.js` (new) | Hunting decisions, tiring, summary, advice lines |
| `src/sparring-setup.js` (new) | `loadChoices`, `saveChoices`, defaults |
| `index.html`, `style.css`, `src/main.js` (modify) | Setup screen, arena canvas, Ronin in rounds, results card |
| `tests/opponent.test.js` (modify), `tests/arenas.test.js`, `tests/ronin.test.js`, `tests/sparring-setup.test.js` (new) | Tests |

---

### Task 1: Master, per-round overrides, and aiming the next attack

**Files:**
- Modify: `src/opponent.js`, `tests/opponent.test.js`

**Interfaces:**
- Produces:
  - `LEVELS.master = { ...LEVELS.hard, windupMs: 400, guardMinMs: hard × 0.75, guardMaxMs: hard × 0.75, counterChance: 0.6, comboChance: 0.6 }`
  - `setLevel(name, overrides = {})`: settings become `{ ...LEVELS[name], ...config, ...overrides }`
  - `Aim = { habit: string, target: "head" | "body", hand?: "left" | "right", punch?: "straight" | "hook", counter?: boolean, windupScale?: number, expiresAt: number }`
  - `aim(aim, time)`: stores the aim, replacing any pending one.
    - A plain aim (no `counter`) shapes the next attack started from guard: `hand`, `punch`, `target` come from the aim, and its wind-up is `windupMs × (windupScale ?? 1)`.
    - A `counter: true` aim makes the opponent fire back at the boxer's next blocked punch (as if `counterChance` were 1), with `counterWindupMs × (windupScale ?? 1)`.
    - Either is used once, then cleared. An aim whose `expiresAt` has passed is dropped unused.
  - The `windup` and `strike` events of an aimed attack carry `aim: <habit>`; other attacks have no `aim`.

- [ ] **Step 1: Write the failing tests** (use the file's scripted `setup`):
  - `master is a harder hard`: `LEVELS.master.windupMs === 400`, `counterChance === 0.6`, `comboChance === 0.6`, `guardMaxMs === LEVELS.hard.guardMaxMs * 0.75`.
  - `setLevel takes overrides`: `setLevel("hard", { windupMs: 250 })` → the next attack's wind-up lasts 250 ms; `setLevel("hard")` → 500 ms again.
  - `an aimed attack follows the aim`: `aim({ habit: "guard down", target: "head", hand: "left", punch: "straight", expiresAt: 5000 }, 0)` → the next `windup` event has `hand: "left"`, `punch: "straight"`, `target: "head"`, `aim: "guard down"`, and its `strike` event carries `aim: "guard down"`; the attack after that has no `aim`.
  - `windupScale shortens it`: with `windupScale: 0.75` and `windupMs` 1000, the aimed wind-up lasts 750 ms.
  - `an expired aim is dropped`: aim with `expiresAt: 500`, first attack at 1000 → no `aim` on its events.
  - `a counter aim fires back at the next blocked punch`: config `counterChance: 0`; `aim({ habit: "slow return", counter: true, target: "head", expiresAt: 9000 }, 0)`; a punch into the guard → `blocked` then a `windup` with `counter: true` and `aim: "slow return"`.
  - `aiming works in defense mode`: `start(0, { mode: "defense", durationMs: 60000 })`, an aim for `target: "head"` → the next defense attack carries the aim; after 5 hits taken the `stopped` event still fires.
- [ ] **Step 2: Run** `node --test tests/opponent.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** in `src/opponent.js`. `startAttack` reads a pending non-counter aim (if not expired) for hand, punch, target and wind-up; `playerMove`'s fire-back decision is forced by a pending counter aim.
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "Opponent: Master level, per-round overrides, aimed attacks"`

### Task 2: Arena fight rules

**Files:**
- Create: `src/arenas.js`, `tests/arenas.test.js`

**Interfaces:**
- Consumes: `LEVELS` (Task 1)
- Produces:
  - `ARENAS = [{ id, name, ring, rules: string[], silentWindup: boolean }]` in this order: `earth` "Bangkok ring" EARTH, `water` "Riverside pier" WATER, `fire` "Underground gym" FIRE, `wind` "Mountain temple" WIND, `void` "Night dojo" VOID. `rules` are the two lines from the mockup for each arena. Only `void` has `silentWindup: true`.
  - `fightOverrides(level: string, arenaId: string, levels = LEVELS) -> object`: the settings to pass to `setLevel(level, …)`, computed from `levels[level]` (`levels` is there so tests can use made-up levels):
    - `earth`: `{}`
    - `water`: the three wind-ups × 0.8; `bodyAttackChance` + 0.25
    - `fire`: `shiftMinMs`, `shiftMaxMs` × 0.7; `counterChance` + 0.25
    - `wind`: `guardMinMs`, `guardMaxMs` × 0.7; `comboChance` + 0.3
    - `void`: the three wind-ups × 0.7
    - every chance capped at 0.9; every duration rounded and at least 200
  - `arenaById(id) -> arena | undefined`

- [ ] **Step 1: Write the failing tests:**
  - `five arenas in ring order`: ids `earth, water, fire, wind, void`; names as above; each has 2 `rules`; only `void` is silent.
  - `the Bangkok ring changes nothing`: `fightOverrides("hard", "earth")` deep-equals `{}`.
  - `each arena's rules`: for `"medium"`, check each arena's values against `LEVELS.medium` with the factors above (e.g. `water.windupMs === Math.round(LEVELS.medium.windupMs * 0.8)`, `water.bodyAttackChance === LEVELS.medium.bodyAttackChance + 0.25`).
  - `master values stack`: `fightOverrides("master", "fire").counterChance === 0.85`; `fightOverrides("master", "void")` has `windupMs` 280, `counterWindupMs` 210, `comboWindupMs` 245.
  - `caps and floors`: with a made-up level `{ ...LEVELS.hard, comboChance: 0.8, comboWindupMs: 250 }`, `wind` gives `comboChance` 0.9 (not 1.1) and `void` gives `comboWindupMs` 200 (not 175).
  - `unknown arena`: `fightOverrides("hard", "moon")` throws.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `src/arenas.js` (rules only; drawing comes in Task 5).
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "Add the five arenas' fight rules"`

### Task 3: The Ronin

**Files:**
- Create: `src/ronin.js`, `tests/ronin.test.js`

**Interfaces:**
- Consumes: `Aim` (Task 1); guard events `{ type, hand?, time }` from `src/guard.js`
- Produces:
  - `HUNT_CHANCE = { easy: 1/3, medium: 1/2, hard: 1, master: 1 }`, `HUNT_MS = 3000`, `TIRED_RATIO = 0.7`
  - `ADVICE = { "other hand down": "Keep the other glove on your cheek while you punch.", "guard down": "Bring your hands back to your chin between punches.", "slow return": "Snap every punch back as fast as you throw it.", "tired": "Pace yourself: keep punching steadily to the bell." }`
  - `createRonin({ difficulty, random = Math.random, startedAt, endsAt }) -> { onGuardEvent(e) -> Aim | null, onPlayerPunch(time), tick(time) -> { pressure: number } | null, onOpponentEvent(e), summary() }`
    - `onGuardEvent`: for `"other hand down"` → hook to the head with the opposite hand; `"guard down"` → straight to the head with the opposite hand; `"slow return"` → `{ counter: true, target: "head" }`. Any other type → null. Rolls `random() < HUNT_CHANCE[difficulty]`; on a hit returns the aim with `habit: e.type`, `expiresAt: e.time + HUNT_MS`, `windupScale: 0.75` on master (else 1).
    - `tick`: once per round, in the last third (`time >= startedAt + 2/3 × length`), when punches per minute so far in the last third is below `TIRED_RATIO ×` the first third's (and the first third had punches), returns `{ pressure: 0.7 }` (guard pauses × 0.7 for the rest of the round), records habit `"tired"` as hunted once; otherwise null.
    - `onOpponentEvent`: a `windup` with `aim` counts that habit as hunted; a `strike` with `aim` and `result === "hit"` counts it as punished. After `"tired"` was recorded, every `strike` with `result === "hit"` counts as punished for `"tired"`.
    - `summary() -> { top: { habit, hunted, punished, advice } | null, byHabit: { [habit]: { hunted, punished } } }`; `top` is the habit with the most hunted (ties: most punished, then first seen); null when nothing was hunted.

- [ ] **Step 1: Write the failing tests** (scripted `random`):
  - `hunts the hand that dropped`: hard, `onGuardEvent({ type: "other hand down", hand: "right", time: 1000 })` → `{ habit: "other hand down", target: "head", hand: "left", punch: "hook", expiresAt: 4000, windupScale: 1 }`.
  - `guard down gets a straight`: `{ type: "guard down", hand: "left" }` → `hand: "right"`, `punch: "straight"`.
  - `slow hands get countered`: → `counter: true`, `target: "head"`.
  - `ignores other events`: `"chin up"` and `"square"` → null.
  - `hunting chance by difficulty`: with `random` returning 0.4: easy → null, medium → aim; with 0.6: medium → null, hard → aim; master aims have `windupScale: 0.75`.
  - `counts hunted and punished`: a `windup` with `aim: "guard down"`, then a `strike` with `aim: "guard down", result: "hit"`, then another aimed pair with `result: "slipped"` → `byHabit["guard down"]` is `{ hunted: 2, punished: 1 }`; `top.advice === ADVICE["guard down"]`.
  - `an unused hunt isn't counted`: `onGuardEvent` returns an aim but no aimed `windup` follows → `summary().top === null`.
  - `tiring`: a 180 s round; 30 punches in 0–60 s, 10 punches in 120–150 s → `tick(150000)` returns `{ pressure: 0.7 }` once, `tick(160000)` returns null; a later `strike` hit counts as punished for `"tired"`. With 30 and 28 punches → never.
  - `nothing hunted`: fresh Ronin → `summary().top === null`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `src/ronin.js`.
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "Add the Ronin's habit hunting"`

### Task 4: Remembered choices and arena drawing

**Files:**
- Create: `src/sparring-setup.js`, `tests/sparring-setup.test.js`
- Modify: `src/arenas.js`, `tests/arenas.test.js`

**Interfaces:**
- Consumes: `ARENAS` (Task 2)
- Produces:
  - `SPARRING_KEY = "codeOfWar.sparring"`, `DEFAULT_CHOICES = { opponent: "ronin", arena: "earth", difficulty: "hard", minutes: 3, mode: "spar" }`
  - `loadChoices(storage) -> choices` (each field validated separately: opponent must be `"ronin"` for now; arena an `ARENAS` id; difficulty one of `easy, medium, hard, master`; minutes 1, 2 or 3; mode `spar` or `defense`; any invalid field takes its default; missing, corrupt, throwing or null storage gives `DEFAULT_CHOICES`)
  - `saveChoices(storage, choices) -> boolean`
  - `drawArena(ctx, arenaId, width, height)` in `src/arenas.js`: paints the arena scene to fill the canvas, in the cyber look. Scene content follows the mockups (Bangkok: open ring at dusk, palms, string lights; pier: rain, lanterns, wooden boards; gym: brick, braziers, heavy bags; temple: mist, mountains, pagoda, prayer flags; dojo: open screens, moon, tatami). Greys only, with dark-red accents kept to the outer thirds of the picture and the top quarter, away from where the opponent stands.

- [ ] **Step 1: Write the failing tests:**
  - `defaults`: empty storage → `DEFAULT_CHOICES`.
  - `round trip`: save `{ opponent: "ronin", arena: "void", difficulty: "master", minutes: 2, mode: "defense" }` → loads the same.
  - `bad fields fall back one by one`: stored `{ arena: "moon", difficulty: "insane", minutes: 7, mode: "spar", opponent: "sentinel" }` → `{ opponent: "ronin", arena: "earth", difficulty: "hard", minutes: 3, mode: "spar" }`.
  - `broken storage`: `"{bad"`, a throwing `getItem`, and `null` storage → defaults; throwing `setItem` → `saveChoices` false.
  - `every arena draws` (in `tests/arenas.test.js`): a fake `ctx` made with a `Proxy` whose methods are no-ops, whose gradient factories return `{ addColorStop() {} }`, and which records every `fillStyle`/`strokeStyle` set. `drawArena(fake, id, 800, 450)` doesn't throw for all five ids, and every colour set is a grey or a dark red (each recorded colour, as hex or rgb/rgba, has R, G, B within 24 of each other, or R ≥ G + 40 with G and B ≤ 90).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** both.
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "Remember sparring choices and draw the arenas"`

### Task 5: The setup screen and the arena behind the opponent

**Files:**
- Modify: `index.html`, `style.css`, `src/main.js`

**Interfaces:**
- Consumes: `ARENAS`, `arenaById`, `fightOverrides`, `drawArena` (Tasks 2, 4); `loadChoices`, `saveChoices` (Task 4); `setLevel(name, overrides)` (Task 1); `storage` already in `main.js`.
- Produces: `let choices` in `main.js`; `startRound()` builds its round from `choices`.

- [ ] **Step 1: Markup.** Replace the mode, level and length selects with `<section id="sparring">` (shown after the camera starts, hidden during a round), holding:
  - `#roster`: the Ronin card ("Hunts your habits"), selected, plus five locked cards (The Sentinel, The Tide, The Mirror, The Bull, The Shade, each "Beat <Ring> to unlock").
  - `#arena-thumbs`: five buttons, each with a small canvas and the arena's name; `#arena-rules`: the chosen arena's two rules.
  - `#difficulty`: Easy, Medium, Hard, Master chips with `#difficulty-note`: Easy "A full second of warning, one punch at a time. It hunts your habits now and then.", Medium "Technical: one target open at a time, some counters. It hunts your habits half the time.", Hard "Half-second warnings, body shots, counters and combinations. It hunts your habits every time.", Master "Hard, faster still, and it never stops going after your weakest habit."
  - `#minutes` (1, 2, 3 min) and `#mode` (Sparring, Defense) chips.
  - `#spar` keeps its id and reads "Start sparring · <arena> · <Difficulty> · <n> min".
  Add `<canvas id="arena">` inside `#stage` just before `#ring`. Bump to Version 25.
- [ ] **Step 2: Styles.** Chips, cards and thumbnails as in the mockup, in the existing cyber palette; `#arena` fills the stage behind `#ring` and shows only during a round (`#stage.sparring`), when the `#ring` CSS background is turned off so the arena shows through.
- [ ] **Step 3: Choices.** `choices = loadChoices(storage)` on load; every chip and thumbnail click updates `choices`, calls `saveChoices`, and redraws the setup (selected states, rules, note, button text). Thumbnails are drawn once with `drawArena` at 160 × 90.
- [ ] **Step 4: Rounds.** `startRound` uses `choices`: `mode`, `level: choices.difficulty`, `lengthMs: minutes × 60000`, and `opponent.setLevel(level, fightOverrides(level, arena))`. Draw the arena to `#arena` at the stage's pixel size when the round starts and again on window resize. In the `windup` handler, skip the tone when the current round's arena is silent. Round results' detail line reads "<Sparring|Defense> / <Arena name> / <Difficulty> / <m:ss>".
- [ ] **Step 5: Check in the browser** with the stubbed setup used in earlier projects (serve on 8123; route `**/vision_bundle.mjs` to a stub whose `detectForVideo` returns a standing boxer in guard; Chromium with `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream`; listen to `pageerror` and `console`). Expected: no page errors; after Start camera, `#sparring` shows with the Ronin selected and Bangkok ring, Hard, 3 min; choosing Night dojo and Master updates the button text and survives a reload; starting a round shows the dojo scene behind the opponent; resizing the window mid-round redraws it at the new size; a round in Defense mode runs. Screenshot the setup and a round for the report.
- [ ] **Step 6: Run** `npm test`. Expected: all pass.
- [ ] **Step 7: Commit** `git commit -m "Sparring setup screen and arenas behind the opponent"`

### Task 6: The Ronin in the fight, and the results card

**Files:**
- Modify: `src/main.js`, `index.html`, `README.md`

**Interfaces:**
- Consumes: `createRonin`, `ADVICE` (Task 3); `opponent.aim` (Task 1); the round's guard watcher (project 1).

- [ ] **Step 1: Wire it.** At round start create `ronin = createRonin({ difficulty, startedAt, endsAt })`. Feed it:
  - guard watcher events (alongside the existing "Hands up" handling); an aim it returns goes to `opponent.aim(aim, now)`;
  - every detected punch (`onMove` for jab, cross, hooks and body shots) via `onPlayerPunch`;
  - every opponent event via `onOpponentEvent`;
  - `tick(now)` each frame; a `{ pressure }` result re-applies `setLevel(level, { ...overrides, guardMinMs: × pressure, guardMaxMs: × pressure })` for the rest of the round (values from the merged settings).
- [ ] **Step 2: Results card.** Add `#habit` to the results panel. After a round:
  - `top` present: title "The habit it hunted", then "<Habit name>: hunted <n> times, <m> landed." and the advice line. Habit names: "Other hand down while punching", "Guard down", "Slow hands back", "Tiring late in the round".
  - nothing hunted: "Clean guard. The Ronin found nothing to hunt."
  - no saved guard: add "Calibrate so the Ronin can read your guard too."
  - quit rounds show no card (as today).
- [ ] **Step 3: Check in the browser** with the stubbed setup, and a seeded profile (`codeOfWar.profile`, version 1, with a guard). Use a stub pose that holds the right wrist low for 2 s mid-round to make the guard watcher fire. Expected: no page errors; a 1-minute Hard round ends with the habit card showing "Guard down" or "Other hand down" hunted at least once; without a profile the card shows the calibrate line. The real-camera check is the owner's.
- [ ] **Step 4: Update `README.md`:** a "Free sparring" line in the status list (the Ronin, five arenas, Master), and the new files in the Files list.
- [ ] **Step 5: Run** `npm test`. Expected: all pass.
- [ ] **Step 6: Commit** `git commit -m "The Ronin hunts your habits, and tells you which"`
