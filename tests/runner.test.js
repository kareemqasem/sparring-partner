import test from "node:test";
import assert from "node:assert/strict";
import { lessonTimeline, trialTimeline, createRunner, createTrackingGuard } from "../src/runner.js";

const opp = (name) => ({ name });
const lesson = {
  title: "L",
  drills: [
    { title: "Jab", instruction: "x", opponent: opp("A") },
    { title: "Cross", instruction: "y", opponent: opp("B") },
  ],
  round: { opponent: opp("C"), minutes: 3 },
};
const sum = (bs) => bs.reduce((s, b) => s + b.ms, 0);

test("lesson shape", () => {
  const bs = lessonTimeline(lesson);
  assert.deepEqual(bs.map((b) => b.kind), ["warmup", "teaching", "drill", "rest", "drill", "rest", "round"]);
  assert.deepEqual(bs.map((b) => b.ms), [120000, 60000, 180000, 60000, 180000, 60000, 180000]);
  assert.equal(sum(bs), 840000);
  assert.deepEqual(bs.map((b) => b.title), [
    "Warm-up · shadowbox", "Teaching", "Drill 1 · Jab", "Rest", "Drill 2 · Cross", "Rest", "Round · C",
  ]);
  assert.equal(bs[2].opponent.name, "A");
  assert.equal(bs[4].opponent.name, "B");
  assert.equal(bs[6].opponent.name, "C");
  assert.equal(bs[0].opponent, undefined);
});

test("lesson scales", () => {
  assert.equal(sum(lessonTimeline(lesson, 20)), 1120000);
});

test("trial shape", () => {
  const trial = { rounds: 2, roundMinutes: 2, opponent: opp("T") };
  const bs = lessonTimelineTrial(trial);
  assert.deepEqual(bs.map((b) => b.kind), ["warmup", "round", "rest", "round"]);
  assert.deepEqual(bs.map((b) => b.ms), [120000, 120000, 60000, 120000]);
  assert.equal(bs[1].roundIndex, 0);
  assert.equal(bs[3].roundIndex, 1);
  assert.ok(bs[1].scored && bs[3].scored);
  assert.equal(bs[1].title, "Round 1 of 2 · T");
  assert.equal(bs[3].opponent.name, "T");
});
function lessonTimelineTrial(t) { return trialTimeline(t); }

function mk(blocks) {
  const log = [];
  const r = createRunner(blocks, {
    onBlock: (b, i) => log.push(["block", i]),
    onDone: () => log.push(["done"]),
  });
  return { r, log };
}
const three = [{ kind: "warmup", ms: 1000 }, { kind: "drill", ms: 2000 }, { kind: "rest", ms: 1000 }];

test("runner walks the blocks", () => {
  const { r, log } = mk(three);
  assert.equal(r.current(), null);
  r.start(0);
  assert.deepEqual(log, [["block", 0]]);
  r.update(999);
  assert.equal(log.length, 1);
  r.update(1000);
  assert.deepEqual(log.at(-1), ["block", 1]);
  r.update(3000);
  assert.deepEqual(log.at(-1), ["block", 2]);
  r.update(4000);
  assert.equal(log.filter((e) => e[0] === "done").length, 1);
  r.update(5000);
  assert.equal(log.filter((e) => e[0] === "done").length, 1);
  assert.equal(r.current(), null);
});

test("long gap enters every block in order", () => {
  const { r, log } = mk(three);
  r.start(0);
  r.update(10000);
  assert.deepEqual(log, [["block", 0], ["block", 1], ["block", 2], ["done"]]);
});

test("pause freezes time", () => {
  const { r } = mk(three);
  r.start(0);
  r.pause(500);
  assert.equal(r.isPaused(), true);
  r.resume(10500);
  assert.equal(r.isPaused(), false);
  r.update(10999);
  assert.equal(r.current().index, 0);
  assert.equal(r.current().msLeft, 1);
  r.update(11000);
  assert.equal(r.current().index, 1);
  const { r: r2 } = mk(three);
  r2.start(0); r2.pause(500); r2.resume(10500);
  assert.equal(r2.current().msLeft, 500);
  r2.update(10600);
  assert.equal(r2.current().msLeft, 400);
});

test("update while paused does nothing", () => {
  const { r, log } = mk(three);
  r.start(0); r.pause(500); r.update(99999);
  assert.equal(log.length, 1);
});

test("stop is final", () => {
  const { r, log } = mk(three);
  r.start(0);
  r.stop();
  r.update(50000);
  assert.deepEqual(log, [["block", 0]]);
  assert.equal(r.current(), null);
});

test("skip ends the current block", () => {
  const { r, log } = mk(three);
  r.start(0);
  r.skip(300);
  assert.deepEqual(log.at(-1), ["block", 1]);
  assert.equal(r.current().msLeft, 2000);
  r.skip(400);
  r.skip(500);
  assert.deepEqual(log.at(-1), ["done"]);
  assert.equal(r.current(), null);
});

test("tracking guard", () => {
  let g = createTrackingGuard({});
  const out = [];
  for (const t of [0, 1000, 4999, 5000, 6000, 19999, 20000, 25000]) out.push(g.update(false, t));
  assert.deepEqual(out, ["ok", "ok", "ok", "pause", "ok", "ok", "abort", "ok"]);
  g = createTrackingGuard({});
  assert.equal(g.update(false, 0), "ok");
  assert.equal(g.update(false, 5000), "pause");
  assert.equal(g.update(true, 6000), "resume");
  assert.equal(g.update(true, 7000), "ok");
  g = createTrackingGuard({});
  g.update(false, 0);
  assert.equal(g.update(true, 3000), "ok");
  assert.equal(g.update(true, 9000), "ok");
});

test("tracking guard: abort wins; new stretch counts from zero after resume", () => {
  let g = createTrackingGuard({});
  g.update(false, 0);
  assert.equal(g.update(false, 30000), "abort");
  g = createTrackingGuard({});
  g.update(false, 0);
  assert.equal(g.update(false, 5000), "pause");
  assert.equal(g.update(true, 6000), "resume");
  assert.equal(g.update(false, 7000), "ok");
  assert.equal(g.update(false, 11999), "ok");
  assert.equal(g.update(false, 12000), "pause");
});
