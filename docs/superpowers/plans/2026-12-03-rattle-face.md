# The Rattle Face Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the opponent a face drawn live from a rattle level that climbs with the clock and mistakes, drops with composure, is boosted ×1.6 in a trial's final round, and leaves a composure score after each round.

**Architecture:** A pure, tested `src/rattle.js` keeps the level and works out each fight's strength. A pure, tested `src/composure.js` scores the round. `src/ring.js` draws the face from the level (shape numbers from the approved mockup). `src/main.js` creates a rattle for every round through `startRound`, feeds it events, and shows the composure line.

**Tech Stack:** Plain JS ES modules, canvas 2D, `?v=N` cache-busters, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-03-rattle-face-design.md` (face reference: `docs/superpowers/specs/assets/2026-12-03-rattle-face-mockup.html`, function `drawFace`)

```mermaid
flowchart LR
  T1[Task 1<br/>rattle.js<br/>level + strength] --> T4
  T2[Task 2<br/>composure.js<br/>score + line] --> T4
  T3[Task 3<br/>ring.js<br/>draw the face] --> T4[Task 4<br/>main.js wiring<br/>results, Version 29]
```

## Global Constraints

- Stages by level: Calm 0–24, Focused 25–54, Hungry 55–79, Last stretch 80–100.
- Pushes: hit +12, guard down +8, no punch for 8 s +6 (once per 8 s). Pulls: landed −10, avoided (slipped/blocked/ducked) −7, each starts a 250 ms flinch. Clamp 0–100.
- Strength (start → end): Path earth 0→100, water 10→100, fire 20→100, wind 30→100, void 55→100; sparring easy 0→40, medium 0→75, hard 0→100, master 30→100; arena with `silentWindup` (Night dojo) adds +25 to the start (capped at the end level).
- Trial final round (last `round` block of a trial only): clock climb rate ×1.6 (start unchanged, holds at end level once reached), pushes ×1.6, pulls not boosted.
- Each scored block starts fresh; warm-up, teaching and rests show a Calm face.
- The one deliberate tell: eye flicker ~160 ms on the opponent's `windup` event, never when the arena has `silentWindup`. Nothing else on the face reacts to his attacks.
- Red eyes are a glow with black pupils and never a ring; the open-target red ring is unchanged.
- Reduced motion (`prefers-reduced-motion`): no twitch.
- Composure never counts toward passing trials.
- New modules import siblings with `?v=28`; Task 4 bumps all to 29 and the footer.

## Review Focus

1. Mistakes after the clock reaches the end level still push up to 100, and composure can pull below the clock line (Task 1 tests `"pushes above the clock line"`, `"pulls below it"`).
2. The 8-second idle push fires once per 8 s, not every frame (Task 1 test `"idle push once per 8 s"`).
3. A round where he never reached Hungry shows "He never got to you this round" and no number (Task 2 test).
4. Void/Night dojo starting Hungry still get a score (thirds comparison) (Task 2 test `"starts hungry"`).
5. The face never draws differently during his windup except the flicker, and no flicker in the Night dojo (Task 4 browser check + Task 3 test of `faceShape` independence from attack state).

---

### Task 1: The rattle level

**Files:** Create `src/rattle.js`; Test `tests/rattle.test.js`

**Interfaces — Produces:**
- `STAGES` — `[{name:"Calm",from:0},{name:"Focused",from:25},{name:"Hungry",from:55},{name:"Last stretch",from:80}]`; `stageOf(level) -> string`
- `strengthFor({ ring } | { difficulty, arena }) -> { start, end }` (`arena` is an arena object with `silentWindup`; Path calls pass `{ ring, arena }` and use the ring's numbers plus nothing from the arena)
- `createRattle({ start, end, lengthMs, startedAt, boost = 1 })` → `{ level(time), onHit(time), onGuardDown(time), onPunch(time), onLanded(time), onAvoided(time), flinching(time) -> boolean, peak() -> number }`. `level(time)` = clamp(clockLine(time) + offset, 0, 100) where clockLine climbs from start at rate `(end-start)/lengthMs*boost` and holds at end; pushes add `size*boost` to offset; pulls subtract `size`; the idle push is checked inside `level(time)` from the last `onPunch` (or `startedAt`).

- [ ] **Step 1: Failing tests:** `"climbs to the end level at the bell"` (earth: level(start)=0, level(half)=50, level(end)=100); `"easy tops out at 40"`; `"master starts focused"` (stageOf(level(0)) === "Focused"); `"night dojo adds 25 to the start"` (hard + silentWindup arena → start 25); `"void ring starts hungry"`; `"trial final round climbs 60% faster"` (boost 1.6 reaches 100 at 62.5% of the length and holds); `"pushes are boosted, pulls are not"`; `"pushes above the clock line"` (at end, onHit → still 100; mid-round onHit → +12); `"pulls below it"`; `"idle push once per 8 s"` (no punches for 17 s → +12 total from idle, with onPunch resetting the timer); `"flinch lasts 250 ms after a pull"`; `"peak remembers the highest level reached"`.
- [ ] **Step 2:** Run `node --test tests/rattle.test.js` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → pass.
- [ ] **Step 5:** Commit `"Rattle level: clock, mistakes, composure and strength"`.

### Task 2: The composure score

**Files:** Create `src/composure.js`; Test `tests/composure.test.js`

**Interfaces — Produces:** `createComposure({ startedAt, lengthMs })` → `{ punch(time), guardDown(time), result(endedAt, peakLevel) -> { score: number|null, line: string } }`.
- Compare the first third and last third of the round actually fought (`startedAt`..`endedAt`): punches per minute and guard drops per minute. `score = 100` minus a penalty for each that got worse: punch-rate drop as a percentage of the first third's rate (capped at 50 points) plus extra guard drops per minute × 10 (capped at 50 points); round to an integer, floor 0.
- `peakLevel < 55` → `{ score: null, line: "He never got to you this round." }`.
- Lines (pick by which penalty is larger, or both small): score ≥ 85 → "You held your composure."; punch penalty larger → "Your punches faded once he started grinning."; guard penalty larger → "Your guard dropped more once he started grinning."
- Rounds shorter than 30 s → `{ score: null, line: "" }`.

- [ ] **Step 1: Failing tests:** `"steady round scores 100"`; `"punches fade"` (first third 30/min, last third 15/min → 50 and the fade line); `"guard drops"` (0 → 3 drops/min in last third → 70 and the guard line); `"never got to you"`; `"starts hungry"` (peak 100 from the start still scores by thirds); `"short round has no score"`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** `npm test` → pass.
- [ ] **Step 5:** Commit `"Composure score: first third against last third"`.

### Task 3: Draw the face

**Files:** Modify `src/ring.js`; Test `tests/ring-face.test.js`

**Interfaces — Produces:**
- `export function faceShape(level) -> { eyeOpen, eyeWidth, glow, pupils, brow, mouthWidth, mouthCurve, mouthOpen, teeth, cracks, tilt, haze }` — every value a number, from the mockup's `drawFace` formulas with `k = level/100` (fractions of the head radius where the mockup uses `R`).
- `drawOpponent(ctx, width, height, view, time)` reads optional `view.face = { level, flinch: 0..1, flicker: boolean, twitch: number }` and draws the face on the head (after the head disc and its hurt flash, replacing today's two eye dots and brow lines). Without `view.face` it draws a Calm face (level 0).
- Crack paths are built once at module load (fixed seed), never per frame.

- [ ] **Step 1: Failing tests:** `"calm face"` (`faceShape(0)`: glow 0, pupils 0, teeth 0, cracks 0, tilt 0); `"last stretch face"` (`faceShape(100)`: glow 1, pupils > 0.9, teeth 1, mouthWidth greater than at 50, tilt > 0); `"grows smoothly"` (mouthWidth non-decreasing over 0..100 in steps of 5); `"the face doesn't depend on his attacks"` (`faceShape` takes only the level).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `faceShape` and the drawing (flinch moves the head back up to 0.02 of the figure size; flicker squeezes the eyes shut for that frame; twitch adds tilt). Eyes: a red glow with pupils, never a stroked ring.
- [ ] **Step 4:** `npm test` → pass.
- [ ] **Step 5:** Commit `"Opponent face drawn from the rattle level"`.

### Task 4: Wire it into every round

**Files:** Modify `src/main.js`, `index.html`, `style.css`; all `?v=28` → `?v=29` and footer.

**Interfaces — Consumes:** Tasks 1–3.

```mermaid
flowchart TD
  S[startRound options.rattle = start, end, boost] --> R[createRattle + createComposure]
  E1[opponent strike: hit / avoided] --> R
  E2[opponent landed] --> R
  E3[guard watcher: guard down] --> R
  E4[your punches] --> R
  E5[opponent windup, arena not silent] --> F[flicker 160 ms]
  R --> V[view.face each frame → drawOpponent]
  R --> X[endRound → composure line in results]
```

- [ ] **Step 1:** `startRound` accepts `rattle: { start, end, boost }`. Sparring: `strengthFor({ difficulty, arena })`, boost 1. Path drills and rounds: `strengthFor({ ring: session.ring })` (plus `+25` only via arena when it is silent — Path rings use the ring table only), boost 1.6 only when the session is a trial and the block is the trial's last `round` block (`block.roundIndex === trial.rounds - 1`).
- [ ] **Step 2:** Feed events: opponent `strike` with `result === "hit"` → `onHit`; other results → `onAvoided`; `landed` → `onLanded` and `onPunch`; `blocked` (your punch blocked) → `onPunch`; guard watcher `guard down` → `onGuardDown` and composure `guardDown`; every counted punch → composure `punch`. Opponent `windup` → flicker for 160 ms unless the round's arena has `silentWindup`.
- [ ] **Step 3:** Each frame, pass `view.face = { level, flinch, flicker, twitch }` to `drawOpponent`; twitch only at level ≥ 80, random and brief, never with reduced motion. Outside a round: level 0.
- [ ] **Step 4:** Results: free sparring results card and Path round results show `"Composure 74 / 100 · <line>"`, or just the line when score is null. Never used by trial judging.
- [ ] **Step 5:** Bump to Version 29 everywhere.
- [ ] **Step 6:** `npm test` → pass. Browser check (stub + fake camera, `window.__pathMinutes` for a short Path round): no page errors; the face changes over a sparring round on Hard; the composure line appears in results; with the Night dojo arena the eyes never flicker. Screenshot of a late-round face at 400 px.
- [ ] **Step 7:** Commit `"Rattle face in every round, composure in results; Version 29"`.
