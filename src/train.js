// The Train page: a library of exercises you can watch, and a guided workout
// that runs them on a timer. It never uses the camera, and it doesn't touch
// the Path, sparring or calibration.
import { EXERCISES, exerciseById, captionAt } from "./exercises.js?v=37";
import {
  planWorkout, planSeconds, clockText, createWorkout, loadTrainChoices, saveTrainChoices, ROUND_CHOICES,
} from "./workout.js?v=37";
import { createTrainer } from "./trainer3d.js?v=37";
import { CLIP_SECONDS } from "./trainer-moves.js?v=37";

const $ = (id) => document.getElementById(id);
const VERSION = "?v=37";
const MODEL = "assets/trainer/";

// This device's storage, or null where the browser blocks it.
function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

let screen = "library";
let exercise = null; // the one on show
let trainer = null; // the 3D man, once loaded
let trainerFailed = false;
let angle = 0;
let angleTo = 0; // Front and Side turn smoothly towards this
let clip = 0; // seconds into the video
let playing = false;
let half = false;
let settling = 0; // the trainer's first frames, which are slow to prepare
let workout = null;
let plan = null;
const choices = loadTrainChoices(storage());

// ---- The 3D trainer: only loaded when a move or a workout is first opened.

function addScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load " + src));
    document.head.append(script);
  });
}

let loading = null;
function loadTrainer() {
  if (trainer) return;
  loading ??= (async () => {
    $("trainer-note").textContent = "Loading the 3D trainer…";
    try {
      const [response] = await Promise.all([
        fetch(MODEL + "model.json" + VERSION),
        window.THREE ? null : addScript("vendor/three/three.min.js" + VERSION),
      ]);
      if (!response.ok) throw new Error("Could not load the 3D trainer: " + response.status);
      const model = await response.json();
      const pictures = Object.fromEntries(
        Object.entries(model.textures).map(([part, file]) => [part, MODEL + file + VERSION]),
      );
      trainer = createTrainer($("trainer"), window.THREE, model, pictures);
      trainerFailed = false;
      $("trainer-note").textContent = "";
      $("still").hidden = true;
      turnByDragging(trainer.canvas);
      if (exercise) trainer.show(exercise);
      settling = 5;
      forgiveFreeze();
      wake();
    } catch (error) {
      console.error(error);
      trainerFailed = true;
      $("trainer-note").textContent = "The 3D trainer couldn't start. You can still follow the picture and the words.";
    } finally {
      loading = null;
    }
  })();
}

// Preparing the 3D can freeze the page for a moment. That isn't the phone
// going to sleep, so the workout carries on from before the freeze.
function forgiveFreeze() {
  if (workout && !workout.state().paused) workout.resume(performance.now());
}

function showExercise(next) {
  exercise = next;
  angle = angleTo = next.camera.angle;
  $("still").src = MODEL + next.id + ".jpg" + VERSION;
  $("still").hidden = Boolean(trainer);
  $("caption").textContent = captionAt(next, 0);
  if (trainer) trainer.show(next);
  else if (!trainerFailed || !workout) loadTrainer();
}

// Drag sideways to turn the trainer; a tap plays or pauses the video.
function turnByDragging(canvas) {
  let from = null;
  let moved = 0;
  canvas.addEventListener("pointerdown", (event) => {
    from = event.clientX;
    moved = 0;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (from === null) return;
    const by = event.clientX - from;
    from = event.clientX;
    moved += Math.abs(by);
    angle = angleTo = angle - by * 0.009;
    wake();
  });
  canvas.addEventListener("pointerup", () => {
    if (from !== null && moved < 6 && !workout) setPlaying(!playing);
    from = null;
  });
  canvas.addEventListener("pointercancel", () => { from = null; });
}

// ---- Drawing. One loop, which stops by itself when nothing is moving.

let looping = false;
let lastFrame = 0;

function wake() {
  if (looping) return;
  looping = true;
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}

function frame(now) {
  const passed = Math.min(0.25, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (screen !== "player" || !exercise) {
    looping = false;
    return;
  }
  const still = workout ? workout.state().paused : !playing;
  if (!still) clip = (clip + passed * (half && !workout ? 0.5 : 1)) % CLIP_SECONDS;
  const turning = Math.abs(angleTo - angle) > 0.002;
  if (turning) angle += (angleTo - angle) * Math.min(1, passed * 7);
  const part = trainer ? trainer.frame(clip, angle) : (clip % exercise.seconds) / exercise.seconds;
  if (trainer && settling > 0) {
    settling -= 1;
    forgiveFreeze();
  }
  const words = captionAt(exercise, part);
  if ($("caption").textContent !== words) $("caption").textContent = words;
  if (!workout) $("seek").value = clip;
  if (still && !turning) looping = false;
  else requestAnimationFrame(frame);
}

// ---- Screens

function showScreen(name) {
  screen = name;
  document.body.dataset.screen = name;
  for (const section of document.querySelectorAll(".screen")) section.hidden = section.id !== name;
  document.body.classList.toggle("training", Boolean(workout));
  window.scrollTo(0, 0);
  // Tell screen readers where they are now.
  document.querySelector("#" + name + " h2[tabindex]")?.focus({ preventScroll: true });
}

function list(parent, items) {
  parent.replaceChildren(...items.map((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
}

for (const item of EXERCISES) {
  const card = document.createElement("button");
  card.type = "button";
  const picture = document.createElement("img");
  picture.src = MODEL + item.id + ".jpg" + VERSION;
  picture.alt = "";
  const name = document.createElement("span");
  name.textContent = item.name;
  if (item.dumbbells) {
    const needs = document.createElement("small");
    needs.textContent = "Two light dumbbells";
    name.append(needs);
  }
  card.append(picture, name);
  card.addEventListener("click", () => openMove(item));
  $("cards").append(card);
}

function setPlaying(on) {
  playing = on;
  $("play").textContent = on ? "Pause" : "Play";
  wake();
}

function openMove(item) {
  $("phase").textContent = item.dumbbells ? "Two light dumbbells" : "No equipment";
  $("move-name").textContent = item.name;
  $("why").textContent = item.why;
  list($("how"), item.how);
  $("easier").textContent = "Easier: " + item.easier;
  $("sources").hidden = !item.sources;
  $("sources").replaceChildren();
  (item.sources ?? []).forEach((source, i) => {
    const link = document.createElement("a");
    link.textContent = source.name;
    link.href = source.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    $("sources").append(i ? ", " : "Steps from ", link);
  });
  $("clip-controls").hidden = false;
  $("workout-controls").hidden = true;
  clip = 0;
  showScreen("player");
  showExercise(item);
  setPlaying(true);
}

function goHome() {
  playing = false;
  showScreen("library");
}
document.querySelectorAll(".back").forEach((button) => button.addEventListener("click", goHome));
$("finish").addEventListener("click", goHome);

$("play").addEventListener("click", () => setPlaying(!playing));
$("seek").addEventListener("input", () => {
  setPlaying(false);
  clip = Math.min(Number($("seek").value), CLIP_SECONDS - 0.001);
});
$("half").addEventListener("click", () => {
  half = !half;
  $("half").setAttribute("aria-pressed", String(half));
});
$("front").addEventListener("click", () => { angleTo = 0; wake(); });
$("side").addEventListener("click", () => { angleTo = 1.4; wake(); });

// ---- Setting up a workout

function chips(parent, options, key) {
  parent.replaceChildren(...options.map(([value, text]) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.textContent = text;
    chip.addEventListener("click", () => {
      choices[key] = value;
      saveTrainChoices(storage(), choices);
      showSetup();
    });
    chip.dataset.value = String(value);
    return chip;
  }));
}
chips($("rounds"), ROUND_CHOICES.map((rounds) => [rounds, String(rounds)]), "rounds");
chips($("dumbbells"), [[false, "No"], [true, "Yes"]], "dumbbells");

function showSetup() {
  for (const key of ["rounds", "dumbbells"]) {
    for (const chip of $(key).children) {
      const on = chip.dataset.value === String(choices[key]);
      chip.classList.toggle("on", on);
      chip.setAttribute("aria-pressed", String(on));
    }
  }
  plan = planWorkout(choices);
  $("setup-length").textContent = `${plan.moves} moves, ${clockText(planSeconds(plan))}. 30 seconds on, 30 seconds off.`;
  const oneRound = plan.steps.filter((step) => step.kind === "work" && step.round === 1);
  list($("setup-moves"), oneRound.map((step) => exerciseById(step.move).name));
}
$("open-setup").addEventListener("click", () => {
  showSetup();
  showScreen("setup");
  loadTrainer(); // now, so it is ready when the workout starts
});

// ---- Sounds. A phone only allows sound after a button press.

let audio = null;
function unlockSound() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!audio && AudioContext) audio = new AudioContext();
  if (audio && audio.state !== "running") audio.resume().catch(() => {});
}
function tone(pitch, seconds = 0.15, shape = "sine", loudness = 0.4, delay = 0) {
  if (!audio) return;
  const source = audio.createOscillator();
  const volume = audio.createGain();
  const start = audio.currentTime + delay;
  source.type = shape;
  source.frequency.value = pitch;
  volume.gain.setValueAtTime(loudness, start);
  volume.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  source.connect(volume).connect(audio.destination);
  source.start(start);
  source.stop(start + seconds);
}
const sounds = {
  count: () => tone(880),
  work: () => tone(1320, 0.45),
  rest: () => tone(520, 0.45),
  done: () => [0, 0.35, 0.7].forEach((delay) => tone(1175, 0.7, "triangle", 0.5, delay)),
};

// ---- Keeping the screen awake during a workout, where the browser allows it.

let wakeLock = null;
async function keepAwake() {
  if (wakeLock || !navigator.wakeLock || document.visibilityState !== "visible") return;
  try {
    const lock = await navigator.wakeLock.request("screen");
    if (wakeLock || !workout) {
      lock.release().catch(() => {});
      return;
    }
    wakeLock = lock;
    lock.addEventListener("release", () => { if (wakeLock === lock) wakeLock = null; });
  } catch {
    // Not allowed or not supported: the screen may dim, nothing else changes.
  }
}
function letSleep() {
  const lock = wakeLock;
  wakeLock = null;
  if (lock) lock.release().catch(() => {});
}

// ---- Running a workout

let ticking = null;

$("begin").addEventListener("click", () => {
  unlockSound();
  plan = planWorkout(choices);
  workout = createWorkout(plan, performance.now());
  $("clip-controls").hidden = true;
  $("workout-controls").hidden = false;
  showScreen("player");
  showStep();
  keepAwake();
  ticking = setInterval(tick, 100);
});

// A new step: its name, the move on show, and what the buttons do.
function showStep() {
  const { step } = workout.state();
  const item = exerciseById(step.move);
  const round = plan.rounds > 1 && step.round ? `Round ${step.round} of ${plan.rounds}, ` : "";
  const place = `${round}move ${((step.number - 1) % (plan.moves / plan.rounds)) + 1} of ${plan.moves / plan.rounds}`;
  const heading = {
    ready: ["Get ready", "First: " + item.name],
    work: [place[0].toUpperCase() + place.slice(1), item.name],
    rest: ["Rest", "Next: " + item.name],
  }[step.kind];
  document.body.dataset.phase = step.kind;
  $("phase").textContent = heading[0];
  $("move-name").textContent = heading[1];
  $("announce").textContent = heading.join(". ");
  $("workout-easier").textContent = "Easier: " + item.easier;
  $("skip").textContent = step.kind === "work" ? "Skip" : step.kind === "rest" ? "Skip rest" : "Start now";
  clip = 0;
  if (exercise !== item) showExercise(item);
  showClock();
  wake();
}

function showClock() {
  const { step, left, spent, paused } = workout.state();
  if ($("clock").textContent !== String(left)) $("clock").textContent = left;
  $("pause").textContent = paused ? "Resume" : "Pause";
  const bar = $("bar-fill").getContext("2d");
  bar.clearRect(0, 0, 600, 6);
  bar.fillStyle = step.kind === "work" ? "#ff2d3d" : "#8fd0ff";
  bar.fillRect(0, 0, (600 * spent) / step.seconds, 6);
}

function handle(events) {
  for (const event of events) {
    if (event.type === "count") sounds.count();
    if (event.type === "step") {
      sounds[event.kind]?.();
      showStep();
    }
    if (event.type === "done") return finishWorkout();
  }
  showClock();
}
function tick() {
  if (workout) handle(workout.tick(performance.now()));
}

function endWorkout() {
  clearInterval(ticking);
  workout = null;
  exercise = null;
  delete document.body.dataset.phase;
  letSleep();
}
function finishWorkout() {
  const { trained } = workout.state();
  sounds.done();
  endWorkout();
  $("finished-time").textContent = `You trained for ${clockText(trained)}.`;
  $("announce").textContent = "Workout done";
  showScreen("finished");
}

$("pause").addEventListener("click", () => {
  unlockSound();
  if (workout.state().paused) workout.resume(performance.now());
  else workout.pause();
  showClock();
  wake();
});
$("skip").addEventListener("click", () => {
  unlockSound();
  handle(workout.skip(performance.now()));
});
$("stop").addEventListener("click", () => {
  endWorkout();
  showSetup();
  showScreen("setup");
});

// Leaving the app pauses the workout; coming back keeps the screen on again.
document.addEventListener("visibilitychange", () => {
  if (!workout) return;
  if (document.visibilityState === "visible") {
    keepAwake();
  } else {
    workout.pause();
  }
  showClock();
});
