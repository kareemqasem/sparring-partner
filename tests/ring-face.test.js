import test from "node:test";
import assert from "node:assert/strict";
import { faceShape, drawOpponent } from "../src/ring.js";

const KEYS = ["eyeOpen", "eyeWidth", "glow", "pupils", "brow", "mouthWidth", "mouthCurve", "mouthOpen", "teeth", "cracks", "tilt", "haze"];

test("calm face", () => {
  const f = faceShape(0);
  assert.deepEqual(Object.keys(f).sort(), [...KEYS].sort());
  for (const key of KEYS) assert.equal(typeof f[key], "number", key);
  assert.equal(f.glow, 0);
  assert.equal(f.pupils, 0);
  assert.equal(f.teeth, 0);
  assert.equal(f.cracks, 0);
  assert.equal(f.tilt, 0);
  assert.equal(f.haze, 0);
});

test("last stretch face", () => {
  const f = faceShape(100);
  assert.equal(f.glow, 1);
  assert.ok(f.pupils > 0.9);
  assert.equal(f.teeth, 1);
  assert.ok(f.mouthWidth > faceShape(50).mouthWidth);
  assert.ok(f.tilt > 0);
  assert.ok(f.cracks > 0.9);
  assert.ok(f.haze > 0.9);
});

test("grows smoothly", () => {
  let last = -Infinity;
  for (let level = 0; level <= 100; level += 5) {
    const w = faceShape(level).mouthWidth;
    assert.ok(w >= last, `mouthWidth dropped at ${level}`);
    last = w;
  }
});

test("level is clamped to 0..100", () => {
  assert.deepEqual(faceShape(-20), faceShape(0));
  assert.deepEqual(faceShape(140), faceShape(100));
});

test("the face doesn't depend on his attacks", () => {
  assert.equal(faceShape.length, 1);
  // Extra arguments (such as an attack state) change nothing.
  assert.deepEqual(faceShape(60, { state: "windup" }), faceShape(60));
  assert.deepEqual(faceShape(60, { state: "strike" }), faceShape(60, { state: "guard" }));
});

// A canvas stand-in: every method is a no-op that is recorded; gradients too.
function stubContext() {
  const calls = [];
  const gradient = { addColorStop() {} };
  const ctx = new Proxy(
    {},
    {
      get(target, name) {
        if (name in target) return target[name];
        return (...args) => {
          calls.push(name);
          if (name === "createRadialGradient" || name === "createLinearGradient") return gradient;
        };
      },
      set(target, name, value) {
        target[name] = value;
        return true;
      },
    },
  );
  return { ctx, calls };
}

const VIEW = { state: "guard", progress: 0, open: "head", cover: 0, shift: 1 };

test("draws without a face (calm)", () => {
  const { ctx, calls } = stubContext();
  drawOpponent(ctx, 400, 300, VIEW, 1000);
  assert.ok(calls.includes("ellipse"), "eyes drawn");
  assert.ok(!calls.includes("createRadialGradient"), "no glow or haze when calm");
});

test("draws a last stretch face with flinch, flicker and twitch", () => {
  const { ctx, calls } = stubContext();
  drawOpponent(ctx, 400, 300, { ...VIEW, face: { level: 100, flinch: 1, flicker: true, twitch: 0.05 } }, 1000);
  assert.ok(calls.includes("ellipse"));
  assert.ok(calls.includes("createRadialGradient"));
  drawOpponent(ctx, 400, 300, { ...VIEW, state: "hurt", progress: 0.2, face: { level: 70 } }, 1000);
});
