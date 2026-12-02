# Quiet Coach, Combo Fix and Weekly Quote Test Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Count fast two-hand combos, make the coach speak only "Hands up" and "Step back into view", and add a weekly 3-question quote test that must be passed before that week's first Path session.

**Architecture:** The combo fix is one rule change in `src/moves.js`. The quiet coach is an allow-list inside `say()` in `src/main.js` plus a large teaching card. The test is new data (`src/quiz-content.js`), a small pure engine (`src/quiz.js`), and a card in the Path panel.

**Tech Stack:** Plain JS ES modules, no build step, `?v=N` cache-busters, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-02-quiet-coach-and-weekly-test-design.md`

```mermaid
flowchart LR
  T1[Task 1<br/>combo fix<br/>moves.js] --> T5
  T2[Task 2<br/>quiet coach<br/>main.js say + teaching card] --> T5
  T3[Task 3<br/>fight moments<br/>quiz-content.js] --> T4[Task 4<br/>test engine<br/>quiz.js]
  T4 --> T5[Task 5<br/>test card in Path panel<br/>Version 28]
```

## Global Constraints

- Quotes are never retyped: moments reference `QUOTES` by index from `src/path-content.js` (Lionel Giles 1910, word for word).
- Spoken lines allowed: exactly `"Hands up"`, `"Hands up."`, `"Step back into view"`. Nothing else is spoken. Bell and beeps stay.
- Test: 3 questions, 3 choices each, one right; never the same right-answer quote twice in a test when ≥3 quotes are met; retake only missed questions with choices reshuffled; no limit.
- Week runs Monday–Sunday in local time; passing is saved as that Monday's `YYYY-MM-DD` under `codeOfWar.quiz`.
- The test never blocks free sparring, calibration or recording. If the test can't be built, Begin works.
- New modules import siblings with `?v=27`; Task 5 bumps every `?v=` and the footer to 28.
- Camera video never leaves the device (unchanged; nothing here sends data anywhere).

## Review Focus

1. A boxer who has only met Earth's two quotes still gets 3 questions (Task 4 test `"first week, two quotes met"`).
2. Retaking can't be passed by remembering the position: a retaken question's right answer is not always in the same slot (Task 4 test `"reshuffle moves choices"` with a seeded random).
3. A week boundary: passing on Sunday doesn't cover Monday (Task 4 test `"weekStart"`).
4. A single cross still never counts as a body shot, and a single jab never as a hook (Task 1 keeps existing tests green and adds `"lone cross is not a body shot"`).
5. Blocked storage: test passing holds for the page's life (Task 4 `loadPassedWeek`/`savePassedWeek` never throw; Task 5 keeps the pass in memory).

---

### Task 1: Count two-hand combos

**Files:**
- Modify: `src/moves.js` (in `updateHand`, the line `s.otherElbowUp = Math.max(s.otherElbowUp, other.elbowUp);`)
- Test: `tests/moves.test.js`

**Interfaces:**
- Produces: no new names. Behaviour: while the other hand is inside its cooldown after a counted punch (`time < other.cooldownUntil`), its elbow height is not added to `s.otherElbowUp`. This frees both the body-shot rule (`bodyOtherElbowUp`) and the lead-hook rule (`leadHookOtherElbowDown`), which share `otherElbowUp`. (Cross → left hook *to the head* is lost the same way today: simulated at 150 ms and 250 ms spacing.)

- [ ] **Step 1: Write the failing tests.** Add a helper `combo(a, b, gapMs)` to `tests/helpers/boxer.js`: plays pose `a` and pose `b` overlapping, each going out over 150 ms and back over 200 ms, `b` starting `gapMs` after `a`, starting after 500 ms of guard and ending after 2.5 s total, returning the detected moves (same frame building as `toFrame`, at 60 fps). Tests:
  - `"cross then left body hook counts both"`: for gap in [150, 250, 400] → `["cross", "liver shot"]`.
  - `"cross then left hook to the head counts both"`: for gap in [150, 250, 400] → `["cross", "left hook"]`.
  - `"jab then right body hook counts both"`: gap 200 → `["jab", "side shot"]`.
  - `"lone cross is not a body shot"`: `run([[RIGHT_STRAIGHT, 150, 200]])` → `["cross"]`.
- [ ] **Step 2:** `node --test tests/moves.test.js` → the combo tests FAIL (second punch missing at 150/250).
- [ ] **Step 3:** Guard that one line with `if (time >= other.cooldownUntil)`, with a comment saying a hand coming back from a counted punch doesn't make the other hand's punch look like a head punch.
- [ ] **Step 4:** `npm test` → all pass.
- [ ] **Step 5:** Commit `"Count two-hand combos: ignore an arm coming back from a counted punch"`.

### Task 2: The quiet coach

**Files:**
- Modify: `src/main.js` (`say()`; `voiceBox`/`calloutsEl` uses; teaching block in `enterBlock`), `index.html` (remove `#callouts`; add `#teaching-card`), `style.css`
- Test: `tests/voice.test.js`, `src/voice.js`

**Interfaces:**
- Produces: `export const SPOKEN = ["Hands up", "Hands up.", "Step back into view"]` and `export function maySpeak(text): boolean` in `src/voice.js`.

- [ ] **Step 1: Failing test** `"only the two coaching lines are spoken"`: `maySpeak("Hands up")`, `maySpeak("Hands up.")`, `maySpeak("Step back into view")` are true; `maySpeak("Go")`, `maySpeak("jab")`, `maySpeak("Passed.")`, `maySpeak("Hands up. Welcome to the Code of War.")` are false.
- [ ] **Step 2:** Run → FAIL (not exported).
- [ ] **Step 3:** Implement in `voice.js`. In `main.js`: `say()` returns early unless `maySpeak(text)`; then remove the calls that can no longer speak so the code doesn't pretend (greeting, Ready/Go/Done, `event.say`, warm-up line, quote+teaching, lost-sight, Lesson complete, Passed/Not yet, move call-outs). Keep `say("Hands up", …)` in the guard watcher, `say("Hands up.", …)` in the warm-up guard reminder, `say("Step back into view", …)`. "Hear it" says `"Hands up."`. Remove `#callouts`, `voiceBox`, `calloutsEl` and their uses. Calibration cues keep their on-screen `show` (drill-plan `say` fields stay in data; main just doesn't speak them).
- [ ] **Step 4:** Teaching card: during the teaching block show `#teaching-card` over the ring with the quote (large, about 2.2rem on a laptop), its source line `"Sun Tzu, tr. Lionel Giles (1910)"` and the teaching; hide it when the block ends or the session stops. Cyber look (existing black/grey/red tokens).
- [ ] **Step 5:** `npm test` → pass. Browser check with the scratchpad stub pattern: page loads with no page errors; `speechSynthesis.speak` is called only with allowed lines across a welcome click and a "Hear it" click.
- [ ] **Step 6:** Commit `"Quiet coach: speak only Hands up and Step back into view; big teaching card"`.

### Task 3: Fight moments for every quote

**Files:**
- Create: `src/quiz-content.js`
- Test: `tests/quiz-content.test.js`

**Interfaces:**
- Consumes: `QUOTES` from `./path-content.js?v=27`.
- Produces: `export const MOMENTS` — an array of `{ quote: number /* index into QUOTES */, moment: string, why: string }`.

- [ ] **Step 1: Failing tests:** every index `0..QUOTES.length-1` has 1 or 2 moments; every `moment` and `why` is a non-empty string under 160 characters; no `moment` or `why` contains a quote's text (quotes are shown from `QUOTES`, not copied).
- [ ] **Step 2:** Run → FAIL (module missing).
- [ ] **Step 3:** Write the moments: plain boxing situations ("He keeps dropping his right after every jab.") and a `why` saying what to do in boxing terms. Each moment must clearly fit its own quote better than the others. Original writing only.
- [ ] **Step 4:** `npm test` → pass.
- [ ] **Step 5:** Commit `"Weekly test: a fight moment for every quote"`.

### Task 4: The test engine

**Files:**
- Create: `src/quiz.js`
- Test: `tests/quiz.test.js`

**Interfaces:**
- Consumes: `MOMENTS` (Task 3); `QUOTES`, `RINGS`, `contentFor(circle, ring)` from `path-content.js`; progress shape `{ circle, ring, … }` from `path.js`.
- Produces:
  - `QUIZ_KEY = "codeOfWar.quiz"`
  - `weekStart(dateString) -> "YYYY-MM-DD"` (the Monday on or before a local `YYYY-MM-DD`)
  - `metQuotes(progress) -> number[]` (indexes; lesson quote and `passQuote` of every ring from Circle I Earth up to and including the current ring, de-duplicated)
  - `buildTest(met, random = Math.random) -> Question[] | null`, where `Question = { quote: number, moment: string, why: string, choices: number[] /* 3 quote indexes, includes quote */ }`; `null` when no moment exists for any met quote
  - `reshuffle(question, random) -> Question` (same quote and moment, choices in a new order; with 3 choices the right answer moves slot)
  - `loadPassedWeek(storage) -> string | null`, `savePassedWeek(storage, monday) -> boolean` (never throw)
  - `isDue(passedWeek, dateString) -> boolean` (`passedWeek !== weekStart(dateString)`)

- [ ] **Step 1: Failing tests:**
  - `"weekStart"`: `"2026-12-02"` (Wed) → `"2026-11-30"`; `"2026-11-30"` → `"2026-11-30"`; `"2026-12-06"` (Sun) → `"2026-11-30"`; `"2026-12-07"` → `"2026-12-07"`.
  - `"met quotes on day one"`: `metQuotes(newProgress())` equals the indexes of Earth's lesson quote and pass quote.
  - `"met quotes grow with the path"`: progress at `{circle: 1, ring: "fire"}` includes Earth, Water and Fire quotes; at `{circle: 2, ring: "earth"}` includes all of Circle I.
  - `"three questions, three choices, one right"`: with 6 met quotes, 3 questions, distinct `quote`s, each `choices` has 3 distinct indexes including `quote`.
  - `"first week, two quotes met"`: still 3 questions; right answers come only from the 2 met quotes.
  - `"reshuffle moves choices"`: with a seeded random, `reshuffle` keeps the same `quote`/`moment` and the right answer's slot differs from before.
  - `"nothing to ask"`: `buildTest([], …)` → `null`.
  - `"is due until passed this week"`: `isDue(null, d)` true; `isDue(weekStart(d), d)` false; passed last week → true.
  - `"blocked storage never throws"`: like `voice.test.js`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Wrong choices come from any other quote in `QUOTES` (met or not), picked at random. Dates use the same local `YYYY-MM-DD` form as `path.js` `localDate`.
- [ ] **Step 4:** `npm test` → pass.
- [ ] **Step 5:** Commit `"Weekly test engine: questions, retakes and the week"`.

### Task 5: The test card in the Path panel

**Files:**
- Modify: `src/main.js` (`renderPath`, new test-card handlers), `index.html` (`#quiz` card inside `#path`), `style.css`, all `?v=27` → `?v=28` and the footer version.

**Interfaces:**
- Consumes: everything from Task 4; `today`, `localDate` from `path.js`.

```mermaid
flowchart TD
  R[renderPath] --> K{today is lesson/trial<br/>and camera on<br/>and isDue?}
  K -- no --> B[Begin as today]
  K -- yes --> Q{buildTest gives questions?}
  Q -- no --> B
  Q -- yes --> C[Show test card<br/>hide Begin]
  C --> A[Answer → right/wrong + why → Next]
  A --> D{missed any?}
  D -- yes --> C2[Missed ones, reshuffled] --> A
  D -- no --> S[savePassedWeek; keep pass in memory] --> R
```

- [ ] **Step 1:** In `renderPath`, when Begin would be offered and the test is due, show the `#quiz` card in place of Begin. Hold the pass in a page variable as well as storage, so blocked storage keeps it for the page's life. A test in progress is kept while the panel re-renders (don't rebuild questions mid-test).
- [ ] **Step 2:** Card content as in the spec mock: `"WEEKLY TEST · n of 3"` (or `"RETAKE · n of m"`), the moment, `"Which teaching fits?"`, three buttons with the quotes in full, then the right quote, `✔ Right` / `✘ Not this one`, `"Why: …"` and Next. Readable at desk distance, cyber look, works at 400 px wide.
- [ ] **Step 3:** Bump to Version 28 everywhere.
- [ ] **Step 4:** `npm test` → pass. Browser check with the stub and fake camera: fresh storage → the test card shows instead of Begin; answering one wrong brings it back reshuffled; finishing shows Begin; reload in the same week → Begin, no test; free sparring setup is usable while the test is showing; no page errors; screenshot at 400 px.
- [ ] **Step 5:** Commit `"Weekly quote test in the Path panel; Version 28"`.
