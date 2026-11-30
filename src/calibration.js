// The calibration drill, and a way to score a recording of it: replay the
// saved frames through the move detector and count how many cued reps it
// recognised.

import { createMoveDetector, TUNING } from "./moves.js";

export const CALIBRATION_DRILL = {
  blocks: [
    "jab", "cross", "left hook", "right hook", "slip left", "slip right",
    "block", "body jab", "body left hook", "body right hook",
  ].map((move) => ({ move, reps: 6 })),
};

// What the detector calls a move that is cued under a different name.
export const CUE_TO_MOVE = {
  "body jab": "chest shot",
  "body left hook": "liver shot",
  "body right hook": "side shot",
};

const EARLY_MS = 150;
const LATE_MS = 1500;

const unpackPoints = (points) => {
  const out = {};
  for (const [name, [x, y, z, visibility]] of Object.entries(points)) out[name] = { x, y, z, visibility };
  return out;
};

// A saved frame back into what the detector reads, or null if nobody was in view.
export function unpackFrame(frame) {
  if (!frame || !frame.image) return null;
  return { image: unpackPoints(frame.image), world: frame.world ? unpackPoints(frame.world) : {} };
}

export function scoreRecording(recording, tuning = {}, stance = "orthodox") {
  const calls = [];
  const detector = createMoveDetector({ stance, tuning, onMove: (move) => calls.push({ move, t: now }) });
  let now = 0;
  for (const frame of recording.frames) {
    const body = "body" in frame ? frame.body : unpackFrame(frame); // fitTuning passes frames already unpacked
    if (!body) continue;
    now = frame.t;
    detector.update(body, frame.t);
  }

  const perMove = {};
  const used = new Set();
  for (const cue of recording.cues) {
    const total = (perMove[cue.move] ??= { hit: 0, total: 0 });
    total.total++;
    const want = CUE_TO_MOVE[cue.move] ?? cue.move;
    const index = calls.findIndex(
      (c, i) => !used.has(i) && c.move === want && c.t >= cue.t - EARLY_MS && c.t <= cue.t + LATE_MS,
    );
    if (index >= 0) {
      used.add(index);
      total.hit++;
    }
  }
  return { perMove, wrongCalls: calls.length - used.size };
}

export const FIT_KEYS = [
  "strikeStartSpeed", "straightMinSpeed", "rearMinSpeed", "leadHookMinSpeed", "bodyMinSpeed",
  "straightReach", "leadStraightElbowUp", "rearElbowUp", "slipDistance", "slipDip", "blockHeight",
];

const FIT_FACTORS = [0.6, 0.7, 0.8, 0.9, 1.1, 1.2, 1.3];
const FIT_PASSES = 2;

const net = (score) =>
  Object.values(score.perMove).reduce((n, m) => n + m.hit, 0) - score.wrongCalls;

// Nudge each setting up and down, keeping whatever scores best on this
// recording (hits minus wrong calls). A tie goes to the value nearer the default.
export function fitTuning(recording, stance = "orthodox", keys = FIT_KEYS) {
  // Unpack the frames once; every candidate replays the same ones.
  const unpacked = { cues: recording.cues, frames: recording.frames.map((f) => ({ t: f.t, body: unpackFrame(f) })) };
  const scoreUnpacked = (tuning) => scoreRecording(unpacked, tuning, stance);
  const before = scoreUnpacked({});
  const current = {};
  let best = net(before);
  let bestScore = before;
  const away = (key, value) => Math.abs(value - TUNING[key]);

  for (let pass = 0; pass < FIT_PASSES; pass++) {
    for (const key of keys) {
      const start = current[key] ?? TUNING[key];
      let pick = start;
      for (const factor of FIT_FACTORS) {
        const value = start * factor;
        const score = scoreUnpacked({ ...current, [key]: value });
        const result = net(score);
        if (result > best || (result === best && away(key, value) < away(key, pick))) {
          best = result;
          bestScore = score;
          pick = value;
        }
      }
      if (pick !== start) current[key] = pick;
    }
  }

  const tuning = {};
  for (const key of keys) if (current[key] !== undefined && current[key] !== TUNING[key]) tuning[key] = current[key];
  return { tuning, before, after: bestScore };
}
