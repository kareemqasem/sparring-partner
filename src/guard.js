// Step 5 of the plan: watch the boxer's guard.
//
// Feed it one frame at a time with update(frame, timeMs), and tell it about
// every punch with punch(move, timeMs) (from the move detector's onMove).
// It calls onEvent with { type, hand?, time } for these habits:
// "guard down", "other hand down", "slow return", "chin up", "square".
// summary(from, to) gives the counts and the fatigue figures for a round.
//
// Distances are in body widths (the widest shoulder width in the picture
// over the last 3 s, as in the move detector), measured against the guard
// the boxer showed during calibration.

export const GUARD_TUNING = {
  downMargin: 0.35,   // a hand this far below its calibrated guard is down
  downGraceMs: 600,   // ...for this long before it counts
  punchGraceMs: 600,  // a hand that just punched is not judged for this long
  returnMs: 700,      // and must be back in guard this long after the punch
  chinMargin: 0.15,   // nose this far higher above the shoulders than in guard
  chinGraceMs: 800,
  squareRatio: 0.5,   // shoulders this much less turned than in guard
  squareGraceMs: 1500,
  minDepth: 0.15,     // squaring is only judged if the guard was turned this much
  repeatMs: 2000,     // the same habit is reported at most this often
};

const BODY_SCALE_WINDOW_MS = 3000;
const MIN_VISIBILITY = 0.5;
const NEEDED = ["nose", "leftShoulder", "rightShoulder", "leftWrist", "rightWrist"];

const LEAD_MOVES = ["jab", "left hook", "chest shot", "liver shot"];
const REAR_MOVES = ["cross", "right hook", "side shot"];

export function createGuardWatcher({ guard, stance = "orthodox", onEvent = () => {}, tuning = {} }) {
  const T = { ...GUARD_TUNING, ...tuning };
  const leadHand = stance === "southpaw" ? "right" : "left";
  const rearHand = stance === "southpaw" ? "left" : "right";
  const guardDrop = { left: guard.leftDrop, right: guard.rightDrop };

  const widths = [];
  const lastEmit = new Map();
  const events = [];
  const punches = [];
  const heightSamples = []; // { time, lower } mean drop below the guard
  const drops = { left: null, right: null }; // latest, in body widths
  const hands = {
    left: { downSince: null, pending: null, suppressed: false },
    right: { downSince: null, pending: null, suppressed: false },
  };
  let chinSince = null;
  let squareSince = null;

  function emit(type, hand, time) {
    const key = `${type}:${hand ?? ""}`;
    if (lastEmit.has(key) && time - lastEmit.get(key) < T.repeatMs) return;
    lastEmit.set(key, time);
    const event = hand ? { type, hand, time } : { type, time };
    events.push(event);
    onEvent(event);
  }

  const isDown = (hand) => drops[hand] > guardDrop[hand] + T.downMargin;

  function reset() {
    chinSince = null;
    squareSince = null;
    drops.left = drops.right = null;
    for (const h of Object.values(hands)) h.downSince = null;
  }

  function update(frame, time) {
    const image = frame?.image;
    if (!image || !NEEDED.every((n) => (image[n]?.visibility ?? 0) >= MIN_VISIBILITY)) return reset();
    const { nose, leftShoulder, rightShoulder, leftWrist, rightWrist } = image;

    widths.push({ time, width: Math.abs(leftShoulder.x - rightShoulder.x) });
    while (widths.length > 1 && time - widths[0].time > BODY_SCALE_WINDOW_MS) widths.shift();
    let scale = 0;
    for (const w of widths) scale = Math.max(scale, w.width);
    if (scale < 0.01) return reset();

    drops.left = (leftWrist.y - nose.y) / scale;
    drops.right = (rightWrist.y - nose.y) / scale;
    heightSamples.push({ time, lower: (drops.left - guardDrop.left + drops.right - guardDrop.right) / 2 });

    for (const hand of ["left", "right"]) {
      const state = hands[hand];
      const down = isDown(hand);
      if (!down) {
        state.suppressed = false;
        state.downSince = null;
      }
      const pending = state.pending;
      if (pending) {
        const since = time - pending.time;
        if (since >= T.returnMs) {
          state.pending = null;
          if (down) {
            emit("slow return", hand, time);
            state.suppressed = true;
            state.downSince = null;
          }
        }
      }
      const punching = state.pending && time - state.pending.time < T.punchGraceMs;
      if (punching || state.suppressed) {
        state.downSince = null;
      } else if (down) {
        state.downSince ??= time;
        if (time - state.downSince >= T.downGraceMs) emit("guard down", hand, time);
      }
    }

    const chin = ((leftShoulder.y + rightShoulder.y) / 2 - nose.y) / scale;
    if (chin > guard.chin + T.chinMargin) {
      chinSince ??= time;
      if (time - chinSince >= T.chinGraceMs) emit("chin up", null, time);
    } else chinSince = null;

    if (guard.depth >= T.minDepth && frame.world?.leftShoulder && frame.world?.rightShoulder) {
      const ls = frame.world.leftShoulder;
      const rs = frame.world.rightShoulder;
      const span = Math.hypot(ls.x - rs.x, ls.y - rs.y, ls.z - rs.z);
      if (span > 0 && Math.abs(ls.z - rs.z) / span < guard.depth * T.squareRatio) {
        squareSince ??= time;
        if (time - squareSince >= T.squareGraceMs) emit("square", null, time);
      } else squareSince = null;
    } else squareSince = null;
  }

  function punch(move, time) {
    let hand = null;
    if (LEAD_MOVES.includes(move)) hand = leadHand;
    else if (REAR_MOVES.includes(move)) hand = rearHand;
    if (!hand) return;
    punches.push(time);
    hands[hand].pending = { time };
    hands[hand].downSince = null;
    const other = hand === "left" ? "right" : "left";
    if (drops[other] !== null && isDown(other)) emit("other hand down", other, time);
  }

  function summary(fromTime, toTime) {
    const third = (toTime - fromTime) / 3;
    const firstEnd = fromTime + third;
    const lastStart = toTime - third;
    const counts = {};
    for (const e of events) {
      if (e.time >= fromTime && e.time <= toTime) counts[e.type] = (counts[e.type] ?? 0) + 1;
    }
    const perMinute = (a, b) => {
      const n = punches.filter((t) => t >= a && t < b).length;
      return third > 0 ? n / (third / 60000) : 0;
    };
    const mean = (a, b) => {
      const s = heightSamples.filter((x) => x.time >= a && x.time <= b);
      return s.length ? s.reduce((sum, x) => sum + x.lower, 0) / s.length : 0;
    };
    return {
      counts,
      punchRate: { first: perMinute(fromTime, firstEnd), last: perMinute(lastStart, toTime + 1) },
      guardHeight: { first: mean(fromTime, firstEnd), last: mean(lastStart, toTime) },
    };
  }

  return { update, punch, summary };
}
