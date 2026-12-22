import { test } from "node:test";
import assert from "node:assert/strict";
import {
  planWorkout, planSeconds, clockText, createWorkout, loadTrainChoices, saveTrainChoices, TRAIN_KEY,
} from "../src/workout.js";

const plan = (rounds = 1, dumbbells = false) => planWorkout({ rounds, dumbbells });

// Ticks every 100 ms and collects what happened.
function run(workout, from, to) {
  const events = [];
  for (let t = from + 100; t <= to; t += 100) events.push(...workout.tick(t).map((event) => ({ ...event, t })));
  return events;
}

test("workout lengths match the plan", () => {
  const lengths = (dumbbells) => [1, 2, 3].map((rounds) => clockText(planSeconds(plan(rounds, dumbbells))));
  assert.deepEqual(lengths(false), ["6:30", "13:30", "20:30"]);
  assert.deepEqual(lengths(true), ["7:30", "15:30", "23:30"]);
});

test("work and rest take turns, and the last move has no rest", () => {
  const { steps } = plan(2, true);
  assert.equal(steps[0].kind, "ready");
  steps.slice(1).forEach((step, i) => assert.equal(step.kind, i % 2 ? "rest" : "work"));
  assert.equal(steps.at(-1).kind, "work");
  assert.equal(steps.at(-1).move, "elephant-walk");
  assert.equal(steps.at(-1).round, 2);
});

test("a rest shows the move that comes next", () => {
  const { steps } = plan(1);
  steps.forEach((step, i) => step.kind === "rest" && assert.equal(step.move, steps[i + 1].move));
});

test("Spartan rotation only comes with dumbbells, just before the stretch", () => {
  const moves = (dumbbells) => plan(1, dumbbells).steps.filter((step) => step.kind === "work").map((step) => step.move);
  assert.equal(moves(false).includes("spartan-rotation"), false);
  assert.deepEqual(moves(true).slice(-2), ["spartan-rotation", "elephant-walk"]);
});

test("the timer counts 3, 2, 1 and moves on by itself", () => {
  const workout = createWorkout(plan(), 0);
  const events = run(workout, 0, 10_000);
  assert.deepEqual(events.map((event) => event.type), ["count", "count", "count", "step"]);
  assert.deepEqual(events.slice(0, 3).map((event) => event.left), [3, 2, 1]);
  assert.deepEqual(events.slice(0, 3).map((event) => event.t), [7000, 8000, 9000]);
  assert.equal(workout.state().step.kind, "work");
  assert.equal(workout.state().left, 30);
});

test("a whole workout ends once, on time", () => {
  const workout = createWorkout(plan(), 0);
  const events = run(workout, 0, 410_000);
  const done = events.filter((event) => event.type === "done");
  assert.equal(done.length, 1);
  assert.equal(done[0].t, 400_000); // 10 s to get ready + 6:30
  assert.equal(clockText(workout.state().trained), "6:30");
  assert.equal(workout.state().done, true);
});

test("pausing stops the clock and resuming carries on from there", () => {
  const workout = createWorkout(plan(), 0);
  run(workout, 0, 5000);
  workout.pause();
  assert.deepEqual(run(workout, 5000, 60_000), []);
  assert.equal(workout.state().left, 5);
  workout.resume(60_000);
  run(workout, 60_000, 61_000);
  assert.equal(workout.state().left, 4);
});

test("a long gap pauses the workout and costs no time", () => {
  const workout = createWorkout(plan(), 0);
  run(workout, 0, 4000);
  assert.deepEqual(workout.tick(300_000), [{ type: "paused" }]);
  assert.equal(workout.state().paused, true);
  assert.equal(workout.state().left, 6);
});

test("skip goes to the next step, even while paused, and ends after the last", () => {
  const workout = createWorkout(plan(), 0);
  assert.deepEqual(workout.skip(0), [{ type: "step", kind: "work" }]);
  workout.pause();
  assert.deepEqual(workout.skip(0), [{ type: "step", kind: "rest" }]);
  assert.equal(workout.state().paused, true);
  let events = [];
  while (!workout.state().done) events = workout.skip(0);
  assert.deepEqual(events, [{ type: "done" }]);
  assert.deepEqual(workout.skip(0), []);
});

test("a late tick carries its leftover into the next step", () => {
  const workout = createWorkout(plan(), 0);
  run(workout, 0, 9900);
  workout.tick(10_400);
  assert.equal(workout.state().step.kind, "work");
  assert.equal(workout.state().spent, 0.4);
});

test("choices are remembered, and damaged ones are ignored", () => {
  const data = {};
  const storage = { getItem: (key) => data[key] ?? null, setItem: (key, value) => { data[key] = value; } };
  assert.deepEqual(loadTrainChoices(storage), { rounds: 1, dumbbells: false });
  saveTrainChoices(storage, { rounds: 3, dumbbells: true });
  assert.deepEqual(loadTrainChoices(storage), { rounds: 3, dumbbells: true });
  for (const bad of ["{", "null", '{"rounds":99,"dumbbells":"yes"}', "7"]) {
    data[TRAIN_KEY] = bad;
    assert.deepEqual(loadTrainChoices(storage), { rounds: 1, dumbbells: false });
  }
  const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.deepEqual(loadTrainChoices(broken), { rounds: 1, dumbbells: false });
  saveTrainChoices(broken, { rounds: 2, dumbbells: false });
});
