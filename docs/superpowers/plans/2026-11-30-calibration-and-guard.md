# Calibration and Guard Tracking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tune move recognition to the owner's own body from a short guided session, and watch their guard so the app can tell them when it drops.

**Architecture:** Three new plain ES modules, each pure and tested with `node --test`: `profile.js` saves and loads the owner's settings, `calibration.js` turns a labelled recording into fitted `TUNING` values, per-move scores and a guard pose, and `guard.js` watches the guard frame by frame. `main.js` wires them into the page: a Calibrate button reuses the existing guided-recording machinery, and rounds feed the guard watcher.

**Tech Stack:** Plain JavaScript ES modules, no build step, `node --test`, MediaPipe Pose Landmarker (already used), `localStorage`.

**Spec:** `docs/superpowers/specs/2026-11-30-the-path-design.md` (project 1, "Calibration and fine-tuning" and "Guard tracking")

## The picture

### How the parts connect

```mermaid
flowchart LR
  cam([Camera]) --> pose[pose.js<br/>body points]
  pose --> moves[moves.js<br/>move detector]
  pose --> guard[guard.js<br/>guard watcher<br/><b>new</b>]
  moves -- "punch thrown" --> guard
  profile[(profile.js<br/>saved settings<br/><b>new</b>)] -- "your TUNING" --> moves
  profile -- "your guard pose" --> guard
  calib[calibration.js<br/>fit + score<br/><b>new</b>] -- "saves" --> profile
  rec[guided recording<br/>in main.js] -- "labelled frames" --> calib
  guard -- "hands up! / round summary" --> ui[main.js<br/>voice, flash, results]
```

### A calibration session, start to finish

```mermaid
flowchart TD
  A[Press Calibrate] --> B{Standing in view?}
  B -- no --> B1[Step back until head,<br/>gloves and elbows show] --> B
  B -- yes --> C[2 seconds in guard<br/><i>guard pose measured here</i>]
  C --> D[Each move: name called,<br/>then 6 beeps = 6 reps]
  D --> E[Recording kept in memory<br/>never downloaded or uploaded]
  E --> F[Fit TUNING to your recording]
  F --> G[Score each move: hits out of 6]
  G --> H[Save profile on this device]
  H --> I[Report screen]
  I -- some move below 5/6 --> J[Marked weak<br/>offer to recalibrate]
  I -- all 5/6 or better --> K[Ready]
```

### What the guard watcher does on every frame

```mermaid
flowchart TD
  F[New frame] --> P{Punched in the last<br/>600 ms?}
  P -- yes --> R{Hand back in guard<br/>within 700 ms?}
  R -- no --> SR[[slow return]]
  P -- no --> D{A hand below your guard<br/>by 0.35 body widths<br/>for 600 ms?}
  D -- yes --> GD[[guard down]]
  F --> C{Chin 0.15 higher than<br/>your guard for 800 ms?}
  C -- yes --> CU[[chin up]]
  F --> S{Shoulders flat to camera<br/>for 1.5 s?}
  S -- yes --> SQ[[square]]
  T[Punch thrown] --> O{Other hand below<br/>guard right then?}
  O -- yes --> OD[[other hand down]]
```

Each event is reported at most once every 2 seconds per type, so one long drop is one event.

### What the owner sees

```
 CALIBRATION                              ┌──────────────────────────┐
 ──────────────────                       │ ROUND OVER               │
 Jab              6 / 6                   │ Landed           14      │
 Cross            6 / 6                   │ Accuracy         58%     │
 Left hook        5 / 6                   │ Guard dropped     7      │
 Right hook       3 / 6   ⚠ weak          │ Slow hands back   3      │
 Slip left        6 / 6                   │ Other hand down   4      │
 Slip right       5 / 6                   │ Punches/min  42 → 29     │
 Block            6 / 6                   │ Guard, last third  lower │
 Chest shot       6 / 6                   └──────────────────────────┘
 Liver shot       5 / 6
 Side shot        4 / 6   ⚠ weak           During a round:
                                              "Hands up"  (spoken, and
 [ Recalibrate ]   [ Done ]                    flashed, at most every 4 s)
```

## Global Constraints

- Plain web page, no build step; new code is plain ES modules in `src/`, tests in `tests/` run by `npm test` (`node --test`).
- Camera video never leaves the device. The calibration recording stays in memory and is not downloaded.
- Calibration reps: 6 per move. A move is "weak" below 5 of 6.
- Guard "down" is measured against the owner's own calibrated guard, not a fixed number.
- Feet and footwork are out of scope.
- Storage reads and writes are wrapped so a blocked or full `localStorage` never breaks the page.

## Review Focus

1. **No saved profile** (first visit, or storage blocked): the app must work exactly as today with default `TUNING`, and suggest calibrating. Pinned in Task 1 and Task 6.
2. **A corrupt or old-format profile** in storage: ignored, never throws. Pinned in Task 1.
3. **The boxer steps out of view during calibration** (frames with no body): scoring and guard measuring skip them without crashing. Pinned in Task 2 and Task 4.
4. **A recording where the detector calls nothing at all** (e.g. bad lighting): fitting must still return a result, all moves weak, and not loop forever. Pinned in Task 3.
5. **Guard events flooding** during one long drop: at most one per type every 2 s. Pinned in Task 5.

## File Structure

| File | Responsibility |
|---|---|
| `src/profile.js` (new) | Load, save and check the owner's profile; `readiness()` for trials |
| `src/calibration.js` (new) | The calibration drill, scoring a recording, fitting `TUNING`, measuring the guard pose |
| `src/guard.js` (new) | Guard watcher: live events and round summary |
| `tests/helpers/boxer.js` (new) | Synthetic boxer poses and recording builder, shared by tests |
| `tests/moves.test.js` (modify) | Import poses from the helper instead of defining them |
| `src/main.js` (modify) | Calibrate button and report; load profile; feed the guard watcher; results rows |
| `index.html` (modify) | Calibrate button |

---

### Task 1: Profile storage and readiness

**Files:**
- Create: `src/profile.js`
- Test: `tests/profile.test.js`

**Interfaces:**
- Produces:
  - `PROFILE_KEY = "codeOfWar.profile"`
  - `loadProfile(storage) -> Profile | null`
  - `saveProfile(storage, profile) -> boolean` (false if the write threw)
  - `readiness(scores, moves, min = 5) -> { ok: boolean, weak: string[] }`
  - `Profile = { version: 1, calibratedAt: string, stance: "orthodox"|"southpaw", tuning: Record<string, number>, guard: Guard|null, scores: Record<string, { hit: number, total: number }> }`

- [ ] **Step 1: Write the failing tests** in `tests/profile.test.js`, using a fake storage `{ getItem, setItem }` backed by a `Map`:
  - `round trip`: `saveProfile` then `loadProfile` returns a deep-equal profile.
  - `missing`: empty storage → `null`.
  - `corrupt`: `getItem` returns `"{not json"` → `null`.
  - `old version`: stored `{ version: 0 }` → `null`.
  - `blocked storage`: `getItem`/`setItem` throw → `loadProfile` is `null`, `saveProfile` is `false`.
  - `readiness`: `readiness({ jab: {hit:6,total:6}, cross: {hit:4,total:6} }, ["jab","cross","block"])` deep-equals `{ ok: false, weak: ["cross", "block"] }`; `readiness({ jab: {hit:5,total:6} }, ["jab"])` → `{ ok: true, weak: [] }`.
- [ ] **Step 2: Run** `node --test tests/profile.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `src/profile.js` with the signatures above. `loadProfile` returns `null` unless the parsed value has `version === 1`.
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** `git add src/profile.js tests/profile.test.js && git commit -m "Add saved profile and trial readiness"`

### Task 2: Shared test boxer, calibration drill and scoring

**Files:**
- Create: `tests/helpers/boxer.js`, `src/calibration.js`, `tests/calibration.test.js`
- Modify: `tests/moves.test.js` (import `GUARD`, the move poses, `toFrame` and `run` from the helper; behaviour unchanged)

**Interfaces:**
- Consumes: `createMoveDetector({ stance, onMove, tuning })` from `src/moves.js`
- Produces:
  - `tests/helpers/boxer.js`: the existing poses and `toFrame`, plus `makeRecording(blocks, { tuneWith } = {}) -> Recording` that builds a recording in the page's format (frames at 60 fps with `compact`-style arrays `[x, y, z, visibility]`, a 2000 ms guard lead-in, and one cue per rep at the same timing as `guidedPlan`).
  - `CALIBRATION_DRILL = { blocks: [{ move, reps: 6 }, ...] }` in this order: `jab, cross, left hook, right hook, slip left, slip right, block, body jab, body left hook, body right hook`.
  - `CUE_TO_MOVE = { "body jab": "chest shot", "body left hook": "liver shot", "body right hook": "side shot" }` (others map to themselves).
  - `unpackFrame(f) -> { image, world } | null` (null when the frame has no body).
  - `scoreRecording(recording, tuning = {}, stance = "orthodox") -> { perMove: Record<string, {hit, total}>, wrongCalls: number }`
  - `Recording = { cues: [{ t, move }], frames: [{ t, image?, world? }] }`, the shape `record()` in `main.js` already builds.

- [ ] **Step 1: Move the poses and `toFrame`/`run` into `tests/helpers/boxer.js`** and import them in `tests/moves.test.js`. Run `npm test`. Expected: same pass count as before.
- [ ] **Step 2: Write the failing tests** in `tests/calibration.test.js`:
  - `scores a clean recording`: a recording of 6 jabs and 6 crosses scored with default tuning gives `perMove.jab` and `perMove.cross` both `{ hit: 6, total: 6 }` and `wrongCalls: 0`.
  - `maps body cues`: 6 `body left hook` reps score under the key `"body left hook"` and count only `"liver shot"` calls as hits.
  - `wrong move is not a hit`: a recording whose cues say `jab` but whose frames throw crosses gives `perMove.jab.hit === 0` and `wrongCalls === 6`.
  - `skips empty frames`: inserting 30 frames of `{ t }` (no body) mid-recording does not throw and still scores 6/6.
- [ ] **Step 3: Run** `node --test tests/calibration.test.js`. Expected: FAIL.
- [ ] **Step 4: Implement** in `src/calibration.js`. Replay frames in order through a fresh detector with `tuning`. A call is a hit for a cue if it equals `CUE_TO_MOVE[cue.move] ?? cue.move` and happens in `[cue.t - 150, cue.t + 1500]` ms; each cue takes at most one hit. Every other call is a wrong call.
- [ ] **Step 5: Run** `npm test`. Expected: all pass.
- [ ] **Step 6: Commit** `git commit -m "Add calibration drill and recording scoring"` (with the four files).

### Task 3: Fit TUNING to a recording

**Files:**
- Modify: `src/calibration.js`, `tests/calibration.test.js`

**Interfaces:**
- Consumes: `scoreRecording` (Task 2), `TUNING` from `src/moves.js`
- Produces:
  - `FIT_KEYS = ["strikeStartSpeed", "straightMinSpeed", "rearMinSpeed", "leadHookMinSpeed", "bodyMinSpeed", "straightReach", "leadStraightElbowUp", "rearElbowUp", "slipDistance", "slipDip", "blockHeight"]`
  - `fitTuning(recording, stance = "orthodox", keys = FIT_KEYS) -> { tuning: Record<string, number>, before: Score, after: Score }`

- [ ] **Step 1: Write the failing tests:**
  - `finds a slower boxer`: `makeRecording` with every punch played at 60% speed. Default tuning scores below 6/6 on `cross`. After `fitTuning`, `after.perMove.cross.hit === 6`, and `tuning.rearMinSpeed < TUNING.rearMinSpeed`.
  - `never gets worse`: for any recording, `hits(after) - after.wrongCalls >= hits(before) - before.wrongCalls`.
  - `nothing detected`: a recording that is only guard frames returns, with `after` all zero hits, and `tuning` equal to `{}` (no changes).
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement `fitTuning`.** Coordinate search: two passes over `keys`; for each key try the current value times `0.6, 0.7, 0.8, 0.9, 1.1, 1.2, 1.3`; keep the best by `totalHits - wrongCalls`; on a tie keep the value closer to the default. Return only keys that changed.
- [ ] **Step 4: Run** `npm test`. Expected: all pass. Also check the fit takes under 5 s on a full 60-cue recording: add `fits a full drill quickly`, timing `fitTuning` on a `CALIBRATION_DRILL` recording, asserting `< 5000` ms.
- [ ] **Step 5: Commit** `git commit -m "Fit move tuning to a calibration recording"`

### Task 4: Measure the guard pose

**Files:**
- Modify: `src/calibration.js`, `tests/calibration.test.js`

**Interfaces:**
- Produces:
  - `measureGuard(recording) -> Guard | null`
  - `Guard = { leftDrop: number, rightDrop: number, chin: number, depth: number }`. All in body widths (shoulder width in the picture). `leftDrop`/`rightDrop` = `(wrist.y - nose.y) / width` in the picture; `chin` = `(shoulderMidY - nose.y) / width`; `depth` = `|leftShoulder.z - rightShoulder.z| / shoulderWidth` in world points.

- [ ] **Step 1: Write the failing tests:**
  - `measures the lead-in`: on a `makeRecording` recording, the result's `leftDrop` and `rightDrop` are within 0.02 of the values computed from the helper's `GUARD` pose.
  - `uses the median`: a lead-in where 5 of 60 frames have the right wrist dropped to the hip still gives `rightDrop` within 0.02 of the guard value.
  - `too little to go on`: a recording whose lead-in has fewer than 20 usable frames returns `null`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Use frames with `t` before the first cue; skip frames where nose, shoulders or wrists are below visibility 0.5; take the median of each value.
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "Measure the boxer's own guard during calibration"`

### Task 5: Guard watcher

**Files:**
- Create: `src/guard.js`, `tests/guard.test.js`

**Interfaces:**
- Consumes: `Guard` (Task 4); frames as `{ image, world }` like the detector gets
- Produces:
  - `GUARD_TUNING = { downMargin: 0.35, downGraceMs: 600, punchGraceMs: 600, returnMs: 700, chinMargin: 0.15, chinGraceMs: 800, squareRatio: 0.5, squareGraceMs: 1500, minDepth: 0.15, repeatMs: 2000 }`
  - `createGuardWatcher({ guard, stance = "orthodox", onEvent = () => {}, tuning = {} }) -> { update(frame, time), punch(move, time), summary(fromTime, toTime) }`
  - Events: `{ type: "guard down" | "other hand down" | "slow return" | "chin up" | "square", hand?: "left" | "right", time }`
  - `punch(move)` maps the move to a hand: for orthodox, `jab`, `left hook`, `chest shot`, `liver shot` → left; `cross`, `right hook`, `side shot` → right; mirrored for southpaw.

- [ ] **Step 1: Write the failing tests** (frames built with the helper's `toFrame`, 60 fps):
  - `quiet in guard`: 5 s in guard → no events.
  - `guard down`: right wrist lowered by 0.5 body widths and held 1 s → exactly one `{ type: "guard down", hand: "right" }`, at ≥ 600 ms after the drop.
  - `brief dip is fine`: the same drop held 300 ms → no event.
  - `no repeat within 2 s`: held 3 s → 2 events (at the start and after 2 s).
  - `punching is not a drop`: `punch("jab", t)` then the left wrist out low for 400 ms → no `guard down`.
  - `other hand down`: right wrist low at the moment of `punch("jab", t)` → `{ type: "other hand down", hand: "right" }`.
  - `slow return`: after `punch("cross", t)` the right wrist stays out of guard for 900 ms → `slow return`; back within 500 ms → none.
  - `chin up`: nose raised by 0.2 for 1 s → `chin up`.
  - `square only with depth`: with `guard.depth = 0.05` (below `minDepth`) no `square` event ever fires.
- [ ] **Step 2: Run** `node --test tests/guard.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `src/guard.js` to the flowchart above. A wrist is "down" when `(wrist.y - nose.y) / width > guardDrop + downMargin`, using the same body-width scale as the detector (widest shoulder width over the last 3 s).
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Write the failing tests for `summary`:**
  - `counts`: after the `guard down` and `slow return` scenarios, `summary(0, end).counts` has `"guard down": 1` and `"slow return": 1`.
  - `fatigue`: a 90 s round with 30 punches in the first 30 s and 15 in the last 30 s gives `punchRate` `{ first: 60, last: 30 }` (per minute); a guard 0.2 lower in the last third gives `guardHeight.last - guardHeight.first` within 0.02 of `0.2`.
- [ ] **Step 6: Implement** `summary(fromTime, toTime) -> { counts: Record<type, number>, punchRate: { first, last }, guardHeight: { first, last } }`. Thirds are of `[fromTime, toTime]`; `guardHeight` is the mean of both hands' drop below the calibrated guard, in body widths, positive = lower.
- [ ] **Step 7: Run** `npm test`. Expected: all pass.
- [ ] **Step 8: Commit** `git commit -m "Add guard watcher with round summary"`

### Task 6: Calibrate from the page

**Files:**
- Modify: `index.html` (a `Calibrate` button with `id="calibrate"` in `#controls`, hidden until the camera starts, like `#spar`), `src/main.js`

**Interfaces:**
- Consumes: `CALIBRATION_DRILL`, `fitTuning`, `scoreRecording`, `measureGuard` (Tasks 2–4); `loadProfile`, `saveProfile` (Task 1)

- [ ] **Step 1: Add `calibrate: { ...CALIBRATION_DRILL }` to `DRILLS`** in `src/main.js`, and an optional `onDone(data)` on the `recording` object. In `record()`, when `onDone` is set, call it with `data` instead of building the download link. Other drills keep downloading as today.
- [ ] **Step 2: On Calibrate,** `startRecording("calibrate")` with `onDone` that: shows "Working it out..." in the status line, runs `fitTuning` then `measureGuard`, builds a `Profile` (`version: 1`, `calibratedAt: new Date().toISOString()`, `stance: STANCE`, `tuning`, `guard`, `scores: after.perMove`), calls `saveProfile(localStorage, profile)`, and shows the report.
- [ ] **Step 3: Report.** Reuse the results panel: title "Calibration", one row per move, "6 / 6" style; append " · weak" to any move below 5. The `#again` button reads "Recalibrate" and starts calibration again. If `saveProfile` returned `false`, the detail line says "Couldn't save on this device. It will apply until you close the page."
- [ ] **Step 4: Use the profile.** On camera start, `loadProfile(localStorage)`. Pass `profile?.tuning ?? {}` as `tuning` to `createMoveDetector`. After calibrating, rebuild the detector with the new tuning (make `run()` read it from a variable it can swap). With no profile, the status line ends with "Tip: press Calibrate so it learns your punches."
- [ ] **Step 5: Run** `npm test`. Expected: all pass.
- [ ] **Step 6: Check in the browser** (`python3 -m http.server --bind 127.0.0.1`, open `http://localhost:8000`): start the camera, press Calibrate, follow the calls. Expected: the report appears with a score for all 10 moves, nothing is downloaded, and after reloading the page and starting the camera there is no "Tip" (the profile loaded). The owner does this check with their own camera.
- [ ] **Step 7: Commit** `git commit -m "Calibrate move recognition from the page"`

### Task 7: Guard calls and the round summary

**Files:**
- Modify: `src/main.js`

**Interfaces:**
- Consumes: `createGuardWatcher`, `GUARD_TUNING` (Task 5); `profile.guard` (Task 6)

- [ ] **Step 1: Create the watcher** in `run()` when `profile?.guard` exists (and recreate it after calibrating). Call `watcher.update(frame, now)` next to `detector.update`, and `watcher.punch(move, now)` from the detector's `onMove`.
- [ ] **Step 2: Live calls** during a round only: on `guard down` or `other hand down`, `say("Hands up", { calm: true })` and `flash("hands up")`, at most once every 4000 ms.
- [ ] **Step 3: Results rows.** In `endRound`, when a watcher exists, append: "Guard dropped" (`guard down` count), "Other hand down", "Slow hands back", "Punches/min" as `first → last` rounded, and "Guard, last third" as "held" when `guardHeight.last - guardHeight.first < 0.1`, else "lower".
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Check in the browser:** after calibrating, start a round and drop your right hand to your waist for two seconds. Expected: "Hands up" is spoken once, and the results show "Guard dropped" of at least 1. Without a profile, rounds behave exactly as before.
- [ ] **Step 6: Update `README.md`** status list: add "Calibration: learns your punches and your guard" and "Guard tracking: tells you when your hands drop".
- [ ] **Step 7: Commit** `git commit -m "Call out a dropped guard and add guard stats to results"`
