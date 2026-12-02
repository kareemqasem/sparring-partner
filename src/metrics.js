// Session metrics: collects a session's numbers from opponent events and
// guard-watcher round summaries, and judges a trial's targets against them.
// Pure module: no imports, no DOM, no timers.

const percent = (part, whole, emptyValue) =>
  whole === 0 ? emptyValue : Math.round((100 * part) / whole);

export function createMetrics() {
  let landed = 0;
  let counters = 0;
  let blocked = 0;
  let avoided = 0;
  let taken = 0;
  let guardDrops = null;

  return {
    event(e) {
      if (!e) return;
      if (e.type === "landed") {
        landed += 1;
        if (e.counter) counters += 1;
      } else if (e.type === "blocked") {
        blocked += 1;
      } else if (e.type === "strike") {
        if (e.result === "hit") taken += 1;
        else avoided += 1;
      }
    },

    guard(summary) {
      if (!summary) return;
      const drops = summary.counts?.["guard down"] ?? 0;
      guardDrops = (guardDrops ?? 0) + drops;
    },

    totals() {
      return {
        landed,
        counters,
        blocked,
        avoided,
        taken,
        accuracy: percent(landed, landed + blocked, 0),
        defence: percent(avoided, avoided + taken, 100),
        guardDrops,
      };
    },
  };
}

const OPS = {
  ">=": (actual, value) => actual >= value,
  "<=": (actual, value) => actual <= value,
};

export function evaluateTrial(targets, totals) {
  const lines = targets.map(({ metric, op, value, label }) => {
    if (metric === "guardDrops" && totals.guardDrops === null) {
      return { label, metric, op, value, actual: null, ok: true, skipped: true };
    }
    const actual = totals[metric];
    const compare = OPS[op];
    const ok = compare ? compare(actual, value) : false;
    return { label, metric, op, value, actual, ok, skipped: false };
  });
  return { passed: lines.every((l) => l.ok), lines };
}
