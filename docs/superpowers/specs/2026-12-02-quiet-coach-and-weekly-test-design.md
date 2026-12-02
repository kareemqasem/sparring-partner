# Quiet coach, combo fix and the weekly quote test — design

Date: 2026-12-02. Status: draft for the owner's approval.

## Why

After the first Earth lesson the owner asked for three changes:

1. **A combo didn't count.** A cross followed straight away by a left hook to
   the liver registers only the cross.
2. **The voice talks too much.** Keep the quotes, but on screen. Only "Hands
   up" and "Step back into view" stay spoken.
3. **A weekly test on the quotes** that helps the owner understand what each
   quote means for boxing, kept easy, but it must be passed before that day's
   training.

```mermaid
flowchart LR
  A[Combo fix<br/>moves.js] --- B[Quiet coach<br/>main.js say]
  B --- C[Weekly test<br/>quiz.js + quiz-content.js<br/>Path panel]
```

## Goals

1. A cross followed straight away by a left body hook counts as both punches.
   The same holds for any head punch followed by a body punch from the other
   hand.
2. The app speaks only two lines: "Hands up" and "Step back into view". All
   other spoken lines are removed; anything they told you is shown on screen.
3. Once a week, before the first Path session of that week, a 3-question
   multiple-choice test on the quotes you have met. You retake the questions
   you missed until all three are right; then Begin works.

## Non-goals

- No new voices or voice service (the owner parked that).
- No test inside a session or with the camera running.
- The test never blocks free sparring, calibration or punch recording.
- No scores or history of tests beyond "this week's test is passed".

## Anti-goals (a failure even if it works)

- A head punch that is also counted as a body shot (the reason the old rule
  exists). The fix must keep that from coming back.
- A test you can pass by remembering which position the right answer was in.
- Changing a quote's wording. Quotes stay word for word from Lionel Giles's
  1910 translation (CLAUDE.md copyright rule).
- Silencing "Hands up" or "Step back into view".

## Part 1 — the combo fix

**Cause (found and reproduced).** A body shot counts only if the *other* arm's
elbow stays below `bodyOtherElbowUp` (0.1) for the whole swing. That stops a
head punch being read as a body shot. In a fast cross → left body hook, the
hook starts while the cross arm is still out, its elbow is above 0.1, and the
hook is thrown away. A simulated combo lost the hook when it started 150 ms
after the cross, and kept it when the other-arm rule was switched off.

**Fix.** While the other hand is coming back from a punch that has already been
counted (it is inside its existing 500 ms cooldown after a call), its elbow height is not held
against the body punch. Everything else about body shots is unchanged.

```mermaid
flowchart TD
  S[Body swing seen] --> O{Other elbow high?}
  O -- no --> B[Body shot]
  O -- yes --> C{Other hand just threw<br/>a counted punch?}
  C -- yes, it's coming back --> B
  C -- no --> X[Not a body shot]
```

Tests: cross → left body hook at fast and slow spacing counts both; jab → right
body hook likewise; a single cross is still never a body shot; existing move
tests keep passing.

## Part 2 — the quiet coach

The `say()` function speaks only an allowed list: "Hands up" (the guard
watcher, the warm-up's guard reminder and the voice picker's "Hear it" button)
and "Step back into view" (the Path tracking pause). Every other call is
removed:

| Was spoken | Now |
|---|---|
| Welcome greeting | silent |
| Calibration and recording cues (move names, 3-2-1, Ready / Go / Done) | silent; the on-screen cue and countdown already show them |
| Opponent calling his punches | silent |
| Your punches called out (tick box) | removed with its tick box (it was never saved, so nothing to clean up) |
| Warm-up line | shown in the session bar (already is) |
| Quote and teaching | shown on screen, large, for the teaching minute |
| "Lost sight of you. Session stopped." | on screen (already is) |
| Lesson complete / Passed / Not yet | on screen (already is) |

Sounds that aren't the voice stay: the bell and the beeps.

The voice picker stays on the setup screen; its "Hear it" button says
"Hands up.".

**Teaching screen.** During the teaching block a large card over the ring shows
the quote, its source line and the teaching, readable from where you stand
(about 2 m from a laptop):

```
┌──────────────────────────────────────────┐
│  "Ponder and deliberate before you       │
│   make a move."                          │
│              Sun Tzu, tr. Lionel Giles   │
│                                          │
│  Think before you throw. A jab and cross │
│  that you aim and finish cleanly ...     │
└──────────────────────────────────────────┘
```

## Part 3 — the weekly quote test

```mermaid
flowchart TD
  P[Open the app] --> W{First Path session<br/>this week?}
  W -- no / already passed --> B[Begin works]
  W -- yes --> T[Weekly test card<br/>3 questions]
  T --> A[Answer each:<br/>see right answer + why]
  A --> R{All 3 right?}
  R -- yes --> D[Test passed this week] --> B
  R -- no --> M[Retake only the missed ones<br/>choices shuffled] --> A
```

**When.** A week runs Monday to Sunday, in the boxer's local time. The test is
owed once per week. Whenever the Path panel would offer Begin (today is a
lesson or a trial) and this week's test isn't passed, the panel shows the test
in place of Begin. On a day whose Path session is already done nothing is
shown; the test is still owed at the next session day that week. Passing it is
remembered for the rest of the week. (Changing time zone mid-week may ask for
the test again; that is accepted.)

**Questions.** Each question is a fight moment and three quotes; one fits.
After answering you see whether you were right, the right quote, and a "why"
line saying what it means for boxing. Three questions per test, never the same
quote twice in one test.

**Which quotes.** The right answers are quotes you have met: for every ring
you have reached on the Path, `contentFor(circle, ring).lesson.quote` and that
ring's `passQuote` (every ring has both). The ring you are on now counts as
reached, so a brand-new boxer has met Earth's two quotes.
The wrong choices are other quotes from the list (met or not). In the first
week, with only one or two quotes met, questions may repeat a quote's
different fight moments, or fall back to fewer distinct quotes; there are
always 3 questions.

**Retake.** After the third question, the missed questions come back with the
three choices in a new order, until each has been answered right. There is no
limit and no penalty.

**If the test can't be built** (for example a quote with no fight moment),
Begin works as normal: the test never locks you out of training by mistake.
A test checks that every quote has at least one moment, so this shouldn't
happen.

**Content.** One or two fight moments for each of the 21 quotes, each with its
"why" line. Quotes are referenced, never retyped. The fight moments and why
lines are original writing.

Example:

> **Moment:** He keeps dropping his right after every jab.
> **Fits:** "Attack him where he is unprepared, appear where you are not expected."
> **Why:** his low right is the unguarded spot. Land the hook there the moment
> the jab comes back.

**Screen.** The test is a card inside the Path panel, readable at desk
distance (it is done before gloves go on):

```
┌──────────── WEEKLY TEST · 1 of 3 ────────────┐
│ He keeps leaving his right low after his jab │
│ Which teaching fits?                         │
│  [ "Do not swallow bait ..."               ] │
│  [ "Attack him where he is unprepared ..." ] │
│  [ "... in immovability like a mountain."  ] │
└──────────────────────────────────────────────┘
          after answering:
┌──────────────────────────────────────────────┐
│ ✔ Right  /  ✘ Not this one                  │
│ "Attack him where he is unprepared ..."      │
│ Why: his low right is the unguarded spot ... │
│                               [ Next → ]     │
└──────────────────────────────────────────────┘
```

**Saved.** The Monday date of the week whose test was passed, under its own key
(`codeOfWar.quiz`). Blocked storage behaves like the Path: the pass holds for
as long as the page is open.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **1 (chosen)** | Fight moments as data next to the quotes; a small tested module picks questions, checks answers, handles retakes and the week; the Path panel shows it. | Some writing up front; new quotes later are only new data. Same pattern as the Path. |
| 2 | Make questions automatically from each ring's teaching text. | Less writing, but vague questions that don't teach boxing. |
| 3 | Put the test inside the session, in place of the teaching minute. | Answering gloved up and far from the laptop with a clock running; retakes get messy. |

The combo fix and the quiet coach each have one sensible way, described above.

## How the parts connect

```mermaid
flowchart LR
  qc[quiz-content.js<br/>moments per quote] --> quiz[quiz.js<br/>pick, check, retake, week]
  pc[path-content.js<br/>QUOTES, rings] --> qc
  path[path.js<br/>progress] --> quiz
  quiz --> main[main.js<br/>Path panel test card]
  moves[moves.js<br/>combo fix] --> main
  main --> say[say: only Hands up,<br/>Step back into view]
```

## Left to the builder

- Exact wording of the fight moments and why lines (plain, short, boxing terms).
- How the "first week" fallback picks when fewer than 3 quotes are met.
- Styling of the teaching card and test card within the cyber look.
- Version bump (27 → 28).
