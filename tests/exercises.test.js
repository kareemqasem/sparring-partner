import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { EXERCISES, captionAt, exerciseById } from "../src/exercises.js";
import { createMoves, CLIP_SECONDS } from "../src/trainer-moves.js";

const root = new URL("../", import.meta.url);
const model = JSON.parse(readFileSync(new URL("assets/trainer/model.json", root), "utf8"));
// The library is an older script file, so load it the way an old module would be.
const holder = { exports: {} };
new Function("module", "exports", readFileSync(new URL("vendor/three/three.min.js", root), "utf8"))(holder, holder.exports);
const moves = createMoves(holder.exports, model);

test("every exercise has its text, picture and movement", () => {
  assert.equal(EXERCISES.length, 8);
  assert.equal(new Set(EXERCISES.map((exercise) => exercise.id)).size, 8);
  for (const exercise of EXERCISES) {
    assert.equal(exercise.how.length, 3, exercise.id);
    assert.ok(exercise.why && exercise.easier, exercise.id);
    assert.ok(exercise.id in moves.KEYS, exercise.id);
    assert.ok(existsSync(new URL(`assets/trainer/${exercise.id}.jpg`, root)), exercise.id);
    assert.equal(exercise.captions[0][0], 0, exercise.id);
  }
  assert.deepEqual(EXERCISES.filter((exercise) => exercise.dumbbells).map((exercise) => exercise.id), ["spartan-rotation"]);
});

test("every move repeats a whole number of times in a clip, so it loops without a jump", () => {
  for (const exercise of EXERCISES) {
    const reps = CLIP_SECONDS / exercise.seconds;
    assert.ok(Math.abs(reps - Math.round(reps)) < 1e-9, exercise.id);
  }
});

test("every pose through every move is made of real numbers, above the floor", () => {
  for (const exercise of EXERCISES) {
    const move = { keys: moves.KEYS[exercise.id], seconds: exercise.seconds };
    for (let t = 0; t < CLIP_SECONDS; t += 0.05) {
      const pose = moves.sample(move, t);
      const numbers = [pose.P, ...pose.h.map((hand) => hand.p)].flatMap((v) => [v.x, v.y, v.z]);
      assert.ok(numbers.concat(pose.f.flat()).every(Number.isFinite), `${exercise.id} at ${t}`);
      assert.ok(pose.P.y > 0.05, `${exercise.id} hips at ${t}`);
      for (const hand of pose.h) assert.ok(hand.p.y > 0, `${exercise.id} hand at ${t}`);
      for (const foot of pose.f) assert.ok(foot[1] > 0, `${exercise.id} foot at ${t}`);
    }
  }
});

test("captions follow the repetition", () => {
  const squat = exerciseById("jump-squat");
  assert.equal(captionAt(squat, 0), "Sit back, chest up");
  assert.equal(captionAt(squat, 0.5), "Explode up");
  assert.equal(captionAt(squat, 0.99), "Land soft, straight into the next one");
  assert.equal(exerciseById("nothing"), null);
});
