// The five arenas. Each one changes the opponent's settings on top of the
// difficulty level. Only the fight rules live here; drawing comes later.

import { LEVELS } from "./opponent.js?v=24";

export const ARENAS = [
  {
    id: "earth",
    name: "Bangkok ring",
    ring: "earth",
    rules: [
      "The honest fight: normal warnings, normal pace.",
      "Your baseline: see how you box with nothing in the way.",
    ],
    silentWindup: false,
  },
  {
    id: "water",
    name: "Riverside pier",
    ring: "water",
    rules: [
      "Rain hides its wind-ups: less warning before punches.",
      "More body shots: keep your elbows in.",
    ],
    silentWindup: false,
  },
  {
    id: "fire",
    name: "Underground gym",
    ring: "fire",
    rules: [
      "Firelight flickers: openings show and close faster.",
      "Miss and it counters hard.",
    ],
    silentWindup: false,
  },
  {
    id: "wind",
    name: "Mountain temple",
    ring: "wind",
    rules: [
      "Gusts of pressure: shorter pauses between attacks.",
      "Two-punch combinations.",
    ],
    silentWindup: false,
  },
  {
    id: "void",
    name: "Night dojo",
    ring: "void",
    rules: [
      "No warning beep before it punches.",
      "The shortest warnings: read its shoulders, not its tells.",
    ],
    silentWindup: true,
  },
];

const WINDUPS = ["windupMs", "counterWindupMs", "comboWindupMs"];

// A duration scaled by a factor, rounded, and never shorter than 200ms.
function duration(ms, factor) {
  return Math.max(200, Math.round(ms * factor));
}

// A chance raised by an amount, rounded to two decimals, and capped at 0.9.
function chance(value, add) {
  return Math.min(0.9, Math.round((value + add) * 100) / 100);
}

function scaleDurations(level, keys, factor) {
  const out = {};
  for (const key of keys) out[key] = duration(level[key], factor);
  return out;
}

const EFFECTS = {
  earth: () => ({}),

  water: (l) => ({
    ...scaleDurations(l, WINDUPS, 0.8),
    bodyAttackChance: chance(l.bodyAttackChance, 0.25),
  }),

  fire: (l) => ({
    ...scaleDurations(l, ["shiftMinMs", "shiftMaxMs"], 0.7),
    counterChance: chance(l.counterChance, 0.25),
  }),

  wind: (l) => ({
    ...scaleDurations(l, ["guardMinMs", "guardMaxMs"], 0.7),
    comboChance: chance(l.comboChance, 0.3),
  }),

  void: (l) => scaleDurations(l, WINDUPS, 0.7),
};

export function arenaById(id) {
  return ARENAS.find((arena) => arena.id === id);
}

// The settings to pass to opponent.setLevel(level, ...) for this arena.
export function fightOverrides(level, arenaId, levels = LEVELS) {
  const effect = EFFECTS[arenaId];
  if (!effect) throw new Error(`Unknown arena: ${arenaId}`);
  return effect(levels[level]);
}
