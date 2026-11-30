import test from "node:test";
import assert from "node:assert/strict";
import { CALIBRATION_DRILL, CUE_TO_MOVE, scoreRecording, unpackFrame } from "../src/calibration.js";
import { makeRecording } from "./helpers/boxer.js";

test("scores a clean recording", () => {
  const recording = makeRecording([{ move: "jab", reps: 6 }, { move: "cross", reps: 6 }]);
  const score = scoreRecording(recording);
  assert.deepEqual(score.perMove.jab, { hit: 6, total: 6 });
  assert.deepEqual(score.perMove.cross, { hit: 6, total: 6 });
  assert.equal(score.wrongCalls, 0);
});

test("maps body cues", () => {
  const score = scoreRecording(makeRecording([{ move: "body left hook", reps: 6 }]));
  assert.deepEqual(score.perMove["body left hook"], { hit: 6, total: 6 });
  assert.equal(CUE_TO_MOVE["body left hook"], "liver shot");
});

test("wrong move is not a hit", () => {
  const crosses = makeRecording([{ move: "cross", reps: 6 }]);
  const recording = { cues: crosses.cues.map((c) => ({ ...c, move: "jab" })), frames: crosses.frames };
  const score = scoreRecording(recording);
  assert.equal(score.perMove.jab.hit, 0);
  assert.equal(score.wrongCalls, 6);
});

test("skips empty frames", () => {
  const recording = makeRecording([{ move: "jab", reps: 6 }]);
  recording.frames.splice(60, 0, ...Array.from({ length: 30 }, () => ({ t: 0 })));
  assert.deepEqual(scoreRecording(recording).perMove.jab, { hit: 6, total: 6 });
});

test("unpackFrame restores points and rejects empty frames", () => {
  const frame = makeRecording([{ move: "jab", reps: 1 }]).frames[0];
  const { image, world } = unpackFrame(frame);
  assert.deepEqual(Object.keys(image.nose).sort(), ["visibility", "x", "y", "z"]);
  assert.ok(world.leftWrist);
  assert.equal(unpackFrame({ t: 5 }), null);
});

test("the calibration drill has six reps of each move in order", () => {
  assert.deepEqual(
    CALIBRATION_DRILL.blocks.map((b) => b.move),
    ["jab", "cross", "left hook", "right hook", "slip left", "slip right", "block", "body jab", "body left hook", "body right hook"],
  );
  assert.ok(CALIBRATION_DRILL.blocks.every((b) => b.reps === 6));
});

test("the whole drill scores cleanly with default tuning", () => {
  const score = scoreRecording(makeRecording(CALIBRATION_DRILL.blocks));
  assert.equal(Object.keys(score.perMove).length, 10);
  for (const [move, r] of Object.entries(score.perMove)) assert.deepEqual(r, { hit: 6, total: 6 }, move);
  assert.equal(score.wrongCalls, 0);
});

test("speed slows the movement but keeps the cues", () => {
  const blocks = [{ move: "jab", reps: 2 }];
  const fast = makeRecording(blocks);
  const slow = makeRecording(blocks, { speed: 0.6 });
  assert.deepEqual(slow.cues, fast.cues);
  const wristAt = (r, ms) => r.frames.find((f) => f.t >= r.cues[0].t + ms).image.leftWrist[1];
  assert.ok(wristAt(slow, 150) > wristAt(fast, 150)); // still on its way out
});
