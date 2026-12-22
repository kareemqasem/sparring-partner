import test from "node:test";
import assert from "node:assert/strict";
import { createMoveDetector } from "../src/moves.js";
import {
  GUARD, REST, LEFT_STRAIGHT, RIGHT_STRAIGHT, LEFT_HOOK, RIGHT_HOOK, BODY_CROSS, BODY_JAB,
  BODY_LEFT_HOOK, BODY_RIGHT_HOOK, SLIP_LEFT, SLIP_RIGHT, HIGH_GUARD, toFrame, run, mix, combo,
} from "./helpers/boxer.js";

test("standing in guard detects nothing", () => {
  assert.deepEqual(run([[REST, 1000, 1000]]), []);
});

test("orthodox: left straight is a jab, right straight is a cross", () => {
  assert.deepEqual(run([[LEFT_STRAIGHT, 150, 200], [RIGHT_STRAIGHT, 150, 200]]), ["jab", "cross"]);
});

test("southpaw: right straight is the jab", () => {
  assert.deepEqual(run([[RIGHT_STRAIGHT, 150, 200]], { stance: "southpaw" }), ["jab"]);
});

test("a slow practice jab still counts", () => {
  assert.deepEqual(run([[LEFT_STRAIGHT, 300, 400]]), ["jab"]);
});

test("left hook", () => {
  assert.deepEqual(run([[LEFT_HOOK, 130, 200]]), ["left hook"]);
});

test("right hook is not called a cross", () => {
  assert.deepEqual(run([[RIGHT_HOOK, 130, 200]]), ["right hook"]);
});

test("jab, cross, hook combination", () => {
  assert.deepEqual(
    run([[LEFT_STRAIGHT, 130, 170], [RIGHT_STRAIGHT, 130, 170], [LEFT_HOOK, 130, 170]]),
    ["jab", "cross", "left hook"],
  );
});

test("a straight to the body is a chest shot, from either hand", () => {
  assert.deepEqual(run([[BODY_CROSS, 150, 200], [REST, 300, 300], [BODY_JAB, 150, 200]]), ["chest shot", "chest shot"]);
});

test("a body hook swung wide on the left goes to the liver, on the right to the side", () => {
  assert.deepEqual(run([[BODY_LEFT_HOOK, 150, 200], [REST, 300, 300], [BODY_RIGHT_HOOK, 150, 200]]), ["liver shot", "side shot"]);
});

test("both arms swinging in one body punch count once", () => {
  assert.deepEqual(run([[{ ...BODY_CROSS, ...BODY_JAB }, 150, 200]]), ["chest shot"]);
});

test("slips to each side", () => {
  assert.deepEqual(
    run([[SLIP_LEFT, 150, 150, 300], [REST, 500, 500], [SLIP_RIGHT, 150, 150, 300]]),
    ["slip left", "slip right"],
  );
});

test("coming back up from a slip is not a second slip", () => {
  assert.deepEqual(run([[SLIP_LEFT, 150, 400, 300]]), ["slip left"]);
});

test("leaning into a punch is not a slip", () => {
  assert.deepEqual(run([[{ ...SLIP_LEFT, ...LEFT_STRAIGHT }, 150, 200]]), ["jab"]);
});

test("high guard held is one block", () => {
  assert.deepEqual(run([[HIGH_GUARD, 400, 400, 500]]), ["block"]);
});

// A rear hook that swings up high on the way out, then lands with the fist
// level with the elbow (measured from a real boxer's recording). The fist is
// highest early, the elbow highest at the end, so comparing the two peaks
// made it look like a cross. At the arm's furthest reach it is clearly a hook.
test("a rear hook that loops up high is still a hook", () => {
  const UP = { rightElbow: [-0.22, -0.45, -0.12], rightWrist: [-0.16, -0.85, -0.12] };
  const OUT = { rightElbow: [-0.2, -0.56, -0.25], rightWrist: [0.15, -0.55, -0.35] };
  // Coming back, the fist returns to the chin first, then the elbow drops.
  const FIST_HOME = { rightElbow: OUT.rightElbow, rightWrist: GUARD.rightWrist };
  const HOME = { rightElbow: GUARD.rightElbow, rightWrist: GUARD.rightWrist };
  const between = (a, b, k) => Object.fromEntries(Object.keys(a).map((n) => [n, mix(a[n], b[n], k)]));
  const moves = [];
  const detector = createMoveDetector({ onMove: (m) => moves.push(m) });
  const step = 1000 / 60;
  let time = 0;
  const play = (ms, poseAt) => {
    for (let i = 1, n = Math.round(ms / step); i <= n; i++) {
      time += step;
      const [target, k] = poseAt(i / n);
      detector.update(toFrame(target, k), time);
    }
  };
  play(500, () => [REST, 0]);
  play(100, (k) => [UP, k]); // fist up by the face
  play(130, (k) => [between(UP, OUT, k), 1]); // swing round
  play(120, (k) => [between(OUT, FIST_HOME, k), 1]); // fist back to the chin
  play(150, (k) => [between(FIST_HOME, HOME, k), 1]); // elbow down
  play(500, () => [REST, 0]);
  assert.deepEqual(moves, ["right hook"]);
});

for (const gap of [150, 250, 400]) {
  test(`cross then left body hook counts both (${gap} ms apart)`, () => {
    assert.deepEqual(combo(RIGHT_STRAIGHT, BODY_LEFT_HOOK, gap), ["cross", "liver shot"]);
  });
  test(`cross then left hook to the head counts both (${gap} ms apart)`, () => {
    assert.deepEqual(combo(RIGHT_STRAIGHT, LEFT_HOOK, gap), ["cross", "left hook"]);
  });
}

test("jab then right body hook counts both", () => {
  assert.deepEqual(combo(LEFT_STRAIGHT, BODY_RIGHT_HOOK, 200), ["jab", "side shot"]);
});

test("lone cross is not a body shot", () => {
  assert.deepEqual(run([[RIGHT_STRAIGHT, 150, 200]]), ["cross"]);
});

test("saved tuning keeps only known settings as sane numbers", async () => {
  const { cleanTuning, TUNING, MAX_TUNING_MS } = await import("../src/moves.js");
  assert.deepEqual(cleanTuning({ strikeStartSpeed: 4, cooldownMs: 600 }), { strikeStartSpeed: 4, cooldownMs: 600 });
  assert.deepEqual(cleanTuning({
    bodyScaleWindowMs: 1e12, slipWindowMs: -5, zoneWindowMs: MAX_TUNING_MS + 1, speedWindowMs: Infinity,
    minVisibility: "0.1", strikeEndSpeed: NaN, made_up: 3, __proto__: { cooldownMs: 1 },
  }), {});
  assert.deepEqual(cleanTuning(null), {});
  assert.deepEqual(cleanTuning([1, 2]), {});
  assert.equal(cleanTuning({ zoneWindowMs: MAX_TUNING_MS }).zoneWindowMs, MAX_TUNING_MS);
  for (const key of Object.keys(TUNING)) assert.equal(typeof TUNING[key], "number");
});

test("crafted saved tuning reads punches the same as no tuning", () => {
  const steps = [[LEFT_STRAIGHT, 130, 170], [RIGHT_STRAIGHT, 130, 170], [LEFT_HOOK, 130, 170], [REST, 300, 300], [BODY_LEFT_HOOK, 150, 200]];
  const crafted = { bodyScaleWindowMs: 1e12, speedWindowMs: 1e12, slipWindowMs: 1e12, zoneWindowMs: 1e12, minVisibility: "x", strikeStartSpeed: Infinity };
  assert.deepEqual(run(steps, { tuning: crafted }), run(steps));
});
