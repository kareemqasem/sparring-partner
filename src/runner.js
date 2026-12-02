// Session timelines, the block player and the tracking guard.
// Pure: time is always passed in as `now` (ms).
import { SESSION_MINUTES } from "./path-content.js?v=26";

const MIN = 60000;

// Minutes per block. 14 active minutes; the 15th is the results screen.
export const LESSON_SHAPE = [
  { kind: "warmup", minutes: 2 },
  { kind: "teaching", minutes: 1 },
  { kind: "drill", minutes: 3 },
  { kind: "rest", minutes: 1 },
  { kind: "drill", minutes: 3 },
  { kind: "rest", minutes: 1 },
  { kind: "round", minutes: 3 },
];

export function lessonTimeline(lesson, minutes = SESSION_MINUTES) {
  const scale = minutes / SESSION_MINUTES;
  let drillN = 0;
  return LESSON_SHAPE.map(({ kind, minutes: m }) => {
    const block = { kind, ms: m * MIN * scale, title: "" };
    if (kind === "warmup") block.title = "Warm-up · shadowbox";
    else if (kind === "teaching") block.title = "Teaching";
    else if (kind === "rest") block.title = "Rest";
    else if (kind === "drill") {
      const d = lesson.drills[drillN];
      drillN += 1;
      block.title = `Drill ${drillN} · ${d.title}`;
      block.opponent = d.opponent;
    } else {
      block.title = `Round · ${lesson.round.opponent.name}`;
      block.opponent = lesson.round.opponent;
    }
    return block;
  });
}

export function trialTimeline(trial) {
  const blocks = [{ kind: "warmup", ms: 2 * MIN, title: "Warm-up · shadowbox" }];
  for (let i = 0; i < trial.rounds; i++) {
    if (i > 0) blocks.push({ kind: "rest", ms: MIN, title: "Rest" });
    blocks.push({
      kind: "round",
      ms: trial.roundMinutes * MIN,
      title: `Round ${i + 1} of ${trial.rounds} · ${trial.opponent.name}`,
      opponent: trial.opponent,
      scored: true,
      roundIndex: i,
    });
  }
  return blocks;
}

export function createRunner(blocks, { onBlock = () => {}, onDone = () => {} } = {}) {
  let index = -1;          // -1 = not started / finished / stopped
  let blockEnd = 0;        // absolute time the current block ends
  let pausedAt = null;
  let active = false;
  let lastNow = 0;         // latest time the page told us

  function enter(i, at) {
    index = i;
    blockEnd = at + blocks[i].ms;
    onBlock(blocks[i], i);
  }
  function finish() {
    active = false;
    index = -1;
    onDone();
  }
  // Advance past blocks whose end time <= now, entering each in order.
  function advance(now) {
    while (active && now >= blockEnd) {
      const end = blockEnd;
      if (index + 1 < blocks.length) enter(index + 1, end);
      else finish();
    }
  }

  return {
    start(now) {
      pausedAt = null;
      lastNow = now;
      if (!blocks.length) { active = false; index = -1; onDone(); return; }
      active = true;
      enter(0, now);
    },
    update(now) {
      lastNow = now;
      if (!active || pausedAt !== null) return;
      advance(now);
    },
    pause(now) {
      lastNow = now;
      if (active && pausedAt === null) pausedAt = now;
    },
    resume(now) {
      lastNow = now;
      if (!active || pausedAt === null) return;
      blockEnd += now - pausedAt;
      pausedAt = null;
    },
    skip(now) {
      lastNow = now;
      if (!active) return;
      if (pausedAt !== null) pausedAt = null;
      if (index + 1 < blocks.length) enter(index + 1, now);
      else finish();
    },
    stop() {
      active = false;
      index = -1;
      pausedAt = null;
    },
    current() {
      if (!active) return null;
      const at = pausedAt !== null ? pausedAt : lastNow;
      return { block: blocks[index], index, msLeft: Math.max(0, blockEnd - at) };
    },
    isPaused() { return pausedAt !== null; },
  };
}

export function createTrackingGuard({ pauseMs = 5000, abortMs = 20000 } = {}) {
  let unseenSince = null;
  let paused = false;
  let aborted = false;
  return {
    update(seen, now) {
      if (seen) {
        unseenSince = null;
        aborted = false;
        if (paused) { paused = false; return "resume"; }
        return "ok";
      }
      if (unseenSince === null) unseenSince = now;
      const gone = now - unseenSince;
      if (!aborted && gone >= abortMs) { aborted = true; paused = true; return "abort"; }
      if (!paused && gone >= pauseMs) { paused = true; return "pause"; }
      return "ok";
    },
  };
}
