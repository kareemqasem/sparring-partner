// Ties everything together: the camera, body tracking, move recognition,
// the opponent, and the tuning tools.

// When you change any file, raise the version number here and in index.html
// (all the "?v=" numbers and the "Version" line), so browsers load the new
// files instead of old saved copies.

import { createTracker } from "./pose.js?v=33";
import { createMoveDetector } from "./moves.js?v=33";
import { createOpponent, LEVELS } from "./opponent.js?v=33";
import { drawOpponent } from "./ring.js?v=33";
import { createSession, pickHighlights } from "./session.js?v=33";
import { createReplay, highlightPlan } from "./replay3d.js?v=33";
import { CALIBRATION_DRILL, CUE_TO_MOVE, fitTuning, measureGuard } from "./calibration.js?v=33";
import { guidedPlan } from "./drill-plan.js?v=33";
import { loadProfile, saveProfile, readiness } from "./profile.js?v=33";
import { createGuardWatcher } from "./guard.js?v=33";
import { ARENAS, arenaById, fightOverrides, drawArena } from "./arenas.js?v=33";
import { loadChoices, saveChoices } from "./sparring-setup.js?v=33";
import { createRonin } from "./ronin.js?v=33";
import { pickVoice, loadVoiceName, saveVoiceName, maySpeak } from "./voice.js?v=33";
import { loadProgress, reloadProgress, saveProgress, newProgress, today, localDate, trainingDays, recordResult, unlockedOpponents } from "./path.js?v=33";
import { contentFor, CIRCLES, RINGS, QUOTES } from "./path-content.js?v=33";
import { buildTest, metQuotes, reshuffle, weekStart, isDue, loadPassedWeek, savePassedWeek } from "./quiz.js?v=33";
import { lessonTimeline, trialTimeline, createRunner, createTrackingGuard } from "./runner.js?v=33";
import { createMetrics, evaluateTrial } from "./metrics.js?v=33";
import { createRattle, strengthFor } from "./rattle.js?v=33";
import { createComposure } from "./composure.js?v=33";
import { makeBackup, readBackup, restoreBackup } from "./backup.js?v=33";

const video = document.getElementById("camera");
const canvas = document.getElementById("overlay");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const startBtn = document.getElementById("start");
const readout = document.getElementById("readout");

const movesEl = document.getElementById("moves");
const flashEl = document.getElementById("flash");
const recordBtn = document.getElementById("record");
const guidedBtn = document.getElementById("guided");
const punchesBtn = document.getElementById("punches");
const bodyBtn = document.getElementById("body");
const calibrateBtn = document.getElementById("calibrate");
const hooksBtn = document.getElementById("hooks");
const recordButtons = [recordBtn, guidedBtn, punchesBtn, bodyBtn, hooksBtn, calibrateBtn];
const debugEl = document.getElementById("debug");
const stageEl = document.getElementById("stage");
const ringCanvas = document.getElementById("ring");
const ringCtx = ringCanvas.getContext("2d");
const sparBtn = document.getElementById("spar");
const scoreEl = document.getElementById("score");
const teachingCardEl = document.getElementById("teaching-card");
const toolsEl = document.getElementById("tools");
const arenaCanvas = document.getElementById("arena");
const sparringEl = document.getElementById("sparring");
const rosterEl = document.getElementById("roster");
const arenaThumbsEl = document.getElementById("arena-thumbs");
const arenaRulesEl = document.getElementById("arena-rules");
const difficultyEl = document.getElementById("difficulty");
const difficultyNoteEl = document.getElementById("difficulty-note");
const minutesEl = document.getElementById("minutes");
const modeEl = document.getElementById("mode");
const resultsEl = document.getElementById("results");
const resultsTitle = document.getElementById("results-title");
const resultsDetail = document.getElementById("results-detail");
const resultsList = document.getElementById("results-list");
const resultsComposureEl = document.getElementById("results-composure");
const habitEl = document.getElementById("habit");
const habitTitle = document.getElementById("habit-title");
const habitText = document.getElementById("habit-text");
const habitAdvice = document.getElementById("habit-advice");
const habitCalibrate = document.getElementById("habit-calibrate");
const againBtn = document.getElementById("again");
const closeResultsBtn = document.getElementById("close-results");
const replayEl = document.getElementById("replay");
const replayCanvas = document.getElementById("replay-canvas");
const replayOpenBtn = document.getElementById("replay-open");
const replayFullBtn = document.getElementById("replay-full");
const replayHighlightBtn = document.getElementById("replay-highlight");
const replaySaveBtn = document.getElementById("replay-save");
const replayCloseBtn = document.getElementById("replay-close");
const replayStatus = document.getElementById("replay-status");
const pathCircleEl = document.getElementById("path-circle");
const pathDaysEl = document.getElementById("path-days");
const pathTodayEl = document.getElementById("path-today");
const pathTitleEl = document.getElementById("path-title");
const pathQuoteEl = document.getElementById("path-quote");
const pathOpponentEl = document.getElementById("path-opponent");
const pathMessageEl = document.getElementById("path-message");
const pathBeginBtn = document.getElementById("path-begin");
const quizEl = document.getElementById("quiz");
const pathMapEl = document.getElementById("path-map");
const resetPathBtn = document.getElementById("reset-path");
const pathEl = document.getElementById("path");
const pathCalibrateBtn = document.getElementById("path-calibrate");
const sessionBarEl = document.getElementById("session-bar");
const sessionKindEl = document.getElementById("session-kind");
const sessionClockEl = document.getElementById("session-clock");
const sessionBlockEl = document.getElementById("session-block");
const sessionQuoteEl = document.getElementById("session-quote");
const sessionDetailEl = document.getElementById("session-detail");
const sessionStopBtn = document.getElementById("session-stop");

// The Path session being played, or null. Declared up here because the
// opponent's events and the frame loop look at it.
let pathSession = null;
// When the frame loop last tracked a new camera frame (null: none yet). A
// trial's tracking guard is fed "unseen" when frames stop coming.
let lastFrameAt = null;
const STALL_MS = 1000;

const MIN_VISIBILITY = 0.5;
const STANCE = "orthodox";

// Says something out loud, in the browser's own voice, but only the few
// lines voice.js allows ("Hands up", "Step back into view"); everything
// else is on screen. A new line cuts off the previous one. `calm` is for
// full sentences, spoken at normal speed.
function say(text, { calm = false } = {}) {
  if (!maySpeak(text) || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  const words = new SpeechSynthesisUtterance(text);
  words.rate = calm ? 1 : 1.4;
  const voice = currentVoice();
  if (voice) {
    words.voice = voice;
    words.lang = voice.lang;
  }
  if (synth.speaking || synth.pending) {
    // Some browsers drop a call-out made straight after a cancel.
    synth.cancel();
    setTimeout(() => synth.speak(words), 0);
  } else {
    synth.speak(words);
  }
}

// Shows the move in large letters over the video for a moment.
let flashTimer = null;
function flash(text) {
  flashEl.textContent = text;
  flashEl.classList.add("on");
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => flashEl.classList.remove("on"), 700);
}

const recentMoves = [];
function showMove(move) {
  recentMoves.unshift(move);
  recentMoves.length = Math.min(recentMoves.length, 6);
  movesEl.textContent = recentMoves.join("  \u2190  ");
}

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle("error", isError);
}

async function startCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
}

function isSeen(point) {
  return point && (point.visibility ?? 1) >= MIN_VISIBILITY;
}

// The camera picture is shown on its own; nothing is drawn over the boxer.
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// What the boxer needs in view for sparring: head, both shoulders, both hands.
function describeView(points) {
  if (!points) return "No one in view. Step into the frame.";
  const needed = ["nose", "leftShoulder", "rightShoulder", "leftWrist", "rightWrist"];
  const missing = needed.filter((name) => !isSeen(points[name]));
  if (missing.length === 0) return "Tracking: head, shoulders and both hands.";
  return "Can't see everything yet. Step back and keep your hands up.";
}

// Recording: saves tracked points to a file, so the move recognition can
// be tuned on real punches. It saves numbers only, no video.
//
// A guided recording also calls out a move every few seconds and saves
// which move was asked for when. That is the answer key for tuning.
const RECORD_COUNTDOWN_MS = 3000; // after you are in position
const IN_POSITION_MS = 1500;      // how long you must hold position first
const FAR_ENOUGH = 0.24;          // shoulders no wider than this share of the picture
const FREE_LENGTH_MS = 15000;

const DRILLS = {
  // Calibration: the recording is fitted on the device and never saved as a file.
  calibrate: { ...CALIBRATION_DRILL },
  // Every move called out by name, one every few seconds, four times round.
  all: {
    rounds: 4,
    moves: ["jab", "cross", "left hook", "right hook", "slip left", "slip right", "block"],
    file: "sparring-guided-recording.json",
  },
  // One punch at a time: the name is announced once, then each beep means
  // "throw it now". Nothing to think about, so every punch has a sure label.
  punches: {
    blocks: [
      { move: "jab", reps: 6 },
      { move: "cross", reps: 6 },
      { move: "left hook", reps: 6 },
      { move: "right hook", reps: 6 },
    ],
    file: "sparring-punch-recording.json",
  },
  // Body work: the four punches thrown to the body, then the body-shot
  // defence (a duck with a small drop of the elbows).
  body: {
    blocks: [
      { move: "body jab", reps: 6 },
      { move: "body cross", reps: 6 },
      { move: "body left hook", reps: 6 },
      { move: "body right hook", reps: 6 },
      { move: "duck", reps: 6 },
    ],
    file: "sparring-body-recording.json",
  },
  // Body hooks against slips: both move the head sideways, so they are
  // recorded together to tell them apart.
  hooks: {
    blocks: [
      { move: "liver hook", reps: 6 },
      { move: "side hook", reps: 6 },
      { move: "slip left", reps: 6 },
      { move: "slip right", reps: 6 },
    ],
    file: "sparring-hook-recording.json",
  },
};

let recording = null;

// Short sounds. Unlike the voice they play instantly, so they mark time exactly.
let audio = null;

// Sound can only be switched on from a button press, so call this in one.
function unlockSound() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!audio && AudioContext) audio = new AudioContext();
  if (audio && audio.state === "suspended") audio.resume();
}

function tone(pitch, seconds = 0.15, shape = "sine", loudness = 0.4) {
  if (!audio) return;
  const source = audio.createOscillator();
  const volume = audio.createGain();
  source.type = shape;
  source.frequency.value = pitch;
  volume.gain.setValueAtTime(loudness, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
  source.connect(volume).connect(audio.destination);
  source.start();
  source.stop(audio.currentTime + seconds);
}

const beep = () => tone(880);

function startRecording(drillName, onDone = null) {
  if (round) endRound("quit");
  closeReplay();
  resultsEl.hidden = true;
  stageEl.classList.remove("sparring");
  const drill = DRILLS[drillName];
  const guided = Boolean(drill);
  const plan = guided
    ? guidedPlan(drill)
    : { events: [], cues: [], blocks: [], lengthMs: FREE_LENGTH_MS };
  unlockSound();
  recording = {
    guided,
    countdown: Boolean(drill && drill.countdown),
    drill: drillName,
    file: guided ? drill.file : "sparring-recording.json",
    start: null,          // set once you are standing in position
    inPositionSince: null,
    lengthMs: plan.lengthMs,
    events: plan.events,
    cues: plan.cues,
    blocks: plan.blocks,
    nextEvent: 0,
    frames: [],
    moves: [],
    announced: false,
    onDone,
  };
  for (const button of recordButtons) button.disabled = true;
}

const round3 = (v) => Math.round(v * 1000) / 1000;
function compact(points) {
  const out = {};
  for (const [name, p] of Object.entries(points)) {
    if (name.endsWith("Hip")) continue;
    out[name] = [round3(p.x), round3(p.y), round3(p.z), round3(p.visibility ?? 1)];
  }
  return out;
}

// Far enough back that head, shoulders and both gloves fit, with room below
// the gloves for body punches and ducks.
function inPosition(points) {
  if (!points) return false;
  const needed = ["nose", "leftShoulder", "rightShoulder", "leftWrist", "rightWrist", "leftElbow", "rightElbow"];
  if (!needed.every((name) => isSeen(points[name]))) return false;
  const width = Math.abs(points.leftShoulder.x - points.rightShoulder.x);
  const lowest = Math.max(points.leftElbow.y, points.rightElbow.y);
  return width <= FAR_ENOUGH && lowest <= 0.8 && points.nose.y >= 0.08;
}

function record(frame, now) {
  if (!recording) return;

  // Nothing starts until you are standing where the camera can see you.
  if (recording.start === null) {
    if (!inPosition(frame && frame.image)) {
      recording.inPositionSince = null;
      setStatus("Step back until your head, both gloves and elbows are in view, with space below them.");
      return;
    }
    if (recording.inPositionSince === null) recording.inPositionSince = now;
    setStatus("Good. Hold still...");
    if (now - recording.inPositionSince < IN_POSITION_MS) return;
    recording.start = now + RECORD_COUNTDOWN_MS;
    flash("ready");
    return;
  }

  const elapsed = now - recording.start;
  if (elapsed < 0) {
    setStatus("Recording starts in " + Math.ceil(-elapsed / 1000) + "... get into your guard.");
    return;
  }
  if (!recording.announced) {
    recording.announced = true;
    if (!recording.guided) {
      flash("go");
    }
  }

  if (elapsed <= recording.lengthMs) {
    const event = recording.events[recording.nextEvent];
    if (event && elapsed >= event.t) {
      recording.nextEvent += 1;
      if (event.beep) beep();
      flash(event.show);
    }
    if (recording.guided) {
      const done = recording.cues.filter((cue) => cue.t <= elapsed).length;
      setStatus(
        (recording.blocks.length
          ? (recording.countdown
              ? "On 3, 2, 1 get set; on the beep throw the named move once, then back to guard. "
              : "Throw the named punch once on every beep, then return to guard. ")
          : "Do each move once when you hear it, then return to guard. ") +
          done + " of " + recording.cues.length + ".",
      );
    }
    recording.frames.push(
      frame
        ? { t: Math.round(elapsed), image: compact(frame.image), world: compact(frame.world) }
        : { t: Math.round(elapsed) },
    );
    return;
  }

  const data = {
    recordedAt: new Date().toISOString(),
    guided: recording.guided,
    drill: recording.drill,
    stance: STANCE,
    video: { width: video.videoWidth, height: video.videoHeight },
    cues: recording.cues,
    blocks: recording.blocks,
    moves: recording.moves,
    frames: recording.frames,
  };
  const name = recording.file;
  const onDone = recording.onDone;
  recording = null;
  flash("done");

  if (onDone) {
    for (const button of recordButtons) button.disabled = false;
    onDone(data);
    return;
  }

  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  link.download = name;
  link.click();
  for (const button of recordButtons) button.disabled = false;
}

recordBtn.addEventListener("click", () => startRecording(null));
guidedBtn.addEventListener("click", () => startRecording("all"));
punchesBtn.addEventListener("click", () => startRecording("punches"));
bodyBtn.addEventListener("click", () => startRecording("body"));
hooksBtn.addEventListener("click", () => startRecording("hooks"));

// Calibration: fit the detector to this boxer, keep the result on this device
// and show how well each move is now recognised.
// Reading window.localStorage itself throws when site data is blocked.
const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
})();
let profile = loadProfile(storage);

// The Path: saved progress, and the home panel that shows today's session.
let progress = loadProgress(storage);
let cameraOn = false;
// The weekly quote test. The pass is also kept here so blocked storage still
// lets the boxer through for the life of the page; `quiz` is the test in
// progress, kept across re-renders of the Path panel.
let passedWeek = loadPassedWeek(storage);
let quiz = null;
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const roman = (n) => ROMAN[n] || String(n);
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function renderPath() {
  const day = today(progress, localDate(new Date()));
  const { circle, ring } = day;
  const content = contentFor(circle, ring);
  pathCircleEl.textContent = "Circle " + roman(circle);
  pathDaysEl.textContent = "Training day " + Math.min(trainingDays(progress, circle) + (day.kind === "done" ? 0 : 1), 10) + " of 10";
  const at = ["earth", "water", "fire", "wind", "void"].indexOf(ring);
  pathMapEl.querySelectorAll(".ring-node").forEach((node, i) => {
    const state = i < at ? "done" : i === at ? "today" : "ahead";
    node.setAttribute("class", "ring-node " + state);
    node.querySelector(".mark").textContent = state === "done" ? "\u2713" : state === "today" ? "NOW" : "";
  });
  const kind = day.kind === "done" ? day.next.kind : day.kind;
  const lesson = kind === "lesson";
  pathTodayEl.textContent = (day.kind === "done" ? "Next" : "Today") + " \u00b7 " + capital(ring) + " \u00b7 " + capital(kind);
  pathTitleEl.textContent = lesson ? content.lesson.title : "The trial of " + capital(ring);
  const quote = content.lesson.quote;
  pathQuoteEl.hidden = !quote;
  pathQuoteEl.replaceChildren();
  if (quote) {
    const source = document.createElement("small");
    source.textContent = quote.source;
    pathQuoteEl.append("\u201c" + quote.text + "\u201d", source);
  }
  const opp = lesson ? content.lesson.round.opponent : content.trial.opponent;
  pathOpponentEl.replaceChildren();
  const name = document.createElement("b");
  name.textContent = opp.name;
  const about = document.createElement("span");
  about.textContent = opp.description;
  pathOpponentEl.append(name, about);

  let message = "";
  let canBegin = false;
  if (!cameraOn) message = "Start the camera to begin.";
  else if (!profile) message = "Calibrate first so the Path can read your punches.";
  else if (day.kind === "done") message = "Today's training is done. Next: " + capital(ring) + " " + day.next.kind + ".";
  else canBegin = true;
  pathMessageEl.textContent = message;
  // No profile yet: the Path's own Calibrate button sits by the message.
  pathCalibrateBtn.hidden = !(cameraOn && !profile);
  const testing = day.kind !== "done" && syncQuiz(localDate(new Date()));
  pathBeginBtn.hidden = !canBegin || testing;
  pathBeginBtn.textContent = lesson ? "Begin lesson" : "Begin trial";
  quizEl.hidden = !testing;
  if (testing) drawQuiz();
}

// Is the weekly test owed right now? Starts one (or keeps the one in progress)
// and returns true; false when it is passed or can't be built, so Begin works.
function syncQuiz(date) {
  const stored = loadPassedWeek(storage);
  if (stored && stored > (passedWeek || "")) passedWeek = stored;
  const week = weekStart(date);
  if (!isDue(passedWeek, date)) {
    quiz = null;
    return false;
  }
  if (quiz && quiz.week === week) return true;
  const questions = buildTest(metQuotes(progress));
  quiz = questions ? { week, round: questions, at: 0, missed: [], total: questions.length, retake: false, picked: null } : null;
  return !!quiz;
}

// focusFirst: only after the boxer pressed Next, never on a plain redraw
// (page load, camera start), which would scroll the page to the test.
function drawQuiz(focusFirst = false) {
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const q = quiz.round[quiz.at];
  const head = (quiz.retake ? "RETAKE" : "WEEKLY TEST") + " \u00b7 " + (quiz.at + 1) + " of " + quiz.total;
  const parts = [el("p", head, "quiz-head"), el("p", q.moment, "quiz-moment")];
  if (quiz.picked === null) {
    parts.push(el("p", "Which teaching fits?", "quiz-ask"));
    q.choices.forEach((index) => {
      const choice = el("button", "\u201c" + QUOTES[index] + "\u201d", "quiz-choice");
      choice.type = "button";
      choice.addEventListener("click", () => answerQuiz(index));
      parts.push(choice);
    });
  } else {
    const right = quiz.picked === q.quote;
    parts.push(
      el("p", right ? "\u2714 Right" : "\u2718 Not this one", "quiz-result " + (right ? "right" : "wrong")),
      el("p", "\u201c" + QUOTES[q.quote] + "\u201d", "quiz-answer"),
      el("p", "Why: " + q.why, "quiz-why")
    );
    const next = el("button", "Next \u2192", "quiz-next");
    next.type = "button";
    next.addEventListener("click", nextQuiz);
    parts.push(next);
  }
  quizEl.replaceChildren(...parts);
  if (focusFirst && quiz.picked === null) quizEl.querySelector(".quiz-choice")?.focus();
}

function answerQuiz(index) {
  if (!quiz || quiz.picked !== null) return;
  if (weekStart(localDate(new Date())) !== quiz.week) {
    renderPath();
    return;
  }
  quiz.picked = index;
  if (index !== quiz.round[quiz.at].quote) quiz.missed.push(quiz.round[quiz.at]);
  drawQuiz();
  const next = quizEl.querySelector(".quiz-next");
  if (next) next.focus();
}

function nextQuiz() {
  if (!quiz || quiz.picked === null) return;
  if (weekStart(localDate(new Date())) !== quiz.week) {
    renderPath();
    return;
  }
  quiz.picked = null;
  quiz.at++;
  if (quiz.at >= quiz.round.length) {
    if (quiz.missed.length) {
      // Only the missed ones come back, with the choices in a new order.
      quiz.round = quiz.missed.map((m) => reshuffle(m));
      quiz.missed = [];
      quiz.at = 0;
      quiz.total = quiz.round.length;
      quiz.retake = true;
    } else {
      passedWeek = quiz.week;
      savePassedWeek(storage, quiz.week);
      quiz = null;
      renderPath();
      return;
    }
  }
  drawQuiz(true);
}
renderPath();

// Resetting needs two clicks within four seconds (no pop-up).
let resetTimer = null;
resetPathBtn.addEventListener("click", () => {
  if (resetTimer === null) {
    resetPathBtn.textContent = "Press again to reset";
    resetTimer = setTimeout(() => {
      resetTimer = null;
      resetPathBtn.textContent = "Reset the Path";
    }, 4000);
    return;
  }
  clearTimeout(resetTimer);
  resetTimer = null;
  resetPathBtn.textContent = "Reset the Path";
  progress = newProgress();
  saveProgress(storage, progress);
  refreshUnlocked();
  renderPath();
});

// Back up and restore: a text code the boxer keeps himself (Notes, a message
// to himself, a file). It never leaves the device unless he copies it out.
const backupToggleBtn = document.getElementById("backup-toggle");
const backupEl = document.getElementById("backup");
const backupCodeEl = document.getElementById("backup-code");
const backupNoteEl = document.getElementById("backup-note");
const restoreCodeEl = document.getElementById("restore-code");
const restoreResultEl = document.getElementById("restore-result");
const restoreCalibrationEl = document.getElementById("restore-calibration");
const restoreGoBtn = document.getElementById("restore-go");
const NO_STORAGE = "This browser is blocking saved data for this page, so nothing can be backed up or restored here.";
let checkedBackup = null; // the read code waiting for Restore
let restoreTimer = null;

function fillBackupCode() {
  const code = makeBackup(storage);
  backupCodeEl.value = code;
  if (!storage) backupNoteEl.textContent = NO_STORAGE;
  else if (!readBackup(code).ok) backupNoteEl.textContent = "Nothing is saved on this device yet: calibrate or train first.";
  else backupNoteEl.textContent = "";
}

function setBackupOpen(open) {
  backupEl.hidden = !open;
  backupToggleBtn.setAttribute("aria-expanded", String(open));
  backupToggleBtn.textContent = open ? "Close back up" : "Back up";
  if (open) fillBackupCode();
}

// Hidden during a round or a Path session, like the other home controls.
function showBackupButton(show) {
  backupToggleBtn.hidden = !show;
  if (!show) setBackupOpen(false);
}

backupToggleBtn.addEventListener("click", () => setBackupOpen(backupEl.hidden));
document.getElementById("backup-new").addEventListener("click", () => {
  fillBackupCode();
  if (!backupNoteEl.textContent) backupNoteEl.textContent = "New code made from what this device holds now.";
});

document.getElementById("backup-copy").addEventListener("click", async () => {
  const code = backupCodeEl.value;
  try {
    await navigator.clipboard.writeText(code);
    backupNoteEl.textContent = "Copied. Paste it somewhere safe.";
  } catch {
    backupCodeEl.focus();
    backupCodeEl.select();
    backupCodeEl.setSelectionRange(0, code.length);
    backupNoteEl.textContent = "This browser would not copy it for you. The code is selected: copy it now.";
  }
});

document.getElementById("backup-file").addEventListener("click", () => {
  const blob = new Blob([backupCodeEl.value + "\n"], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "code-of-war-backup-" + localDate(new Date()) + ".txt";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  backupNoteEl.textContent = "Saved as a file (check your downloads).";
});

function resetRestoreButton() {
  clearTimeout(restoreTimer);
  restoreTimer = null;
  restoreGoBtn.textContent = "Restore";
}

// Restore is only offered for a checked code that has something to write.
function syncRestoreButton() {
  resetRestoreButton();
  const calibration = restoreCalibrationEl.checked;
  const writes = checkedBackup
    ? Object.keys(checkedBackup.has).filter((k) => checkedBackup.has[k] && (calibration || k !== "calibration"))
    : [];
  restoreGoBtn.disabled = !storage || writes.length === 0;
  return writes.length;
}

function showRestoreResult(lines) {
  restoreResultEl.replaceChildren();
  for (const line of lines) {
    const p = document.createElement("span");
    p.textContent = line;
    restoreResultEl.append(p);
  }
}

document.getElementById("restore-check").addEventListener("click", () => {
  const parsed = readBackup(restoreCodeEl.value);
  checkedBackup = parsed.ok ? parsed : null;
  const writes = syncRestoreButton();
  const lines = parsed.ok ? [parsed.summary, ...parsed.warnings] : [parsed.error];
  if (parsed.ok && !storage) lines.push(NO_STORAGE);
  else if (parsed.ok && writes === 0) lines.push("With calibration unticked there is nothing else to restore.");
  showRestoreResult(lines);
});

restoreCodeEl.addEventListener("input", () => {
  checkedBackup = null;
  syncRestoreButton();
  restoreResultEl.replaceChildren();
});
restoreCalibrationEl.addEventListener("change", () => {
  if (checkedBackup && syncRestoreButton() === 0) {
    showRestoreResult([checkedBackup.summary, "With calibration unticked there is nothing else to restore."]);
  } else if (checkedBackup) {
    showRestoreResult([checkedBackup.summary, ...checkedBackup.warnings]);
  }
});

// Replacing this device's progress needs two presses within four seconds,
// like Reset the Path. Then the page reloads so everything reads it afresh.
restoreGoBtn.addEventListener("click", () => {
  if (!checkedBackup) return;
  if (!storage) {
    showRestoreResult([NO_STORAGE]);
    return;
  }
  if (restoreTimer === null) {
    // Short enough for one line on a phone; the line above says the rest.
    restoreGoBtn.textContent = "Press again to replace";
    showRestoreResult([checkedBackup.summary, "Pressing again replaces this device's progress with this code."]);
    restoreTimer = setTimeout(() => {
      resetRestoreButton();
      if (checkedBackup) showRestoreResult([checkedBackup.summary, ...checkedBackup.warnings]);
    }, 4000);
    return;
  }
  resetRestoreButton();
  if (restoreBackup(storage, checkedBackup, { calibration: restoreCalibrationEl.checked })) {
    showRestoreResult(["Restored. Reloading..."]);
    location.reload();
  } else {
    showRestoreResult(["This browser would not save it (storage may be full or blocked), so nothing was changed."]);
  }
});

// The voice the app speaks with: the one picked on the setup screen, or a male
// voice found automatically. The browser lists its voices a moment after the
// page loads, so the picker fills in when they arrive.
const voicePickEl = document.getElementById("voice-pick");
const voiceTestBtn = document.getElementById("voice-test");
let voiceName = loadVoiceName(storage);
const listVoices = () => ("speechSynthesis" in window ? window.speechSynthesis.getVoices() : []);
function currentVoice() {
  return pickVoice(listVoices(), voiceName);
}
function fillVoicePicker() {
  const voices = listVoices();
  const auto = pickVoice(voices, null);
  voicePickEl.replaceChildren();
  const first = document.createElement("option");
  first.value = "";
  first.textContent = auto ? "Automatic: " + auto.name : "Automatic (browser default)";
  voicePickEl.append(first);
  for (const voice of voices) {
    const option = document.createElement("option");
    option.value = voice.name;
    option.textContent = voice.name + " (" + voice.lang + ")";
    voicePickEl.append(option);
  }
  voicePickEl.value = voices.some((voice) => voice.name === voiceName) ? voiceName : "";
}
voicePickEl.addEventListener("change", () => {
  voiceName = voicePickEl.value || null;
  saveVoiceName(storage, voiceName);
  say("Hands up.", { calm: true });
});
voiceTestBtn.addEventListener("click", () => say("Hands up.", { calm: true }));
if ("speechSynthesis" in window) window.speechSynthesis.addEventListener("voiceschanged", fillVoicePicker);
fillVoicePicker();
let rebuildDetector = () => {};
let workingOut = false;
let resultsMode = "round"; // "round" or "calibration": what #again does

const moveLabel = (cue) => {
  const name = CUE_TO_MOVE[cue] ?? cue;
  return name.charAt(0).toUpperCase() + name.slice(1);
};

function startCalibration() {
  sparBtn.disabled = true;
  startRecording("calibrate", (data) => {
    workingOut = true;
    for (const button of recordButtons) button.disabled = true;
    setStatus("Working it out...");
    // Let the browser paint the message before the fit blocks the page.
    requestAnimationFrame(() =>
      setTimeout(() => {
        try {
          const fit = fitTuning(data, STANCE);
          const guard = measureGuard(data);
          profile = {
            version: 1,
            calibratedAt: new Date().toISOString(),
            stance: STANCE,
            tuning: fit.tuning,
            guard,
            scores: fit.after.perMove,
          };
          const saved = saveProfile(storage, profile);
          renderPath();
          rebuildDetector();
          showCalibrationReport(profile, saved, guard !== null && guard !== undefined);
        } catch (err) {
          console.error(err);
          setStatus("Calibration could not finish. Try again.", true);
        } finally {
          workingOut = false;
          for (const button of recordButtons) button.disabled = false;
          sparBtn.disabled = false;
        }
      }, 50),
    );
  });
}

function showCalibrationReport(done, saved, guardSeen = true) {
  resultsMode = "calibration";
  habitEl.hidden = true;
  againBtn.hidden = false;
  againBtn.textContent = "Recalibrate";
  resultsTitle.textContent = "Calibration";
  resultsDetail.textContent =
    (saved ? "Saved on this device." : "Couldn't save on this device. It will apply until you close the page.") +
    (guardSeen ? "" : " Couldn't see your guard clearly. Recalibrate to turn on guard tracking.");
  replayOpenBtn.hidden = true;
  showComposure([]);
  resultsList.innerHTML = "";
  for (const { move } of CALIBRATION_DRILL.blocks) {
    const score = done.scores?.[move] ?? { hit: 0, total: 0 };
    const row = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = moveLabel(move);
    dd.textContent = score.hit + " / " + score.total + (score.hit < 5 ? " \u00b7 weak" : "");
    row.append(dt, dd);
    resultsList.append(row);
  }
  resultsEl.hidden = false;
  setStatus("Calibration done.");
}

calibrateBtn.addEventListener("click", startCalibration);

// Sparring: the opponent, what you see and hear when things happen, and the score.
let sparring = false;
let hitTimer = null;

// The round being recorded for the replay, and the last finished one.
let recorder = null;
let lastSession = null;

// The rattle face: how rattled the opponent looks (round.rattle) and how well
// you kept your composure (round.composure), fed by the fight's events. Both
// run on the round's own clock, so a paused Path round doesn't rattle him further.
const FLINCH_MS = 250;   // the head jerks back when he loses ground
const FLICKER_MS = 160;  // the eyes flicker as he winds up (not in a silent arena)
const TWITCH_MS = 120;   // a brief twitch, now and then, in the last stretch
const TWITCH_LEVEL = 80;
const reducedMotion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

// The time on a round's own clock: `now` less the stretches it was paused.
function roundTime(r, now) {
  const at = r.pausedAt ?? now;
  return at - r.pauses.reduce((sum, [from, to]) => sum + (to - from), 0);
}

function feedRattle(event) {
  if (!round?.rattle || round.pausedAt !== null) return;
  const now = performance.now();
  const t = roundTime(round, now);
  const { rattle, composure } = round;
  if (event.type === "windup") {
    if (!round.arena?.silentWindup) round.flickerUntil = now + FLICKER_MS;
  } else if (event.type === "strike") {
    if (event.result === "hit") {
      rattle.onHit(t);
    } else {
      rattle.onAvoided(t);
      round.pulledAt = now;
    }
  } else if (event.type === "landed") {
    rattle.onPunch(t);
    rattle.onLanded(t);
    round.pulledAt = now;
    composure.punch(t);
  } else if (event.type === "blocked") {
    rattle.onPunch(t);
    rattle.onBlocked(t);
    composure.punch(t);
  }
}

// What drawOpponent needs for the face this frame. Outside a round: calm.
function faceView(now) {
  const r = round;
  if (!r?.rattle) return { level: 0, flinch: 0, flicker: false, twitch: 0 };
  const t = roundTime(r, now);
  const level = r.rattle.level(t);
  const flinch = r.rattle.flinching(t) ? Math.max(0, 1 - (now - r.pulledAt) / FLINCH_MS) : 0;
  let twitch = 0;
  if (level >= TWITCH_LEVEL && !reducedMotion?.matches) {
    if (now >= r.twitch.next) {
      r.twitch = { from: now, amount: (Math.random() - 0.5) * 0.1, next: now + 2000 + Math.random() * 3000 };
    }
    if (now - r.twitch.from < TWITCH_MS) twitch = r.twitch.amount;
  }
  return { level, flinch, flicker: now < r.flickerUntil, twitch };
}

// The composure line for a finished round, or "" (no rattle, or too short).
function composureLine(r, endedAt) {
  if (!r.rattle) return "";
  r.rattle.level(endedAt); // settles the clock, so peak() counts up to the bell
  const { score, line } = r.composure.result(endedAt, r.rattle.peak());
  return score === null ? line : "Composure " + score + " / 100 · " + line;
}

// The composure lines under the round's numbers (none: hidden).
function showComposure(lines) {
  resultsComposureEl.replaceChildren();
  for (const line of lines) {
    const p = document.createElement("p");
    p.textContent = line;
    resultsComposureEl.append(p);
  }
  resultsComposureEl.hidden = lines.length === 0;
}

const opponent = createOpponent({
  onEvent(event) {
    if (round && recorder) recorder.event(performance.now() - round.startedAt, event);
    if (ronin) ronin.onOpponentEvent(event);
    if (round?.counted) pathSession?.metrics.event(event);
    feedRattle(event);
    if (event.type === "windup") {
      // Warning: a punch is coming. A low tone means it is going to the body.
      if (!round?.silent) tone(event.target === "body" ? 260 : 520, 0.18, "square", 0.25);
    } else if (event.type === "open") {
      tone(1320, 0.12);                // its guard is down: hit it
    } else if (event.type === "recover") {
      flash("counter!");               // it missed and is exposed
      tone(1320, 0.12);
    } else if (event.type === "strike") {
      if (event.result === "hit") {
        flash(event.target === "body" ? "body hit!" : "hit!");
        tone(110, 0.35, "sawtooth", 0.5);
        stageEl.classList.add("hit");
        clearTimeout(hitTimer);
        hitTimer = setTimeout(() => stageEl.classList.remove("hit"), 250);
      } else {
        flash(event.result + "!");
        tone(700, 0.1);
      }
    } else if (event.type === "landed") {
      if (round) round.thrown += 1;
      flash(event.where && event.where !== "head" && round && round.level !== "easy" ? event.where + "!" : "landed!");
      tone(1760, 0.2, "triangle", 0.5);
    } else if (event.type === "blocked") {
      if (round) round.thrown += 1;
      tone(300, 0.08, "square", 0.2);
    } else if (event.type === "stopped") {
      endRound("stopped");
      return;
    }
    showScore();
  },
});

// The round: its clock, bell and results.
// { mode, level, arena, overrides, silent, lengthMs, startedAt, endsAt, lastSecond,
//   thrown, label, onEnd, scored, counted, pausedAt, pauses }
// pausedAt/pauses: a Path round's clock stopped (tracking lost, tab hidden);
// pauses is the list of finished [from, to] stretches, left out of its numbers.
let round = null;

const clockText = (ms) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
};

function bell(times) {
  for (let i = 0; i < times; i++) setTimeout(() => tone(1175, 0.7, "triangle", 0.5), i * 350);
}

function showScore() {
  if (!round) return;
  const s = opponent.score();
  const left = round.endsAt - performance.now();
  const parts =
    round.mode === "defense"
      ? ["Avoided " + s.avoided, clockText(left), "Hits " + s.taken + " of " + MAX_HITS]
      : ["Landed " + s.landed + "  Avoided " + s.avoided, clockText(left), "Hits taken " + s.taken];
  scoreEl.innerHTML = "";
  parts.forEach((text, i) => {
    const part = document.createElement("span");
    part.textContent = text;
    if (i === 1) part.className = left <= 10000 ? "clock last" : "clock";
    scoreEl.append(part);
  });
}

// The guard watcher exists only during a round, and only with a calibrated guard.
let guardWatcher = null;
// The Ronin hunts your habits during a round.
let ronin = null;
const RONIN_PUNCHES = new Set(["jab", "cross", "left hook", "right hook", "chest shot", "liver shot", "side shot"]);
const HABIT_NAMES = {
  "other hand down": "Other hand down while punching",
  "guard down": "Guard down",
  "slow return": "Slow hands back",
  tired: "Tiring late in the round",
};
let lastHandsUp = -Infinity;
const HANDS_UP_GAP_MS = 4000;

const MAX_HITS = 5; // matches the opponent's maxHits for defense mode

// The sparring setup: what you fight, where, how hard, for how long.
const DIFFICULTY_NAMES = { easy: "Easy", medium: "Medium", hard: "Hard", master: "Master" };
const DIFFICULTY_NOTES = {
  easy: "A full second of warning, one punch at a time. It hunts your habits now and then.",
  medium: "Technical: one target open at a time, some counters. It hunts your habits half the time.",
  hard: "Half-second warnings, body shots, counters and combinations. It hunts your habits every time.",
  master: "Hard, faster still, and it never stops going after your weakest habit.",
};
const MODE_NAMES = { spar: "Sparring", defense: "Defense" };

let unlocked = unlockedOpponents(progress);
let choices = loadChoices(storage, unlocked);

// Every Path opponent that can appear in the roster: Circle I's five (locked
// until their ring is beaten), then later-circle ones once unlocked.
const PATH_OPPONENTS = new Map();
for (const circle of CIRCLES) {
  for (const content of circle) {
    if (!PATH_OPPONENTS.has(content.trial.opponent.id)) PATH_OPPONENTS.set(content.trial.opponent.id, content.trial.opponent);
  }
}
const FIRST_CIRCLE_IDS = CIRCLES[0].map((c) => c.trial.opponent.id);

function opponentCard(tag, name, text) {
  const card = document.createElement(tag);
  const face = document.createElement("span");
  face.className = "face";
  face.setAttribute("aria-hidden", "true");
  const body = document.createElement("span");
  const b = document.createElement("b");
  b.textContent = name;
  const note = document.createElement("span");
  note.textContent = text;
  body.append(b, note);
  card.className = "opp";
  card.append(face, body);
  return card;
}

// The roster is rebuilt only when the unlocked list changes; choosing an
// opponent just moves the highlight, so keyboard focus stays where it is.
let rosterKey = null;
function renderRoster() {
  const key = unlocked.join(",");
  if (key !== rosterKey) {
    rosterKey = key;
    rosterEl.replaceChildren();
    const select = (id, card) => {
      card.dataset.id = id;
      card.type = "button";
      card.addEventListener("click", () => {
        choices.opponent = id;
        remember();
      });
      rosterEl.append(card);
    };
    select("ronin", opponentCard("button", "The Ronin", "Hunts your habits"));
    const shown = [...FIRST_CIRCLE_IDS, ...unlocked.filter((id) => !FIRST_CIRCLE_IDS.includes(id))];
    for (const id of shown) {
      const o = PATH_OPPONENTS.get(id);
      if (unlocked.includes(id)) {
        // What it adds on top of the difficulty you pick, not its Path settings.
        select(id, opponentCard("button", o.name, o.sparLine));
      } else {
        const ring = RINGS[FIRST_CIRCLE_IDS.indexOf(id)];
        const card = opponentCard("div", o.name, "Beat " + ring[0].toUpperCase() + ring.slice(1) + " to unlock");
        card.classList.add("locked");
        card.setAttribute("aria-disabled", "true");
        rosterEl.append(card);
      }
    }
  }
  for (const card of rosterEl.children) {
    if (!card.dataset.id) continue;
    const on = card.dataset.id === choices.opponent;
    card.classList.toggle("on", on);
    card.setAttribute("aria-pressed", String(on));
  }
}

// After a trial is recorded (or progress is reset): what is unlocked now.
function refreshUnlocked() {
  unlocked = unlockedOpponents(progress);
  if (choices.opponent !== "ronin" && !unlocked.includes(choices.opponent)) choices.opponent = "ronin";
  showSetup();
}

function remember() {
  if (storage) saveChoices(storage, choices);
  showSetup();
}

function fillChips(el, items, current, key) {
  el.replaceChildren();
  for (const [value, label] of items) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.classList.toggle("on", value === current);
    b.setAttribute("aria-pressed", String(value === current));
    b.addEventListener("click", () => {
      choices[key] = value;
      remember();
    });
    el.append(b);
  }
}

// The arena thumbnails are drawn once, here.
for (const a of ARENAS) {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.id = a.id;
  const c = document.createElement("canvas");
  c.setAttribute("aria-hidden", "true"); // the button's name is the arena name below it
  c.width = 160;
  c.height = 90;
  drawArena(c.getContext("2d"), a.id, 160, 90);
  const name = document.createElement("span");
  name.textContent = a.name;
  b.append(c, name);
  b.addEventListener("click", () => {
    choices.arena = a.id;
    remember();
  });
  arenaThumbsEl.append(b);
}

function showSetup() {
  renderRoster();
  const arena = arenaById(choices.arena);
  for (const b of arenaThumbsEl.children) {
    const on = b.dataset.id === arena.id;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  }
  arenaRulesEl.replaceChildren();
  for (const rule of arena.rules) {
    const row = document.createElement("div");
    const mark = document.createElement("i");
    mark.textContent = "\u25b8";
    const text = document.createElement("span");
    text.textContent = rule;
    row.append(mark, text);
    arenaRulesEl.append(row);
  }
  fillChips(difficultyEl, Object.entries(DIFFICULTY_NAMES), choices.difficulty, "difficulty");
  difficultyNoteEl.textContent = DIFFICULTY_NOTES[choices.difficulty];
  fillChips(minutesEl, [1, 2, 3].map((m) => [m, m + " min"]), choices.minutes, "minutes");
  fillChips(modeEl, Object.entries(MODE_NAMES), choices.mode, "mode");
  sparBtn.textContent = round
    ? "Stop round"
    : "Start sparring \u00b7 " + arena.name + " \u00b7 " + DIFFICULTY_NAMES[choices.difficulty] + " \u00b7 " + choices.minutes + " min";
}
showSetup();

// The arena is painted at the stage's real pixel size, so it stays sharp.
let shownArena = null;
function drawArenaBehind() {
  if (round) shownArena = round.arena.id;
  if (!shownArena) return;
  const box = stageEl.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.max(1, Math.round(box.width * dpr));
  const height = Math.max(1, Math.round(box.height * dpr));
  arenaCanvas.width = width;
  arenaCanvas.height = height;
  drawArena(arenaCanvas.getContext("2d"), shownArena, width, height);
}
window.addEventListener("resize", drawArenaBehind);

// The fight screen: while a sparring round or a Path session runs, the body
// carries "fighting" (a sideways phone then gives the ring the whole screen,
// see style.css) and the screen is kept awake where the browser allows it.
let wakeLock = null;
async function keepAwake() {
  if (wakeLock || !navigator.wakeLock || document.visibilityState !== "visible") return;
  try {
    const lock = await navigator.wakeLock.request("screen");
    // Another request may have won meanwhile, or the fight may be over.
    if (wakeLock || !document.body.classList.contains("fighting")) {
      lock.release().catch(() => {});
      return;
    }
    wakeLock = lock;
    lock.addEventListener("release", () => {
      if (wakeLock === lock) wakeLock = null;
    });
  } catch {
    // Not allowed or not supported: the screen may dim, nothing else changes.
  }
}
function letSleep() {
  const lock = wakeLock;
  wakeLock = null;
  if (lock) lock.release().catch(() => {});
}
function syncFighting() {
  const on = Boolean(pathSession || round);
  showBackupButton(!on);
  if (document.body.classList.contains("fighting") === on) return;
  document.body.classList.toggle("fighting", on);
  if (on) keepAwake();
  else letSleep();
  drawArenaBehind(); // the stage may have changed size
}
// The browser drops the lock when the page is hidden: ask again on return.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && document.body.classList.contains("fighting")) keepAwake();
});

// Today's free sparring round, from the setup choices: the arena's rules, the
// opponent wising up after one landed punch, the Ronin, and no wind-up tone
// in the Night dojo.
function sparringRoundOptions() {
  const arena = arenaById(choices.arena);
  const pathOpponent = choices.opponent === "ronin" ? null : PATH_OPPONENTS.get(choices.opponent) ?? null;
  const base = { ...fightOverrides(choices.difficulty, arena.id), wiseAfter: 1 };
  // A Path opponent: the difficulty first, then its own character, then the arena's rules.
  const overrides = pathOpponent
    ? {
        ...pathOpponent.overrides,
        ...fightOverrides(choices.difficulty, arena.id, {
          [choices.difficulty]: { ...LEVELS[choices.difficulty], ...pathOpponent.overrides },
        }),
        wiseAfter: 1,
      }
    : base;
  return {
    mode: choices.mode,
    level: choices.difficulty,
    overrides,
    lengthMs: choices.minutes * 60000,
    arena,
    silent: arena.silentWindup,
    ronin: !pathOpponent,
    opponentName: pathOpponent ? pathOpponent.name : null,
    rattle: { ...strengthFor({ difficulty: choices.difficulty, arena }), boost: 1 },
  };
}

// The guard watcher: "Hands up" calls (at most one every few seconds), and
// what it sees goes to the Ronin when there is one.
function createHandsUpWatcher() {
  if (!profile?.guard) return null;
  return createGuardWatcher({
    guard: profile.guard,
    stance: STANCE,
    onEvent(event) {
      if (event.type === "guard down" && round?.rattle && round.pausedAt === null) {
        const t = roundTime(round, event.time);
        round.rattle.onGuardDown(t);
        round.composure.guardDown(t);
      }
      if (ronin) {
        const aim = ronin.onGuardEvent(event);
        if (aim) opponent.aim(aim, event.time);
      }
      if (event.type !== "guard down" && event.type !== "other hand down") return;
      if ((!round && !pathSession) || event.time - lastHandsUp < HANDS_UP_GAP_MS) return;
      lastHandsUp = event.time;
      say("Hands up", { calm: true });
      flash("hands up");
    },
  });
}

// options: { mode, level, overrides, lengthMs, arena, silent, ronin, label, onEnd, rattle }
//   onEnd(why, score, guardSummary, rows, composure): called instead of showing the results panel.
//   rattle: { start, end, boost }: the face's strength this round (none: a calm face).
//   scored: its guard summary counts toward a trial (Path only).
//   counted: the opponent's events go to the Path session's metrics.
function startRound(options = sparringRoundOptions()) {
  const {
    mode, level, overrides = {}, lengthMs, arena,
    silent = false, ronin: withRonin = false, label = null, opponentName = null, onEnd = null,
    scored = false, counted = false, rattle = null,
  } = options;
  unlockSound();
  const now = performance.now();
  round = {
    mode,
    level,
    arena,
    lengthMs,
    startedAt: now,
    endsAt: now + lengthMs,
    overrides,
    silent,
    label,
    opponentName,
    onEnd,
    scored,
    counted,
    pausedAt: null,
    pauses: [],
    lastSecond: null,
    thrown: 0, // punches thrown at the opponent, landed or blocked
    rattle: rattle
      ? createRattle({ start: rattle.start, end: rattle.end, lengthMs, startedAt: now, boost: rattle.boost ?? 1, idle: mode !== "defense" })
      : null,
    composure: rattle ? createComposure({ startedAt: now, lengthMs }) : null,
    pulledAt: -Infinity,     // when he last lost ground (the flinch)
    flickerUntil: -Infinity, // his eyes flicker until then
    twitch: { from: -Infinity, amount: 0, next: now + 2000 },
  };
  // The 3D replay is only offered after free sparring.
  recorder = onEnd
    ? null
    : createSession({
        mode: round.mode,
        level: round.level,
        stance: STANCE,
        aspect: video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9,
      });
  closeReplay();
  lastHandsUp = -Infinity;
  ronin = withRonin
    ? createRonin({
        difficulty: round.level,
        startedAt: round.startedAt,
        endsAt: round.endsAt,
        counters: ({ ...LEVELS[round.level], ...round.overrides }).counterChance > 0,
      })
    : null;
  guardWatcher = createHandsUpWatcher();
  sparring = true;
  resultsEl.hidden = true;
  sparringEl.classList.add("in-round");
  stageEl.classList.add("sparring");
  syncFighting();
  drawArenaBehind();
  scoreEl.hidden = false;
  sparBtn.textContent = "Stop round";
  pathBeginBtn.disabled = true; // Begin would end this round
  toolsEl.hidden = true;
  opponent.setLevel(round.level, round.overrides);
  opponent.start(now, { mode: round.mode, durationMs: lengthMs });
  bell(1);
  flash(round.mode === "defense" ? "defend" : "fight");
  showScore();
}

// The numbers shown after a round. g: the guard watcher's summary, or null.
function roundRows(finished, s, lasted, g) {
  const faced = s.avoided + s.taken;
  const rows =
    finished.mode === "defense"
      ? [["Avoided", s.avoided], ["Hits taken", s.taken], ["Defence", faced ? Math.round((100 * s.avoided) / faced) + "%" : "-"], ["Lasted", clockText(lasted)]]
      : [
          ["Landed", s.landed],
          ["Accuracy", finished.thrown ? Math.round((100 * s.landed) / finished.thrown) + "%" : "-"],
          ["Defence", faced ? Math.round((100 * s.avoided) / faced) + "%" : "-"],
          ["Hits taken", s.taken],
        ];
  if (g) {
    const c = (type) => g.counts[type] ?? 0;
    rows.push(
      ["Guard dropped", c("guard down")],
      ["Other hand down", c("other hand down")],
      ["Slow hands back", c("slow return")],
      ["Punches/min", Math.round(g.punchRate.first) + " \u2192 " + Math.round(g.punchRate.last)],
      ["Guard, last third", g.guardHeight.last - g.guardHeight.first < 0.1 ? "held" : "lower"],
    );
  }
  return rows;
}

// The guard watcher's summary for a round, leaving out any paused stretches
// (the counts are added up over the stretches the round actually ran).
function roundGuardSummary(watcher, finished, until) {
  const whole = watcher.summary(finished.startedAt, until);
  if (!finished.pauses.length) return whole;
  const counts = {};
  let from = finished.startedAt;
  for (const [pauseFrom, pauseTo] of [...finished.pauses, [until, until]]) {
    for (const [type, n] of Object.entries(watcher.summary(from, pauseFrom).counts)) counts[type] = (counts[type] ?? 0) + n;
    from = pauseTo;
  }
  return { ...whole, counts };
}

function showRows(rows) {
  resultsList.innerHTML = "";
  for (const [label, value] of rows) {
    const row = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = label;
    dd.textContent = value;
    row.append(dt, dd);
    resultsList.append(row);
  }
}

// why: "time" (the clock ran out), "stopped" (too many hits), "quit" (you stopped it)
function endRound(why) {
  if (!round) return;
  const finished = round;
  // Where the round's own time stopped: now, the bell, or the start of a pause.
  const until = finished.pausedAt ?? Math.min(performance.now(), finished.endsAt);
  const pausedMs = finished.pauses.reduce((sum, [from, to]) => sum + (to - from), 0);
  const lasted = until - finished.startedAt - pausedMs;
  const composure = composureLine(finished, finished.startedAt + lasted);
  const s = opponent.score();
  opponent.stop();
  if (recorder && why !== "quit") lastSession = recorder.finish(s, lasted);
  recorder = null;
  const watcher = guardWatcher;
  guardWatcher = null;
  const habits = ronin ? ronin.summary() : null;
  ronin = null;
  round = null;
  sparring = false;
  syncFighting(); // a Path session keeps it on between its rounds
  pathBeginBtn.disabled = false;
  sparringEl.classList.remove("in-round");
  stageEl.classList.remove("hit");
  scoreEl.hidden = true;
  showSetup();

  // A Path round: the session decides what happens next.
  if (finished.onEnd) {
    if (why !== "quit") bell(3);
    const g = watcher ? roundGuardSummary(watcher, finished, until) : null;
    finished.onEnd(why, s, g, roundRows(finished, s, lasted, g), composure);
    return;
  }

  toolsEl.hidden = false;

  if (why === "quit") {
    stageEl.classList.remove("sparring");
    habitEl.hidden = true;
    return;
  }

  bell(3);
  const g = watcher ? roundGuardSummary(watcher, finished, until) : null;
  const rows = roundRows(finished, s, lasted, g);
  resultsMode = "round";
  replayOpenBtn.hidden = false;
  againBtn.hidden = false;
  againBtn.textContent = "Go again";
  resultsTitle.textContent = why === "stopped" ? "Round stopped" : "Round over";
  resultsDetail.textContent = finished.label ??
    (finished.mode === "defense" ? "Defense" : "Sparring") + " / " + (finished.opponentName ? finished.opponentName + " / " : "") + finished.arena.name + " / " +
    DIFFICULTY_NAMES[finished.level] + " / " + clockText(finished.lengthMs) + (why === "stopped" ? " / too many hits" : "");
  showRows(rows);
  showComposure(composure ? [composure] : []);
  showHabit(habits, !!watcher);
  resultsEl.hidden = false;
}

// The card that says which habit the Ronin hunted.
function showHabit(habits, hasGuard) {
  if (!habits) {
    habitEl.hidden = true;
    return;
  }
  const top = habits.top;
  habitTitle.textContent = top ? "The habit it hunted" : "The Ronin";
  habitText.textContent = top
    ? (HABIT_NAMES[top.habit] ?? top.habit) + ": hunted " + top.hunted + (top.hunted === 1 ? " time, " : " times, ") + top.punished + " landed."
    : hasGuard
      ? "Clean guard. The Ronin found nothing to hunt."
      : "The Ronin found nothing to hunt.";
  habitAdvice.textContent = top ? top.advice : "";
  habitAdvice.hidden = !top;
  habitCalibrate.hidden = hasGuard;
  habitEl.hidden = false;
}

// Keeps the clock moving and rings the bell when time is up.
function tickRound(now) {
  if (!round || round.pausedAt !== null) return;
  const left = round.endsAt - now;
  if (left <= 0) {
    endRound("time");
    return;
  }
  if (ronin) {
    const t = ronin.tick(now);
    if (t) {
      const merged = { ...LEVELS[round.level], ...round.overrides };
      opponent.setLevel(round.level, {
        ...round.overrides,
        guardMinMs: Math.max(200, Math.round(merged.guardMinMs * t.pressure)),
        guardMaxMs: Math.max(200, Math.round(merged.guardMaxMs * t.pressure)),
      });
    }
  }
  const second = Math.ceil(left / 1000);
  if (second !== round.lastSecond) {
    round.lastSecond = second;
    if (second === 10) tone(880, 0.25, "square", 0.3); // ten seconds left
    showScore();
  }
}

// The 3D replay of the last round: watch it, or save it as a video.
let player = null; // { replay, mode, plan, startedAt, saving }

function playReplay(mode) {
  if (!player) return;
  player.mode = mode;
  player.startedAt = performance.now();
  replayFullBtn.classList.toggle("on", mode === "full");
  replayHighlightBtn.classList.toggle("on", mode === "highlight");
}

function openReplay() {
  if (!lastSession) return;
  player = {
    replay: createReplay(replayCanvas, lastSession),
    plan: highlightPlan(pickHighlights(lastSession)),
    mode: "full",
    startedAt: 0,
    saving: null,
  };
  resultsEl.hidden = true;
  replayEl.hidden = false;
  replayStatus.textContent = "";
  playReplay("highlight");
  requestAnimationFrame(replayLoop);
}

function closeReplay() {
  if (player && player.saving) player.saving.stop();
  player = null;
  replayEl.hidden = true;
}

function replayLoop(now) {
  if (!player) return;
  const length = player.mode === "full" ? player.replay.lengthMs : player.plan.lengthMs;
  let clip = now - player.startedAt;
  if (clip >= length) {
    if (player.saving) {
      player.saving.stop(); // the video is complete
      player.saving = null;
    }
    player.startedAt = now; // play it again from the top
    clip = 0;
  }
  if (player.mode === "full") {
    player.replay.draw(clip, { title: "full round" });
  } else {
    const shot = player.plan.at(clip);
    player.replay.draw(shot.t, { orbit: shot.orbit, zoom: shot.zoom, title: "highlight" });
  }
  if (player.saving) {
    replayStatus.textContent =
      "Recording " + Math.round((100 * clip) / length) + "%. Keep this tab open and in front.";
  }
  requestAnimationFrame(replayLoop);
}

// Films the replay canvas as it plays through once, then downloads the file.
function saveReplay() {
  if (!player || player.saving) return;
  if (!window.MediaRecorder || !replayCanvas.captureStream) {
    replayStatus.textContent = "This browser cannot save video. Try Chrome or Edge.";
    return;
  }
  const formats = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  const format = formats.find((f) => MediaRecorder.isTypeSupported(f));
  if (!format) {
    replayStatus.textContent = "This browser cannot save video. Try Chrome or Edge.";
    return;
  }
  const mode = player.mode;
  const chunks = [];
  const film = new MediaRecorder(replayCanvas.captureStream(30), { mimeType: format, videoBitsPerSecond: 6000000 });
  film.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
  film.onstop = () => {
    for (const b of [replayFullBtn, replayHighlightBtn, replaySaveBtn]) b.disabled = false;
    if (chunks.length === 0) {
      replayStatus.textContent = "Nothing was recorded.";
      return;
    }
    const ending = format.startsWith("video/mp4") ? "mp4" : "webm";
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(chunks, { type: format }));
    link.download = "code-of-war-" + (mode === "full" ? "round" : "highlight") + "." + ending;
    link.click();
    replayStatus.textContent = "Saved " + link.download + " to your downloads.";
  };
  for (const b of [replayFullBtn, replayHighlightBtn, replaySaveBtn]) b.disabled = true;
  player.saving = film;
  player.startedAt = performance.now(); // film it from the first frame
  film.start(500);
}

replayOpenBtn.addEventListener("click", openReplay);
replayFullBtn.addEventListener("click", () => playReplay("full"));
replayHighlightBtn.addEventListener("click", () => playReplay("highlight"));
replaySaveBtn.addEventListener("click", saveReplay);
replayCloseBtn.addEventListener("click", () => {
  closeReplay();
  resultsEl.hidden = false;
});

sparBtn.addEventListener("click", () => {
  if (pathSession) return; // free sparring waits until the Path session is over
  if (round) endRound("quit");
  else startRound();
});
againBtn.addEventListener("click", () => {
  if (pathSession) return;
  if (resultsMode === "calibration") startCalibration();
  else if (resultsMode === "round") startRound();
});
closeResultsBtn.addEventListener("click", () => {
  closeReplay();
  resultsEl.hidden = true;
  stageEl.classList.remove("sparring");
  if (resultsMode === "path") showHome();
});

// A Path session: today's lesson or trial, played block by block, in the
// ring's arena. Its rounds use the same opponent, clock and bell as sparring.
const BODY_PARTS = ["nose", "leftShoulder", "rightShoulder", "leftWrist", "rightWrist"];
const bodyInView = (points) => !!points && BODY_PARTS.every((name) => isSeen(points[name]));

function beginPath() {
  // A free sparring round must be stopped first (Begin is disabled during one).
  if (pathSession || round || recording || workingOut || !cameraOn || !profile) return;
  stoppedNotice = "";
  // Another tab may have recorded a session since this one last looked.
  progress = reloadProgress(storage, progress);
  // The panel may be from yesterday if the page stayed open past midnight.
  const date = localDate(new Date());
  const day = today(progress, date);
  if (day.kind === "done") {
    renderPath();
    return;
  }
  // The weekly test comes first: Begin can't start a session while it is owed.
  if (syncQuiz(date)) {
    renderPath();
    return;
  }
  const content = contentFor(day.circle, day.ring);
  const kind = day.kind;
  if (kind === "trial") {
    const check = readiness(profile.scores ?? {}, content.trial.moves);
    if (!check.ok) {
      pathMessageEl.textContent = "These moves need recalibrating first: " + check.weak.map(moveLabel).join(", ") + ".";
      pathCalibrateBtn.hidden = false;
      return;
    }
  }
  unlockSound();
  closeReplay();

  // For testing only: a number here shortens the lesson (in minutes).
  const minutes = typeof window.__pathMinutes === "number" ? window.__pathMinutes : undefined;
  const blocks = kind === "lesson" ? lessonTimeline(content.lesson, minutes) : trialTimeline(content.trial);
  const session = {
    kind,
    date,             // the day it began, for its history entry
    circle: day.circle,
    ring: day.ring,
    content,
    blocks,
    arena: arenaById(content.arena),
    metrics: createMetrics(),
    runner: null,
    tracking: null,   // the tracking guard, during a trial's scored rounds
    lastRows: [],     // the last round's numbers, for the lesson result
    composure: [],    // each round's composure line, for the result screen
    skipFrom: null,   // a round stopped early: skip its block on the next frame
    note: "",
    detail: "",        // the bar's line for the current block
    hiddenPause: false, // a lesson paused because the page was hidden
    lastSecond: null,
  };
  session.runner = createRunner(blocks, {
    onBlock: (block) => enterBlock(session, block),
    onDone: () => finishSession(session),
  });
  pathSession = session;

  resultsEl.hidden = true;
  pathEl.hidden = true;
  sparringEl.hidden = true;
  calibrateBtn.hidden = true;
  toolsEl.hidden = true;
  sparBtn.disabled = true;
  sessionKindEl.textContent = (day.ring + " \u00b7 " + kind).toUpperCase();
  sessionBarEl.hidden = false;
  stageEl.classList.add("sparring");
  syncFighting();
  shownArena = session.arena.id;
  drawArenaBehind();
  opponent.stop();
  session.runner.start(performance.now());
  refreshBar(true);
}

// The teaching minute: the quote, its source and the teaching, large over
// the ring. Text comes from the lesson data.
const TEACHING_SOURCE = "Sun Tzu, tr. Lionel Giles (1910)";
function showTeachingCard(quote, teaching) {
  teachingCardEl.replaceChildren();
  const q = document.createElement("blockquote");
  q.textContent = "\u201c" + quote.text + "\u201d";
  const source = document.createElement("cite");
  source.textContent = TEACHING_SOURCE;
  const body = document.createElement("p");
  body.textContent = teaching;
  teachingCardEl.append(q, source, body);
  teachingCardEl.hidden = false;
  sessionQuoteEl.hidden = true; // the card shows it, large
}

function setBar(title, detail = "", quote = null) {
  teachingCardEl.hidden = true;
  if (pathSession) pathSession.detail = detail;
  sessionBlockEl.textContent = title;
  sessionDetailEl.textContent = detail;
  sessionQuoteEl.hidden = !quote;
  sessionQuoteEl.replaceChildren();
  if (quote) {
    const source = document.createElement("small");
    source.textContent = quote.source;
    sessionQuoteEl.append("\u201c" + quote.text + "\u201d", source);
  }
}

function enterBlock(session, block) {
  if (pathSession !== session) return;
  // The round's own clock and the timeline end together; whichever comes
  // first ends the round, and endRound does nothing the second time.
  if (round) endRound("time");
  guardWatcher = null;
  session.tracking = null;
  session.skipFrom = null;
  session.note = "";
  const { runner } = session;
  const at = runner.current();
  if (block.kind === "warmup") {
    setBar(block.title);
    flash("shadowbox");
    lastHandsUp = -Infinity;
    guardWatcher = createHandsUpWatcher();
  } else if (block.kind === "teaching") {
    const { quote, teaching } = session.content.lesson;
    setBar(block.title, "", quote);
    showTeachingCard(quote, teaching);
  } else if (block.kind === "rest") {
    const next = at ? session.blocks[at.index + 1] : null;
    setBar(block.title, next ? "Next: " + next.title : "");
    flash("rest");
  } else {
    // A drill or a round.
    const o = block.opponent;
    setBar(block.title, block.kind === "drill" ? drillInstruction(session, at) : "");
    if (block.scored) {
      session.tracking = createTrackingGuard();
      session.trackingSince = performance.now();
      session.stallFrom = null;
    }
    startRound({
      mode: o.mode,
      level: o.level,
      overrides: { ...o.overrides },
      lengthMs: at ? at.msLeft : block.ms,
      arena: session.arena,
      silent: false,
      ronin: false,
      label: block.title,
      scored: !!block.scored,
      counted: block.kind === "round",
      // Path fights use the ring's strength; a trial's final round pushes 60% harder.
      rattle: {
        ...strengthFor({ ring: session.ring }),
        boost: session.kind === "trial" && block.kind === "round" && block.roundIndex === session.content.trial.rounds - 1 ? 1.6 : 1,
      },
      onEnd: (why, score, guard, rows, composure) => pathRoundEnded(session, block, why, guard, rows, composure),
    });
  }
  refreshBar(true);
}

// The lesson's instruction for the drill block at `at` (drills come in order).
function drillInstruction(session, at) {
  if (!at) return "";
  const n = session.blocks.slice(0, at.index).filter((b) => b.kind === "drill").length;
  return session.content.lesson.drills[n]?.instruction ?? "";
}

function pathRoundEnded(session, block, why, guard, rows, composure) {
  if (pathSession !== session) return; // the session is already over
  if (why === "quit") {
    stopSession(session, "abandoned");
    return;
  }
  session.lastRows = rows;
  // Shown with the session's result; never part of a trial's judging.
  if (block.kind === "round" && composure) {
    session.composure.push(block.roundIndex !== undefined ? "Round " + (block.roundIndex + 1) + " \u00b7 " + composure : composure);
  }
  if (block.scored) session.metrics.guard(guard);
  // Stopped at five hits in Defense: go straight on to the next block. This
  // happens inside the opponent's own update, so it waits for the next frame.
  if (why === "stopped") session.skipFrom = session.runner.current()?.index ?? null;
}

// Every screen refresh: move the timeline on and keep the bar's clock right.
function tickPath(now) {
  const session = pathSession;
  if (!session) return;
  const at = session.runner.current();
  if (session.skipFrom !== null && at && at.index === session.skipFrom) {
    session.skipFrom = null;
    session.runner.skip(now);
  } else {
    session.runner.update(now);
  }
  // A stalled camera sends no frames, so trackPath would never run: after a
  // second without one, a scored trial round counts you as out of view, from
  // the last frame (or the round's start) on.
  const current = session.runner.current();
  if (pathSession === session && session.tracking && current && current.block.scored &&
      (lastFrameAt === null || now - lastFrameAt >= STALL_MS)) {
    const since = Math.max(lastFrameAt ?? -Infinity, session.trackingSince);
    if (session.stallFrom !== since) {
      session.stallFrom = since;
      trackPath(null, since);
    }
    trackPath(null, now);
  }
  refreshBar();
}

function refreshBar(force = false) {
  const session = pathSession;
  if (!session) return;
  const at = session.runner.current();
  if (!at) return;
  const second = Math.ceil(at.msLeft / 1000);
  if (!force && second === session.lastSecond) return;
  session.lastSecond = second;
  sessionClockEl.textContent = clockText(at.msLeft);
  sessionClockEl.classList.toggle("paused", session.runner.isPaused());
  if (session.note) sessionDetailEl.textContent = session.note;
}

// Each camera frame during a trial's scored round: is the boxer still in view?
function trackPath(points, now) {
  const session = pathSession;
  if (!session || !session.tracking) return;
  const at = session.runner.current();
  if (!at || !at.block.scored) return;
  const state = session.tracking.update(bodyInView(points), now);
  if (state === "pause") {
    pausePath(session, now);
    session.note = "Step back into view";
    flash("step back");
    say("Step back into view", { calm: true });
    refreshBar(true);
  } else if (state === "resume") {
    resumePath(session, now);
  } else if (state === "abort") {
    stopSession(session, "no-result");
  }
}

// Stops the timeline, the opponent and the round's clock where they are.
function pausePath(session, now) {
  session.runner.pause(now);
  opponent.stop();
  if (round && round.pausedAt === null) round.pausedAt = now;
}

// Carries on from where pausePath stopped: the round gets the time it had left.
function resumePath(session, now) {
  session.runner.resume(now);
  const msLeft = session.runner.current()?.msLeft ?? 0;
  if (round && round.pausedAt !== null) {
    round.pauses.push([round.pausedAt, now]);
    round.endsAt = now + msLeft;
    round.pausedAt = null;
    round.lastSecond = null;
    opponent.setLevel(round.level, round.overrides);
    opponent.start(now, { mode: round.mode, durationMs: msLeft });
    showScore();
  }
  session.note = "";
  sessionDetailEl.textContent = session.detail;
  refreshBar(true);
}

// Returns false if the progress couldn't be saved on this device.
const SAVE_FAILED = "Couldn't save your progress on this device. It will last until you close the page.";
function recordSession(session, outcome) {
  // Read it again first, so a second open tab's sessions aren't overwritten.
  progress = reloadProgress(storage, progress);
  progress = recordResult(progress, {
    date: session.date,
    circle: session.circle,
    ring: session.ring,
    kind: session.kind,
    outcome,
    metrics: session.metrics.totals(),
  });
  const saved = saveProgress(storage, progress);
  refreshUnlocked();
  return saved;
}

// Back to the home panel and free sparring.
function showHome() {
  sessionBarEl.hidden = true;
  pathEl.hidden = false;
  sparringEl.hidden = false;
  calibrateBtn.hidden = false;
  toolsEl.hidden = false;
  sparBtn.disabled = false;
  stageEl.classList.remove("sparring");
  showSetup();
  renderPath();
}

// Stopped by you ("abandoned") or by losing sight of you ("no-result"):
// recorded, but it doesn't use up the day.
let stoppedNotice = ""; // shown again when the page comes back into view
function stopSession(session, outcome) {
  if (pathSession !== session) return;
  pathSession = null;
  syncFighting();
  teachingCardEl.hidden = true;
  session.runner.stop();
  if (round) endRound("quit"); // its onEnd sees the session is over
  opponent.stop();
  guardWatcher = null;
  const saved = recordSession(session, outcome);
  resultsEl.hidden = true;
  showHome();
  stoppedNotice = "Session stopped. It doesn't count; you can start again today." + (saved ? "" : " " + SAVE_FAILED);
  pathMessageEl.textContent = stoppedNotice;
  syncFighting();
}

// The timeline reached its end: show the result and record it.
function finishSession(session) {
  if (pathSession !== session) return;
  if (round) endRound("time"); // the round's clock may be a frame behind
  pathSession = null;
  syncFighting();
  teachingCardEl.hidden = true;
  session.runner.stop();
  opponent.stop();
  guardWatcher = null;
  sessionBarEl.hidden = true;
  const ring = capital(session.ring);
  let outcome = "completed";
  let rows = session.lastRows;
  let detail = ["Next training day: " + ring + " trial"];
  if (session.kind === "lesson") {
    resultsTitle.textContent = "Lesson complete";
  } else {
    const result = evaluateTrial(session.content.trial.targets, session.metrics.totals());
    outcome = result.passed ? "passed" : "failed";
    const percent = (metric) => (metric === "accuracy" || metric === "defence" ? "%" : "");
    rows = result.lines.map((line) => [
      (line.skipped ? "\u2013" : line.ok ? "\u2713" : "\u2717") + " " + line.label,
      line.skipped ? "not measured" : line.actual + percent(line.metric) + " / " + line.value + percent(line.metric),
    ]);
    resultsTitle.textContent = "The trial of " + ring;
  }
  const saved = recordSession(session, outcome);
  const quoteLine = (quote) => "\u201c" + quote.text + "\u201d \u2014 " + quote.source;
  if (outcome === "passed") {
    const opens = progress.circle !== session.circle ? "Circle " + roman(progress.circle) : capital(progress.ring);
    detail = ["Passed: " + opens + " opens", quoteLine(session.content.passQuote)];
  } else if (outcome === "failed") {
    detail = [progress.step === "lesson"
      ? "Not yet. Next training day: the " + ring + " lesson."
      : "Not yet: retry on your next training day. Fail twice and you go back to the " + ring + " lesson first.",
      quoteLine(session.content.lesson.quote)];
  }
  if (!saved) detail.push(SAVE_FAILED);
  resultsMode = "path";
  habitEl.hidden = true;
  againBtn.hidden = true;
  replayOpenBtn.hidden = true;
  resultsDetail.replaceChildren();
  detail.forEach((line, i) => {
    if (i > 0) resultsDetail.append(document.createElement("br"));
    resultsDetail.append(line);
  });
  showRows(rows);
  showComposure(session.composure);
  syncFighting();
  resultsEl.hidden = false;
  renderPath();
}

pathBeginBtn.addEventListener("click", beginPath);
pathCalibrateBtn.addEventListener("click", () => {
  if (!pathSession && !recording && !workingOut) startCalibration();
});
sessionStopBtn.addEventListener("click", () => {
  if (pathSession) stopSession(pathSession, "abandoned");
});
// While the page is hidden (another tab, a locked screen) the frame loop stops
// but time goes on. A trial can't be judged without watching, so it ends with
// no result; a lesson waits and carries on when you come back.
document.addEventListener("visibilitychange", () => {
  const now = performance.now();
  const session = pathSession;
  if (document.visibilityState === "hidden") {
    if (!session) return;
    if (session.kind === "trial") {
      stopSession(session, "no-result");
    } else if (!session.hiddenPause) {
      session.hiddenPause = true;
      pausePath(session, now);
    }
    return;
  }
  if (session) {
    if (session.hiddenPause) {
      session.hiddenPause = false;
      resumePath(session, now);
    }
    return;
  }
  renderPath();
  if (stoppedNotice && !pathBeginBtn.hidden) pathMessageEl.textContent = stoppedNotice;
});

function drawRing(now) {
  if (!stageEl.classList.contains("sparring")) return;
  const box = ringCanvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  const width = Math.round(box.width * scale);
  const height = Math.round(box.height * scale);
  if (ringCanvas.width !== width || ringCanvas.height !== height) {
    ringCanvas.width = width;
    ringCanvas.height = height;
  }
  drawOpponent(ringCtx, width, height, { ...opponent.view(now), face: faceView(now) }, now);
}

function run(tracker) {
  const buildDetector = () => createMoveDetector({
    stance: STANCE,
    tuning: profile?.tuning ?? {},
    onMove(move) {
      const now = performance.now();
      const guided = recording && recording.guided;
      // A guided recording shows its own cues, so skip the move display.
      if (!guided) {
        if (!sparring) flash(move);
        showMove(move);
      }
      if (guardWatcher) guardWatcher.punch(move, now);
      if (ronin && RONIN_PUNCHES.has(move)) ronin.onPlayerPunch(now);
      if (sparring) opponent.playerMove(move, now);
      if (round && recorder) recorder.move(now - round.startedAt, move);
      if (recording && recording.start !== null) {
        recording.moves.push({ t: Math.round(now - recording.start), move });
      }
    },
  });

  let detector = buildDetector();
  rebuildDetector = () => {
    detector = buildDetector();
  };

  let lastVideoTime = -1;
  let frames = 0;
  let fpsStart = performance.now();

  function loop() {
    // The opponent keeps moving every screen refresh, even between camera frames.
    const tick = performance.now();
    tickPath(tick);
    opponent.update(tick, { blocking: detector.isBlocking(), head: detector.head() });
    tickRound(tick);
    drawRing(tick);

    if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      const now = performance.now();
      lastFrameAt = now;
      const frame = tracker.track(video, now);
      const points = frame ? frame.image : null;
      draw(points);
      if (!workingOut) {
        setStatus(describeView(points) + (profile ? "" : " Tip: press Calibrate so it learns your punches."));
      }
      detector.update(frame, now);
      if (guardWatcher) guardWatcher.update(frame, now);
      trackPath(points, now);
      record(frame, now);
      if (round && recorder) recorder.frame(now - round.startedAt, frame, opponent.view(now));

      const d = detector.debug();
      const n = (v) => v.toFixed(1);
      debugEl.textContent =
        "Left hand: speed " + n(d.left.speed) + ", reach " + n(d.left.reach) +
        "   Right hand: speed " + n(d.right.speed) + ", reach " + n(d.right.reach);

      frames += 1;
      const elapsed = performance.now() - fpsStart;
      if (elapsed >= 1000) {
        readout.textContent = Math.round((frames * 1000) / elapsed) + " frames per second";
        frames = 0;
        fpsStart = performance.now();
      }
    }
    requestAnimationFrame(loop);
  }
  loop();
}

startBtn.addEventListener("click", async () => {
  startBtn.disabled = true;
  unlockSound();

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setStatus("This browser can't open the camera. The page must be opened over https.", true);
    startBtn.disabled = false;
    return;
  }

  try {
    setStatus("Opening the camera...");
    await startCamera();
  } catch (err) {
    setStatus("Camera could not start. Allow camera access for this page, then try again.", true);
    startBtn.disabled = false;
    return;
  }

  try {
    setStatus("Loading body tracking. The first time takes a few seconds...");
    const tracker = await createTracker();
    startBtn.hidden = true;
    sparBtn.hidden = false;
    calibrateBtn.hidden = false;
    sparringEl.hidden = false;
    cameraOn = true;
    renderPath();
    toolsEl.hidden = false;
    flash("ready");
    run(tracker);
  } catch (err) {
    console.error(err);
    setStatus("Body tracking could not load. Check your internet connection and reload.", true);
    startBtn.disabled = false;
  }
});
