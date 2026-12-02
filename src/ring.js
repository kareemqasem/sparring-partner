// Draws the opponent as you would see it sparring: up close, filling the
// screen, its head near your eye level. It only draws what opponent.js
// says is happening; it makes no decisions of its own.
//
// Everything is placed in "figure units": fractions of the figure's height,
// sideways from its centre line and down from the top of its head. The
// figure's right side (its liver side) is on the left of the screen.
//
// Two things must never look alike: a punch coming at you, and a target
// you can hit. So anything coming at you is white, and its whole body
// moves with it; only an open target is marked in red.

// Cyber look: a dark grey figure on black, with red as the only colour.
const COLORS = {
  shirt: "#1d1f23",
  shirtShade: "#121316",
  shirtOpen: "#5a1018",   // chest glows dark red when the whole guard is down
  skin: "#8f9298",
  skinShade: "#5c5f65",
  skinLight: "#c9cbd0",
  glove: "#ff2d3d",
  gloveLight: "#ff7f89",
  gloveWarn: "#ffffff",   // the loading glove turns white as a warning
  gloveWarnLight: "#ffffff",
  warnRing: "#ffffff",    // and so does the ring closing in on it
  hurt: "#ffffff",
  outline: "#3a3d43",
  target: "#ff2d3d",      // red is only ever an open target
};

const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const mix = (from, to, k) => ({
  x: lerp(from.x, to.x, k),
  y: lerp(from.y, to.y, k),
  size: lerp(from.size ?? 1, to.size ?? 1, k),
});

// 0 below a, 1 above b, easing smoothly in between.
const ss = (a, b, x) => ease(Math.max(0, Math.min(1, (x - a) / (b - a))));

// The face, from the rattle level (0..100). Lengths are fractions of the
// head's radius, tilt is in radians, the rest run 0..1. It depends on the
// level alone, so nothing on the face gives away his attacks.
export function faceShape(level) {
  const k = Math.max(0, Math.min(100, Number(level) || 0)) / 100;
  const stare = ss(0.75, 1, k); // eyes narrow first, then open into a fixed stare
  const late = ss(0.8, 1, k);
  return {
    eyeOpen: 0.11 - 0.065 * ss(0, 0.55, k) + 0.12 * stare,
    eyeWidth: 0.17 + 0.04 * stare,
    glow: ss(0.3, 0.9, k),
    pupils: ss(0.72, 0.95, k),
    brow: ss(0.1, 0.6, k),
    mouthWidth: lerp(0.3, 0.85, ss(0.4, 1, k)) + 0.55 * late,
    mouthCurve: lerp(0, 0.24, ss(0.35, 1, k)) + 0.1 * late,
    mouthOpen: lerp(0.015, 0.16, ss(0.72, 1, k)) + 0.08 * late,
    teeth: ss(0.74, 1, k),
    cracks: Math.max(0, Math.min(1, (k - 0.5) * 2)),
    tilt: late * 0.18,
    haze: ss(0.4, 1, k),
  };
}

// Cracks on a unit head (radius 1), built once from a fixed seed. Each one
// appears over its own stretch of the face's `cracks` value.
const CRACKS = (() => {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const starts = [[-0.6, -0.6], [0.7, -0.5], [-0.85, 0.15], [0.55, 0.6], [0.1, -0.95]];
  return starts.map(([x, y], i) => {
    const pts = [[x, y]];
    let a = Math.atan2(-y, -x) + (rand() - 0.5) * 0.8;
    for (let n = 0; n < 6; n++) {
      const [lx, ly] = pts[pts.length - 1];
      a += (rand() - 0.5) * 1.1;
      pts.push([lx + Math.cos(a) * 0.1, ly + Math.sin(a) * 0.1]);
    }
    return { pts, from: i * 0.18, to: i * 0.18 + 0.3 };
  });
})();

// Where the open target's ring is drawn.
const TARGETS = {
  head: { x: 0, y: 0.27, r: 0.125 },
  chest: { x: 0, y: 0.58, r: 0.07 },
  liver: { x: -0.13, y: 0.69, r: 0.055 },
  side: { x: 0.13, y: 0.69, r: 0.055 },
};

// Named glove positions. `side` is -1 for the arm on the left of the screen
// and +1 for the one on the right.
function glovePose(pose, side) {
  switch (pose) {
    case "low": // gloves down in front of the chest, head exposed
      return { x: side * 0.09, y: 0.58, size: 1 };
    case "dropped": // whole guard down
      return { x: side * 0.27, y: 0.64, size: 1 };
    case "missed": // the punching arm left hanging out after a miss
      return { x: side * 0.2, y: 0.54, size: 1.2 };
    case "cover": // gloves snap together in front of the face to block
      return { x: side * 0.06, y: 0.33, size: 1.35 };
    case "coverBody": // or together in front of the body
      return { x: side * 0.06, y: 0.6, size: 1.35 };
    case "tucked": // the hand that is not punching stays tight to the chin
      return { x: side * 0.08, y: 0.35, size: 1 };

    // Loading a punch, and where it ends up. Straights come down the
    // middle; hooks start wide and swing in from the side.
    case "loaded-head-straight":
      return { x: side * 0.24, y: 0.4, size: 0.85 };
    case "thrown-head-straight":
      return { x: side * 0.02, y: 0.4, size: 3.3 };
    case "loaded-head-hook":
      return { x: side * 0.4, y: 0.41, size: 0.95 };
    case "thrown-head-hook":
      return { x: side * 0.1, y: 0.38, size: 3.3 };
    // Body shots load low and land at the bottom of your view. (The body
    // has dipped by then, so these sit lower on screen than they read.)
    case "loaded-body-straight":
      return { x: side * 0.27, y: 0.57, size: 0.9 };
    case "thrown-body-straight":
      return { x: side * 0.03, y: 0.5, size: 3.2 };
    case "loaded-body-hook":
      return { x: side * 0.39, y: 0.56, size: 0.95 };
    case "thrown-body-hook":
      return { x: side * 0.14, y: 0.5, size: 3.2 };
    default: // "high": gloves up by the chin
      return { x: side * 0.11, y: 0.36, size: 1 };
  }
}

// How its whole body moves with what it is doing:
//   dip  - how far the head and shoulders drop (it goes downstairs)
//   lean - how much closer it comes (it grows on screen)
//   turn - which shoulder comes forward: above 0 the one on the right of
//          the screen, below 0 the one on the left
//   head - how far the head moves off its centre line
function bodyPose(view, time) {
  const p = view.progress;
  const side = view.hand === "left" ? -1 : 1;
  const toBody = view.target === "body";
  const hook = view.punch === "hook";
  // In guard it shifts its weight a little, so it never stands dead still.
  const idle = {
    dip: 0,
    lean: 0.012 * Math.sin(time / 700),
    turn: 0.18 * Math.sin(time / 1100),
    head: 0.012 * Math.sin(time / 1100),
  };

  if (view.state === "windup" || view.state === "strike") {
    // Loading: the punching shoulder draws back. For a body shot it bends
    // its knees and dips; for a head shot it sits back a touch.
    const back = hook ? 0.95 : 0.55;
    const loaded = toBody
      ? { dip: 0.075, lean: 0.03, turn: -side * back, head: side * 0.03 }
      : { dip: 0.01, lean: -0.035, turn: -side * back, head: side * (hook ? 0.03 : 0.012) };
    if (view.state === "windup") {
      const k = ease(Math.min(1, p / 0.45));
      return {
        dip: lerp(idle.dip, loaded.dip, k),
        lean: lerp(idle.lean, loaded.lean, k),
        turn: lerp(idle.turn, loaded.turn, k),
        head: lerp(idle.head, loaded.head, k),
      };
    }
    // Throwing: the shoulder whips forward and the body drives in behind
    // the punch, then it pulls back.
    const out = p < 0.35 ? ease(p / 0.35) : 1 - ease((p - 0.35) / 0.65);
    const thrown = toBody
      ? { dip: 0.13, lean: 0.11, turn: side * 0.9, head: -side * 0.02 }
      : { dip: 0.02, lean: 0.1, turn: side * (hook ? 1 : 0.8), head: -side * (hook ? 0.03 : 0.01) };
    return {
      dip: lerp(loaded.dip, thrown.dip, out),
      lean: lerp(loaded.lean, thrown.lean, out),
      turn: lerp(loaded.turn, thrown.turn, out),
      head: lerp(loaded.head, thrown.head, out),
    };
  }
  if (view.state === "recover") {
    // Off balance after a miss: fallen forward over its front foot.
    const k = p < 0.8 ? 1 : 1 - ease((p - 0.8) / 0.2);
    return { dip: 0.04 * k, lean: 0.07 * k, turn: side * 0.6 * k, head: -side * 0.03 * k };
  }
  if (view.state === "hurt") {
    return { dip: 0, lean: -0.06 * (1 - p), turn: 0, head: 0 };
  }
  return idle;
}

// A shoulder's place, given how far the body has turned. The shoulder
// that comes forward sits a little lower and nearer the middle.
function shoulderAt(side, turn) {
  const forward = side * turn; // 1 = this shoulder fully forward
  return { x: side * (0.2 - 0.045 * forward), y: 0.45 + 0.02 * forward, forward };
}

// How the guard sits for each open target: where the glove rests, and
// whether the elbow is tucked over the ribs or lifted away from them.
function restPose(open, side) {
  const tucked = { x: side * 0.2, y: 0.66 };
  const lifted = { x: side * 0.33, y: 0.55 };
  if (open === "head") return { glove: glovePose("low", side), elbow: { x: side * 0.23, y: 0.62 } };
  if (open === "chest") {
    // Gloves a little wide of the chin, leaving the middle clear.
    return { glove: { x: side * 0.15, y: 0.35, size: 1 }, elbow: tucked };
  }
  const flank = open === "liver" ? -1 : open === "side" ? 1 : 0;
  return { glove: glovePose("high", side), elbow: side === flank ? lifted : tucked };
}

// A natural elbow for an arm that is punching or hanging: halfway to the
// glove, pushed outward and down.
function elbowFor(shoulder, side, glove) {
  return { x: (shoulder.x + glove.x) / 2 + side * 0.07, y: (shoulder.y + glove.y) / 2 + 0.07 };
}

// Works out both arms for the opponent's current state.
function arms(view, shoulders) {
  const { state, progress, hand } = view;
  const punching = hand === "left" ? -1 : 1;
  const attacking = state === "windup" || state === "strike";
  const kind = (view.target === "body" ? "body" : "head") + "-" + (view.punch === "hook" ? "hook" : "straight");
  const out = {};

  for (const side of [-1, 1]) {
    // The resting guard, sliding from the last posture to the current one.
    const from = restPose(view.wasOpen ?? view.open, side);
    const to = restPose(view.open, side);
    const k = ease(view.shift ?? 1);
    const rest = { glove: mix(from.glove, to.glove, k), elbow: mix(from.elbow, to.elbow, k) };

    let glove = rest.glove;
    let elbow = rest.elbow;
    const free = (pose) => {
      glove = pose;
      elbow = elbowFor(shoulders[side], side, pose);
    };

    if (state === "open") {
      // Drops quickly, stays down, comes back up at the end.
      const down = progress < 0.85 ? ease(Math.min(1, progress / 0.15)) : ease((1 - progress) / 0.15);
      free(mix(rest.glove, glovePose("dropped", side), down));
    } else if (state === "recover") {
      // Off balance after missing: one arm hanging out, the other low,
      // both pulling back to guard at the end.
      const exposed = glovePose(side === punching ? "missed" : "dropped", side);
      const back = progress < 0.8 ? 0 : ease((progress - 0.8) / 0.2);
      free(mix(exposed, rest.glove, back));
    } else if (state === "hurt") {
      free(mix(glovePose("dropped", side), rest.glove, ease(progress)));
    } else if (state === "guard" && view.cover > 0) {
      const block = glovePose(view.coverWhere === "body" ? "coverBody" : "cover", side);
      glove = mix(rest.glove, block, ease(view.cover));
    } else if (attacking && side !== punching) {
      // While it punches, its other hand comes up tight to the chin, so
      // an attack never looks like a guard opening.
      const tuck = state === "windup" ? ease(Math.min(1, progress / 0.3)) : 1;
      free(mix(rest.glove, glovePose("tucked", side), tuck));
    } else if (state === "windup") {
      free(mix(rest.glove, glovePose("loaded-" + kind, side), ease(Math.min(1, progress / 0.4))));
    } else if (state === "strike") {
      // Flies at you fast, then pulls back. A hook swings out wide on
      // the way, so it arrives from the side.
      const out01 = progress < 0.35 ? ease(progress / 0.35) : 1 - ease((progress - 0.35) / 0.65);
      const pose = mix(glovePose("loaded-" + kind, side), glovePose("thrown-" + kind, side), out01);
      if (view.punch === "hook") pose.x += side * 0.1 * Math.sin(Math.PI * out01);
      free(pose);
    }
    out[side] = { glove, elbow };
  }
  return out;
}

// Draws the face from `faceShape` on a head of radius R centred at the
// origin (the caller has moved there, tilted, and clipped to the head).
// The eyes are a red glow with black pupils, never a ring, so they can't be
// mistaken for an open target. `flicker` squeezes them shut for this frame.
function drawFace(ctx, R, f, flicker) {
  // Cracks.
  if (f.cracks > 0) {
    ctx.lineWidth = Math.max(1, R * 0.025);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const c of CRACKS) {
      const show = ss(c.from, c.to, f.cracks);
      if (show <= 0) continue;
      const n = Math.max(2, Math.round(c.pts.length * show));
      ctx.strokeStyle = `rgba(255,45,61,${0.3 + 0.5 * show})`;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const [x, y] = c.pts[i];
        if (i) ctx.lineTo(x * R, y * R);
        else ctx.moveTo(x * R, y * R);
      }
      ctx.stroke();
    }
  }

  // Eyes and brows.
  const eh = Math.max(R * 0.015, f.eyeOpen * R * (flicker ? 0.15 : 1));
  const ew = f.eyeWidth * R;
  const eyeColour = `rgb(${Math.round(lerp(40, 255, f.glow))},${Math.round(lerp(42, 45, f.glow))},${Math.round(lerp(48, 61, f.glow))})`;
  let glow = null;
  if (f.glow > 0) {
    glow = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.35);
    glow.addColorStop(0, `rgba(255,45,61,${0.5 * f.glow})`);
    glow.addColorStop(1, "rgba(255,45,61,0)");
  }
  for (const s of [-1, 1]) {
    const ex = s * 0.38 * R;
    const ey = -0.1 * R;
    if (glow) {
      // One gradient, moved to each eye.
      ctx.save();
      ctx.translate(ex, ey);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = eyeColour;
    ctx.beginPath();
    ctx.ellipse(ex, ey, ew, eh, 0, 0, Math.PI * 2);
    ctx.fill();
    if (f.pupils > 0 && !flicker) {
      ctx.fillStyle = `rgba(5,5,6,${f.pupils})`;
      ctx.beginPath();
      ctx.arc(ex - s * R * 0.02, ey, R * 0.03, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#1a1b1e";
    ctx.lineWidth = R * 0.07;
    ctx.beginPath();
    ctx.moveTo(ex - s * R * 0.22, ey - R * 0.2);
    ctx.lineTo(ex + s * R * 0.2, ey - R * (0.2 - 0.17 * f.brow));
    ctx.stroke();
  }

  // Mouth: a flat line, then a thin smile, then a grin almost ear to ear.
  const mw = f.mouthWidth * R;
  const curve = f.mouthCurve * R;
  const open = f.mouthOpen * R;
  const my = 0.45 * R;
  const corner = my - curve * 0.6;
  ctx.beginPath();
  ctx.moveTo(-mw / 2, corner);
  ctx.quadraticCurveTo(0, my + curve, mw / 2, corner);
  ctx.quadraticCurveTo(0, my + curve + open, -mw / 2, corner);
  ctx.closePath();
  ctx.fillStyle = open > R * 0.04 ? "#2a0509" : "#1a1b1e";
  ctx.fill();
  ctx.strokeStyle = "#1a1b1e";
  ctx.lineWidth = R * 0.025;
  ctx.stroke();
  if (f.teeth > 0) {
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = `rgba(214,210,200,${f.teeth})`;
    ctx.lineWidth = R * 0.045;
    ctx.beginPath();
    for (let x = -mw / 2 + R * 0.06; x < mw / 2 - R * 0.03; x += R * 0.08) {
      const yTop = corner + curve * 0.8 * (1 - ((2 * x) / mw) ** 2);
      ctx.moveTo(x, yTop - R * 0.05);
      ctx.lineTo(x, yTop + open * 0.55);
    }
    ctx.stroke();
    ctx.restore();
  }
}

export function drawOpponent(ctx, width, height, view, time) {
  ctx.clearRect(0, 0, width, height);
  if (view.state === "idle") return;

  const body = bodyPose(view, time);
  const hurt = view.state === "hurt" ? 1 - view.progress : 0;

  // Up close: the figure is taller than the screen, so its waist runs off
  // the bottom and its head sits about a third of the way down. Leaning
  // in makes it bigger; dipping drops it down the screen.
  const size = Math.min(height * 1.45, width * 1.25) * (1 + body.lean);
  const cx = width / 2;
  const bob = Math.sin(time / 380) * size * 0.006;
  const sway = Math.sin(time / 900) * size * 0.012;
  const top = height * 0.3 - size * 0.27 + body.dip * size;
  const faceIn = view.face ?? {};
  const face = faceShape(faceIn.level ?? 0);

  // A faint red haze behind him as he closes in on the last stretch.
  if (face.haze > 0) {
    const haze = ctx.createRadialGradient(width / 2, height * 0.3, 10, width / 2, height * 0.3, width * 0.6);
    haze.addColorStop(0, `rgba(255,45,61,${0.14 * face.haze})`);
    haze.addColorStop(1, "rgba(255,45,61,0)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, width, height);
  }

  const X = (fx) => cx + sway + fx * size;
  const Y = (fy) => top + bob + fy * size;
  const line = Math.max(2, size * 0.006);

  const disc = (x, y, r, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const ring = (x, y, r, colour, thickness) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  };

  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const exposed =
    (view.state === "open" && view.progress < 0.85) ||
    (view.state === "recover" && view.progress < 0.8);
  const shoulders = { [-1]: shoulderAt(-1, body.turn), 1: shoulderAt(1, body.turn) };
  const L = shoulders[-1];
  const R = shoulders[1];

  // Neck.
  ctx.fillStyle = COLORS.skinShade;
  ctx.fillRect(X(body.head * 0.5 - 0.045), Y(0.33), size * 0.09, size * 0.1);

  // Torso: shoulders tapering to the waist, darker down the sides so it
  // reads as rounded. The shoulders tilt and shift as the body turns.
  ctx.fillStyle = exposed ? COLORS.shirtOpen : COLORS.shirt;
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = line;
  ctx.beginPath();
  ctx.moveTo(X(L.x - 0.05), Y(L.y + 0.02));
  ctx.quadraticCurveTo(X(L.x - 0.04), Y(L.y - 0.05), X(-0.08), Y(0.39));
  ctx.lineTo(X(0.08), Y(0.39));
  ctx.quadraticCurveTo(X(R.x + 0.04), Y(R.y - 0.05), X(R.x + 0.05), Y(R.y + 0.02));
  ctx.lineTo(X(0.18), Y(1.1));
  ctx.lineTo(X(-0.18), Y(1.1));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (!exposed) {
    ctx.fillStyle = COLORS.shirtShade;
    for (const side of [-1, 1]) {
      const s = shoulders[side];
      ctx.beginPath();
      ctx.moveTo(X(s.x + side * 0.05), Y(s.y + 0.02));
      ctx.lineTo(X(side * 0.18), Y(1.1));
      ctx.lineTo(X(side * 0.12), Y(1.1));
      ctx.quadraticCurveTo(X(side * 0.17), Y(0.75), X(s.x), Y(s.y + 0.02));
      ctx.closePath();
      ctx.fill();
    }
  }

  // Head, knocked back and flashing white when hit, and jerked back a
  // little when he flinches.
  const headX = X(body.head + hurt * 0.04);
  const headY = Y(0.27 - hurt * 0.03 - 0.02 * Math.max(0, Math.min(1, faceIn.flinch ?? 0)));
  const headR = size * 0.095;
  const k = Math.max(0, Math.min(100, faceIn.level ?? 0)) / 100;
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(face.tilt + (faceIn.twitch ?? 0));
  disc(0, 0, headR, hurt > 0.5 ? COLORS.hurt : COLORS.skin);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.clip();
  if (hurt <= 0.5) {
    // Shade under the jaw, light on the brow, darkening as he turns.
    disc(0, headR * 1.25, headR, COLORS.skinShade);
    ctx.globalAlpha = 1 - 0.6 * k;
    disc(-headR * 0.3, -headR * 0.75, headR * 0.5, COLORS.skinLight);
    ctx.globalAlpha = 1;
    if (k > 0) {
      ctx.fillStyle = `rgba(10,10,12,${0.35 * k})`;
      ctx.fillRect(-headR, -headR, 2 * headR, 2 * headR);
    }
  }
  drawFace(ctx, headR, face, faceIn.flicker === true);
  ctx.restore();
  ring(0, 0, headR, COLORS.outline, line);
  ctx.restore();

  // The open target: a pulsing red ring where a punch will land. It is
  // never shown while a punch is coming at you.
  const settled = (view.shift ?? 1) >= 1 && view.cover === 0;
  const openTarget = view.state === "guard" && settled ? TARGETS[view.open] : exposed ? TARGETS.chest : null;
  if (openTarget) {
    const pulse = 1 + Math.sin(time / 90) * 0.07;
    const onHead = view.open === "head" && !exposed;
    ring(
      onHead ? headX : X(openTarget.x),
      onHead ? headY : Y(openTarget.y),
      size * openTarget.r * pulse,
      COLORS.target,
      Math.max(3, size * 0.01),
    );
  }

  // Arms and gloves. The punching arm is drawn last so it passes in front.
  const both = arms(view, shoulders);
  const punching = view.hand === "left" ? -1 : 1;
  const attacking = view.state === "windup" || view.state === "strike";
  const order = attacking ? [-punching, punching] : [-1, 1];
  const limb = (a, b, w, colour) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(X(a.x), Y(a.y));
    ctx.lineTo(X(b.x), Y(b.y));
    ctx.stroke();
  };

  for (const side of order) {
    const { glove, elbow } = both[side];
    const shoulder = shoulders[side];
    const thick = size * 0.07 * (1 + 0.12 * shoulder.forward);
    const incoming = attacking && side === punching;

    // Upper arm (sleeve) and forearm, each outlined.
    limb(shoulder, elbow, thick + line * 2, COLORS.outline);
    limb(elbow, glove, thick * 0.9 + line * 2, COLORS.outline);
    limb(shoulder, elbow, thick, COLORS.shirt);
    limb(elbow, glove, thick * 0.9, COLORS.skin);

    const gx = X(glove.x);
    const gy = Y(glove.y);
    const radius = size * 0.062 * glove.size;

    if (incoming && view.state === "windup") {
      // A ring that closes in on the glove: when it touches, the punch lands.
      ring(gx, gy, radius * (1 + 2.2 * (1 - view.progress)), COLORS.warnRing, Math.max(3, size * 0.012));
    }
    // The glove coming at you is white from the moment it loads until it
    // has landed or missed.
    disc(gx, gy, radius, incoming ? COLORS.gloveWarn : COLORS.glove);
    disc(gx - radius * 0.3, gy - radius * 0.35, radius * 0.35, incoming ? COLORS.gloveWarnLight : COLORS.gloveLight);
    ring(gx, gy, radius, COLORS.outline, line);
  }

  // A burst on its gloves when it blocks your punch.
  if (view.state === "guard" && view.cover > 0) {
    ctx.globalAlpha = view.cover;
    const burstY = view.coverWhere === "body" ? 0.6 : 0.33;
    ring(X(0), Y(burstY), size * (0.1 + 0.08 * (1 - view.cover)), COLORS.hurt, Math.max(3, size * 0.01));
    ctx.globalAlpha = 1;
  }
}
