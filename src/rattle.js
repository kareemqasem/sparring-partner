// Rattle level: how rattled the opponent is, 0-100. Pure, no DOM.
// Times are milliseconds (performance.now()-style numbers).

export const STAGES = [
  { name: "Calm", from: 0 },
  { name: "Focused", from: 25 },
  { name: "Hungry", from: 55 },
  { name: "Last stretch", from: 80 },
];

export function stageOf(level) {
  let name = STAGES[0].name;
  for (const s of STAGES) if (level >= s.from) name = s.name;
  return name;
}

const RING_STRENGTH = {
  earth: { start: 0, end: 100 },
  water: { start: 10, end: 100 },
  fire: { start: 20, end: 100 },
  wind: { start: 30, end: 100 },
  void: { start: 55, end: 100 },
};

const DIFFICULTY_STRENGTH = {
  easy: { start: 0, end: 40 },
  medium: { start: 0, end: 75 },
  hard: { start: 0, end: 100 },
  master: { start: 30, end: 100 },
};

const NIGHT_BONUS = 25;
const PUSH = { hit: 12, guardDown: 8, idle: 6, blocked2: 10 };
const PULL = { landed: 10, avoided: 7 };
const IDLE_MS = 3000;
const FLINCH_MS = 250;
const FADE_HALF_LIFE_MS = 3000;
const PULL_FLOOR = -30;

// Path fights ({ ring }) use the ring table only. Sparring ({ difficulty, arena })
// adds +25 to the start when the arena has a silent windup (capped at the end).
export function strengthFor({ ring, difficulty, arena } = {}) {
  if (ring) {
    const s = RING_STRENGTH[ring];
    return { start: s.start, end: s.end };
  }
  const s = DIFFICULTY_STRENGTH[difficulty];
  let start = s.start;
  if (arena && arena.silentWindup) start = Math.min(start + NIGHT_BONUS, s.end);
  return { start, end: s.end };
}

const clamp = (v) => Math.max(0, Math.min(100, v));

export function createRattle({ start, end, lengthMs, startedAt, boost = 1, idle = true }) {
  const rate = ((end - start) / lengthMs) * boost;
  let offset = 0;
  let lastTime = startedAt;
  let blocks = 0;
  let nextIdle = startedAt + IDLE_MS;
  let flinchUntil = -Infinity;
  let high = clamp(start);

  const clockLine = (time) => {
    const t = Math.max(0, time - startedAt);
    const v = start + rate * t;
    return end >= start ? Math.min(v, end) : Math.max(v, end);
  };

  // Reactions fade back toward the clock line with a half-life.
  const fade = (time) => {
    if (time > lastTime) {
      offset *= 0.5 ** ((time - lastTime) / FADE_HALF_LIFE_MS);
      lastTime = time;
    }
  };

  // Move the level by delta at `time`, keeping the result within 0-100
  // and never more than 30 below the clock line.
  const move = (time, delta) => {
    fade(time);
    const line = clockLine(time);
    const lo = Math.max(PULL_FLOOR, -line);
    const hi = 100 - line;
    // Drop any hidden excess the clock line has since caught up with.
    offset = Math.max(lo, Math.min(offset, hi));
    const next = clamp(line + offset + delta);
    offset = Math.max(lo, Math.min(next - line, hi));
    if (next > high) high = next;
  };

  const settleIdle = (time) => {
    while (idle && nextIdle <= time) {
      move(nextIdle, PUSH.idle * boost);
      nextIdle += IDLE_MS;
    }
  };

  const level = (time) => {
    settleIdle(time);
    fade(time);
    const v = clamp(clockLine(time) + offset);
    if (v > high) high = v;
    return v;
  };

  const push = (time, size) => {
    settleIdle(time);
    move(time, size * boost);
  };

  const pull = (time, size) => {
    settleIdle(time);
    move(time, -size);
    flinchUntil = time + FLINCH_MS;
  };

  return {
    level,
    onHit: (time) => push(time, PUSH.hit),
    onGuardDown: (time) => push(time, PUSH.guardDown),
    onPunch: (time) => {
      settleIdle(time);
      nextIdle = time + IDLE_MS;
    },
    onLanded: (time) => {
      blocks = 0;
      pull(time, PULL.landed);
    },
    onBlocked: (time) => {
      blocks += 1;
      if (blocks >= 2) {
        blocks = 0;
        push(time, PUSH.blocked2);
      }
    },
    onAvoided: (time) => pull(time, PULL.avoided),
    flinching: (time) => time < flinchUntil,
    peak: () => high,
  };
}
