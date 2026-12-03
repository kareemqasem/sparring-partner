// Composure score: compares the first third of the round fought with the last third.
// Pure, no DOM. Times are milliseconds (performance.now()-style numbers).

const MIN_ROUND_MS = 30000;
const PEAK_NEEDED = 55;
const MAX_PENALTY = 50;
const GUARD_POINTS_PER_DROP = 10;

export function createComposure({ startedAt, lengthMs }) {
  const punches = [];
  const guardDrops = [];

  const perMinute = (times, from, to) => {
    const n = times.filter((t) => t >= from && t < to).length;
    return n / ((to - from) / 60000);
  };

  return {
    punch(time) {
      punches.push(time);
    },
    guardDown(time) {
      guardDrops.push(time);
    },
    result(endedAt, peakLevel) {
      if (endedAt - startedAt < MIN_ROUND_MS) return { score: null, line: "" };
      if (peakLevel < PEAK_NEEDED) return { score: null, line: "He never got to you this round." };

      const third = (endedAt - startedAt) / 3;
      const firstEnd = startedAt + third;
      const lastStart = endedAt - third;

      const firstRate = perMinute(punches, startedAt, firstEnd);
      // endedAt + 1 makes the window end-inclusive, so a punch exactly at the bell counts.
      const lastRate = perMinute(punches, lastStart, endedAt + 1);
      const punchPen = firstRate === 0 ? 0 : Math.min(MAX_PENALTY, Math.max(0, ((firstRate - lastRate) / firstRate) * 100));

      const firstGuard = perMinute(guardDrops, startedAt, firstEnd);
      const lastGuard = perMinute(guardDrops, lastStart, endedAt + 1);
      const guardPen = Math.min(MAX_PENALTY, Math.max(0, lastGuard - firstGuard) * GUARD_POINTS_PER_DROP);

      const score = Math.max(0, Math.round(100 - punchPen - guardPen));
      let line;
      if (score >= 85) line = "You held your composure.";
      else if (punchPen >= guardPen) line = "Your punches faded once he started grinning.";
      else line = "Your guard dropped more once he started grinning.";
      return { score, line };
    },
  };
}
