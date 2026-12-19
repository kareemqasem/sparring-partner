import test from "node:test";
import assert from "node:assert/strict";
import { QUIZ_KEY, weekStart, metQuotes, buildTest, reshuffle, loadPassedWeek, savePassedWeek, isDue } from "../src/quiz.js";
import { MOMENTS, CLOSE_PAIRS } from "../src/quiz-content.js";
import { QUOTES, contentFor } from "../src/path-content.js";
import { newProgress } from "../src/path.js";

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const idx = (q) => QUOTES.indexOf(q.text);
const ringQuotes = (c, r) => [idx(contentFor(c, r).lesson.quote), idx(contentFor(c, r).passQuote)];

test("weekStart", () => {
  assert.equal(weekStart("2026-12-02"), "2026-11-30");
  assert.equal(weekStart("2026-11-30"), "2026-11-30");
  assert.equal(weekStart("2026-12-06"), "2026-11-30");
  assert.equal(weekStart("2026-12-07"), "2026-12-07");
});

test("met quotes on day one", () => {
  assert.deepEqual([...metQuotes(newProgress())].sort((a, b) => a - b), [...new Set(ringQuotes(1, "earth"))].sort((a, b) => a - b));
});

test("met quotes grow with the path", () => {
  const fire = metQuotes({ circle: 1, ring: "fire" });
  for (const r of ["earth", "water", "fire"]) for (const q of ringQuotes(1, r)) assert.ok(fire.includes(q), `${r} ${q}`);
  const c2 = metQuotes({ circle: 2, ring: "earth" });
  for (const r of ["earth", "water", "fire", "wind", "void"]) for (const q of ringQuotes(1, r)) assert.ok(c2.includes(q));
  assert.equal(new Set(c2).size, c2.length);
});

test("three questions, three choices, one right", () => {
  const met = [0, 1, 2, 3, 4, 5];
  const t = buildTest(met, mulberry32(1));
  assert.equal(t.length, 3);
  assert.equal(new Set(t.map((q) => q.quote)).size, 3);
  for (const q of t) {
    assert.ok(met.includes(q.quote));
    assert.equal(q.choices.length, 3);
    assert.equal(new Set(q.choices).size, 3);
    assert.ok(q.choices.includes(q.quote));
  }
});

test("first week, two quotes met", () => {
  for (let s = 0; s < 50; s++) {
    const t = buildTest([3, 9], mulberry32(s));
    assert.equal(t.length, 3);
    for (const q of t) assert.ok([3, 9].includes(q.quote));
    assert.equal(new Set(t.map((q) => q.moment)).size, 3 <= MOMENTS.filter((m) => [3, 9].includes(m.quote)).length ? 3 : new Set(t.map((q) => q.moment)).size);
  }
});

test("reshuffle moves choices", () => {
  for (let s = 0; s < 50; s++) {
    const rnd = mulberry32(s);
    const [q] = buildTest([0, 1, 2, 3], rnd);
    const r = reshuffle(q, rnd);
    assert.equal(r.quote, q.quote);
    assert.equal(r.moment, q.moment);
    assert.equal(r.why, q.why);
    assert.equal(new Set(r.choices).size, 3);
    assert.deepEqual([...r.choices].sort((a, b) => a - b), [...q.choices].sort((a, b) => a - b));
    assert.notEqual(r.choices.indexOf(r.quote), q.choices.indexOf(q.quote));
  }
});

test("nothing to ask", () => {
  assert.equal(buildTest([], mulberry32(1)), null);
});

test("no question offers a close pair", () => {
  const all = QUOTES.map((_, i) => i);
  for (let s = 0; s < 300; s++) {
    const rnd = mulberry32(s);
    for (const q of buildTest(all, rnd)) {
      for (const qq of [q, reshuffle(q, rnd)]) {
        for (const [a, b] of CLOSE_PAIRS) assert.ok(!(qq.choices.includes(a) && qq.choices.includes(b)), `${a},${b}`);
      }
    }
  }
});

test("is due until passed this week", () => {
  const d = "2026-12-02";
  assert.equal(isDue(null, d), true);
  assert.equal(isDue(weekStart(d), d), false);
  assert.equal(isDue("2026-11-23", d), true);
});

test("remembers the passed week", () => {
  const map = new Map();
  const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, x) => map.set(k, String(x)) };
  assert.equal(QUIZ_KEY, "codeOfWar.quiz");
  assert.equal(loadPassedWeek(storage), null);
  assert.equal(savePassedWeek(storage, "2026-11-30"), true);
  assert.equal(loadPassedWeek(storage), "2026-11-30");
});

test("blocked storage never throws", () => {
  const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.equal(loadPassedWeek(broken), null);
  assert.equal(savePassedWeek(broken, "2026-11-30"), false);
  assert.equal(loadPassedWeek(null), null);
  assert.equal(savePassedWeek(null, "2026-11-30"), false);
});

test("quotes met stop growing after the written circles, and a high circle is quick", () => {
  const start = Date.now();
  const far = metQuotes({ circle: 1000, ring: "void" });
  assert.ok(Date.now() - start < 1000);
  assert.deepEqual([...far].sort(), [...metQuotes({ circle: 4, ring: "void" })].sort());
  assert.deepEqual([...metQuotes({ circle: 4, ring: "earth" })].sort(), [...metQuotes({ circle: 3, ring: "void" })].sort());
});
