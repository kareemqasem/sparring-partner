// The weekly quote test: pure logic. Storage is passed in and every call is
// guarded so blocked storage never throws. Randomness is injectable.

import { MOMENTS, CLOSE_PAIRS } from "./quiz-content.js?v=35";
import { QUOTES, RINGS, CIRCLES, contentFor } from "./path-content.js?v=35";

export const QUIZ_KEY = "codeOfWar.quiz";

const QUESTIONS = 3;

// The Monday on or before a local YYYY-MM-DD, as YYYY-MM-DD.
export function weekStart(dateString) {
  const [y, m, d] = dateString.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  const pad = (n, w) => String(n).padStart(w, "0");
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

// Quote indexes met so far: lesson quote and pass quote of every ring up to
// and including the current one. Circles after the last written one repeat
// its quotes, so counting stops one circle past it.
export function metQuotes(progress) {
  const met = [];
  const add = (q) => {
    const i = QUOTES.indexOf(q && q.text);
    if (i >= 0 && !met.includes(i)) met.push(i);
  };
  const stop = RINGS.indexOf(progress.ring);
  const last = Math.min(progress.circle, CIRCLES.length + 1);
  for (let c = 1; c <= last; c++) {
    for (let r = 0; r < RINGS.length; r++) {
      if (c === progress.circle && r > stop) break;
      const content = contentFor(c, RINGS[r]);
      add(content.lesson.quote);
      add(content.passQuote);
    }
  }
  return met;
}

function shuffled(list, random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function isClose(a, b) {
  return CLOSE_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

function pick(list, random) {
  return list[Math.floor(random() * list.length)];
}

// Two wrong quotes: neither close to the right answer, nor to each other.
function wrongChoices(quote, random) {
  const others = QUOTES.map((_, i) => i).filter((i) => i !== quote);
  const far = others.filter((i) => !isClose(i, quote));
  const first = pick(far.length ? far : others, random);
  const rest = others.filter((i) => i !== first);
  const notClose = rest.filter((i) => !isClose(i, quote));
  const clean = notClose.filter((i) => !isClose(i, first));
  const second = pick(clean.length ? clean : notClose.length ? notClose : rest, random);
  return [first, second];
}

function place(wrong, quote, slot) {
  const choices = [...wrong];
  choices.splice(slot, 0, quote);
  return choices;
}

export function buildTest(met, random = Math.random) {
  const pool = shuffled(MOMENTS.filter((m) => met.includes(m.quote)), random);
  if (!pool.length) return null;
  const chosen = [];
  for (const m of pool) {
    if (chosen.length < QUESTIONS && !chosen.some((c) => c.quote === m.quote)) chosen.push(m);
  }
  for (const m of pool) {
    if (chosen.length < QUESTIONS && !chosen.includes(m)) chosen.push(m);
  }
  for (let i = 0; chosen.length < QUESTIONS; i++) chosen.push(pool[i % pool.length]);
  return shuffled(chosen, random).map((m) => {
    const wrong = wrongChoices(m.quote, random);
    return { quote: m.quote, moment: m.moment, why: m.why, choices: place(wrong, m.quote, Math.floor(random() * 3)) };
  });
}

// Same quote and moment; the right answer moves to a different slot.
export function reshuffle(question, random = Math.random) {
  const wrong = shuffled(question.choices.filter((c) => c !== question.quote), random);
  const was = question.choices.indexOf(question.quote);
  const slot = pick([0, 1, 2].filter((s) => s !== was), random);
  return { ...question, choices: place(wrong, question.quote, slot) };
}

export function loadPassedWeek(storage) {
  try {
    const raw = storage.getItem(QUIZ_KEY);
    return typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function savePassedWeek(storage, monday) {
  try {
    storage.setItem(QUIZ_KEY, monday);
    return true;
  } catch {
    return false;
  }
}

export function isDue(passedWeek, dateString) {
  return passedWeek !== weekStart(dateString);
}
