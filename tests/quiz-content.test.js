import { test } from "node:test";
import assert from "node:assert/strict";
import { QUOTES } from "../src/path-content.js";
import { MOMENTS } from "../src/quiz-content.js";

test("every quote has 1 or 2 fight moments", () => {
  for (let i = 0; i < QUOTES.length; i++) {
    const n = MOMENTS.filter((m) => m.quote === i).length;
    assert.ok(n >= 1 && n <= 2, `quote ${i} has ${n} moments`);
  }
});

test("every moment points at a real quote", () => {
  for (const m of MOMENTS) {
    assert.ok(Number.isInteger(m.quote) && m.quote >= 0 && m.quote < QUOTES.length, `bad index ${m.quote}`);
  }
});

test("moment and why are non-empty strings under 160 characters", () => {
  for (const m of MOMENTS) {
    for (const key of ["moment", "why"]) {
      assert.equal(typeof m[key], "string", `${key} of quote ${m.quote}`);
      assert.ok(m[key].trim().length > 0, `${key} of quote ${m.quote} is empty`);
      assert.ok(m[key].length < 160, `${key} of quote ${m.quote} is ${m[key].length} chars`);
    }
  }
});

test("no moment or why copies a quote's text", () => {
  const norm = (s) => s.toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
  for (const m of MOMENTS) {
    for (const q of QUOTES) {
      for (const key of ["moment", "why"]) {
        assert.ok(!norm(m[key]).includes(norm(q)), `${key} of quote ${m.quote} contains "${q}"`);
      }
    }
  }
});

test("moments are listed in quote-index order", () => {
  for (let i = 1; i < MOMENTS.length; i++) {
    assert.ok(MOMENTS[i].quote >= MOMENTS[i - 1].quote, `out of order at ${i}`);
  }
});
