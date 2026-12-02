// Ties everything together: the camera, body tracking, move recognition,
// the opponent, and the tuning tools.

// When you change any file, raise the version number here and in index.html
// (all the "?v=" numbers and the "Version" line), so browsers load the new
// files instead of old saved copies.

import { createTracker } from "./pose.js?v=27";
import { createMoveDetector } from "./moves.js?v=27";
import { createOpponent, LEVELS } from "./opponent.js?v=27";
import { drawOpponent } from "./ring.js?v=27";
import { createSession, pickHighlights } from "./session.js?v=27";
import { createReplay, highlightPlan } from "./replay3d.js?v=27";
import { CALIBRATION_DRILL, CUE_TO_MOVE, fitTuning, measureGuard } from "./calibration.js?v=27";
import { guidedPlan } from "./drill-plan.js?v=27";
import { loadProfile, saveProfile } from "./profile.js?v=27";
import { createGuardWatcher } from "./guard.js?v=27";
import { ARENAS, arenaById, fightOverrides, drawArena } from "./arenas.js?v=27";
import { loadChoices, saveChoices } from "./sparring-setup.js?v=27";
import { createRonin } from "./ronin.js?v=27";
import { pickVoice, loadVoiceName, saveVoiceName } from "./voice.js?v=27";
import { loadProgress, saveProgress, newProgress, today, localDate, trainingDays } from "./path.js?v=27";
import { contentFor } from "./path-content.js?v=27";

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
const voiceBox = document.getElementById("voice");
const calloutsEl = document.getElementById("callouts");
const toolsEl = document.getElementById("tools");
const arenaCanvas = document.getElementById("arena");
const sparringEl = document.getElementById("sparring");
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
const pathMapEl = document.getElementById("path-map");
const resetPathBtn = document.getElementById("reset-path");

const MIN_VISIBILITY = 0.5;
const STANCE = "orthodox";

// Says something out loud, in the browser's own voice. A new line cuts off
// the previous one so the voice keeps up with fast combinations. `calm` is
// for full sentences, spoken at normal speed.
function say(text, { calm = false } = {}) {
  if (!("speechSynthesis" in window)) return;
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

// The welcome, spoken once, on the first button press (browsers do not
// allow any sound before that).
function greet() {
  const hour = new Date().getHours();
  const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  say("Good " + part + ", Consigliere. Welcome to the Code of War.", { calm: true });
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
    say("Ready");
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
      say("Go");
      flash("go");
    }
  }

  if (elapsed <= recording.lengthMs) {
    const event = recording.events[recording.nextEvent];
    if (event && elapsed >= event.t) {
      recording.nextEvent += 1;
      if (event.say) say(event.say);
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
  say("Done");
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
  pathTodayEl.textContent = "Today \u00b7 " + capital(ring) + " \u00b7 " + capital(kind);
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
  pathBeginBtn.hidden = !canBegin;
  pathBeginBtn.textContent = lesson ? "Begin lesson" : "Begin trial";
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
  renderPath();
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
voiceTestBtn.addEventListener("click", () => say("Hands up. Welcome to the Code of War.", { calm: true }));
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
  againBtn.textContent = "Recalibrate";
  resultsTitle.textContent = "Calibration";
  resultsDetail.textContent =
    (saved ? "Saved on this device." : "Couldn't save on this device. It will apply until you close the page.") +
    (guardSeen ? "" : " Couldn't see your guard clearly. Recalibrate to turn on guard tracking.");
  replayOpenBtn.hidden = true;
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

const opponent = createOpponent({
  onEvent(event) {
    if (round && recorder) recorder.event(performance.now() - round.startedAt, event);
    if (ronin) ronin.onOpponentEvent(event);
    if (event.type === "windup") {
      // Warning: a punch is coming. A low tone means it is going to the body.
      if (!round?.arena.silentWindup) tone(event.target === "body" ? 260 : 520, 0.18, "square", 0.25);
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
let round = null; // { mode, level, arena, lengthMs, startedAt, endsAt, lastSecond }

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

let choices = loadChoices(storage);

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

function startRound() {
  unlockSound();
  const now = performance.now();
  const lengthMs = choices.minutes * 60000;
  const arena = arenaById(choices.arena);
  round = {
    mode: choices.mode,
    level: choices.difficulty,
    arena,
    lengthMs,
    startedAt: now,
    endsAt: now + lengthMs,
    overrides: { ...fightOverrides(choices.difficulty, arena.id), wiseAfter: 1 },
    lastSecond: null,
    thrown: 0, // punches thrown at the opponent, landed or blocked
  };
  recorder = createSession({
    mode: round.mode,
    level: round.level,
    stance: STANCE,
    aspect: video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9,
  });
  closeReplay();
  lastHandsUp = -Infinity;
  ronin = createRonin({
    difficulty: round.level,
    startedAt: round.startedAt,
    endsAt: round.endsAt,
    counters: ({ ...LEVELS[round.level], ...round.overrides }).counterChance > 0,
  });
  guardWatcher = profile?.guard
    ? createGuardWatcher({
        guard: profile.guard,
        stance: STANCE,
        onEvent(event) {
          if (ronin) {
            const aim = ronin.onGuardEvent(event);
            if (aim) opponent.aim(aim, event.time);
          }
          if (event.type !== "guard down" && event.type !== "other hand down") return;
          if (!round || event.time - lastHandsUp < HANDS_UP_GAP_MS) return;
          lastHandsUp = event.time;
          say("Hands up", { calm: true });
          flash("hands up");
        },
      })
    : null;
  sparring = true;
  resultsEl.hidden = true;
  sparringEl.classList.add("in-round");
  stageEl.classList.add("sparring");
  drawArenaBehind();
  scoreEl.hidden = false;
  sparBtn.textContent = "Stop round";
  toolsEl.hidden = true;
  // During a round the sounds do the talking, unless you ask for call-outs.
  voiceBox.checked = false;
  opponent.setLevel(round.level, round.overrides);
  opponent.start(now, { mode: round.mode, durationMs: lengthMs });
  bell(1);
  flash(round.mode === "defense" ? "defend" : "fight");
  showScore();
}

// why: "time" (the clock ran out), "stopped" (too many hits), "quit" (you stopped it)
function endRound(why) {
  if (!round) return;
  const finished = round;
  const lasted = Math.min(performance.now(), finished.endsAt) - finished.startedAt;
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
  sparringEl.classList.remove("in-round");
  stageEl.classList.remove("hit");
  scoreEl.hidden = true;
  showSetup();
  toolsEl.hidden = false;

  if (why === "quit") {
    stageEl.classList.remove("sparring");
    habitEl.hidden = true;
    return;
  }

  bell(3);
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
  if (watcher) {
    const g = watcher.summary(finished.startedAt, finished.startedAt + lasted);
    const c = (type) => g.counts[type] ?? 0;
    rows.push(
      ["Guard dropped", c("guard down")],
      ["Other hand down", c("other hand down")],
      ["Slow hands back", c("slow return")],
      ["Punches/min", Math.round(g.punchRate.first) + " \u2192 " + Math.round(g.punchRate.last)],
      ["Guard, last third", g.guardHeight.last - g.guardHeight.first < 0.1 ? "held" : "lower"],
    );
  }
  resultsMode = "round";
  replayOpenBtn.hidden = false;
  againBtn.textContent = "Go again";
  resultsTitle.textContent = why === "stopped" ? "Round stopped" : "Round over";
  resultsDetail.textContent =
    (finished.mode === "defense" ? "Defense" : "Sparring") + " / " + finished.arena.name + " / " +
    DIFFICULTY_NAMES[finished.level] + " / " + clockText(finished.lengthMs) + (why === "stopped" ? " / too many hits" : "");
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
  if (!round) return;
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

sparBtn.addEventListener("click", () => (round ? endRound("quit") : startRound()));
againBtn.addEventListener("click", () => (resultsMode === "calibration" ? startCalibration() : startRound()));
closeResultsBtn.addEventListener("click", () => {
  closeReplay();
  resultsEl.hidden = true;
  stageEl.classList.remove("sparring");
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
  drawOpponent(ringCtx, width, height, opponent.view(now), now);
}

function run(tracker) {
  const buildDetector = () => createMoveDetector({
    stance: STANCE,
    tuning: profile?.tuning ?? {},
    onMove(move) {
      const now = performance.now();
      const guided = recording && recording.guided;
      // During a guided recording the voice belongs to the call-outs.
      if (!guided) {
        if (voiceBox.checked) say(move);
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
    opponent.update(tick, { blocking: detector.isBlocking(), head: detector.head() });
    tickRound(tick);
    drawRing(tick);

    if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      const now = performance.now();
      const frame = tracker.track(video, now);
      const points = frame ? frame.image : null;
      draw(points);
      if (!workingOut) {
        setStatus(describeView(points) + (profile ? "" : " Tip: press Calibrate so it learns your punches."));
      }
      detector.update(frame, now);
      if (guardWatcher) guardWatcher.update(frame, now);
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
  greet();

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
    calloutsEl.hidden = false;
    toolsEl.hidden = false;
    flash("ready");
    run(tracker);
  } catch (err) {
    console.error(err);
    setStatus("Body tracking could not load. Check your internet connection and reload.", true);
    startBtn.disabled = false;
  }
});
