import { test } from "node:test";
import assert from "node:assert/strict";
import { createGuardWatcher } from "../src/guard.js";
import { measureGuard } from "../src/calibration.js";
import { makeRecording, toFrame, REST } from "./helpers/boxer.js";

const STEP = 1000 / 60;
const guard = measureGuard(makeRecording([]));
// Image y is 1 + world y * 0.8 and the shoulders are 0.18 apart, so one
// body width of wrist or nose movement is 0.18 / 0.8 metres.
const bodyWidths = (n) => (n * 0.18) / 0.8;
const wristDown = (hand, n) => ({ [`${hand}Wrist`]: [hand === "left" ? 0.12 : -0.12, -0.56 + bodyWidths(n), -0.2] });
const noseUp = (n) => ({ nose: [0, -0.75 - bodyWidths(n), -0.05] });

function setup(options = {}) {
  const events = [];
  const watcher = createGuardWatcher({ guard, onEvent: (e) => events.push(e), ...options });
  let time = 0;
  const hold = (pose, ms) => {
    const frames = Math.round(ms / STEP);
    for (let i = 0; i < frames; i++) {
      watcher.update(toFrame(pose, 1), time);
      time += STEP;
    }
  };
  return { watcher, events, hold, now: () => time };
}

test("quiet in guard", () => {
  const { events, hold } = setup();
  hold(REST, 5000);
  assert.deepEqual(events, []);
});

test("guard down", () => {
  const { events, hold } = setup();
  hold(REST, 1000);
  hold(wristDown("right", 0.5), 1000);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, "guard down");
  assert.equal(events[0].hand, "right");
  assert.ok(events[0].time >= 1600);
});

test("brief dip is fine", () => {
  const { events, hold } = setup();
  hold(REST, 1000);
  hold(wristDown("right", 0.5), 300);
  hold(REST, 1000);
  assert.deepEqual(events, []);
});

test("no repeat within 2 s", () => {
  const { events, hold } = setup();
  hold(REST, 1000);
  hold(wristDown("right", 0.5), 3000);
  assert.equal(events.length, 2);
  assert.ok(events[1].time - events[0].time >= 2000);
});

test("punching is not a drop", () => {
  const { watcher, events, hold, now } = setup();
  hold(REST, 1000);
  watcher.punch("jab", now());
  hold(wristDown("left", 0.5), 400);
  hold(REST, 500);
  assert.equal(events.filter((e) => e.type === "guard down").length, 0);
});

test("other hand down", () => {
  const { watcher, events, hold, now } = setup();
  hold(REST, 1000);
  hold(wristDown("right", 0.5), 100);
  watcher.punch("jab", now());
  assert.equal(events.length, 1);
  assert.equal(events[0].type, "other hand down");
  assert.equal(events[0].hand, "right");
});

test("slips and blocks map to no hand", () => {
  const { watcher, events, hold, now } = setup();
  hold(wristDown("right", 0.5), 100);
  watcher.punch("slip left", now());
  watcher.punch("block", now());
  assert.deepEqual(events, []);
});

test("southpaw mirrors the hands", () => {
  const { watcher, events, hold, now } = setup({ stance: "southpaw" });
  hold(wristDown("left", 0.5), 100);
  watcher.punch("jab", now());
  assert.equal(events[0].hand, "left");
});

test("slow return", () => {
  const { watcher, events, hold, now } = setup();
  hold(REST, 1000);
  watcher.punch("cross", now());
  hold(wristDown("right", 0.5), 900);
  assert.equal(events.filter((e) => e.type === "slow return").length, 1);
  assert.equal(events.find((e) => e.type === "slow return").hand, "right");
  assert.equal(events.filter((e) => e.type === "guard down").length, 0);
});

test("quick return is fine", () => {
  const { watcher, events, hold, now } = setup();
  hold(REST, 1000);
  watcher.punch("cross", now());
  hold(wristDown("right", 0.5), 300);
  hold(REST, 1000);
  assert.deepEqual(events, []);
});

test("chin up", () => {
  const { events, hold } = setup();
  hold(REST, 500);
  hold(noseUp(0.2), 1000);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, "chin up");
});

test("square only with depth", () => {
  const low = setup({ guard: { ...guard, depth: 0.05 } });
  low.hold(REST, 5000);
  assert.deepEqual(low.events, []);

  const deep = setup({ guard: { ...guard, depth: 0.4 } });
  deep.hold(REST, 1000);
  assert.deepEqual(deep.events, []);
  deep.hold(REST, 1000);
  assert.deepEqual(deep.events.map((e) => e.type), ["square"]);
});

test("a gap in tracking resets the timers", () => {
  const { watcher, events, hold, now } = setup();
  hold(wristDown("right", 0.5), 400);
  const hidden = toFrame(wristDown("right", 0.5), 1);
  hidden.image.rightWrist.visibility = 0.1;
  watcher.update(hidden, now());
  hold(wristDown("right", 0.5), 400);
  assert.deepEqual(events, []);
});

test("summary counts", () => {
  const { watcher, events, hold, now } = setup();
  hold(REST, 1000);
  hold(wristDown("right", 0.5), 1000);
  hold(REST, 3000);
  watcher.punch("cross", now());
  hold(wristDown("right", 0.5), 900);
  const counts = watcher.summary(0, now()).counts;
  assert.equal(counts["guard down"], 1);
  assert.equal(counts["slow return"], 1);
  assert.equal(events.length, 2);
});

test("summary fatigue", () => {
  const { watcher, hold, now } = setup();
  const lower = { ...wristDown("left", 0.2), ...wristDown("right", 0.2) };
  for (let s = 0; s < 90; s++) {
    // 30 punches in the first 30 s, 15 in the last 30 s.
    if (s < 30 || (s >= 60 && s % 2 === 0)) watcher.punch("jab", Math.round(now()));
    hold(s >= 60 ? lower : REST, 1000);
  }
  const out = watcher.summary(0, Math.round(now()));
  assert.ok(Math.abs(out.punchRate.first - 60) < 0.01);
  assert.ok(Math.abs(out.punchRate.last - 30) < 0.01);
  assert.ok(Math.abs(out.guardHeight.last - out.guardHeight.first - 0.2) < 0.02);
});
