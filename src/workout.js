// The guided workout: which moves come in which order, and a timer for them.
// Nothing here touches the page or the clock; the page passes the time in, in
// milliseconds, so it can be tested without waiting.
import { EXERCISES } from "./exercises.js?v=37";

export const READY_SECONDS = 10;
export const WORK_SECONDS = 30;
export const REST_SECONDS = 30;
export const ROUND_CHOICES = [1, 2, 3];
export const TRAIN_KEY = "codeOfWar.train";

// If the time jumps by more than this, the phone was asleep or the page was
// frozen: the workout pauses instead of running on without you.
const LONGEST_GAP = 5000;

// Every step in order. Rest steps name the move that comes next.
export function planWorkout({ rounds, dumbbells }) {
  const moves = EXERCISES.filter((exercise) => dumbbells || !exercise.dumbbells);
  const all = Array.from({ length: rounds }, () => moves).flat();
  const steps = [{ kind: "ready", seconds: READY_SECONDS, move: all[0].id, number: 1 }];
  all.forEach((exercise, i) => {
    const round = Math.floor(i / moves.length) + 1;
    if (i > 0) steps.push({ kind: "rest", seconds: REST_SECONDS, move: exercise.id, number: i + 1, round });
    steps.push({ kind: "work", seconds: WORK_SECONDS, move: exercise.id, number: i + 1, round });
  });
  return { steps, moves: all.length, rounds };
}

// How long it takes, without the seconds to get ready.
export const planSeconds = (plan) =>
  plan.steps.filter((step) => step.kind !== "ready").reduce((sum, step) => sum + step.seconds, 0);

export function clockText(seconds) {
  const whole = Math.max(0, Math.round(seconds));
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

// Runs a plan. Call tick(now) often. It returns what happened since the last
// call: "count" (3, 2, 1 left), "step" (a new step began), "paused", "done".
export function createWorkout(plan, now) {
  let index = 0;
  let spent = 0; // milliseconds into this step
  let trained = 0; // milliseconds of work and rest so far
  let last = now;
  let paused = false;
  let done = false;

  const step = () => plan.steps[Math.min(index, plan.steps.length - 1)];
  const left = () => (done ? 0 : step().seconds * 1000 - spent);
  const whole = () => Math.ceil(left() / 1000);

  function next(events) {
    index += 1;
    spent = 0;
    if (index >= plan.steps.length) {
      done = true;
      events.push({ type: "done" });
    } else {
      events.push({ type: "step", kind: step().kind });
    }
  }

  return {
    tick(time) {
      const events = [];
      const passed = time - last;
      last = time;
      if (done || paused || passed <= 0) return events;
      if (passed > LONGEST_GAP) {
        paused = true;
        events.push({ type: "paused" });
        return events;
      }
      const before = whole();
      const used = Math.min(passed, left());
      if (step().kind !== "ready") trained += used;
      spent += used;
      if (left() <= 0) {
        next(events);
        // What is left of this tick belongs to the next step.
        if (!done) {
          spent = passed - used;
          if (step().kind !== "ready") trained += spent;
        }
      } else if (whole() !== before && whole() <= 3) {
        events.push({ type: "count", left: whole() });
      }
      return events;
    },
    pause() {
      if (!done) paused = true;
    },
    resume(time) {
      last = time;
      paused = false;
    },
    // On to the next step: from work to rest, or from rest to work.
    skip(time) {
      const events = [];
      if (!done) {
        last = time;
        next(events);
      }
      return events;
    },
    state: () => ({
      step: step(),
      left: whole(),
      spent: spent / 1000,
      trained: trained / 1000,
      paused,
      done,
    }),
  };
}

// The last rounds and dumbbells chosen, or one round without dumbbells.
export function loadTrainChoices(storage) {
  const choices = { rounds: 1, dumbbells: false };
  try {
    const saved = JSON.parse(storage.getItem(TRAIN_KEY));
    if (ROUND_CHOICES.includes(saved?.rounds)) choices.rounds = saved.rounds;
    if (typeof saved?.dumbbells === "boolean") choices.dumbbells = saved.dumbbells;
  } catch {
    // Nothing saved, or it is damaged: start from the defaults.
  }
  return choices;
}

export function saveTrainChoices(storage, { rounds, dumbbells }) {
  try {
    storage.setItem(TRAIN_KEY, JSON.stringify({ rounds, dumbbells }));
  } catch {
    // Storage is full or blocked: the choice just isn't remembered.
  }
}
