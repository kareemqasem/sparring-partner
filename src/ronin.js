// The Ronin: watches the boxer's bad habits and aims the opponent's next
// punch at one of them. Pure logic, no imports.

export const HUNT_CHANCE = { easy: 1 / 3, medium: 1 / 2, hard: 1, master: 1 };
export const HUNT_MS = 3000;
export const TIRED_RATIO = 0.7;
const MIN_LAST_THIRD_MS = 15000;

export const ADVICE = {
  "other hand down": "Keep the other glove on your cheek while you punch.",
  "guard down": "Bring your hands back to your chin between punches.",
  "slow return": "Snap every punch back as fast as you throw it.",
  tired: "Pace yourself: keep punching steadily to the bell.",
};

const opposite = (hand) => (hand === "left" ? "right" : "left");

export function createRonin({ difficulty = "medium", random = Math.random, startedAt = 0, endsAt = 0, counters = true }) {
  const chance = HUNT_CHANCE[difficulty] ?? HUNT_CHANCE.medium;
  const length = endsAt - startedAt;
  const punches = [];
  const habits = new Map(); // insertion order = first seen
  let tiredDone = false;
  let tiredPunished = false;

  const entry = (habit) => {
    if (!habits.has(habit)) habits.set(habit, { hunted: 0, punished: 0 });
    return habits.get(habit);
  };

  return {
    onGuardEvent(e) {
      let aim;
      if (e.type === "other hand down") aim = { target: "head", hand: opposite(e.hand), punch: "hook" };
      else if (e.type === "guard down") aim = { target: "head", hand: opposite(e.hand), punch: "straight" };
      else if (e.type === "slow return") {
        aim = counters
          ? { counter: true, target: "head" }
          : { target: "head", hand: e.hand ? opposite(e.hand) : "left", punch: "straight" };
      }
      else return null;
      if (!(random() < chance)) return null;
      return { habit: e.type, ...aim, expiresAt: e.time + HUNT_MS, windupScale: difficulty === "master" ? 0.75 : 1 };
    },

    onPlayerPunch(time) {
      punches.push(time);
    },

    tick(time) {
      if (tiredDone || length <= 0) return null;
      const third = length / 3;
      const lastStart = startedAt + 2 * third;
      if (time < lastStart || time - lastStart < MIN_LAST_THIRD_MS) return null;
      const first = punches.filter((t) => t >= startedAt && t < startedAt + third).length;
      if (first === 0) return null;
      const last = punches.filter((t) => t >= lastStart && t <= time).length;
      const firstRate = first / (third / 60000);
      const lastRate = last / ((time - lastStart) / 60000);
      if (lastRate >= TIRED_RATIO * firstRate) return null;
      tiredDone = true;
      entry("tired").hunted += 1;
      return { pressure: 0.7 };
    },

    onOpponentEvent(e) {
      if (e.type === "windup" && e.aim) entry(e.aim).hunted += 1;
      else if (e.type === "strike" && e.result === "hit") {
        if (e.aim) entry(e.aim).punished += 1;
        if (tiredDone && !tiredPunished) {
          tiredPunished = true;
          entry("tired").punished += 1;
        }
      }
    },

    summary() {
      const byHabit = {};
      let top = null;
      for (const [habit, c] of habits) {
        if (c.hunted < 1) continue;
        byHabit[habit] = { hunted: c.hunted, punished: c.punished };
        if (!top || c.hunted > top.hunted || (c.hunted === top.hunted && c.punished > top.punished)) {
          top = { habit, hunted: c.hunted, punished: c.punished, advice: ADVICE[habit] };
        }
      }
      return { top, byHabit };
    },
  };
}
