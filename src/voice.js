// Which voice the app speaks with. Browsers don't say whether a voice is male
// or female, so male voices are recognised by the names the common browsers
// and systems give them. The boxer can also pick any voice on their device;
// that choice is remembered.

export const VOICE_KEY = "codeOfWar.voice";

// Whole words in a voice's name that mark it as male (Chrome, Edge/Windows,
// macOS and iOS voices).
const MALE_WORDS = [
  "male", "david", "mark", "guy", "ryan", "george", "james", "thomas", "william",
  "daniel", "alex", "fred", "aaron", "arthur", "oliver", "rishi", "gordon", "lee",
  "tom", "bruce", "ralph", "junior",
];

export function isMaleVoice(voice) {
  const words = (voice?.name ?? "").toLowerCase().split(/[^a-z]+/);
  return words.some((word) => MALE_WORDS.includes(word));
}

const english = (voice) => (voice.lang ?? "").toLowerCase().startsWith("en");

// The saved voice if the browser still has it, otherwise the first male
// voice (English first), otherwise null: the browser's own default.
export function pickVoice(voices, savedName) {
  const list = voices ?? [];
  const saved = savedName ? list.find((voice) => voice.name === savedName) : null;
  if (saved) return saved;
  return list.find((voice) => isMaleVoice(voice) && english(voice)) ?? list.find(isMaleVoice) ?? null;
}

// The saved voice's name, or null for "pick a male voice automatically".
export function loadVoiceName(storage) {
  try {
    const name = storage.getItem(VOICE_KEY);
    return typeof name === "string" && name ? name : null;
  } catch {
    return null;
  }
}

export function saveVoiceName(storage, name) {
  try {
    if (name) storage.setItem(VOICE_KEY, name);
    else storage.removeItem(VOICE_KEY);
    return true;
  } catch {
    return false;
  }
}

// The only lines the app ever says out loud. Everything else is on screen.
export const SPOKEN = ["Hands up", "Hands up.", "Step back into view"];

export function maySpeak(text) {
  return SPOKEN.includes(text);
}
