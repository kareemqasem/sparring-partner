// The calibration drill, and a way to score a recording of it: replay the
// saved frames through the move detector and count how many cued reps it
// recognised.

import { createMoveDetector } from "./moves.js";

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
    const body = unpackFrame(frame);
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
