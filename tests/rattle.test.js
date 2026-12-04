import test from "node:test";
import assert from "node:assert/strict";
import { STAGES, stageOf, strengthFor, createRattle } from "../src/rattle.js";

const LEN = 100000;
// Throws a punch every 5 s up to t, then reads the level, so the idle rule stays out of the way.
const lastBusy = new WeakMap();
const busy = (r, t) => {
  for (let p = (lastBusy.get(r) ?? 1000) + 5000; p < t; p += 5000) {
    r.onPunch(p);
    lastBusy.set(r, p);
  }
  r.onPunch(t);
  lastBusy.set(r, t);
};
const lv = (r, t) => (busy(r, t), r.level(t));
const make = (o = {}) => createRattle({ start: 0, end: 100, lengthMs: LEN, startedAt: 1000, ...o });

test("stages by level", () => {
  assert.deepEqual(STAGES.map((s) => s.name), ["Calm", "Focused", "Hungry", "Last stretch"]);
  assert.equal(stageOf(0), "Calm");
  assert.equal(stageOf(24), "Calm");
  assert.equal(stageOf(25), "Focused");
  assert.equal(stageOf(55), "Hungry");
  assert.equal(stageOf(80), "Last stretch");
  assert.equal(stageOf(100), "Last stretch");
});

test("climbs to the end level at the bell", () => {
  const r = make({ ...strengthFor({ ring: "earth" }) });
  assert.equal(lv(r, 1000), 0);
  assert.equal(lv(r, 1000 + LEN / 2), 50);
  assert.equal(lv(r, 1000 + LEN), 100);
  assert.equal(lv(r, 1000 + LEN * 2), 100);
});

test("ring strengths", () => {
  assert.deepEqual(strengthFor({ ring: "water" }), { start: 10, end: 100 });
  assert.deepEqual(strengthFor({ ring: "fire" }), { start: 20, end: 100 });
  assert.deepEqual(strengthFor({ ring: "wind" }), { start: 30, end: 100 });
});

test("easy tops out at 40", () => {
  const s = strengthFor({ difficulty: "easy", arena: { silentWindup: false } });
  assert.deepEqual(s, { start: 0, end: 40 });
  const r = make(s);
  assert.equal(lv(r, 1000 + LEN), 40);
  assert.equal(strengthFor({ difficulty: "medium" }).end, 75);
});

test("master starts focused", () => {
  const s = strengthFor({ difficulty: "master", arena: { silentWindup: false } });
  assert.equal(stageOf(make(s).level(1000)), "Focused");
});

test("night dojo adds 25 to the start", () => {
  const s = strengthFor({ difficulty: "hard", arena: { silentWindup: true } });
  assert.deepEqual(s, { start: 25, end: 100 });
  assert.equal(strengthFor({ difficulty: "easy", arena: { silentWindup: true } }).start, 25);
  assert.deepEqual(strengthFor({ difficulty: "easy", arena: { silentWindup: true } }), { start: 25, end: 40 });
  // capped at the end level
  assert.equal(strengthFor({ difficulty: "master", arena: { silentWindup: true } }).start, 55);
});

test("path fights use only the ring table, no arena bonus", () => {
  assert.deepEqual(strengthFor({ ring: "earth", arena: { silentWindup: true } }), { start: 0, end: 100 });
});

test("void ring starts hungry", () => {
  const s = strengthFor({ ring: "void" });
  assert.deepEqual(s, { start: 55, end: 100 });
  assert.equal(stageOf(make(s).level(1000)), "Hungry");
});

test("trial final round climbs 60% faster", () => {
  const r = make({ boost: 1.6 });
  assert.ok(Math.abs(lv(r, 1000 + LEN * 0.3125) - 50) < 1e-9);
  assert.ok(Math.abs(lv(r, 1000 + LEN * 0.625) - 100) < 1e-9);
  assert.equal(lv(r, 1000 + LEN * 0.9), 100);
});

test("pushes are boosted, pulls are not", () => {
  const r = make({ start: 50, end: 50, boost: 1.6 });
  const t = 2000;
  r.onHit(t);
  assert.ok(Math.abs(r.level(t) - (50 + 12 * 1.6)) < 1e-9);
  const r2 = make({ start: 50, end: 50, boost: 1.6 });
  r2.onLanded(t);
  assert.equal(r2.level(t), 40);
  r2.onAvoided(t);
  assert.equal(r2.level(t), 33);
  const r3 = make({ start: 0, end: 0, boost: 1.6 });
  r3.onGuardDown(t);
  assert.ok(Math.abs(r3.level(t) - 8 * 1.6) < 1e-9);
});

test("pushes above the clock line", () => {
  const r = make();
  const end = 1000 + LEN;
  busy(r, end);
  r.onHit(end);
  assert.equal(r.level(end), 100);
  const mid = make();
  const t = 1000 + LEN / 2;
  busy(mid, t);
  mid.onHit(t);
  assert.equal(mid.level(t), 62);
  mid.onGuardDown(t);
  assert.equal(mid.level(t), 70);
});

test("pulls below it", () => {
  const r = make();
  const t = 1000 + LEN / 2;
  busy(r, t);
  r.onLanded(t);
  assert.equal(r.level(t), 40);
  r.onAvoided(t);
  assert.equal(r.level(t), 33);
  const end = make();
  busy(end, 1000 + LEN);
  end.onLanded(1000 + LEN);
  assert.equal(end.level(1000 + LEN), 90);
  const floor = make();
  floor.onLanded(1000);
  assert.equal(floor.level(1000), 0);
});

test("idle push once per 8 s", () => {
  const near = (a, b) => Math.abs(a - b) < 0.05;
  const r = make({ start: 0, end: 0 });
  assert.equal(r.level(1000 + 7999), 0);
  assert.ok(near(r.level(1000 + 8000), 6));
  assert.ok(near(r.level(1000 + 8001), 6));
  // second push at 16 s on top of the faded first one (6 * 0.5^(8/3) + 6), then fading for 1 s
  const second = (6 * 0.5 ** (8 / 3) + 6) * 0.5 ** (1 / 3);
  assert.ok(near(r.level(1000 + 17000), second));
  // repeated frames do not stack: only the fade applies
  assert.ok(near(r.level(1000 + 17016), second));
});

test("onPunch resets the idle timer", () => {
  const r = make({ start: 0, end: 0 });
  r.onPunch(1000 + 7000);
  assert.equal(r.level(1000 + 14000), 0);
  assert.equal(r.level(1000 + 15000), 6);
});

test("flinch lasts 250 ms after a pull", () => {
  const r = make();
  assert.equal(r.flinching(2000), false);
  r.onLanded(2000);
  assert.equal(r.flinching(2000), true);
  assert.equal(r.flinching(2249), true);
  assert.equal(r.flinching(2250), false);
  r.onAvoided(5000);
  assert.equal(r.flinching(5100), true);
  const h = make();
  h.onHit(2000);
  assert.equal(h.flinching(2100), false);
});

test("peak remembers the highest level reached", () => {
  const r = make({ start: 50, end: 50 });
  assert.equal(r.peak(), 50);
  r.onHit(2000);
  r.onLanded(2000);
  r.onLanded(2000);
  assert.equal(r.level(2000), 42);
  assert.equal(r.peak(), 62);
});

test("no idle push when idle is off", () => {
  const r = make({ start: 0, end: 0, idle: false });
  assert.equal(r.level(1000 + 8000), 0);
  assert.equal(r.level(1000 + 60000), 0);
});

test("idle push is boosted", () => {
  const r = createRattle({ start: 0, end: 0, boost: 1.6, lengthMs: 60000, startedAt: 1000 });
  assert.ok(Math.abs(r.level(9000) - 9.6) < 1e-9);
});

test("a pull at the top shows", () => {
  const r = make({ ...strengthFor({ ring: "earth" }) });
  const mid = 1000 + LEN / 2;
  busy(r, mid);
  r.onHit(mid);
  const end = 1000 + LEN;
  busy(r, end);
  r.onHit(end);
  r.onLanded(end);
  assert.equal(r.level(end), 90);
});

test("reactions fade", () => {
  const r = make();
  const mid = 1000 + LEN / 2;
  busy(r, mid);
  r.onHit(mid);
  const line = (t) => (t - 1000) / LEN * 100;
  const t3 = mid + 3000;
  assert.ok(Math.abs(lv(r, t3) - line(t3) - 6) < 0.01);
  const t30 = mid + 30000;
  assert.ok(Math.abs(lv(r, t30) - line(t30)) < 0.1);
});

test("pulls stop 30 below the clock", () => {
  const r = make({ start: 50, end: 50 });
  for (let i = 0; i < 6; i++) r.onLanded(2000);
  assert.equal(r.level(2000), 20);
  r.onAvoided(2000);
  assert.equal(r.level(2000), 20);
  const m = make();
  const mid = 1000 + LEN / 2;
  busy(m, mid);
  for (let i = 0; i < 6; i++) m.onLanded(mid);
  assert.equal(m.level(mid), 20);
});

test("a busy boxer still gets hungry", () => {
  const len = 180000;
  const r = createRattle({ ...strengthFor({ ring: "earth" }), lengthMs: len, startedAt: 1000 });
  const ev = [];
  for (let t = 4000; t <= len; t += 4000) ev.push([t, "busy"]);
  for (let t = 6000; t <= len; t += 6000) ev.push([t, "avoid"]);
  ev.sort((a, b) => a[0] - b[0]);
  for (const [t, k] of ev) {
    if (k === "busy") { r.onPunch(1000 + t); r.onLanded(1000 + t); }
    else r.onAvoided(1000 + t);
  }
  assert.ok(r.level(1000 + len) >= 55);
});

test("two blocks in a row push", () => {
  const r = make({ start: 50, end: 50 });
  r.onBlocked(2000);
  assert.equal(r.level(2000), 50);
  r.onBlocked(2000);
  assert.equal(r.level(2000), 60);
  r.onBlocked(2000);
  assert.equal(r.level(2000), 60);
});

test("a landed punch resets the block count", () => {
  const r = make({ start: 50, end: 50 });
  r.onBlocked(2000);
  r.onLanded(2000);
  r.onBlocked(2000);
  assert.equal(r.level(2000), 40);
});

test("two blocks are boosted in the final round", () => {
  const r = make({ start: 50, end: 50, boost: 1.6 });
  r.onBlocked(2000);
  r.onBlocked(2000);
  assert.ok(Math.abs(r.level(2000) - 66) < 1e-9);
});
