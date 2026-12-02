// The boxer's calibration profile, saved on this device. Storage is passed
// in (localStorage in the page, a fake in tests). Every storage call is
// wrapped so a blocked or throwing storage never throws out of here.

export const PROFILE_KEY = "codeOfWar.profile";

const VERSION = 1;

// Returns the saved profile, or null if there is none, it cannot be read,
// or it is from another version of the format.
export function loadProfile(storage) {
  try {
    const raw = storage.getItem(PROFILE_KEY);
    if (raw == null) return null;
    const profile = JSON.parse(raw);
    if (!profile || profile.version !== VERSION) return null;
    return profile;
  } catch {
    return null;
  }
}

// Returns true if the profile was written, false if the write threw.
export function saveProfile(storage, profile) {
  try {
    storage.setItem(PROFILE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

// A move is ready once it has at least `min` hits. Moves with no score yet
// count as weak. Returns the weak moves in the order given.
export function readiness(scores, moves, min = 5) {
  const weak = moves.filter((move) => !scores[move] || scores[move].hit < min);
  return { ok: weak.length === 0, weak };
}
