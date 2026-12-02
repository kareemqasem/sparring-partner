import { test } from "node:test";
import assert from "node:assert/strict";
import { CIRCLES, RINGS, QUOTES, SESSION_MINUTES, contentFor, scaleTarget, scaleOpponent } from "../src/path-content.js";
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

const merged = (o) => ({ ...LEVELS[o.level], ...o.overrides });
const allOpponents = (r) => [r.opponent, r.trial.opponent, r.lesson.round.opponent, ...r.lesson.drills.map((d) => d.opponent)];

test("three written circles", () => {
  assert.equal(CIRCLES.length, 3);
  for (const c of CIRCLES) assert.deepEqual(c.map((r) => r.ring), RINGS);
});

test("every circle brings new opponents", () => {
  const all = CIRCLES.flatMap((c) => c.map((r) => r.opponent));
  assert.equal(all.length, 15);
  assert.equal(new Set(all.map((o) => o.id)).size, 15);
  assert.equal(new Set(all.map((o) => o.name)).size, 15);
  assert.ok(!all.some((o) => o.id === "ronin"));
  assert.equal(CIRCLES[1][1].opponent.name, "The Undertow");
  assert.equal(CIRCLES[1][2].opponent.name, "The Trap");
  for (const c of CIRCLES) for (const r of c) {
    assert.equal(r.arena, r.ring);
    for (const o of allOpponents(r)) {
      assert.ok(o.level in LEVELS);
      for (const k of Object.keys(o.overrides)) assert.ok(k in LEVELS.easy, k);
    }
    assert.equal(r.trial.opponent, r.opponent);
    assert.equal(r.lesson.round.opponent, r.opponent);
  }
});

test("each ring gets trickier", () => {
  const chances = ["counterChance", "comboChance", "bodyAttackChance"];
  for (let ri = 0; ri < RINGS.length; ri++) {
    for (const c of [1, 2]) {
      const before = merged(CIRCLES[c - 1][ri].opponent), after = merged(CIRCLES[c][ri].opponent);
      assert.ok(after.windupMs <= before.windupMs, RINGS[ri]);
      assert.ok(chances.some((k) => after[k] > before[k]) || after.windupMs < before.windupMs, RINGS[ri]);
      assert.equal(CIRCLES[c][ri].opponent.level, CIRCLES[0][ri].opponent.level);
      assert.equal(CIRCLES[c][ri].opponent.mode, CIRCLES[0][ri].opponent.mode);
    }
  }
});

test("each circle raises the bar", () => {
  for (const ring of RINGS) {
    const base = contentFor(1, ring).trial;
    for (const [circle, steps] of [[2, 1], [3, 2]]) {
      const t = contentFor(circle, ring).trial;
      assert.deepEqual(t.targets, base.targets.map((x) => scaleTarget(x, steps)));
      assert.equal(t.rounds, base.rounds);
      assert.equal(t.roundMinutes, base.roundMinutes);
      assert.deepEqual(t.moves, base.moves);
    }
  }
});

test("lessons are new in every circle and do not repeat a quote inside one", () => {
  for (const c of CIRCLES) {
    assert.equal(new Set(c.map((r) => r.lesson.quote.text)).size, 5);
    for (const r of c) assert.equal(r.lesson.drills.length, 2);
  }
  for (let ri = 0; ri < 5; ri++) {
    const titles = CIRCLES.map((c) => c[ri].lesson.title);
    assert.equal(new Set(titles).size, 3);
  }
});

test("scaleTarget", () => {
  assert.deepEqual(scaleTarget({ metric: "landed", op: ">=", value: 12, label: "x" }, 1), { metric: "landed", op: ">=", value: 14, label: "x" });
  assert.equal(scaleTarget({ metric: "landed", op: ">=", value: 10 }, 1).value, 11);
  assert.equal(scaleTarget({ metric: "taken", op: "<=", value: 4 }, 1).value, 3);
  assert.equal(scaleTarget({ metric: "taken", op: "<=", value: 1 }, 3).value, 1);
  assert.equal(scaleTarget({ metric: "accuracy", op: ">=", value: 90 }, 2).value, 95);
  assert.equal(scaleTarget({ metric: "defence", op: ">=", value: 70 }, 0).value, 70);
});

test("an at-most target never goes below 1", () => {
  assert.equal(scaleTarget({ metric: "taken", op: "<=", value: 4 }, 15).value, 1);
  assert.equal(scaleTarget({ metric: "guardDrops", op: "<=", value: 3 }, 40).value, 1);
});

test("every opponent says what it adds in sparring", () => {
  const rings = [...CIRCLES.flat(), ...[4, 5].flatMap((c) => RINGS.map((r) => contentFor(c, r)))];
  for (const r of rings) {
    for (const o of allOpponents(r)) {
      assert.equal(typeof o.sparLine, "string", o.id);
      assert.ok(o.sparLine.trim().length > 0, o.id);
      if (Object.keys(o.overrides).length === 0) assert.equal(o.sparLine, "Fights at the difficulty you pick.", o.id);
    }
  }
  assert.match(contentFor(4, "earth").trial.opponent.sparLine, /Stepped up 1 more/);
});

test("scaleOpponent", () => {
  const hardOpp = { id: "x", name: "X", description: "d", level: "hard", overrides: { windupMs: 210 }, mode: "spar" };
  const s = scaleOpponent(hardOpp, 2);
  assert.equal(s.level, "hard");
  assert.equal(s.overrides.windupMs, 200);
  assert.equal(s.overrides.guardMinMs, Math.round(LEVELS.hard.guardMinMs * 0.92 ** 2));
  assert.equal(s.overrides.shiftMaxMs, Math.round(LEVELS.hard.shiftMaxMs * 0.92 ** 2));
  assert.equal(s.overrides.counterChance, 0.6);
  assert.equal(s.overrides.bodyAttackChance, 0.5);
  assert.equal(scaleOpponent(hardOpp, 20).overrides.comboChance, 0.9);
  assert.equal(hardOpp.overrides.windupMs, 210);
  assert.deepEqual(Object.keys(hardOpp.overrides), ["windupMs"]);
});

test("the path never ends", () => {
  const c3 = CIRCLES[2][2];
  const f4 = contentFor(4, "fire");
  assert.deepEqual(f4.trial.opponent, scaleOpponent(c3.trial.opponent, 1));
  assert.deepEqual(f4.lesson.round.opponent, scaleOpponent(c3.lesson.round.opponent, 1));
  assert.deepEqual(f4.lesson.drills.map((d) => d.opponent), c3.lesson.drills.map((d) => scaleOpponent(d.opponent, 1)));
  assert.deepEqual(f4.trial.targets, CIRCLES[0][2].trial.targets.map((t) => scaleTarget(t, 3)));
  assert.equal(f4.lesson.title, c3.lesson.title);
  const snapshot = JSON.stringify(CIRCLES);
  const v = contentFor(12, "void");
  for (const o of allOpponents(v)) assert.ok(merged(o).windupMs >= 200);
  assert.equal(JSON.stringify(CIRCLES), snapshot);
  assert.notEqual(v.trial, CIRCLES[2][4].trial);
});

test("contentFor rejects bad input", () => {
  assert.throws(() => contentFor(0, "earth"));
  assert.throws(() => contentFor(1, "moon"));
  assert.throws(() => contentFor(1.5, "earth"));
});
