import test from "node:test";
import assert from "node:assert/strict";
import { BACKUP_KEYS, makeBackup, readBackup, restoreBackup } from "../src/backup.js";
import { PROFILE_KEY } from "../src/profile.js";
import { PATH_KEY, newProgress } from "../src/path.js";
import { QUIZ_KEY } from "../src/quiz.js";
import { SPARRING_KEY } from "../src/sparring-setup.js";
import { VOICE_KEY } from "../src/voice.js";

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

const PROFILE = JSON.stringify({
  version: 1,
  calibratedAt: "2026-12-01T10:00:00.000Z",
  stance: "orthodox",
  tuning: { jab: 0.9 },
  guard: null,
  scores: { jab: { hit: 6, total: 6 } },
});
const PATH = JSON.stringify({
  ...newProgress(),
  step: "trial",
  history: [{ date: "2026-12-13", circle: 1, ring: "earth", kind: "lesson", outcome: "completed" }],
});
const FULL = {
  [PROFILE_KEY]: PROFILE,
  [PATH_KEY]: PATH,
  [QUIZ_KEY]: "2026-12-14",
  [SPARRING_KEY]: JSON.stringify({ opponent: "brawler", arena: "dojo", level: "medium", minutes: 3, mode: "spar" }),
  [VOICE_KEY]: "Daniel",
};
const NOON = new Date("2026-12-14T12:00:00Z");

// Builds a code by hand, for codes the app would never make itself.
function encode(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return "COW1-" + btoa(bin);
}

test("BACKUP_KEYS are the five saved keys", () => {
  assert.deepEqual([...BACKUP_KEYS].sort(), [PROFILE_KEY, PATH_KEY, QUIZ_KEY, SPARRING_KEY, VOICE_KEY].sort());
});

test("a code is one line starting with COW1-", () => {
  const code = makeBackup(fakeStorage(FULL), NOON);
  assert.match(code, /^COW1-[A-Za-z0-9+/=]+$/);
});

test("round trip: make, read, restore into an empty storage gives identical values", () => {
  const code = makeBackup(fakeStorage(FULL), NOON);
  const parsed = readBackup(code);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.savedAt, NOON.toISOString());
  assert.deepEqual(parsed.has, { calibration: true, path: true, quiz: true, sparring: true, voice: true });
  const target = fakeStorage();
  assert.equal(restoreBackup(target, parsed), true);
  assert.deepEqual(Object.fromEntries(target.map), FULL);
});

test("only keys that exist go into the code", () => {
  const parsed = readBackup(makeBackup(fakeStorage({ [PATH_KEY]: PATH }), NOON));
  assert.equal(parsed.ok, true);
  assert.deepEqual(Object.keys(parsed.data), [PATH_KEY]);
  assert.equal(parsed.has.calibration, false);
  assert.equal(parsed.has.path, true);
});

test("summary says the date, calibration and where you are on the Path", () => {
  const parsed = readBackup(makeBackup(fakeStorage(FULL), NOON));
  assert.equal(parsed.summary, "Saved 14 Dec 2026 · calibration · Path: Circle I, Earth trial next");
  const noCal = readBackup(makeBackup(fakeStorage({ [PATH_KEY]: JSON.stringify({ ...newProgress(), circle: 2, ring: "water" }) }), NOON));
  assert.equal(noCal.summary, "Saved 14 Dec 2026 · no calibration · Path: Circle II, Water lesson next");
});

test("whitespace and line breaks in a pasted code are ignored", () => {
  const code = makeBackup(fakeStorage(FULL), NOON);
  const messy = "  \n" + code.slice(0, 20) + "\n " + code.slice(20, 50) + "\t\r\n" + code.slice(50) + "\n\n";
  const parsed = readBackup(messy);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.data, readBackup(code).data);
});

test("an empty paste asks for a code", () => {
  const r = readBackup("   ");
  assert.equal(r.ok, false);
  assert.match(r.error, /paste/i);
});

test("a wrong prefix is rejected with a message", () => {
  const code = makeBackup(fakeStorage(FULL), NOON);
  const r = readBackup("XYZ9-" + code.slice(5));
  assert.equal(r.ok, false);
  assert.match(r.error, /COW1-/);
});

test("garbage is rejected with a message", () => {
  for (const junk of ["COW1-!!!not base64!!!", "COW1-aGVsbG8gd29ybGQ=", "hello", "COW1-", encode([1, 2, 3])]) {
    const r = readBackup(junk);
    assert.equal(r.ok, false, junk);
    assert.equal(typeof r.error, "string");
    assert.ok(r.error.length > 10);
  }
});

test("a cut-off code is rejected", () => {
  const code = makeBackup(fakeStorage(FULL), NOON);
  const r = readBackup(code.slice(0, Math.floor(code.length / 2)));
  assert.equal(r.ok, false);
});

test("an unknown format version is rejected", () => {
  const r = readBackup(encode({ v: 2, savedAt: NOON.toISOString(), data: { [PATH_KEY]: PATH } }));
  assert.equal(r.ok, false);
  assert.match(r.error, /newer/i);
});

test("a corrupted Path entry is rejected with a message", () => {
  const bad = JSON.stringify({ ...newProgress(), ring: "lava" });
  const only = readBackup(encode({ v: 1, savedAt: NOON.toISOString(), data: { [PATH_KEY]: bad } }));
  assert.equal(only.ok, false);
  assert.match(only.error, /Path/);

  const notJson = readBackup(encode({ v: 1, savedAt: NOON.toISOString(), data: { [PATH_KEY]: "{oops" } }));
  assert.equal(notJson.ok, false);

  // Alongside a good calibration: the bad entry is dropped and named.
  const mixed = readBackup(encode({ v: 1, savedAt: NOON.toISOString(), data: { [PROFILE_KEY]: PROFILE, [PATH_KEY]: bad } }));
  assert.equal(mixed.ok, true);
  assert.equal(mixed.has.path, false);
  assert.deepEqual(Object.keys(mixed.data), [PROFILE_KEY]);
  assert.equal(mixed.warnings.length, 1);
  assert.match(mixed.warnings[0], /Path/);
});

test("a calibration from another format version is dropped", () => {
  const old = JSON.stringify({ version: 0, scores: {} });
  const r = readBackup(encode({ v: 1, savedAt: NOON.toISOString(), data: { [PROFILE_KEY]: old, [PATH_KEY]: PATH } }));
  assert.equal(r.ok, true);
  assert.equal(r.has.calibration, false);
  assert.match(r.warnings[0], /calibration/i);
});

test("unknown keys are ignored", () => {
  const r = readBackup(encode({ v: 1, savedAt: NOON.toISOString(), data: { [PATH_KEY]: PATH, "evil.key": "x", other: 5 } }));
  assert.equal(r.ok, true);
  assert.deepEqual(Object.keys(r.data), [PATH_KEY]);
  const target = fakeStorage();
  restoreBackup(target, r);
  assert.deepEqual([...target.map.keys()], [PATH_KEY]);
});

test("calibration is left out when unticked", () => {
  const parsed = readBackup(makeBackup(fakeStorage(FULL), NOON));
  const mine = JSON.stringify({ version: 1, stance: "southpaw", scores: {} });
  const target = fakeStorage({ [PROFILE_KEY]: mine });
  assert.equal(restoreBackup(target, parsed, { calibration: false }), true);
  assert.equal(target.getItem(PROFILE_KEY), mine);
  assert.equal(target.getItem(PATH_KEY), PATH);
});

test("unicode survives the round trip", () => {
  const unicode = { ...FULL, [VOICE_KEY]: "Amélie – 日本語 🥊" };
  const code = makeBackup(fakeStorage(unicode), NOON);
  assert.match(code, /^COW1-[A-Za-z0-9+/=]+$/);
  const target = fakeStorage();
  restoreBackup(target, readBackup(code));
  assert.equal(target.getItem(VOICE_KEY), unicode[VOICE_KEY]);
});

test("a blocked or throwing storage never throws", () => {
  const throwing = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  const empty = makeBackup(throwing, NOON);
  assert.match(empty, /^COW1-/);
  assert.equal(makeBackup(null, NOON).startsWith("COW1-"), true);
  const parsed = readBackup(makeBackup(fakeStorage(FULL), NOON));
  assert.equal(restoreBackup(throwing, parsed), false);
  assert.equal(restoreBackup(null, parsed), false);
});

test("a code with nothing in it is not restorable", () => {
  const r = readBackup(makeBackup(fakeStorage(), NOON));
  assert.equal(r.ok, false);
  assert.match(r.error, /nothing/i);
});

test("a big Path history still makes a code", () => {
  const history = Array.from({ length: 1000 }, (_, i) => ({ date: "2026-12-01", circle: 1, ring: "earth", kind: "lesson", outcome: "completed", n: i }));
  const big = JSON.stringify({ ...newProgress(), history });
  const parsed = readBackup(makeBackup(fakeStorage({ [PATH_KEY]: big }), NOON));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.data[PATH_KEY], big);
});

test("a failed write rolls the restore back", () => {
  const parsed = readBackup(makeBackup(fakeStorage(FULL), NOON));
  const before = { [PROFILE_KEY]: "old profile", [QUIZ_KEY]: "2026-12-07" };
  const target = fakeStorage(before);
  let writes = 0;
  const set = target.setItem;
  target.setItem = (k, v) => {
    writes += 1;
    if (writes === 2) throw new Error("full");
    set(k, v);
  };
  assert.equal(restoreBackup(target, parsed), false);
  assert.deepEqual(Object.fromEntries(target.map), before);
});

test("a calibration with the wrong shape is dropped", () => {
  const good = JSON.parse(PROFILE);
  const bad = [
    { ...good, tuning: "x" },
    { ...good, tuning: null },
    { ...good, scores: [1, 2] },
    { ...good, guard: 5 },
    { ...good, guard: {} },
    { ...good, guard: { leftDrop: { valueOf: null, toString: null }, rightDrop: 0.3, chin: 0.9, depth: 0 } },
    { ...good, stance: 7 },
    { version: 1 },
  ];
  for (const profile of bad) {
    const r = readBackup(encode({ v: 1, savedAt: NOON.toISOString(), data: { [PROFILE_KEY]: JSON.stringify(profile), [PATH_KEY]: PATH } }));
    assert.equal(r.ok, true);
    assert.equal(r.has.calibration, false, JSON.stringify(profile));
    assert.match(r.warnings[0], /calibration/);
  }
  const { stance, guard, ...bare } = good;
  const r = readBackup(encode({ v: 1, savedAt: NOON.toISOString(), data: { [PROFILE_KEY]: JSON.stringify(bare) } }));
  assert.equal(r.has.calibration, true);
});

test("a very long paste is refused with a message", () => {
  const r = readBackup("COW1-" + "A".repeat(200001));
  assert.equal(r.ok, false);
  assert.match(r.error, /too long/i);
});

test("a code with a huge circle is left out quickly instead of hanging the page", () => {
  for (const circle of [1001, 1e7, 1e300]) {
    const path = JSON.stringify({ ...newProgress(), circle });
    const code = makeBackup(fakeStorage({ [PATH_KEY]: path, [QUIZ_KEY]: "2026-12-14" }), new Date(2026, 11, 18, 12));
    const start = Date.now();
    const parsed = readBackup(code);
    assert.ok(Date.now() - start < 1000);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.has.path, false);
    assert.match(parsed.warnings.join(" "), /damaged/);
  }
});

test("the highest allowed circle still reads, with its circle in the summary", () => {
  const code = makeBackup(fakeStorage({ [PATH_KEY]: JSON.stringify({ ...newProgress(), circle: 1000 }) }), new Date(2026, 11, 18, 12));
  const parsed = readBackup(code);
  assert.equal(parsed.ok, true);
  assert.match(parsed.summary, /Circle M,/);
});
