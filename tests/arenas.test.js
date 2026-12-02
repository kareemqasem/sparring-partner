import test from "node:test";
import assert from "node:assert/strict";
import { ARENAS, arenaById, fightOverrides, drawArena } from "../src/arenas.js";
import { LEVELS } from "../src/opponent.js";

test("five arenas in ring order", () => {
  assert.deepEqual(
    ARENAS.map((a) => a.id),
    ["earth", "water", "fire", "wind", "void"],
  );
  assert.deepEqual(
    ARENAS.map((a) => a.name),
    ["Bangkok ring", "Riverside pier", "Underground gym", "Mountain temple", "Night dojo"],
  );
  assert.deepEqual(
    ARENAS.map((a) => a.ring),
    ["EARTH", "WATER", "FIRE", "WIND", "VOID"],
  );
  for (const arena of ARENAS) {
    assert.equal(arena.rules.length, 2, `${arena.id} has two rule lines`);
  }
  assert.deepEqual(
    ARENAS.filter((a) => a.silentWindup).map((a) => a.id),
    ["void"],
  );
});

test("arena rule text matches the mockup", () => {
  assert.deepEqual(arenaById("earth").rules, [
    "The honest fight: normal warnings, normal pace.",
    "Your baseline: see how you box with nothing in the way.",
  ]);
  assert.deepEqual(arenaById("water").rules, [
    "Rain hides its wind-ups: less warning before punches.",
    "More body shots: keep your elbows in.",
  ]);
  assert.deepEqual(arenaById("fire").rules, [
    "Firelight flickers: openings show and close faster.",
    "Miss and it counters hard.",
  ]);
  assert.deepEqual(arenaById("wind").rules, [
    "Gusts of pressure: shorter pauses between attacks.",
    "Two-punch combinations.",
  ]);
  assert.deepEqual(arenaById("void").rules, [
    "No warning beep before it punches.",
    "The shortest warnings: read its shoulders, not its tells.",
  ]);
});

test("the Bangkok ring changes nothing", () => {
  assert.deepEqual(fightOverrides("hard", "earth"), {});
});

test("each arena's rules scale the medium level as specified", () => {
  const m = LEVELS.medium;

  const water = fightOverrides("medium", "water");
  assert.equal(water.windupMs, Math.round(m.windupMs * 0.8));
  assert.equal(water.counterWindupMs, Math.round(m.counterWindupMs * 0.8));
  assert.equal(water.comboWindupMs, Math.round(m.comboWindupMs * 0.8));
  assert.equal(water.bodyAttackChance, m.bodyAttackChance + 0.25);

  const fire = fightOverrides("medium", "fire");
  assert.equal(fire.shiftMinMs, Math.round(m.shiftMinMs * 0.7));
  assert.equal(fire.shiftMaxMs, Math.round(m.shiftMaxMs * 0.7));
  assert.equal(fire.counterChance, m.counterChance + 0.25);

  const wind = fightOverrides("medium", "wind");
  assert.equal(wind.guardMinMs, Math.round(m.guardMinMs * 0.7));
  assert.equal(wind.guardMaxMs, Math.round(m.guardMaxMs * 0.7));
  assert.equal(wind.comboChance, m.comboChance + 0.3);

  const voidOverrides = fightOverrides("medium", "void");
  assert.equal(voidOverrides.windupMs, Math.round(m.windupMs * 0.7));
  assert.equal(voidOverrides.counterWindupMs, Math.round(m.counterWindupMs * 0.7));
  assert.equal(voidOverrides.comboWindupMs, Math.round(m.comboWindupMs * 0.7));
});

test("master values stack", () => {
  assert.equal(fightOverrides("master", "fire").counterChance, 0.85);

  const v = fightOverrides("master", "void");
  assert.equal(v.windupMs, 280);
  assert.equal(v.counterWindupMs, 210);
  assert.equal(v.comboWindupMs, 245);
});

test("caps and floors", () => {
  const levels = {
    made: { ...LEVELS.hard, comboChance: 0.8, comboWindupMs: 250 },
  };

  assert.equal(fightOverrides("made", "wind", levels).comboChance, 0.9);
  assert.equal(
    fightOverrides("made", "fire", { made: { ...LEVELS.hard, counterChance: 0.8 } }).counterChance,
    0.9,
  );
  assert.equal(fightOverrides("made", "void", levels).comboWindupMs, 200);
});

test("unknown arena throws", () => {
  assert.throws(() => fightOverrides("hard", "moon"));
});

// A fake canvas context that does nothing but remember every colour set.
function fakeContext(colours, scales = []) {
  const noop = () => {};
  const gradient = () => ({ addColorStop: (_o, c) => colours.push(c) });
  return new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === "createLinearGradient" || prop === "createRadialGradient") return gradient;
        if (prop === "scale") return (x, y) => scales.push([x, y]);
        return noop;
      },
      set(_t, prop, value) {
        // A gradient is an object: its colour stops were recorded when added.
        if ((prop === "fillStyle" || prop === "strokeStyle") && typeof value === "string") {
          colours.push(value);
        }
        return true;
      },
    },
  );
}

function parseColour(c) {
  if (typeof c !== "string") return null;
  let m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c.trim());
  if (m) return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
  m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*[\d.]+\s*)?\)$/i.exec(c.trim());
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return null;
}

test("every arena draws in greys and dark reds only", () => {
  for (const arena of ARENAS) {
    const colours = [];
    assert.doesNotThrow(() => drawArena(fakeContext(colours), arena.id, 800, 450), arena.id);
    assert.ok(colours.length > 0, `${arena.id} sets colours`);
    for (const c of colours) {
      const rgb = parseColour(c);
      assert.ok(rgb, `${arena.id}: unparseable colour ${c}`);
      const [r, g, b] = rgb;
      const grey = Math.max(r, g, b) - Math.min(r, g, b) <= 24;
      const darkRed = r >= g + 40 && g <= 90 && b <= 90;
      assert.ok(grey || darkRed, `${arena.id}: ${c} is neither grey nor dark red`);
    }
  }
});

test("drawArena rejects an unknown arena", () => {
  assert.throws(() => drawArena(fakeContext([]), "moon", 800, 450));
});

test("arenas draw on 4:3 and tall phone canvases with a uniform scale", () => {
  for (const [w, h] of [[800, 600], [320, 568]]) {
    for (const arena of ARENAS) {
      const scales = [];
      assert.doesNotThrow(() => drawArena(fakeContext([], scales), arena.id, w, h), arena.id);
      assert.ok(scales.length > 0, `${arena.id} scales the design`);
      for (const [x, y] of scales) assert.equal(x, y, `${arena.id} ${w}x${h} scale is uniform`);
    }
  }
});
