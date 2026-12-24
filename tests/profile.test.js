import test from "node:test";
import assert from "node:assert/strict";
import { PROFILE_KEY, loadProfile, saveProfile, readiness } from "../src/profile.js";

function fakeStorage() {
  const map = new Map();
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
  };
}

const PROFILE = {
  version: 1,
  calibratedAt: "2026-11-30T10:00:00.000Z",
  stance: "southpaw",
  tuning: { jab: 0.8, cross: 1.1 },
  guard: null,
  scores: { jab: { hit: 6, total: 6 }, cross: { hit: 4, total: 6 } },
};

test("PROFILE_KEY is the namespaced storage key", () => {
  assert.equal(PROFILE_KEY, "codeOfWar.profile");
});

test("round trip: saved profile loads back deep-equal", () => {
  const storage = fakeStorage();
  assert.equal(saveProfile(storage, PROFILE), true);
  assert.deepEqual(loadProfile(storage), PROFILE);
});

test("missing: empty storage loads as null", () => {
  assert.equal(loadProfile(fakeStorage()), null);
});

test("corrupt: unparseable JSON loads as null", () => {
  const storage = fakeStorage();
  storage.map.set(PROFILE_KEY, "{not json");
  assert.equal(loadProfile(storage), null);
});

test("old version: a profile with a different version loads as null", () => {
  const storage = fakeStorage();
  storage.map.set(PROFILE_KEY, JSON.stringify({ version: 0 }));
  assert.equal(loadProfile(storage), null);
});

test("stored JSON null loads as null", () => {
  const storage = fakeStorage();
  storage.map.set(PROFILE_KEY, "null");
  assert.equal(loadProfile(storage), null);
});

test("blocked storage: throwing storage never throws out", () => {
  const blocked = {
    getItem: () => { throw new Error("denied"); },
    setItem: () => { throw new Error("denied"); },
  };
  assert.equal(loadProfile(blocked), null);
  assert.equal(saveProfile(blocked, PROFILE), false);
});

test("readiness: weak moves are those short of the hit minimum or never scored", () => {
  assert.deepEqual(
    readiness({ jab: { hit: 6, total: 6 }, cross: { hit: 4, total: 6 } }, ["jab", "cross", "block"]),
    { ok: false, weak: ["cross", "block"] },
  );
});

test("readiness: meeting the minimum is ready", () => {
  assert.deepEqual(readiness({ jab: { hit: 5, total: 6 } }, ["jab"]), { ok: true, weak: [] });
});

test("a missing storage is handled", () => {
  assert.equal(loadProfile(null), null);
  assert.equal(saveProfile(null, PROFILE), false);
});

const GUARD = { leftDrop: 0.4, rightDrop: 0.35, chin: 0.9, depth: 0 };
const BAD_GUARDS = [
  5,
  "x",
  {},
  { ...GUARD, leftDrop: { valueOf: null, toString: null } },
  { ...GUARD, rightDrop: "0.35" },
  { ...GUARD, chin: null },
  { leftDrop: 0.4, rightDrop: 0.35, chin: 0.9 },
];

test("a real guard is kept, and a damaged one is dropped without losing the calibration", () => {
  const storage = fakeStorage();
  saveProfile(storage, { ...PROFILE, guard: GUARD });
  assert.deepEqual(loadProfile(storage).guard, GUARD);
  for (const guard of BAD_GUARDS) {
    saveProfile(storage, { ...PROFILE, guard });
    const loaded = loadProfile(storage);
    assert.equal(loaded.guard, null, JSON.stringify(guard));
    assert.deepEqual(loaded.tuning, PROFILE.tuning);
  }
});

test("damaged scores count as weak instead of throwing", () => {
  const scores = JSON.parse('{"jab":{"hit":{"valueOf":null,"toString":null}},"cross":{"hit":"9"},"left hook":{"hit":6}}');
  assert.deepEqual(readiness(scores, ["jab", "cross", "left hook"]).weak, ["jab", "cross"]);
});
