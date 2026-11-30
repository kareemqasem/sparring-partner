import test from "node:test";
import assert from "node:assert/strict";
import {
  GUARD, REST, LEFT_STRAIGHT, RIGHT_STRAIGHT, LEFT_HOOK, RIGHT_HOOK, BODY_CROSS, BODY_JAB,
  BODY_LEFT_HOOK, BODY_RIGHT_HOOK, SLIP_LEFT, SLIP_RIGHT, HIGH_GUARD, toFrame, run,
} from "./helpers/boxer.js";

test("standing in guard detects nothing", () => {
  assert.deepEqual(run([[REST, 1000, 1000]]), []);
});

test("orthodox: left straight is a jab, right straight is a cross", () => {
  assert.deepEqual(run([[LEFT_STRAIGHT, 150, 200], [RIGHT_STRAIGHT, 150, 200]]), ["jab", "cross"]);
});

test("southpaw: right straight is the jab", () => {
  assert.deepEqual(run([[RIGHT_STRAIGHT, 150, 200]], { stance: "southpaw" }), ["jab"]);
});

test("a slow practice jab still counts", () => {
  assert.deepEqual(run([[LEFT_STRAIGHT, 300, 400]]), ["jab"]);
});

test("left hook", () => {
  assert.deepEqual(run([[LEFT_HOOK, 130, 200]]), ["left hook"]);
});

test("right hook is not called a cross", () => {
  assert.deepEqual(run([[RIGHT_HOOK, 130, 200]]), ["right hook"]);
});

test("jab, cross, hook combination", () => {
  assert.deepEqual(
    run([[LEFT_STRAIGHT, 130, 170], [RIGHT_STRAIGHT, 130, 170], [LEFT_HOOK, 130, 170]]),
    ["jab", "cross", "left hook"],
  );
});

test("a straight to the body is a chest shot, from either hand", () => {
  assert.deepEqual(run([[BODY_CROSS, 150, 200], [REST, 300, 300], [BODY_JAB, 150, 200]]), ["chest shot", "chest shot"]);
});

test("a body hook swung wide on the left goes to the liver, on the right to the side", () => {
  assert.deepEqual(run([[BODY_LEFT_HOOK, 150, 200], [REST, 300, 300], [BODY_RIGHT_HOOK, 150, 200]]), ["liver shot", "side shot"]);
});

test("both arms swinging in one body punch count once", () => {
  assert.deepEqual(run([[{ ...BODY_CROSS, ...BODY_JAB }, 150, 200]]), ["chest shot"]);
});

test("slips to each side", () => {
  assert.deepEqual(
    run([[SLIP_LEFT, 150, 150, 300], [REST, 500, 500], [SLIP_RIGHT, 150, 150, 300]]),
    ["slip left", "slip right"],
  );
});

test("coming back up from a slip is not a second slip", () => {
  assert.deepEqual(run([[SLIP_LEFT, 150, 400, 300]]), ["slip left"]);
});

test("leaning into a punch is not a slip", () => {
  assert.deepEqual(run([[{ ...SLIP_LEFT, ...LEFT_STRAIGHT }, 150, 200]]), ["jab"]);
});

test("high guard held is one block", () => {
  assert.deepEqual(run([[HIGH_GUARD, 400, 400, 500]]), ["block"]);
});
