import test from "node:test";
import assert from "node:assert/strict";
import { createMetrics, evaluateTrial } from "../src/metrics.js";
import { CIRCLES } from "../src/path-content.js";

const trialTargets = (ring) => CIRCLES[0].find((r) => r.ring === ring).trial.targets;

const landed = (counter = false) => ({ type: "landed", counter });
const blocked = () => ({ type: "blocked" });
const strike = (result) => ({ type: "strike", result });

test("counts events", () => {
  const m = createMetrics();
  m.event(landed(false));
  m.event(landed(false));
  m.event(landed(true));
  m.event(blocked());
  m.event(blocked());
  m.event(strike("hit"));
  m.event(strike("slipped"));
  m.event(strike("blocked"));
  m.event(strike("ducked"));
  const t = m.totals();
  assert.equal(t.landed, 3);
  assert.equal(t.counters, 1);
  assert.equal(t.blocked, 2);
  assert.equal(t.avoided, 3);
  assert.equal(t.taken, 1);
  assert.equal(t.accuracy, 60);
  assert.equal(t.defence, 75);
});

test("nothing happened", () => {
  const t = createMetrics().totals();
  assert.equal(t.accuracy, 0);
  assert.equal(t.defence, 100);
  assert.equal(t.guardDrops, null);
  for (const value of Object.values(t)) {
    assert.ok(!Number.isNaN(value), "no NaN in totals");
  }
});

test("ignores unrelated event types", () => {
  const m = createMetrics();
  m.event({ type: "round-start" });
  m.event({ type: "guard-up" });
  assert.equal(m.totals().landed, 0);
  assert.equal(m.totals().avoided, 0);
});

test("totals across rounds", () => {
  const m = createMetrics();
  m.event(landed());
  m.guard({ counts: { "guard down": 2 } });
  m.event(landed());
  m.guard({ counts: { "guard down": 1 } });
  const t = m.totals();
  assert.equal(t.landed, 2);
  assert.equal(t.guardDrops, 3);
});

test("guard with undefined summary changes nothing", () => {
  const m = createMetrics();
  m.guard(undefined);
  assert.equal(m.totals().guardDrops, null);
});

test("every target must pass", () => {
  const r = evaluateTrial(trialTargets("fire"), { counters: 7, accuracy: 54, taken: 7, guardDrops: null });
  assert.equal(r.passed, false);
  assert.deepEqual(r.lines.map((l) => l.ok), [true, true, false]);
  assert.deepEqual(r.lines.map((l) => l.actual), [7, 54, 7]);
  assert.deepEqual(r.lines.map((l) => l.label), ["Counters", "Accuracy", "Hits taken"]);
  assert.ok(r.lines.every((l) => l.skipped === false));
});

test("exactly on the bar passes", () => {
  const targets = [
    { metric: "counters", op: ">=", value: 6, label: "Counters" },
    { metric: "taken", op: "<=", value: 5, label: "Taken" },
  ];
  const r = evaluateTrial(targets, { counters: 6, taken: 5, guardDrops: null });
  assert.equal(r.passed, true);
  assert.deepEqual(r.lines.map((l) => l.ok), [true, true]);
});

test("guard drops without calibration are skipped", () => {
  const r = evaluateTrial(trialTargets("earth"), { landed: 12, accuracy: 50, guardDrops: null });
  assert.equal(r.passed, true);
  const guardLine = r.lines[2];
  assert.equal(guardLine.skipped, true);
  assert.equal(guardLine.ok, true);
  assert.equal(guardLine.metric, "guardDrops");
  assert.equal(guardLine.label, "Guard drops");
});

test("a target naming a metric missing from totals fails", () => {
  const targets = [{ metric: "nonsense", op: ">=", value: 1, label: "Nonsense" }];
  const r = evaluateTrial(targets, { landed: 5, guardDrops: null });
  assert.equal(r.passed, false);
  assert.equal(r.lines[0].ok, false);
  assert.equal(r.lines[0].skipped, false);
});
