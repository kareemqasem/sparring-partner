import test from "node:test";
import assert from "node:assert/strict";
import { pickVoice, isMaleVoice, maySpeak, SPOKEN, VOICE_KEY, loadVoiceName, saveVoiceName } from "../src/voice.js";

const v = (name, lang = "en-US") => ({ name, lang });
const VOICES = [
  v("Google US English"),
  v("Google UK English Female", "en-GB"),
  v("Google UK English Male", "en-GB"),
  v("Google Deutsch", "de-DE"),
  v("Microsoft David - English (United States)"),
];

test("recognises common male voices by name", () => {
  for (const name of ["Google UK English Male", "Microsoft David - English (United States)", "Microsoft Mark", "Daniel", "Alex", "Fred"]) {
    assert.equal(isMaleVoice(v(name)), true, name);
  }
  for (const name of ["Google UK English Female", "Samantha", "Microsoft Zira", "Karen"]) {
    assert.equal(isMaleVoice(v(name)), false, name);
  }
});

test("a male word inside another word doesn't count", () => {
  // "Female" contains "male"; "Alexa" or "Freddie" shouldn't match "Alex" or "Fred" by accident.
  assert.equal(isMaleVoice(v("Some Female Voice")), false);
  assert.equal(isMaleVoice(v("Alexandra")), false);
});

test("the saved voice wins when the browser still has it", () => {
  assert.equal(pickVoice(VOICES, "Google UK English Female").name, "Google UK English Female");
});

test("otherwise the first English male voice", () => {
  assert.equal(pickVoice(VOICES, null).name, "Google UK English Male");
  assert.equal(pickVoice(VOICES, "A voice from another laptop").name, "Google UK English Male");
});

test("a male voice in another language only if there's no English one", () => {
  const voices = [v("Google US English"), v("Daniel", "fr-FR")];
  assert.equal(pickVoice(voices, null).name, "Daniel");
});

test("no male voice and nothing saved: the browser's default", () => {
  assert.equal(pickVoice([v("Samantha"), v("Karen", "en-AU")], null), null);
  assert.equal(pickVoice([], null), null);
});

test("remembers the chosen voice", () => {
  const map = new Map();
  const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, x) => map.set(k, String(x)), removeItem: (k) => map.delete(k) };
  assert.equal(VOICE_KEY, "codeOfWar.voice");
  assert.equal(loadVoiceName(storage), null);
  assert.equal(saveVoiceName(storage, "Daniel"), true);
  assert.equal(loadVoiceName(storage), "Daniel");
  assert.equal(saveVoiceName(storage, null), true); // back to automatic
  assert.equal(loadVoiceName(storage), null);
});

test("blocked storage never throws", () => {
  const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } };
  assert.equal(loadVoiceName(broken), null);
  assert.equal(saveVoiceName(broken, "Daniel"), false);
  assert.equal(loadVoiceName(null), null);
  assert.equal(saveVoiceName(null, "Daniel"), false);
});

test("only the two coaching lines are spoken", () => {
  assert.deepEqual(SPOKEN, ["Hands up", "Hands up.", "Step back into view"]);
  for (const ok of ["Hands up", "Hands up.", "Step back into view"]) assert.equal(maySpeak(ok), true, ok);
  for (const no of ["Go", "jab", "Passed.", "Hands up. Welcome to the Code of War."]) assert.equal(maySpeak(no), false, no);
});
