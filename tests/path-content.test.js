import { test } from "node:test";
import assert from "node:assert/strict";
import { CIRCLES, RINGS, QUOTES, SESSION_MINUTES } from "../src/path-content.js";
import { LEVELS } from "../src/opponent.js";
import { ARENAS } from "../src/arenas.js";
import { CALIBRATION_DRILL } from "../src/calibration.js";

const C1 = CIRCLES[0];
const byRing = (r) => C1.find((x) => x.ring === r);
const targets = (r) => Object.fromEntries(byRing(r).trial.targets.map((t) => [t.metric, `${t.op}${t.value}`]));

test("five rings in order", () => {
  assert.deepEqual(C1.map((r) => r.ring), RINGS);
  assert.equal(SESSION_MINUTES, 15);
  for (const r of C1) assert.ok(ARENAS.some((a) => a.id === r.arena && a.id === r.ring));
});

test("opponents match the design", () => {
  assert.deepEqual(C1.map((r) => r.opponent.name), ["The Sentinel", "The Tide", "The Mirror", "The Bull", "The Shade"]);
  assert.deepEqual(C1.map((r) => r.opponent.id), ["sentinel", "tide", "mirror", "bull", "shade"]);
  assert.deepEqual(C1.map((r) => r.opponent.level), ["easy", "easy", "medium", "hard", "hard"]);
  assert.equal(byRing("water").opponent.mode, "defense");
  const bull = byRing("wind").opponent.overrides, shade = byRing("void").opponent.overrides;
  assert.ok(bull.guardMaxMs < LEVELS.hard.guardMaxMs);
  assert.ok(bull.comboChance > LEVELS.hard.comboChance);
  assert.ok(shade.windupMs < LEVELS.hard.windupMs);
  assert.ok(shade.windupMs >= 200);
});

test("every level and override is real", () => {
  for (const r of C1) {
    const opps = [r.opponent, r.trial.opponent, r.lesson.round.opponent, ...r.lesson.drills.map((d) => d.opponent)];
    for (const o of opps) {
      assert.ok(o.level in LEVELS, o.id);
      assert.ok(["spar", "defense"].includes(o.mode));
      for (const k of Object.keys(o.overrides)) assert.ok(k in LEVELS.easy, `${o.id}.${k}`);
    }
  }
});

test("trial targets match the design table", () => {
  const rows = {
    earth: [2, 2, { landed: ">=12", accuracy: ">=50", guardDrops: "<=3" }],
    water: [2, 2, { defence: ">=70", taken: "<=4" }],
    fire: [2, 3, { counters: ">=6", accuracy: ">=45", taken: "<=5" }],
    wind: [2, 3, { landed: ">=10", defence: ">=60" }],
    void: [2, 2, { defence: ">=50", landed: ">=8" }],
  };
  for (const [ring, [rounds, mins, t]] of Object.entries(rows)) {
    assert.equal(byRing(ring).trial.rounds, rounds);
    assert.equal(byRing(ring).trial.roundMinutes, mins);
    assert.deepEqual(targets(ring), t);
    for (const x of byRing(ring).trial.targets) assert.ok(x.label);
  }
  assert.equal(byRing("water").trial.opponent.mode, "defense");
});

test("trial moves are calibration cue names", () => {
  const cues = CALIBRATION_DRILL.blocks.map((b) => b.move);
  for (const r of C1) for (const m of r.trial.moves) assert.ok(cues.includes(m), m);
  for (const ring of ["water", "void"]) {
    for (const m of ["slip left", "slip right", "block"]) assert.ok(byRing(ring).trial.moves.includes(m));
  }
});

test("lessons are complete", () => {
  for (const r of C1) {
    const l = r.lesson;
    assert.ok(l.title && l.teaching);
    assert.equal(l.drills.length, 2);
    for (const d of l.drills) assert.ok(d.title && d.instruction);
    assert.equal(l.round.minutes, 3);
    assert.equal(l.quote.source, "Sun Tzu");
    assert.equal(r.passQuote.source, "Sun Tzu");
  }
  const fire = byRing("fire");
  assert.equal(fire.lesson.quote.text, "Opportunities multiply as they are seized.");
  assert.equal(fire.passQuote.text, "He will win who knows when to fight and when not to fight.");
});

test("every quote is one of the approved Giles lines", () => {
  assert.equal(QUOTES.length, 21);
  for (const circle of CIRCLES) for (const r of circle) {
    assert.ok(QUOTES.includes(r.lesson.quote.text), r.lesson.quote.text);
    assert.ok(QUOTES.includes(r.passQuote.text), r.passQuote.text);
  }
});
