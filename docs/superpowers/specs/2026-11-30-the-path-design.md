# The Path: design

Status: ready for owner approval · 2026-11-30

## Intent

The Code of War today is a strong sparring tool: camera tracking, move
recognition, an opponent with three levels, timed rounds, defense mode and a 3D
replay. This design turns it into **a disciplined way of training that never
ends**, framed by the warrior philosophy of Musashi's *Book of Five Rings* and
Sun Tzu's *Art of War*.

Why: the owner wants a reason to train every week, progress that is earned, and
training that means something beyond counting punches. It is for the owner's own
training first. Sharing with other boxers is a possible later step, so nothing
here should make that hard, but nothing is built for it yet.

Success looks like: the owner trains three fixed days a week, feels held to it,
can see themselves advancing, and finds the opponent and the words of the
masters push them to stay composed under pressure.

## Goals

1. **Reads the owner reliably.** A calibration step tunes move recognition to
   the owner's body, speed and room, so trials are fair.
2. **The Path.** Training is organised into the five rings (Earth, Water, Fire,
   Wind, Void). Each ring has lessons, drills and a trial. The rings repeat as
   numbered circles that get harder each time, so the path never ends.
3. **Strict discipline.** The owner commits to three fixed training days a week.
   Missing one has a real cost.
4. **An opponent that rattles you.** The opponent gets a face that turns
   creepier over the round and when you slip up, and backs off when you stay
   composed.
5. **The masters' voice.** Quotes from the warrior books, tied to what is
   happening in the session, not just shown at random.
6. **Five grounds.** Each ring has its own place to fight in.
7. **A coach that sees your guard.** It spots a dropped guard and other habits
   and guides you during and after the round.
8. **Fight footage.** A split-screen video of a round you can save.

## Non-goals (for now)

- Accounts, sign-in, cloud sync, or anything other boxers would need.
- A native phone app.
- Multiplayer, leaderboards, payments.
- Rewriting the existing code in a framework or adding a build step.

## Anti-goals (would make this a failure even if it works)

- **Unfair trials.** A trial failed because the camera misread a slip. Reliable
  recognition comes before trials are strict.
- **Camera video leaving the device.** The existing promise stands.
- **The face giving away punches by accident.** It must never become an
  unintended tell (see the opponent section).
- **Copied content.** No other game's characters, art or branding; quotes only
  from public-domain translations, or short and credited (see `CLAUDE.md`).
- **Losing months of progress** because the browser's data was cleared.

## Constraints

- Plain web page, no build step, runs in the browser, as today. Tests run with
  `npm test` (`node --test`).
- Body tracking is MediaPipe Pose Landmarker, loaded from a CDN (`src/pose.js`).
- The camera needs a secure page (GitHub Pages or `localhost`).
- Speech is the browser's `speechSynthesis` (`say()` in `src/main.js`).
- Rounds and replay data live in memory only (`src/session.js`).
- Move recognition thresholds live in `TUNING` (`src/moves.js`) and were set
  from one 75-second recording of one boxer. Opponent behaviour lives in
  `LEVELS` (`src/opponent.js`).

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Keep the plain web page and make it installable (a web app you add to the home screen or desktop). Progress is saved on the device, with an export/import backup file. | Builds on the 4,500 working lines and keeps the privacy promise. No syncing between devices. Reminders are limited, see Discipline. |
| B | Web page plus a small online service (accounts and cloud-saved rank from day one). | Ready for other boxers sooner, but brings logins, a server and its cost before sharing is even decided. |
| C | Rebuild as a native phone app. | Most reliable reminders, but throws away working code, and a phone on the floor is a worse camera angle than a laptop. |

The owner picked **A**. Nothing in A blocks adding B's sync later.

## The work, in order

This is several projects. Each builds on the one before and should get its own
implementation plan. The order of 1 to 3 was agreed with the owner; where 4 to 6
sit is the designer's call.

**Designer's call: the Path ships whole before Wind, Void and composure exist.**
Project 2 builds all five rings so the circles work from day one. Until
project 6, Wind and Void use stand-ins made from the existing `LEVELS`: Wind
rotates between Medium and Hard with different guard timings; Void is Hard with
the wind-up shortened. Until project 4, trials use only hit/miss/defence
targets. When projects 4 and 6 land, they replace the stand-ins and trials
gain composure targets. Ring content is data, so the swap needs no change to
saved progress.

1. Calibration and fine-tuning
2. The Path (rings, circles, lessons, trials, saved rank)
3. Discipline (schedule, consequences, reminders, backup)
4. The opponent's face and the masters' voice
5. The five grounds (environments)
6. Wind and Void opponents (new styles; an opponent with no tells)
7. Fight footage (split-screen video you can save)

Guard tracking is part of project 1, because the face, the composure score and
the coach all depend on it. The order of 7 is the designer's call. It stands on
its own and could move earlier.

---

## 1. Calibration and fine-tuning

The app already has guided recording drills (`DRILLS` in `src/main.js`): it
calls out a move, beeps, and saves a labelled recording. Calibration reuses that.

- A short first-time session: the owner throws each punch and defence a few
  times on cue (jab, cross, both hooks, body shots, slips, block, duck).
- From that labelled data the app works out the owner's own values for the
  `TUNING` numbers that matter most (speeds, reach, elbow heights, slip
  distance) and saves them on the device. The detector already accepts a
  `tuning` override (`createMoveDetector({ tuning })`).
- Afterwards it reports how well it now reads each move, e.g. "jab 6/6,
  right hook 4/6", so the owner can see which moves it still struggles with.
- Calibration can be redone any time (new room, new camera position). It should
  be suggested if recognition looks off during a session.

### Guard tracking (owner asked for this)

The coach must be able to see the owner's guard. Using the same tracked points
as move recognition (wrists, elbows, shoulders, nose), detect:

- **Guard down:** hands below the chin while not punching, for longer than a
  short grace time.
- **Dropping the other hand during a punch,** e.g. the right falling while
  jabbing.
- **Slow return:** a hand slow to come back to guard after a punch.
- **Chin up / square stance:** head lifting, shoulders turning flat to the
  opponent.
- **Fatigue:** punch rate falling and guard height sinking across a round.

Calibration also records the owner's own guard position (where their hands sit
in a good guard), so "down" is measured against their guard, not a fixed
number. Feet and footwork are out of scope: most camera setups only see the
upper body.

These signals feed the opponent's face (section 4), the composure score and
the coach. They are recorded per round, so progress shows over weeks ("guard
drops after the jab down 40% this month").

**Designer's call: trials are protected from misreads.**
- A trial will not start while any move that trial relies on reads below 5 of
  6 in the latest calibration. The app says which move and offers to
  recalibrate it.
- If tracking is lost or poor during a trial (body out of view, low
  visibility), the trial pauses. If it can't recover, the trial ends with no
  result: neither a pass nor a fail.

**Builder decides:** which `TUNING` values to fit and how (simple per-value
search against the labelled cues is enough to start), and how many reps per move.

## 2. The Path

### Structure

Five rings, each a stage of boxing, drawn from *The Book of Five Rings*:

| Ring | Musashi's idea | What you train | Built from |
|---|---|---|---|
| Earth | Foundations | Stance, guard, clean jab and cross | Move recognition, Easy level |
| Water | Adapt, take any shape | Slips, blocks, reacting under fire | Defense mode |
| Fire | Seize the moment | Counters, punishing misses, open targets | Medium/Hard open targets and counters |
| Wind | Know other schools | Opponents who fight differently | New (project 6) |
| Void | No-mind | No warnings, pure instinct | New (project 6) |

Each ring has a few **lessons**. A lesson has a short teaching (a quote and a
plain-words line on what it means for boxing), one or more **drills**, and the
ring ends with a **trial** that must be passed to move on. Sun Tzu's chapters
supply lessons inside rings (e.g. "Weak Points and Strong" for open targets).

### An endless path

After Void the owner returns to Earth at the next **circle** (Circle I, II,
III, ...). The same five rings come back harder: shorter warnings, tighter trial
targets, longer rounds, new combinations, and later rings' tricks showing up
earlier. Each circle opens new teachings so the words keep going deeper.

The app also notices the owner's weak spots over time (the opponent already
learns which targets you keep hitting) and works them into drills, e.g.
"Weakness noticed: you drop your right after the jab."

### Trials

A trial is a round with a clear pass mark, such as "survive 2 rounds of Defense
taking fewer than 3 hits", or "land 5 counters after making it miss". Trials
also use the **composure score** (section 4).

**Builder decides:** the lesson list and trial targets for each ring in
Circle I, and how difficulty scales per circle. Keep the scaling as data
(like `LEVELS`) so it can be tuned without code changes.

### Progress

Saved on the device: current circle, ring and lesson; trials passed; session
history (date, what was trained, results, composure); calibration values.

## 3. Discipline

Agreed with the owner:

- **Three fixed days a week**, chosen up front (e.g. Mon/Wed/Fri).
- **A training day counts only for a full session:** a warm-up drill plus a
  complete lesson or trial. The camera confirms the work was done.
- **A failed trial still counts as a training day (owner agreed).** Showing up
  and doing the full session keeps the week intact. Only passing the trial
  moves the owner on to the next ring. A trial that ends with no result
  because tracking was lost counts the same way if the rest of the session was
  done.
- **One reschedule per week,** only if made *in advance* of the missed day.
- **Missing a committed day:** the owner must **re-pass the last trial of their
  current ring** before going further. Firm, but recoverable in one session.

**Designer's calls on the details:**
- The week runs Monday to Sunday. A committed day counts as missed at local
  midnight at the end of that day. Nothing runs while the app is closed, so
  the app works out what was missed the next time it opens.
- "The last trial of the current ring" means the most recent trial passed. If
  the owner has just entered a ring and passed nothing in it, that is the
  previous ring's trial.
- A reschedule moves a day to another day in the same week, and must be made
  before the original day ends.
- **Several misses (owner agreed):** each missed day adds one re-pass of that
  trial, capped at three in a row.
- **Planned breaks (owner agreed):** the owner can mark a break in advance
  (injury, travel, rest), with a start and end date. Committed days inside a
  break don't count as missed. A break can't be added after the fact.
- The free modes (Sparring, Defense, the level picker) stay available outside
  the path. They don't count toward the week.
- Honour system: the app doesn't try to stop the owner from cheating by
  changing the clock or restoring an old backup.

The home screen shows the week, the next committed day and what is at stake:

```
THIS WEEK          Mon ●  Wed ●  Fri ○  (today)
"Today is victory over yourself of yesterday." — Musashi
Miss today: Fire ring trial must be repeated
```

### Reminders

A web page cannot reliably send a notification at a set time while it is
closed without a server, and approach A has none. Designer's call:

- **Primary:** the app creates a calendar file of the three weekly training
  days, with alerts, for the owner to add to their phone's calendar. Reliable,
  no server.
- **Secondary:** when the app is open or installed, it shows the week and what
  is at stake, and nags on a committed day that is not done yet.
- Real push notifications can come with the online service in a later version.

### Backup

Export and import of all progress as one file, with a reminder to export now
and then. This covers cleared browser data and moving to a new device.

## 4. The opponent's face and the masters' voice

### The face

Mockup: https://claude.ai/artifact/Lok3PADYFggsBbsYAVp9ce (a private page)

The opponent, today a faceless figure (`src/ring.js`), gets a masked face that
changes through four stages:

| Stage | Look |
|---|---|
| Calm | Grey eyes, flat mouth. Gives nothing away. |
| Focused | Brows drop, eyes narrow and start to redden. |
| Hungry | Red glowing eyes, cracks in the mask, a thin smile. |
| The last stretch | Wide stare, pinprick pupils, a grin stretched almost ear to ear, head tilted, occasional twitch. |

Its purpose, in the owner's words: **to rattle them.** So:

- **The round clock sets the starting point,** drifting from Calm to the last
  stretch over the round.
- **Mistakes push it further, fast:** getting hit, dropping the guard (hand
  positions are already tracked), output slowing as the owner tires.
- **Composure pushes it back:** clean landed punches, slips, and keeping the
  guard up make it flinch and drop back a stage.
- **It scales with the path:** in Earth it barely changes; in Void it starts
  the round already Hungry.
- **The tell rule:** the face must never signal a punch by accident. Incoming
  punches stay white and open targets stay red, as today. The only deliberate
  tell is a brief eye flicker just before it attacks, which is removed in the
  Void ring. The red eyes must stay clearly different from the red open-target
  marker.

### Composure score

After each round the results show how much the face rattled the owner: did
guard and punch output drop once it turned creepy? Composure counts toward
trials.

**Builder decides:** the exact composure measure. A sensible start is guard
height and punches per minute in the last third of the round compared with the
first third.

### The masters' voice

Two voices, kept clearly apart so the owner always knows who is talking:

- **The coach** guides the owner from what guard tracking sees: a short call
  during the round ("Hands up!", "Right hand back after the jab"), and a quote
  tied to it between rounds and in results: "You dropped your guard after the
  jab. *All warfare is based on deception.*" The coach also introduces lessons.
  Designer's call: live calls stay short and are spaced out (no more than one
  every few seconds) so they don't drown out the fight.
- **The opponent** speaks only in the last stretch, low and slow, turning the
  masters' words against the owner: "*Every battle is won before it is
  fought.*"

Both use the existing `speechSynthesis`; the opponent's voice uses a lower pitch
and slower rate.

**Sources** (rules in `CLAUDE.md`, added by PR #1):
- Sun Tzu: Lionel Giles's 1910 translation, which is public domain.
- Musashi: no widely available English translation is public domain, but
  Musashi's original Japanese text (1645) is. **Designer's call:** Musashi
  lines are translated fresh from the original Japanese and credited as
  "Miyamoto Musashi (our translation)". No wording is copied from modern
  translations. The sample lines in this document and the mockups are
  placeholders until they're replaced with those fresh translations.
- Other books (e.g. *Hagakure*): the same approach. Use the original text where
  it is public domain, otherwise only short, credited quotes.
Quotes live in a data file, tagged by ring, theme and situation (a mistake, a
success, before a trial), so the coach can pick a fitting one.

## 5. The five grounds

Mockup: https://claude.ai/artifact/49kVrUXRaMi2Yjav9evfFo (a private page)

**Look (owner's choice): cyber.** Every ground is drawn in the app's existing
black, grey and red, not full colour. Red stays reserved for what matters in
the fight (gloves, open targets, the opponent's eyes), so the scenery is
mostly greys with only small touches of dark red.

Each ring has its own place to fight, drawn behind the opponent:

| Ring | Ground |
|---|---|
| Earth | An open-air ring in Bangkok at dusk: palms, string lights, crowd |
| Water | A riverside pier in monsoon rain, lanterns over the river |
| Fire | An underground gym: brick walls, heavy bags, braziers |
| Wind | A mountain temple courtyard: mist, a pagoda, prayer flags |
| Void | A dojo at night, moonlight through an open screen |

The scene must not compete with the opponent: the opponent and its signals
(white incoming punch, red open target) must stay the clearest things on screen.

## 6. Wind and Void opponents

- **Wind:** opponent "personalities" built as new entries alongside `LEVELS`,
  e.g. a pressure fighter (short guard times, combinations), a counterpuncher
  (rarely attacks first, punishes misses), a southpaw (mirrored).
- **Void:** an opponent with no wind-up warning and no eye tell, relying on
  reading it from posture alone.

## 7. Fight footage

Owner's choice: **split-screen video** of a round, saved to the device.

- Left half: the owner's camera video, with the tracked skeleton drawn over it.
  Right half: the opponent in the ring, as the owner saw it. Both the same size.
- A strip along the bottom carries the round clock, the opponent's stage and
  the coach's calls as they happened.
- Recording is a switch the owner turns on before a round, because it can slow
  older laptops. The video is kept in memory during the round and becomes a
  file only when the owner presses Save after it. Nothing is uploaded, so the
  privacy promise holds. Unsaved footage is gone when the next round starts.
- Expect roughly 50 to 100 MB for a three-minute round.
- The existing 3D skeleton replay and its "save as video" stay as they are.

**Builder decides:** recording uses the browser's built-in recorder on a canvas
that draws both halves. The existing "save as video" for the 3D replay already
does this for one canvas, so reuse its approach. Pick a resolution and bitrate
that keep tracking smooth on a mid-range laptop.

## Left to the builder

- Screen layout for the home screen, lesson screen and results.
- File and module structure for the new parts (keep to the existing style:
  plain ES modules in `src/`, with tests in `tests/`).
- How the installable app caches MediaPipe and the model for offline use.
- Lesson content and trial targets for Circle I, within the structure above.
