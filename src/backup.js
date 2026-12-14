// Back up and restore: everything the app saves on this device, as one line
// of text the boxer can keep in Notes or send to himself, and paste back in
// on another browser or device. Pure logic; storage is passed in
// (localStorage in the page, a fake in tests). Nothing here touches the
// network: the code only ever goes where the boxer copies it.

import { PROFILE_KEY, loadProfile } from "./profile.js?v=32";
import { PATH_KEY, isValidProgress } from "./path.js?v=32";
import { QUIZ_KEY, loadPassedWeek } from "./quiz.js?v=32";
import { SPARRING_KEY } from "./sparring-setup.js?v=32";
import { VOICE_KEY, loadVoiceName } from "./voice.js?v=32";

export const BACKUP_KEYS = [PROFILE_KEY, PATH_KEY, QUIZ_KEY, SPARRING_KEY, VOICE_KEY];

const PREFIX = "COW1-";
const VERSION = 1;

// Each key: its name in `has`, how to describe it when it is damaged, and a
// check that the saved text is something the app can use.
const one = (key, raw) => ({ getItem: (k) => (k === key ? raw : null) });
const ENTRIES = {
  [PROFILE_KEY]: { name: "calibration", label: "calibration", ok: (raw) => loadProfile(one(PROFILE_KEY, raw)) !== null },
  [PATH_KEY]: { name: "path", label: "Path progress", ok: (raw) => isValidProgress(JSON.parse(raw)) },
  [QUIZ_KEY]: { name: "quiz", label: "weekly test", ok: (raw) => loadPassedWeek(one(QUIZ_KEY, raw)) !== null },
  [SPARRING_KEY]: {
    name: "sparring",
    label: "sparring choices",
    ok: (raw) => {
      const v = JSON.parse(raw);
      return !!v && typeof v === "object" && !Array.isArray(v);
    },
  },
  [VOICE_KEY]: { name: "voice", label: "voice choice", ok: (raw) => loadVoiceName(one(VOICE_KEY, raw)) !== null },
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function fromBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

// The backup code for what this storage holds now. Keys that are missing or
// cannot be read are left out, so a blocked storage gives an empty backup.
export function makeBackup(storage, now = new Date()) {
  const data = {};
  for (const key of BACKUP_KEYS) {
    try {
      const raw = storage.getItem(key);
      if (typeof raw === "string") data[key] = raw;
    } catch {
      // Unreadable: left out.
    }
  }
  return PREFIX + toBase64(JSON.stringify({ v: VERSION, savedAt: now.toISOString(), data }));
}

function roman(n) {
  const marks = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let out = "";
  for (const [value, mark] of marks) {
    while (n >= value) {
      out += mark;
      n -= value;
    }
  }
  return out;
}

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function describe(savedAt, data, has) {
  const parts = [];
  const date = new Date(savedAt);
  parts.push(Number.isNaN(date.getTime())
    ? "Saved on an unknown date"
    : "Saved " + date.getDate() + " " + MONTHS[date.getMonth()] + " " + date.getFullYear());
  parts.push(has.calibration ? "calibration" : "no calibration");
  if (has.path) {
    const p = JSON.parse(data[PATH_KEY]);
    parts.push("Path: Circle " + roman(p.circle) + ", " + capital(p.ring) + " " + p.step + " next");
  } else {
    parts.push("no Path progress");
  }
  return parts.join(" · ");
}

const DAMAGED = "This code is damaged or incomplete. Copy the whole code again and paste all of it.";

// Reads a pasted code. Spaces and line breaks anywhere in it are ignored.
// Entries this app cannot use are dropped and named in `warnings`.
export function readBackup(code) {
  const text = typeof code === "string" ? code.replace(/\s+/g, "") : "";
  if (!text) return { ok: false, error: "Paste a backup code first." };
  if (!text.startsWith(PREFIX)) {
    return { ok: false, error: "This isn't a Code of War backup code. A backup code starts with COW1-." };
  }
  let backup;
  try {
    backup = JSON.parse(fromBase64(text.slice(PREFIX.length)));
  } catch {
    return { ok: false, error: DAMAGED };
  }
  if (!backup || typeof backup !== "object" || Array.isArray(backup)) return { ok: false, error: DAMAGED };
  if (backup.v !== VERSION) {
    return Number.isInteger(backup.v) && backup.v > VERSION
      ? { ok: false, error: "This code was made by a newer version of the app. Update the app here (reload the page), then try again." }
      : { ok: false, error: DAMAGED };
  }
  const saved = backup.data;
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return { ok: false, error: DAMAGED };

  const data = {};
  const has = {};
  const warnings = [];
  for (const key of BACKUP_KEYS) {
    const entry = ENTRIES[key];
    has[entry.name] = false;
    if (!Object.prototype.hasOwnProperty.call(saved, key)) continue;
    const raw = saved[key];
    let good = false;
    try {
      good = typeof raw === "string" && entry.ok(raw);
    } catch {
      good = false;
    }
    if (good) {
      data[key] = raw;
      has[entry.name] = true;
    } else {
      warnings.push("The " + entry.label + " in this code is damaged, so it will be left out.");
    }
  }
  if (Object.keys(data).length === 0) {
    return {
      ok: false,
      error: warnings.length
        ? warnings.join(" ") + " There is nothing left to restore."
        : "This code has nothing saved in it. Make the code on the device that has your progress.",
    };
  }
  const savedAt = typeof backup.savedAt === "string" ? backup.savedAt : "";
  return { ok: true, savedAt, data, has, warnings, summary: describe(savedAt, data, has) };
}

// Writes a read backup into storage, leaving the calibration out when asked.
// Keys the backup does not hold are left as they are. Returns false if any
// write failed (or there is no storage), true otherwise.
export function restoreBackup(storage, parsed, { calibration = true } = {}) {
  if (!storage || !parsed || !parsed.ok) return false;
  let ok = true;
  for (const key of BACKUP_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(parsed.data, key)) continue;
    if (key === PROFILE_KEY && !calibration) continue;
    try {
      storage.setItem(key, parsed.data[key]);
    } catch {
      ok = false;
    }
  }
  return ok;
}
