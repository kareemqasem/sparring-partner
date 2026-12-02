import test from "node:test";
import assert from "node:assert/strict";
import { createComposure } from "../src/composure.js";

const S = 1000;
// 60 s round starting at 0: thirds are 0-20 s, 20-40 s, 40-60 s.
const make = () => createComposure({ startedAt: 0, lengthMs: 60 * S });
const punches = (c, from, to, n) => {
  for (let i = 0; i < n; i++) c.punch(from + ((to - from) * (i + 0.5)) / n);
};

test("steady round scores 100", () => {
  const c = make();
  punches(c, 0, 60 * S, 30);
  const r = c.result(60 * S, 80);
  assert.equal(r.score, 100);
  assert.equal(r.line, "You held your composure.");
});

test("punches fade", () => {
  const c = make();
  punches(c, 0, 20 * S, 10); // 30/min
  punches(c, 40 * S, 60 * S, 5); // 15/min
  const r = c.result(60 * S, 80);
  assert.equal(r.score, 50);
  assert.equal(r.line, "Your punches faded once he started grinning.");
});


test("guard drops", () => {
  const c = make();
  punches(c, 0, 60 * S, 30);
  c.guardDown(50 * S); // 0 -> 3 per minute
  const r = c.result(60 * S, 80);
  assert.equal(r.score, 70);
  assert.equal(r.line, "Your guard dropped more once he started grinning.");
});

test("never got to you", () => {
  const c = make();
  punches(c, 0, 60 * S, 30);
  const r = c.result(60 * S, 54);
  assert.deepEqual(r, { score: null, line: "He never got to you this round." });
});

test("starts hungry", () => {
  const c = make();
  punches(c, 0, 20 * S, 10);
  punches(c, 40 * S, 60 * S, 5);
  const r = c.result(60 * S, 100);
  assert.equal(r.score, 50);
});

test("short round has no score", () => {
  const c = make();
  punches(c, 0, 20 * S, 10);
  assert.deepEqual(c.result(20 * S, 100), { score: null, line: "" });
});
