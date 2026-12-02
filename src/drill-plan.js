// The timing of a guided recording: what to say, show or beep, and when.
//
//   events: what to say, show or beep, and when (ms after the recording starts)
//   cues:   the answer key (which move was asked for when)
//   blocks: for block drills, the stretch of time that belongs to each move
//
// Block drills announce a move, then cue it several times. With `countdown`
// (calibration) every rep gets "3, 2, 1" a second apart before its beep, so
// there is time to settle back into guard between reps.

const LEAD_MS = 2000;       // quiet seconds in guard before the first call
const BLOCK_LEAD_MS = 3000; // time to hear the move's name and get set
const BEEP_GAP_MS = 2000;   // between beeps, without a countdown
const CUE_GAP_MS = 2500;    // between called moves in a call-out drill

export const COUNTDOWN = {
  announceMs: 2000, // after the move's name, before the first "3"
  stepMs: 1000,     // between "3", "2", "1" and the beep
  repMs: 4500,      // one rep: the count, the beep, then time to throw and recover
};

export function guidedPlan(drill) {
  const events = [];
  const cues = [];
  const blocks = [];
  let t = LEAD_MS;

  if (drill.blocks) {
    for (const block of drill.blocks) {
      const start = t;
      events.push({ t, say: block.move + "s", show: block.move });
      if (drill.countdown) {
        t += COUNTDOWN.announceMs;
        for (let i = 0; i < block.reps; i++) {
          for (const [k, n] of ["3", "2", "1"].entries()) {
            events.push({ t: t + k * COUNTDOWN.stepMs, say: n, show: n });
          }
          const beepAt = t + 3 * COUNTDOWN.stepMs;
          events.push({ t: beepAt, beep: true, show: block.move });
          cues.push({ t: beepAt, move: block.move });
          t += COUNTDOWN.repMs;
        }
      } else {
        t += BLOCK_LEAD_MS;
        for (let i = 0; i < block.reps; i++) {
          events.push({ t, beep: true, show: block.move });
          cues.push({ t, move: block.move });
          t += BEEP_GAP_MS;
        }
      }
      blocks.push({ start, end: t, move: block.move });
    }
  } else {
    for (let round = 0; round < drill.rounds; round++) {
      for (const move of drill.moves) {
        events.push({ t, say: move, show: move });
        cues.push({ t, move });
        t += CUE_GAP_MS;
      }
    }
  }
  return { events, cues, blocks, lengthMs: t + 500 };
}
