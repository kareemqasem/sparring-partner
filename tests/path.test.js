import test from "node:test";
import assert from "node:assert/strict";
import {
  PATH_KEY, newProgress, loadProgress, reloadProgress, saveProgress, localDate, today, recordResult, trainingDays, unlockedOpponents,
} from "../src/path.js";

import { contentFor } from "../src/path-content.js";

function fakeStorage() {
  const data = {};
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
}
const e = (date, kind, outcome, circle = 1, ring = "earth") => ({ date, circle, ring, kind, outcome });

test("fresh start", () => {
  assert.deepEqual(today(newProgress(), "2026-12-01"), { kind: "lesson", circle: 1, ring: "earth" });
});

test("lesson then trial", () => {
  const p2 = recordResult(newProgress(), e("2026-12-01", "lesson", "completed"));
  const t = today(p2, "2026-12-01");
  assert.equal(t.kind, "done");
  assert.deepEqual(t.next, { kind: "trial", circle: 1, ring: "earth" });
  assert.equal(t.circle, 1);
  assert.equal(t.ring, "earth");
  assert.deepEqual(today(p2, "2026-12-02"), { kind: "trial", circle: 1, ring: "earth" });
});

test("pass moves on", () => {
  let p = recordResult(newProgress(), e("2026-12-01", "lesson", "completed"));
  p = recordResult(p, e("2026-12-02", "trial", "passed"));
  assert.equal(p.trialFails, 0);
  assert.deepEqual(today(p, "2026-12-03"), { kind: "lesson", circle: 1, ring: "water" });
});

test("after Void comes the next circle", () => {
  const p = { ...newProgress(), ring: "void", step: "trial" };
  const p2 = recordResult(p, e("2026-12-01", "trial", "passed", 1, "void"));
  assert.deepEqual(today(p2, "2026-12-02"), { kind: "lesson", circle: 2, ring: "earth" });
});

test("fail once, retry", () => {
  const p = { ...newProgress(), step: "trial" };
  const p2 = recordResult(p, e("2026-12-01", "trial", "failed"));
  assert.equal(p2.trialFails, 1);
  assert.deepEqual(today(p2, "2026-12-02"), { kind: "trial", circle: 1, ring: "earth" });
});

test("fail twice, back to the lesson", () => {
  let p = { ...newProgress(), step: "trial" };
  p = recordResult(p, e("2026-12-01", "trial", "failed"));
  p = recordResult(p, e("2026-12-02", "trial", "failed"));
  assert.deepEqual(today(p, "2026-12-03"), { kind: "lesson", circle: 1, ring: "earth" });
  p = recordResult(p, e("2026-12-03", "lesson", "completed"));
  assert.equal(p.trialFails, 0);
  assert.deepEqual(today(p, "2026-12-04"), { kind: "trial", circle: 1, ring: "earth" });
});

test("abandoned and no-result change nothing", () => {
  for (const outcome of ["abandoned", "no-result"]) {
    const p = { ...newProgress(), step: "trial", trialFails: 1 };
    const p2 = recordResult(p, e("2026-12-01", "trial", outcome));
    assert.equal(p2.circle, p.circle);
    assert.equal(p2.ring, p.ring);
    assert.equal(p2.step, p.step);
    assert.equal(p2.trialFails, 1);
    assert.equal(p2.history.length, 1);
    assert.notEqual(today(p2, "2026-12-01").kind, "done");
  }
});

test("the day turns over at local midnight", () => {
  const p = recordResult(newProgress(), e("2026-12-01", "lesson", "completed"));
  assert.equal(today(p, "2026-12-01").kind, "done");
  assert.notEqual(today(p, "2026-12-02").kind, "done");
  assert.equal(localDate(new Date(2026, 11, 1, 23, 59)), "2026-12-01");
  assert.equal(localDate(new Date(2026, 0, 5, 0, 0)), "2026-01-05");
});

test("training days", () => {
  let p = newProgress();
  p = recordResult(p, e("2026-12-01", "lesson", "completed"));
  p = recordResult(p, e("2026-12-01", "trial", "failed"));
  p = recordResult(p, e("2026-12-02", "trial", "failed"));
  p = recordResult(p, e("2026-12-03", "lesson", "abandoned"));
  assert.equal(trainingDays(p, 1), 2);
  assert.equal(trainingDays(p, 2), 0);
});

test("storage", () => {
  const s = fakeStorage();
  const p = recordResult(newProgress(), e("2026-12-01", "lesson", "completed"));
  assert.equal(saveProgress(s, p), true);
  assert.ok(PATH_KEY in s.data);
  assert.deepEqual(loadProgress(s), p);
  assert.deepEqual(loadProgress({ getItem: () => null }), newProgress());
  assert.deepEqual(loadProgress({ getItem: () => "{bad" }), newProgress());
  assert.deepEqual(loadProgress({ getItem: () => JSON.stringify({ version: 0 }) }), newProgress());
  assert.deepEqual(loadProgress({ getItem: () => { throw new Error("x"); } }), newProgress());
  assert.deepEqual(loadProgress(null), newProgress());
  assert.equal(saveProgress({ setItem: () => { throw new Error("x"); } }, p), false);
  assert.equal(saveProgress(null, p), false);
  const bad = { ...newProgress(), ring: "lava" };
  assert.deepEqual(loadProgress({ getItem: () => JSON.stringify(bad) }), newProgress());
});

test("never mutates", () => {
  const p = recordResult(newProgress(), e("2026-12-01", "lesson", "completed"));
  const copy = structuredClone(p);
  recordResult(p, e("2026-12-02", "trial", "failed"));
  assert.deepEqual(p, copy);
});

test("corrupt history entries load as a fresh start and never throw", () => {
  for (const history of [[null], [5], ["x"], [{ date: 3 }], [{}]]) {
    const bad = { ...newProgress(), history };
    const p = loadProgress({ getItem: () => JSON.stringify(bad) });
    assert.deepEqual(p, newProgress());
    assert.doesNotThrow(() => today(p, "2026-12-01"));
  }
});

test("an entry that does not match the current step is only recorded", () => {
  const p = newProgress();
  for (const outcome of ["passed", "failed"]) {
    const p2 = recordResult(p, e("2026-12-01", "trial", outcome));
    assert.equal(p2.history.length, 1);
    assert.equal(p2.circle, p.circle);
    assert.equal(p2.ring, p.ring);
    assert.equal(p2.step, "lesson");
    assert.equal(p2.trialFails, 0);
  }
});

test("nothing beaten unlocks nothing", () => {
  assert.deepEqual(unlockedOpponents(newProgress()), []);
});

test("opponents unlock in the order they were beaten", () => {
  let p = newProgress();
  p = recordResult(p, e("2026-12-01", "trial", "passed", 1, "earth"));
  p = recordResult(p, e("2026-12-02", "trial", "passed", 1, "water"));
  p = recordResult(p, e("2026-12-03", "trial", "failed", 1, "fire"));
  assert.deepEqual(unlockedOpponents(p), ["sentinel", "tide"]);
  p = recordResult(p, e("2026-12-04", "trial", "passed", 1, "earth"));
  assert.deepEqual(unlockedOpponents(p), ["sentinel", "tide"]);
  p = recordResult(p, e("2026-12-05", "trial", "passed", 2, "earth"));
  const id = contentFor(2, "earth").trial.opponent.id;
  assert.deepEqual(unlockedOpponents(p), ["sentinel", "tide", id]);
});

test("reloading keeps the progress in memory when storage can't give a newer one", () => {
  const done = recordResult(newProgress(), e("2026-12-01", "lesson", "completed"));
  const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  // Blocked storage, no storage, nothing saved yet, or a corrupt value: keep what this page has.
  assert.equal(reloadProgress(blocked, done), done);
  assert.equal(reloadProgress(null, done), done);
  assert.equal(reloadProgress(fakeStorage(), done), done);
  const corrupt = fakeStorage();
  corrupt.setItem(PATH_KEY, "{not json");
  assert.equal(reloadProgress(corrupt, done), done);
  // Another tab saved newer progress: take it.
  const s = fakeStorage();
  const newer = recordResult(done, e("2026-12-02", "trial", "passed"));
  saveProgress(s, newer);
  assert.deepEqual(reloadProgress(s, done), newer);
});

test("saved progress past the highest circle is not accepted", async () => {
  const { isValidProgress, MAX_CIRCLE } = await import("../src/path.js");
  assert.equal(MAX_CIRCLE, 1000);
  assert.equal(isValidProgress({ ...newProgress(), circle: 1000 }), true);
  assert.equal(isValidProgress({ ...newProgress(), circle: 1001 }), false);
  assert.equal(isValidProgress({ ...newProgress(), circle: 1e300 }), false);
});
