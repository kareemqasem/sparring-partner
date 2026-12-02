import { createMoveDetector } from "../../src/moves.js";

// A made-up boxer standing square to the camera, in metres. The boxer's
// left is +x, up is -y, and towards the camera is -z. The poses copy the
// shapes measured in real recordings: where the elbow and fist end up
// relative to the shoulder for each move.
export const GUARD = {
  nose: [0, -0.75, -0.05],
  leftShoulder: [0.18, -0.5, 0],
  rightShoulder: [-0.18, -0.5, 0],
  leftElbow: [0.2, -0.3, -0.1],
  rightElbow: [-0.2, -0.3, -0.1],
  leftWrist: [0.12, -0.56, -0.2],
  rightWrist: [-0.12, -0.56, -0.2],
};

// Straight: the arm snaps straight, elbow lifted, fist well above the elbow.
export const LEFT_STRAIGHT = { leftElbow: [0.18, -0.62, -0.3], leftWrist: [0.18, -0.8, -0.55] };
export const RIGHT_STRAIGHT = { rightElbow: [-0.18, -0.62, -0.3], rightWrist: [-0.18, -0.8, -0.55] };
// Hook: the arm stays bent and the elbow comes up level with the fist.
export const LEFT_HOOK = { leftElbow: [0.2, -0.5, -0.25], leftWrist: [-0.15, -0.52, -0.35] };
export const RIGHT_HOOK = { rightElbow: [-0.2, -0.54, -0.25], rightWrist: [0.15, -0.55, -0.35] };
// Body punch: the elbow stays down and the fist drives in below the shoulder.
export const BODY_CROSS = { rightElbow: [-0.2, -0.3, -0.15], rightWrist: [-0.1, -0.25, -0.5] };
export const BODY_JAB = { leftElbow: [0.2, -0.3, -0.15], leftWrist: [0.1, -0.25, -0.5] };
// Body hook: the same low fist, but swung out wide of the body.
export const BODY_LEFT_HOOK = { leftElbow: [0.3, -0.3, -0.1], leftWrist: [0.36, -0.25, -0.35] };
export const BODY_RIGHT_HOOK = { rightElbow: [-0.3, -0.3, -0.1], rightWrist: [-0.44, -0.25, -0.35] };
// Slip: the head goes sideways and dips, hands stay home.
export const SLIP_LEFT = { nose: [0.22, -0.69, -0.05] };
export const SLIP_RIGHT = { nose: [-0.22, -0.69, -0.05] };
export const HIGH_GUARD = { leftWrist: [0.08, -0.78, -0.15], rightWrist: [-0.08, -0.78, -0.15] };
export const REST = {};

export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

export function toFrame(target, k) {
  const world = {};
  const image = {};
  for (const name of Object.keys(GUARD)) {
    const [x, y, z] = target[name] ? mix(GUARD[name], target[name], k) : GUARD[name];
    world[name] = { x, y, z, visibility: 1 };
    image[name] = { x: 0.5 + x * 0.5, y: 1 + y * 0.8, z, visibility: 1 };
  }
  return { world, image };
}

// Each step is [pose, ms going out, ms coming back, ms held]. Every step
// ends with half a second back in guard.
export function run(script, options = {}) {
  const moves = [];
  const detector = createMoveDetector({ ...options, onMove: (m) => moves.push(m) });
  let time = 0;
  const step = 1000 / 60;
  for (const [target, outMs, backMs, holdMs = 0] of script) {
    const play = (ms, from, to) => {
      const frames = Math.round(ms / step);
      for (let i = 1; i <= frames; i++) {
        detector.update(toFrame(target, from + ((to - from) * i) / frames), time);
        time += step;
      }
    };
    play(outMs, 0, 1);
    play(holdMs, 1, 1);
    play(backMs, 1, 0);
    play(500, 0, 0);
  }
  return moves;
}

// Two punches thrown with overlapping arms: pose `b` starts `gapMs` after
// pose `a`. Each goes out over 150 ms and back over 200 ms. Half a second
// of guard first, 2.5 s in all. Returns the moves that were detected.
export function combo(a, b, gapMs, options = {}) {
  const moves = [];
  const detector = createMoveDetector({ ...options, onMove: (m) => moves.push(m) });
  const step = 1000 / 60;
  const startA = 500;
  const startB = 500 + gapMs;
  const ramp = (time, start) => {
    const dt = time - start;
    if (dt <= 0 || dt >= 350) return 0;
    return dt < 150 ? dt / 150 : 1 - (dt - 150) / 200;
  };
  for (let time = 0; time <= 2500; time += step) {
    const ka = ramp(time, startA);
    const kb = ramp(time, startB);
    const world = {};
    const image = {};
    for (const name of Object.keys(GUARD)) {
      let p = GUARD[name];
      if (a[name]) p = mix(p, a[name], ka);
      if (b[name]) p = mix(p, b[name], kb);
      const [x, y, z] = p;
      world[name] = { x, y, z, visibility: 1 };
      image[name] = { x: 0.5 + x * 0.5, y: 1 + y * 0.8, z, visibility: 1 };
    }
    detector.update({ world, image }, time);
  }
  return moves;
}

// ---- Recordings -----------------------------------------------------------
// Builds a recording in the page's saved format, as if a boxer had thrown
// each move on cue: guard first, then one rep per cue.

const round3 = (v) => Math.round(v * 1000) / 1000;
const pack = (points) => {
  const out = {};
  for (const [name, p] of Object.entries(points)) out[name] = [round3(p.x), round3(p.y), round3(p.z), round3(p.visibility ?? 1)];
  return out;
};

// Pose, ms going out, ms coming back, ms held, for each cue.
export const REPS = {
  jab: [LEFT_STRAIGHT, 150, 200, 0],
  cross: [RIGHT_STRAIGHT, 150, 200, 0],
  "left hook": [LEFT_HOOK, 130, 200, 0],
  "right hook": [RIGHT_HOOK, 130, 200, 0],
  "slip left": [SLIP_LEFT, 150, 150, 300],
  "slip right": [SLIP_RIGHT, 150, 150, 300],
  block: [HIGH_GUARD, 400, 400, 500],
  "body jab": [BODY_JAB, 150, 200, 0],
  "body cross": [BODY_CROSS, 150, 200, 0],
  "body left hook": [BODY_LEFT_HOOK, 150, 200, 0],
  "body right hook": [BODY_RIGHT_HOOK, 150, 200, 0],
};

const LEAD_IN_MS = 2000;
const BLOCK_LEAD_MS = 3000;
const BEEP_GAP_MS = 2000;
const FRAME_MS = 1000 / 60;

// `speed` below 1 slows the out and back movement (a slower boxer).
// `poses` swaps in a different way of throwing a move, e.g. { cross: [pose, outMs, backMs, holdMs] }.
export function makeRecording(blocks, { speed = 1, poses = {} } = {}) {
  const cues = [];
  const reps = [];
  let t = LEAD_IN_MS;
  for (const block of blocks) {
    t += BLOCK_LEAD_MS;
    for (let i = 0; i < block.reps; i++) {
      cues.push({ t, move: block.move });
      const [pose, outMs, backMs, holdMs] = poses[block.move] ?? REPS[block.move];
      reps.push({ start: t, pose, outMs: outMs / speed, backMs: backMs / speed, holdMs });
      t += BEEP_GAP_MS;
    }
  }

  const frames = [];
  for (let time = 0; time <= t + 500; time += FRAME_MS) {
    let pose = REST;
    let k = 0;
    for (const rep of reps) {
      const dt = time - rep.start;
      if (dt < 0 || dt >= rep.outMs + rep.holdMs + rep.backMs) continue;
      pose = rep.pose;
      if (dt < rep.outMs) k = dt / rep.outMs;
      else if (dt < rep.outMs + rep.holdMs) k = 1;
      else k = 1 - (dt - rep.outMs - rep.holdMs) / rep.backMs;
      break;
    }
    const { world, image } = toFrame(pose, k);
    frames.push({ t: round3(time), image: pack(image), world: pack(world) });
  }
  return { cues, frames };
}
