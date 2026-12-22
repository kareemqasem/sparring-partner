// The Path: saved progress and "what's today". Pure logic; storage is passed
// in (localStorage in the page, a fake in tests) and every storage call is
// guarded so a blocked or throwing storage never throws out of here.

import { RINGS, contentFor } from "./path-content.js?v=35";

export const PATH_KEY = "codeOfWar.path";

const VERSION = 1;
const COUNTED = ["completed", "passed", "failed"];

export function newProgress() {
  return { version: VERSION, circle: 1, ring: RINGS[0], step: "lesson", trialFails: 0, history: [] };
}

function isCount(n) {
  return Number.isInteger(n) && n >= 0;
}

// The highest circle saved progress may hold: far past anything a boxer can
// reach, low enough that nothing that counts through circles can hang.
export const MAX_CIRCLE = 1000;

// True if p is saved progress this version can use (backup.js checks with it too).
export function isValidProgress(p) {
  return (
    !!p &&
    p.version === VERSION &&
    Number.isInteger(p.circle) && p.circle >= 1 && p.circle <= MAX_CIRCLE &&
    RINGS.includes(p.ring) &&
    (p.step === "lesson" || p.step === "trial") &&
    isCount(p.trialFails) &&
    Array.isArray(p.history) &&
    p.history.every((h) => !!h && typeof h === "object" && typeof h.date === "string")
  );
}

export function loadProgress(storage) {
  try {
    const raw = storage.getItem(PATH_KEY);
    if (raw == null) return newProgress();
    const p = JSON.parse(raw);
    return isValidProgress(p) ? p : newProgress();
  } catch {
    return newProgress();
  }
}

// Progress saved by another tab, if storage has a valid one; otherwise the
// progress this page already holds. When site storage is blocked nothing is
// ever saved, so re-reading must not throw away what this page has recorded.
export function reloadProgress(storage, current) {
  try {
    const raw = storage.getItem(PATH_KEY);
    if (raw == null) return current;
    const p = JSON.parse(raw);
    return isValidProgress(p) ? p : current;
  } catch {
    return current;
  }
}

export function saveProgress(storage, progress) {
  try {
    storage.setItem(PATH_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function localDate(date) {
  const y = String(date.getFullYear()).padStart(4, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// What the next session is. A step of "lesson" is always a lesson, even after
// two failed trials (trialFails stays 2 until that lesson is completed).
export function today(progress, date) {
  const { circle, ring, step } = progress;
  const done = progress.history.some((h) => h.date === date && COUNTED.includes(h.outcome));
  if (done) return { kind: "done", circle, ring, next: { kind: step, circle, ring } };
  return { kind: step, circle, ring };
}

export function recordResult(progress, entry) {
  const next = { ...progress, history: [...progress.history, { ...entry }] };
  const { kind, outcome } = entry;
  if (kind === "lesson" && outcome === "completed" && progress.step === "lesson") {
    next.step = "trial";
    next.trialFails = 0;
  } else if (kind === "trial" && progress.step === "trial") {
    if (outcome === "passed") {
      const i = RINGS.indexOf(progress.ring);
      next.trialFails = 0;
      next.step = "lesson";
      if (i === RINGS.length - 1) {
        next.circle = progress.circle + 1;
        next.ring = RINGS[0];
      } else {
        next.ring = RINGS[i + 1];
      }
    } else if (outcome === "failed") {
      next.trialFails = progress.trialFails + 1;
      if (next.trialFails >= 2) next.step = "lesson";
    }
  }
  return next;
}

export function trainingDays(progress, circle) {
  const days = new Set();
  for (const h of progress.history) {
    if (h.circle === circle && COUNTED.includes(h.outcome)) days.add(h.date);
  }
  return days.size;
}

// The ids of the opponents whose trials you have passed, in the order you
// first beat them.
export function unlockedOpponents(progress) {
  const ids = [];
  for (const h of progress.history) {
    if (h.kind !== "trial" || h.outcome !== "passed") continue;
    let id;
    try {
      id = contentFor(h.circle, h.ring).trial.opponent.id;
    } catch {
      continue;
    }
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}
