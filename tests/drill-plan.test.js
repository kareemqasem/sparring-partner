import test from "node:test";
import assert from "node:assert/strict";
import { guidedPlan, COUNTDOWN } from "../src/drill-plan.js";
import { CALIBRATION_DRILL } from "../src/calibration.js";

const ONE_BLOCK = { countdown: true, blocks: [{ move: "jab", reps: 2 }] };

test("calibration counts down before every rep", () => {
  assert.equal(CALIBRATION_DRILL.countdown, true);
});

test("each rep gets 3, 2, 1, then the beep", () => {
  const { events, cues } = guidedPlan(ONE_BLOCK);
  const lead = 2000; // quiet seconds in guard first
  const first = lead + COUNTDOWN.announceMs;
  assert.deepEqual(events, [
    { t: lead, say: "jabs", show: "jab" },
    { t: first, say: "3", show: "3" },
    { t: first + 1000, say: "2", show: "2" },
    { t: first + 2000, say: "1", show: "1" },
    { t: first + 3000, beep: true, show: "jab" },
    { t: first + COUNTDOWN.repMs, say: "3", show: "3" },
    { t: first + COUNTDOWN.repMs + 1000, say: "2", show: "2" },
    { t: first + COUNTDOWN.repMs + 2000, say: "1", show: "1" },
    { t: first + COUNTDOWN.repMs + 3000, beep: true, show: "jab" },
  ]);
  // The answer key is the beep, not the countdown.
  assert.deepEqual(cues, [
    { t: first + 3000, move: "jab" },
    { t: first + COUNTDOWN.repMs + 3000, move: "jab" },
  ]);
});

test("there is time to throw and come back before the next count", () => {
  assert.equal(COUNTDOWN.stepMs, 1000);
  assert.ok(COUNTDOWN.repMs - 3 * COUNTDOWN.stepMs >= 1500);
});

test("the full calibration takes about five minutes", () => {
  const { lengthMs, cues } = guidedPlan(CALIBRATION_DRILL);
  assert.equal(cues.length, 60);
  assert.ok(lengthMs > 4 * 60000 && lengthMs < 6 * 60000, `took ${lengthMs} ms`);
});

test("other drills keep their old timing", () => {
  const { events, cues } = guidedPlan({ blocks: [{ move: "jab", reps: 2 }] });
  assert.deepEqual(events, [
    { t: 2000, say: "jabs", show: "jab" },
    { t: 5000, beep: true, show: "jab" },
    { t: 7000, beep: true, show: "jab" },
  ]);
  assert.deepEqual(cues, [{ t: 5000, move: "jab" }, { t: 7000, move: "jab" }]);

  const called = guidedPlan({ rounds: 1, moves: ["jab", "cross"] });
  assert.deepEqual(called.cues, [{ t: 2000, move: "jab" }, { t: 4500, move: "cross" }]);
});
