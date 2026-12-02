# The rattle face — design

Date: 2026-12-03. Status: draft for the owner's approval.
Mockup (the chosen face, version 3 of the page): https://claude.ai/artifact/EY82hbxhAowwjkMN5goYhC
A copy of that page is in `docs/superpowers/specs/assets/2026-12-03-rattle-face-mockup.html`;
its `drawFace` function is the reference for the face's shapes and numbers.
Original vision: `docs/superpowers/specs/2026-11-30-the-path-design.md`, section 4.

## Why

The owner wants the opponent "there to rattle me": a face that turns creepier as
the round goes on and when he makes mistakes, and backs off when he stays
composed, so he learns to keep his composure under pressure. He wants Earth
lessons to rattle him properly, not a little, and the final round of every trial
to rattle him 60% more.

## Goals

1. The opponent's head gets a face drawn live from one **rattle level** (0–100),
   in four stages: Calm, Focused, Hungry, the last stretch.
2. The level climbs with the round clock, jumps on mistakes and drops on
   composure, with a visible flinch.
3. It works in Path lessons, Path trials and free sparring, with the strength
   set by the ring, the difficulty and the arena.
4. The final round of every trial pushes 60% harder.
5. After each round, a composure score shows whether the face rattled him.

## Non-goals

- No taunts and no opponent voice (the owner parked the voice; the app speaks
  only "Hands up" and "Step back into view").
- Composure does not count toward passing trials yet (the original plan adds
  composure targets with the Wind and Void rings, a later project).
- No new opponents, arenas or attacks.

## Anti-goals

- **The face giving away punches.** It must never signal an incoming punch by
  accident. Incoming punches stay white, open targets stay red, as today.
- **Red eyes confused with the red open-target ring.** They must stay clearly
  different (glow with pupils, no ring).
- **Copying.** The face is original; no other game's character.
- **Slowing the fight.** Drawing the face must not make the ring stutter
  (target: the owner's laptop at 60 frames a second; the face is a handful of
  canvas shapes per frame, with fixed crack paths built once, not per frame).

## The face (as approved: the first mockup face)

Drawn on the existing grey head in `src/ring.js`, moving with it (bob, sway,
lean, dip, knock-back when hit). Values are fractions of the head radius R and
match the mockup's code (`drawFace` in the copy under `specs/assets`), which is the reference.

| Stage | Level | Look |
|---|---|---|
| Calm | 0–24 | Grey eyes, flat mouth, level brows. |
| Focused | 25–54 | Brows drop toward the nose, eyes narrow and redden. |
| Hungry | 55–79 | Red glowing eyes, red cracks appear on the head, a thin smile. |
| Last stretch | 80–100 | Wide stare with black pinprick pupils, grin almost ear to ear with teeth, head tilted, an occasional twitch, faint red haze behind him. |

Everything changes smoothly with the level; the stage names are for the
results and the description, not for jumps.

- **Flinch:** when the level drops on composure, the head jerks back briefly
  (about a quarter second).
- **The one deliberate tell:** a quick eye flicker (about 160 ms) when he winds
  up a punch, except where the arena already hides the windup (`silentWindup`,
  the Night dojo / Void). Nothing else on the face reacts to his attacks.
- **Hit flash:** when you land on him, the existing white flash of the head
  still shows; the face is drawn over it.
- **Reduced motion** (the device setting): no twitch; everything else stays.

## The rattle level

```mermaid
flowchart LR
  clock[Round clock] -->|climbs toward the round's end level| L((Rattle level<br/>0-100))
  hit[You're hit] -->|+12| L
  guard[Guard down] -->|+8| L
  idle[No punch for 8 s] -->|+6| L
  landed[You land clean] -->|-10, flinch| L
  avoided[You slip, block or duck] -->|-7, flinch| L
  L --> face[Face stage]
  L --> comp[Composure score]
```

- **Clock:** from the round's start level, it climbs evenly to the round's end
  level at the bell.
- **Mistakes push** (numbers are starting values the builder may tune; the
  relationships below are fixed): getting hit +12, a "guard down" from the
  guard watcher +8, no punch thrown for 8 seconds +6 (once per 8 s).
- **Composure pulls:** landing a punch −10, avoiding his punch (slipped,
  blocked, ducked) −7, each with the flinch.
- Clamped to 0–100. Mistakes can push above the clock's line, up to 100;
  composure can pull below it.
- **Where the signals come from (existing events):** opponent.js `strike` with
  `result` "hit" (you're hit) or "slipped" / "blocked" / "ducked" (avoided);
  `landed` (your punch landed); guard.js `guard down`; the time of your last
  `landed` or `blocked` punch event for the 8-second idle rule. No new detection
  is needed.
- **Scope (builder's call, settled here):** each scored block (lesson drill,
  lesson round, trial round, sparring round) starts fresh at its start level and
  climbs to its end level over its own length. Warm-up, teaching and rests hold
  no level (Calm face).

**Strength** (start level → end level at the bell, before mistakes):

| Where | Start | End |
|---|---|---|
| Path: Earth | 0 | 100 |
| Path: Water | 10 | 100 |
| Path: Fire | 20 | 100 |
| Path: Wind | 30 | 100 |
| Path: Void | 55 (Hungry) | 100 |
| Sparring: Easy | 0 | 40 (mostly Calm) |
| Sparring: Medium | 0 | 75 (Hungry by the end) |
| Sparring: Hard | 0 | 100 |
| Sparring: Master | 30 (Focused) | 100 |
| Night dojo arena (sparring) | +25 to the start | |

Every Path ring, Earth included, can reach the full grin by the bell. Lesson
drills and rounds, trial rounds and sparring rounds all use the ring's or the
difficulty's strength. Warm-up, teaching and rests show no face change (the
opponent isn't in the fight).

**The final round of every trial: ×1.6.** The final round is the last `round`
block of the trial's timeline (only trials; lesson rounds are never boosted).
The clock's climb rate is ×1.6 (the start level is unchanged); once it reaches
the end level it stays there, so the last stretch of that round is spent at
the full grin unless he stays composed. Every mistake pushes 60% further.
Composure pulls are not boosted.

## Composure score

Shown in the results after every scored round (Path lesson round, each trial
round, free sparring round), never counted toward passing:

```
Composure 74 / 100 · You kept your punches going, but your guard dropped
more once he started grinning.
```

**Builder decides** the exact measure. A sensible start (from the original
design): compare punches per minute and guard drops per minute in the last
third of the round against the first third; 100 means no change, lower means
you faded or dropped your guard. If the face never reached Hungry (55), say so
("He never got to you this round") and show no number. (Settled here: thirds,
not before/after Hungry, so Void and the Night dojo, which start Hungry, still
get a fair comparison.)

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **1 (chosen)** | Face drawn live on his head from one rattle level kept by a small tested module. | Smooth creeping change, real flinch, moves with the head; most drawing work and some tuning. |
| 2 | Four ready-made face pictures, swapped by stage. | Looks like the mockup at once, but jumps between faces; the grin can't widen gradually; tilt and twitch are clumsy. |
| 3 | A separate layer for the face on top of the ring. | Lags behind the moving head. Dropped. |

## How the parts connect

```mermaid
flowchart LR
  rattle[rattle.js<br/>level, pushes, pulls, strength] --> main[main.js<br/>feeds events, passes level]
  guard[guard.js events] --> main
  opp[opponent.js events] --> main
  path[path-content / arenas<br/>ring, difficulty, arena] --> rattle
  main --> ring[ring.js<br/>drawOpponent draws the face]
  rattle --> comp[composure score<br/>in results]
```

## Left to the builder

- Fine tuning of push and pull sizes after the owner's first sessions.
- The composure measure (guidance above).
- How the level is passed into `drawOpponent` (e.g. a field on the view).
- Version bump 28 → 29.
