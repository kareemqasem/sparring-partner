import test from "node:test";
import assert from "node:assert/strict";
import {
  SPARRING_KEY,
  DEFAULT_CHOICES,
  loadChoices,
  saveChoices,
} from "../src/sparring-setup.js";

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
  };
}

test("defaults", () => {
  assert.equal(SPARRING_KEY, "codeOfWar.sparring");
  assert.deepEqual(loadChoices(memoryStorage()), DEFAULT_CHOICES);
  assert.deepEqual(DEFAULT_CHOICES, {
    opponent: "ronin",
    arena: "earth",
    difficulty: "hard",
    minutes: 3,
    mode: "spar",
  });
});

test("round trip", () => {
  const storage = memoryStorage();
  const choices = { opponent: "ronin", arena: "void", difficulty: "master", minutes: 2, mode: "defense" };
  assert.equal(saveChoices(storage, choices), true);
  assert.deepEqual(loadChoices(storage), choices);
});

test("bad fields fall back one by one", () => {
  const storage = memoryStorage({
    [SPARRING_KEY]: JSON.stringify({
      arena: "moon",
      difficulty: "insane",
      minutes: 7,
      mode: "spar",
      opponent: "sentinel",
    }),
  });
  assert.deepEqual(loadChoices(storage), {
    opponent: "ronin",
    arena: "earth",
    difficulty: "hard",
    minutes: 3,
    mode: "spar",
  });
});

test("good fields survive next to bad ones", () => {
  const storage = memoryStorage({
    [SPARRING_KEY]: JSON.stringify({ arena: "fire", difficulty: "insane", minutes: 1 }),
  });
  assert.deepEqual(loadChoices(storage), { ...DEFAULT_CHOICES, arena: "fire", minutes: 1 });
});

test("broken storage", () => {
  assert.deepEqual(loadChoices(memoryStorage({ [SPARRING_KEY]: "{bad" })), DEFAULT_CHOICES);
  assert.deepEqual(loadChoices(memoryStorage({ [SPARRING_KEY]: "null" })), DEFAULT_CHOICES);
  const throwing = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };
  assert.deepEqual(loadChoices(throwing), DEFAULT_CHOICES);
  assert.deepEqual(loadChoices(null), DEFAULT_CHOICES);
  assert.equal(saveChoices(throwing, DEFAULT_CHOICES), false);
  assert.equal(saveChoices(null, DEFAULT_CHOICES), false);
});

test("saved opponent must be unlocked", () => {
  const storage = memoryStorage({ [SPARRING_KEY]: JSON.stringify({ opponent: "sentinel" }) });
  assert.equal(loadChoices(storage, []).opponent, "ronin");
  assert.equal(loadChoices(storage).opponent, "ronin");
  assert.equal(loadChoices(storage, ["sentinel"]).opponent, "sentinel");
});
