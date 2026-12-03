// The choices made on the free sparring screen, remembered between visits.

import { ARENAS } from "./arenas.js?v=29";

export const SPARRING_KEY = "codeOfWar.sparring";

export const DEFAULT_CHOICES = {
  opponent: "ronin",
  arena: "earth",
  difficulty: "hard",
  minutes: 3,
  mode: "spar",
};

const DIFFICULTIES = ["easy", "medium", "hard", "master"];
const MINUTES = [1, 2, 3];
const MODES = ["spar", "defense"];

const VALID = {
  opponent: (v, unlocked) => v === "ronin" || unlocked.includes(v),
  arena: (v) => ARENAS.some((a) => a.id === v),
  difficulty: (v) => DIFFICULTIES.includes(v),
  minutes: (v) => MINUTES.includes(v),
  mode: (v) => MODES.includes(v),
};

// Each field is checked on its own; a bad one takes its default.
export function loadChoices(storage, unlocked = []) {
  const choices = { ...DEFAULT_CHOICES };
  let saved;
  try {
    saved = JSON.parse(storage.getItem(SPARRING_KEY));
  } catch {
    return choices;
  }
  if (!saved || typeof saved !== "object") return choices;
  for (const key of Object.keys(VALID)) {
    if (VALID[key](saved[key], unlocked)) choices[key] = saved[key];
  }
  return choices;
}

export function saveChoices(storage, choices) {
  try {
    storage.setItem(SPARRING_KEY, JSON.stringify(choices));
    return true;
  } catch {
    return false;
  }
}
