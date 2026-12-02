import { test } from "node:test";
import assert from "node:assert/strict";
import { createRonin, ADVICE } from "../src/ronin.js";

const make = (difficulty = "hard", r = 0) =>
  createRonin({ difficulty, random: () => r, startedAt: 0, endsAt: 180000 });

test("hunts the hand that dropped", () => {
  const aim = make().onGuardEvent({ type: "other hand down", hand: "right", time: 1000 });
  assert.deepEqual(aim, { habit: "other hand down", target: "head", hand: "left", punch: "hook", expiresAt: 4000, windupScale: 1 });
});

test("guard down gets a straight", () => {
  const aim = make().onGuardEvent({ type: "guard down", hand: "left", time: 1000 });
  assert.equal(aim.hand, "right");
  assert.equal(aim.punch, "straight");
  assert.equal(aim.target, "head");
});

test("slow hands get countered", () => {
  const aim = make().onGuardEvent({ type: "slow return", hand: "left", time: 1000 });
  assert.equal(aim.counter, true);
  assert.equal(aim.target, "head");
  assert.equal(aim.habit, "slow return");
});

test("ignores other events", () => {
  const r = make();
  assert.equal(r.onGuardEvent({ type: "chin up", time: 1 }), null);
  assert.equal(r.onGuardEvent({ type: "square", time: 1 }), null);
});

test("hunting chance by difficulty", () => {
  const e = { type: "guard down", hand: "left", time: 0 };
  assert.equal(make("easy", 0.4).onGuardEvent(e), null);
  assert.ok(make("medium", 0.4).onGuardEvent(e));
  assert.equal(make("medium", 0.6).onGuardEvent(e), null);
  assert.ok(make("hard", 0.6).onGuardEvent(e));
  assert.equal(make("master", 0.6).onGuardEvent(e).windupScale, 0.75);
});

test("counts hunted and punished", () => {
  const r = make();
  r.onOpponentEvent({ type: "windup", aim: "guard down" });
  r.onOpponentEvent({ type: "strike", aim: "guard down", result: "hit" });
  r.onOpponentEvent({ type: "windup", aim: "guard down" });
  r.onOpponentEvent({ type: "strike", aim: "guard down", result: "slipped" });
  const s = r.summary();
  assert.deepEqual(s.byHabit["guard down"], { hunted: 2, punished: 1 });
  assert.equal(s.top.advice, ADVICE["guard down"]);
});

test("an unused hunt isn't counted", () => {
  const r = make();
  assert.ok(r.onGuardEvent({ type: "guard down", hand: "left", time: 0 }));
  assert.equal(r.summary().top, null);
  assert.deepEqual(r.summary().byHabit, {});
});

test("tiring", () => {
  const r = make();
  for (let i = 0; i < 30; i++) r.onPlayerPunch(i * 2000);
  for (let i = 0; i < 10; i++) r.onPlayerPunch(120000 + i * 3000);
  assert.equal(r.tick(100000), null);
  assert.deepEqual(r.tick(150000), { pressure: 0.7 });
  assert.equal(r.tick(160000), null);
  r.onOpponentEvent({ type: "strike", result: "hit" });
  const s = r.summary();
  assert.deepEqual(s.byHabit.tired, { hunted: 1, punished: 1 });
  assert.equal(s.top.advice, ADVICE.tired);
});

test("not tired when the pace holds", () => {
  const r = make();
  for (let i = 0; i < 30; i++) r.onPlayerPunch(i * 2000);
  for (let i = 0; i < 28; i++) r.onPlayerPunch(120000 + i * 1000);
  assert.equal(r.tick(150000), null);
  assert.equal(r.tick(170000), null);
});

test("nothing hunted", () => {
  assert.equal(make().summary().top, null);
});

test("slow return is an ordinary aim when the level does not counter", () => {
  const r = createRonin({ difficulty: "hard", random: () => 0, startedAt: 0, endsAt: 180000, counters: false });
  assert.deepEqual(r.onGuardEvent({ type: "slow return", hand: "left", time: 1000 }), {
    habit: "slow return", target: "head", punch: "straight", hand: "right", expiresAt: 4000, windupScale: 1,
  });
  assert.equal(r.onGuardEvent({ type: "slow return", time: 1000 }).hand, "left");
});

test("tired counts at most one punished hit", () => {
  const r = make();
  for (let i = 0; i < 30; i++) r.onPlayerPunch(i * 2000);
  for (let i = 0; i < 10; i++) r.onPlayerPunch(120000 + i * 3000);
  assert.deepEqual(r.tick(150000), { pressure: 0.7 });
  for (let i = 0; i < 3; i++) r.onOpponentEvent({ type: "strike", result: "hit" });
  assert.deepEqual(r.summary().byHabit.tired, { hunted: 1, punished: 1 });
});

test("top habit tie-breaks: more punished wins, then first seen", () => {
  const hunt = (r, aim) => r.onOpponentEvent({ type: "windup", aim });
  const hit = (r, aim) => r.onOpponentEvent({ type: "strike", result: "hit", aim });
  let r = make();
  hunt(r, "guard down"); hunt(r, "other hand down");
  hit(r, "other hand down");
  assert.equal(r.summary().top.habit, "other hand down");
  r = make();
  hunt(r, "guard down"); hunt(r, "other hand down");
  hit(r, "guard down"); hit(r, "other hand down");
  assert.equal(r.summary().top.habit, "guard down");
});
