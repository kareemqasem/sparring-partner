# Rattle fix: reactions fade, two blocks in a row push

Status: waiting for the owner's approval.
Phone page: see the link in the conversation (same content, drawn as pictures).

## The problem

Every punch you land (−10) or slip (−7) pulls the rattle level down for good,
while the clock only climbs about half a point a second on Earth. Anyone who
lands a punch every 8 seconds keeps the face at 0 all round, so the face never
appeared in the owner's first lesson.

## The fix (owner chose option A)

```mermaid
flowchart LR
  clock[Round clock<br/>climbs to the end level at the bell] --> L((Face level))
  hit[You're hit +12] -->|fades| L
  guard[Guard down +8] -->|fades| L
  idle[No punch for 3 s +6<br/>owner change: was 8 s] -->|fades| L
  blocks[He blocks 2 of your punches in a row +10<br/>NEW] -->|fades| L
  landed[You land −10 + flinch] -->|fades| L
  avoided[You slip, block or duck −7 + flinch] -->|fades| L
```

1. **Reactions fade.** Every push and pull fades back toward the clock's line,
   losing half its size every 3 seconds. The face always creeps up with the
   clock; your composure buys a few seconds of him backing off, and mistakes
   make him lurch forward for a few seconds.
2. **Pulls have a floor.** However well you box, he is never more than 30
   below the clock's line, so Earth lessons and every ring still reach at
   least Hungry (70) by the bell, and the full grin if you slip up.
3. **New push: two blocks in a row.** When he blocks two of your punches in a
   row (no landed punch between them), he pushes +10, boosted ×1.6 in a
   trial's final round like every mistake. The count starts again after it
   fires, so a third block alone doesn't fire again.
4. Unchanged: stage thresholds, strength tables, ×1.6 trial final round,
   flinch, flicker tell, no idle push in defence rounds, composure score.

Simulated 3-minute Earth round (level at 0, 30, 60, 90, 120, 150, 180 s):

| Boxer | Today | After the fix |
|---|---|---|
| Busy: land every 4 s, slip every 6 s | 0 0 0 0 0 0 0 | 0 0 7 30 41 64 74 |
| Steady: land every 8 s, slip every 10 s | 0 0 0 0 0 0 0 | 0 6 21 35 47 73 88 |
| Rattled: hit every 10 s, blocked twice every 15 s | n/a | 0 32 52 71 80 100 100 |

## How the parts connect

```mermaid
flowchart LR
  opp[opponent.js events<br/>strike, landed, blocked] --> main[main.js<br/>feeds the rattle]
  main --> rattle[rattle.js<br/>fading offset, floor, block streak]
  rattle --> ring[ring.js<br/>draws the face: unchanged]
  rattle --> comp[composure score: unchanged]
```

## Steps

1. `src/rattle.js` and `tests/rattle.test.js`: the offset fades with a 3 s
   half-life (`FADE_HALF_LIFE_MS`, tunable); pulls stop 30 below the clock line
   (`PULL_FLOOR`); new `onBlocked(time)` counts blocks in a row, `onLanded`
   resets the count, two in a row push +10 × boost. Tests first: fading,
   floor, busy boxer still reaches Hungry by the bell on Earth, two blocks push
   once, a landed punch between resets, boosted in the final round.
2. `src/main.js`: the opponent's `blocked` event also calls `rattle.onBlocked`.
3. Version 29 → 30 everywhere and in the footer.
4. Checks: `npm test`; a browser round where the fake boxer lands often still
   shows the face reach Hungry; no page errors. Then a pull request and merge.

Cost: small. One module and its tests, one line in main.js, the version bump.

## Owner change after approval

"I want him to get creepier if I don't punch for 3 seconds": the idle push now
fires after 3 s without a punch (was 8 s), +6 each time, fading like the rest.
Simulated Earth round with the real code (0, 30 … 180 s):

| Boxer | Level |
|---|---|
| Busy: land every 4 s, slip every 6 s | 0 3 15 35 49 69 82 |
| Steady: land every 8 s, slip every 10 s | 0 17 28 39 54 83 93 |
| Punches every 2 s | 0 0 6 23 40 56 73 |
| Throws nothing | 0 29 45 62 79 95 100 |
