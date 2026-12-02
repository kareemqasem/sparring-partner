// The five arenas. Each one changes the opponent's settings on top of the
// difficulty level. The fight rules and the scenery both live here.

import { LEVELS } from "./opponent.js?v=26";

export const ARENAS = [
  {
    id: "earth",
    name: "Bangkok ring",
    ring: "EARTH",
    rules: [
      "The honest fight: normal warnings, normal pace.",
      "Your baseline: see how you box with nothing in the way.",
    ],
    silentWindup: false,
  },
  {
    id: "water",
    name: "Riverside pier",
    ring: "WATER",
    rules: [
      "Rain hides its wind-ups: less warning before punches.",
      "More body shots: keep your elbows in.",
    ],
    silentWindup: false,
  },
  {
    id: "fire",
    name: "Underground gym",
    ring: "FIRE",
    rules: [
      "Firelight flickers: openings show and close faster.",
      "Miss and it counters hard.",
    ],
    silentWindup: false,
  },
  {
    id: "wind",
    name: "Mountain temple",
    ring: "WIND",
    rules: [
      "Gusts of pressure: shorter pauses between attacks.",
      "Two-punch combinations.",
    ],
    silentWindup: false,
  },
  {
    id: "void",
    name: "Night dojo",
    ring: "VOID",
    rules: [
      "No warning beep before it punches.",
      "The shortest warnings: read its shoulders, not its tells.",
    ],
    silentWindup: true,
  },
];

const WINDUPS = ["windupMs", "counterWindupMs", "comboWindupMs"];

// A duration scaled by a factor, rounded, and never shorter than 200ms.
function duration(ms, factor) {
  return Math.max(200, Math.round(ms * factor));
}

// A chance raised by an amount, rounded to two decimals, and capped at 0.9.
function chance(value, add) {
  return Math.min(0.9, Math.round((value + add) * 100) / 100);
}

function scaleDurations(level, keys, factor) {
  const out = {};
  for (const key of keys) out[key] = duration(level[key], factor);
  return out;
}

const EFFECTS = {
  earth: () => ({}),

  water: (l) => ({
    ...scaleDurations(l, WINDUPS, 0.8),
    bodyAttackChance: chance(l.bodyAttackChance, 0.25),
  }),

  fire: (l) => ({
    ...scaleDurations(l, ["shiftMinMs", "shiftMaxMs"], 0.7),
    counterChance: chance(l.counterChance, 0.25),
  }),

  wind: (l) => ({
    ...scaleDurations(l, ["guardMinMs", "guardMaxMs"], 0.7),
    comboChance: chance(l.comboChance, 0.3),
  }),

  void: (l) => scaleDurations(l, WINDUPS, 0.7),
};

export function arenaById(id) {
  return ARENAS.find((arena) => arena.id === id);
}

// The settings to pass to opponent.setLevel(level, ...) for this arena.
export function fightOverrides(level, arenaId, levels = LEVELS) {
  const effect = EFFECTS[arenaId];
  if (!effect) throw new Error(`Unknown arena: ${arenaId}`);
  return effect(levels[level]);
}

// ---------------------------------------------------------------------------
// Scenery. Everything is painted in an 800x450 design space and scaled to
// fit, in greys only. Dark red is allowed only in the outer thirds (x < 267 or
// x > 533) and the top quarter (y < 112), so the middle stays calm for the
// opponent's white punch and red target signals.
// ---------------------------------------------------------------------------

const W = 800;
const H = 450;
const RED = "#5a1418";
const RED_BRIGHT = "#7a221c";

const outerThird = (x) => x < 267 || x > 533;
const redAllowed = (x, y) => outerThird(x) || y < 112;

function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lin(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
}

function fillRectWith(ctx, style, x, y, w, h) {
  ctx.fillStyle = style;
  ctx.fillRect(x, y, w, h);
}

function circle(ctx, style, x, y, r) {
  ctx.fillStyle = style;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx, style, width, x0, y0, x1, y1) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

// A soft round glow that fades to nothing.
function glow(ctx, x, y, radius, colour, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, colour);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function ropes(ctx, x0, x1, ys, style, width) {
  for (const y of ys) line(ctx, style, width, x0, y, x1, y);
}

function palm(ctx, x, base, h, lean, style) {
  ctx.strokeStyle = style;
  ctx.lineCap = "round";
  ctx.lineWidth = 9;
  const tx = x + lean;
  const ty = base - h;
  ctx.beginPath();
  ctx.moveTo(x, base);
  ctx.quadraticCurveTo(x + lean * 0.2, base - h * 0.6, tx, ty);
  ctx.stroke();
  ctx.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI * 0.95 + i * ((Math.PI * 0.95) / 7) - 0.1;
    const len = 70 + (i % 3) * 14;
    const ex = tx + Math.cos(a) * len;
    const ey = ty + Math.sin(a) * len * 0.45 + 34;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(a) * len * 0.6, ty + Math.sin(a) * len * 0.6 - 8, ex, ey);
    ctx.stroke();
  }
}

function earthScene(ctx, r) {
  // Dusk sky, dim sun low on the right.
  fillRectWith(ctx, lin(ctx, 0, H * 0.66, [[0, "#121316"], [0.5, "#2a2b2f"], [1, "#46474b"]]), 0, 0, W, H);
  glow(ctx, 650, 262, 120, "#6a6b6f", 0.4);
  circle(ctx, "#77787c", 650, 262, 30);
  for (const [x, h, lean] of [[60, 210, 30], [150, 160, -20], [700, 230, -36], [770, 150, 14]]) {
    palm(ctx, x, 300, h, lean, "#0c0d0f");
  }
  // String lights across the top.
  ctx.beginPath();
  for (let x = 0; x <= W; x += 10) {
    const y = 56 + Math.sin((x / W) * Math.PI) * 40;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = "#0a0a0c";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let x = 12; x < W; x += 34) {
    const y = 58 + Math.sin((x / W) * Math.PI) * 40;
    circle(ctx, "#5a5b5f", x, y + 3, 2.4);
  }
  // Crowd silhouettes.
  ctx.fillStyle = "#101113";
  for (let x = -10; x < W + 20; x += 13) {
    const y = H * 0.6 + r() * 10;
    ctx.beginPath();
    ctx.arc(x, y, 9 + r() * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 12, y + 6, 24, 40);
  }
  ctx.fillRect(0, H * 0.64, W, H * 0.1);
  // Canvas floor.
  ctx.fillStyle = lin(ctx, H * 0.7, H, [[0, "#4a4b4e"], [1, "#2b2c2f"]]);
  ctx.beginPath();
  ctx.moveTo(40, H * 0.71);
  ctx.lineTo(W - 40, H * 0.71);
  ctx.lineTo(W + 80, H);
  ctx.lineTo(-80, H);
  ctx.fill();
  // Corner posts with dark-red pads, ropes in grey.
  for (const x of [130, W - 130]) {
    fillRectWith(ctx, "#6a6b6f", x - 7, H * 0.4, 14, H * 0.32);
    fillRectWith(ctx, RED, x - 11, H * 0.4, 22, H * 0.18);
  }
  ropes(ctx, 130, W - 130, [H * 0.45, H * 0.52, H * 0.59, H * 0.66], "#58595d", 4);
  ropes(ctx, 130, W - 130, [H * 0.48, H * 0.55, H * 0.62], "#3a3b3e", 2);
}

function waterScene(ctx, r) {
  fillRectWith(ctx, lin(ctx, 0, H * 0.5, [[0, "#08090a"], [1, "#2a3032"]]), 0, 0, W, H);
  // Stilt houses on the far shore.
  ctx.fillStyle = "#0b0d0e";
  let x = -20;
  const lights = [];
  while (x < W) {
    const w = 40 + r() * 60;
    const h = 30 + r() * 40;
    ctx.fillRect(x, H * 0.5 - h, w, h);
    ctx.beginPath();
    ctx.moveTo(x - 6, H * 0.5 - h);
    ctx.lineTo(x + w / 2, H * 0.5 - h - 18);
    ctx.lineTo(x + w + 6, H * 0.5 - h);
    ctx.fill();
    if (r() > 0.4) lights.push([x + w * r(), H * 0.5 - h * 0.5]);
    x += w + 6;
  }
  for (const [lx, ly] of lights) {
    fillRectWith(ctx, "#6a6b6e", lx, ly, 5, 5);
    glow(ctx, lx + 2.5, ly + 2.5, 12, "#5a5b5e", 0.4);
  }
  // River with faint reflections.
  fillRectWith(ctx, lin(ctx, H * 0.5, H * 0.68, [[0, "#1c2224"], [1, "#0c1011"]]), 0, H * 0.5, W, H * 0.18);
  for (const [lx] of lights) {
    for (let k = 0; k < 5; k++) {
      const yy = H * 0.52 + k * 8;
      line(ctx, "rgba(110,110,112,0.2)", 2, lx - 4 + r() * 4, yy, lx + 8 + r() * 4, yy);
    }
  }
  // Wooden pier boards.
  fillRectWith(ctx, lin(ctx, H * 0.68, H, [[0, "#363636"], [1, "#1c1c1c"]]), 0, H * 0.68, W, H * 0.32);
  for (let i = -14; i <= 14; i++) {
    line(ctx, "rgba(8,8,8,0.7)", 2, W / 2 + i * 26, H * 0.68, W / 2 + i * 70, H);
  }
  // Posts and a lantern line; only the outer lanterns glow dark red.
  for (const px of [110, W - 110]) fillRectWith(ctx, "#121212", px - 8, H * 0.3, 16, H * 0.7);
  ctx.beginPath();
  for (let lx = 110; lx <= W - 110; lx += 10) {
    const ly = H * 0.3 + Math.sin(((lx - 110) / (W - 220)) * Math.PI) * 40;
    if (lx === 110) ctx.moveTo(lx, ly);
    else ctx.lineTo(lx, ly);
  }
  ctx.strokeStyle = "#050505";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let i = 1; i < 7; i++) {
    const lx = 110 + (i * (W - 220)) / 7;
    const ly = H * 0.3 + Math.sin((i / 7) * Math.PI) * 40 + 16;
    const red = redAllowed(lx, ly);
    if (red) glow(ctx, lx, ly, 46, "#6a1a16", 0.5);
    ctx.fillStyle = red ? RED_BRIGHT : "#34353a";
    ctx.beginPath();
    ctx.ellipse(lx, ly, 10, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    fillRectWith(ctx, red ? "#8a8b8e" : "#4a4b4e", lx - 1.5, ly - 10, 3, 20);
  }
  // Rain.
  ctx.strokeStyle = "rgba(170,170,172,0.2)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 520; i++) {
    const rx = r() * (W + 100);
    const ry = r() * H;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 7, ry + 20);
    ctx.stroke();
  }
}

function fireScene(ctx, r) {
  fillRectWith(ctx, "#161617", 0, 0, W, H);
  // Brick wall.
  ctx.strokeStyle = "#08080a";
  ctx.lineWidth = 2;
  for (let row = 0, y = 0; y < H * 0.72; row++, y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    for (let bx = (row % 2) * 24; bx < W; bx += 48) {
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.lineTo(bx, y + 22);
      ctx.stroke();
    }
  }
  // Heavy bags on chains, kept to the sides.
  for (const [bx, by] of [[150, 70], [650, 90]]) {
    line(ctx, "#38383a", 2, bx, 0, bx, by);
    fillRectWith(ctx, "#222223", bx - 26, by + 18, 52, 114);
    ctx.fillStyle = "#222223";
    ctx.beginPath();
    ctx.ellipse(bx, by + 18, 26, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(bx, by + 132, 26, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    fillRectWith(ctx, "#38383a", bx - 26, by + 60, 52, 6);
  }
  fillRectWith(ctx, lin(ctx, H * 0.72, H, [[0, "#1c1c1d"], [1, "#0a0a0b"]]), 0, H * 0.72, W, H * 0.28);
  // Two braziers: dark-red flames and embers, well to the sides.
  for (const fx of [W * 0.2, W * 0.8]) {
    const fy = H * 0.66;
    glow(ctx, fx, fy, 130, "#5a1a14", 0.35);
    glow(ctx, fx, fy - 20, 90, "#4a4a4c", 0.25);
    ctx.fillStyle = "#2c2c2e";
    ctx.beginPath();
    ctx.moveTo(fx - 34, fy);
    ctx.lineTo(fx + 34, fy);
    ctx.lineTo(fx + 20, fy + 26);
    ctx.lineTo(fx - 20, fy + 26);
    ctx.fill();
    ctx.fillRect(fx - 4, fy + 26, 8, H * 0.18);
    for (let k = 0; k < 7; k++) {
      const ox = (r() - 0.5) * 44;
      const hgt = 40 + r() * 50;
      const g = ctx.createLinearGradient(0, fy, 0, fy - hgt);
      g.addColorStop(0, "#8a8a8c");
      g.addColorStop(0.4, "#8a2a1e");
      g.addColorStop(1, "rgba(60,16,12,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(fx + ox - 12, fy);
      ctx.quadraticCurveTo(fx + ox - 10, fy - hgt * 0.6, fx + ox + (r() - 0.5) * 12, fy - hgt);
      ctx.quadraticCurveTo(fx + ox + 10, fy - hgt * 0.6, fx + ox + 12, fy);
      ctx.fill();
    }
    for (let k = 0; k < 20; k++) {
      ctx.fillStyle = k % 3 ? "#8a2a1e" : "#6a6a6c";
      ctx.fillRect(fx + (r() - 0.5) * 100, fy - 60 - r() * 140, 2, 2);
    }
  }
  // Ring posts; red rope segments only in the outer thirds.
  for (const x of [120, W - 120]) {
    fillRectWith(ctx, "#2e2e30", x - 7, H * 0.42, 14, H * 0.32);
    fillRectWith(ctx, RED, x - 11, H * 0.42, 22, H * 0.18);
  }
  const ys = [H * 0.48, H * 0.56, H * 0.64];
  ropes(ctx, 120, W - 120, ys, "#454547", 4);
  ropes(ctx, 120, 260, ys, RED, 4);
  ropes(ctx, 540, W - 120, ys, RED, 4);
}

function windScene(ctx, r) {
  // Overcast sky, kept dark so the figure stands out.
  fillRectWith(ctx, lin(ctx, 0, H * 0.7, [[0, "#2c2f31"], [1, "#4c5053"]]), 0, 0, W, H);
  circle(ctx, "#8a8d8f", 180, 80, 24);
  const ridge = (base, amp, style, step) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += step) {
      ctx.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x / 90 + amp)) - r() * amp * 0.4);
    }
    ctx.lineTo(W, H);
    ctx.fill();
  };
  ridge(H * 0.45, 90, "#4a4e51", 18);
  fillRectWith(ctx, lin(ctx, H * 0.35, H * 0.5, [[0, "rgba(120,124,126,0)"], [1, "rgba(120,124,126,0.6)"]]), 0, H * 0.35, W, H * 0.15);
  ridge(H * 0.56, 70, "#34383b", 14);
  fillRectWith(ctx, lin(ctx, H * 0.48, H * 0.6, [[0, "rgba(110,114,116,0)"], [1, "rgba(110,114,116,0.55)"]]), 0, H * 0.48, W, H * 0.12);
  // Pagoda on the right with dark-red pillars.
  const px = W * 0.83;
  const pb = H * 0.68;
  for (let t = 0; t < 4; t++) {
    const y = pb - t * 46;
    const w = 120 - t * 22;
    fillRectWith(ctx, RED, px - w * 0.35, y - 34, w * 0.7, 34);
    ctx.fillStyle = "#1c1e20";
    ctx.beginPath();
    ctx.moveTo(px - w * 0.62, y - 30);
    ctx.quadraticCurveTo(px, y - 40, px + w * 0.62, y - 30);
    ctx.lineTo(px + w * 0.4, y - 48);
    ctx.lineTo(px - w * 0.4, y - 48);
    ctx.fill();
  }
  fillRectWith(ctx, "#1c1e20", px - 2, pb - 4 * 46 - 30, 4, 30);
  // Prayer flags blown to the right; red only where red is allowed.
  const greys = ["#5a5d60", "#7a7c7e", "#4a4d50", "#6e7173", "#3a3c3e"];
  const fx = (t) => t * W * 0.7;
  const fy = (t) => 40 + t * 60 + Math.sin(t * Math.PI) * 34;
  ctx.beginPath();
  for (let t = 0; t <= 1.0001; t += 0.02) {
    if (t === 0) ctx.moveTo(fx(t), fy(t));
    else ctx.lineTo(fx(t), fy(t));
  }
  ctx.strokeStyle = "#1a1b1c";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  for (let i = 0; i < 22; i++) {
    const t = (i + 0.5) / 22;
    const x0 = fx(t);
    const y0 = fy(t);
    ctx.fillStyle = i % 5 === 2 && redAllowed(x0, y0 + 22) ? RED_BRIGHT : greys[i % 5];
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + 18, y0 + 4);
    ctx.lineTo(x0 + 6, y0 + 22);
    ctx.fill();
  }
  // Stone courtyard.
  fillRectWith(ctx, lin(ctx, H * 0.68, H, [[0, "#4e504f"], [1, "#2e302f"]]), 0, H * 0.68, W, H * 0.32);
  for (let i = -12; i <= 12; i++) {
    line(ctx, "rgba(20,20,20,0.45)", 1.5, W / 2 + i * 34, H * 0.68, W / 2 + i * 90, H);
  }
  for (const y of [H * 0.74, H * 0.82, H * 0.92]) line(ctx, "rgba(20,20,20,0.45)", 1.5, 0, y, W, y);
  // Wind streaks, kept off the middle third.
  ctx.strokeStyle = "rgba(190,192,194,0.25)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 14; i++) {
    const sx = r() * W;
    const sy = 120 + r() * 200;
    if (!outerThird(sx) && !outerThird(sx + 120)) continue;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + 60, sy - 10, sx + 120, sy + 4);
    ctx.stroke();
  }
}

function voidScene(ctx, r) {
  fillRectWith(ctx, "#050506", 0, 0, W, H);
  const ox0 = W * 0.2;
  const ox1 = W * 0.8;
  const oy0 = H * 0.1;
  const oy1 = H * 0.66;
  // Open night between the screens.
  fillRectWith(ctx, lin(ctx, oy0, oy1, [[0, "#17181b"], [1, "#0b0b0d"]]), ox0, oy0, ox1 - ox0, oy1 - oy0);
  for (let i = 0; i < 90; i++) {
    const sx = ox0 + r() * (ox1 - ox0);
    const sy = oy0 + r() * (oy1 - oy0) * 0.85;
    fillRectWith(ctx, `rgba(170,170,172,${0.2 + r() * 0.4})`, sx, sy, 1, 1);
  }
  // Moon, off to the right.
  glow(ctx, 590, 100, 90, "#6a6a6c", 0.35);
  circle(ctx, "#a4a5a8", 590, 100, 34);
  circle(ctx, "rgba(110,110,112,0.35)", 582, 94, 7);
  circle(ctx, "rgba(110,110,112,0.35)", 602, 110, 5);
  // Slid-open paper screens at both sides.
  for (const [a, b] of [[W * 0.04, W * 0.2], [W * 0.8, W * 0.96]]) {
    fillRectWith(ctx, "#1e1f22", a, oy0, b - a, oy1 - oy0);
    for (let x = a; x <= b; x += (b - a) / 3) line(ctx, "#2e2f33", 2, x, oy0, x, oy1);
    for (let y = oy0; y <= oy1; y += 30) line(ctx, "#2e2f33", 2, a, y, b, y);
  }
  // Dark beams.
  for (const x of [ox0 - 6, ox1 - 6]) fillRectWith(ctx, "#0c0c0d", x, 0, 12, H * 0.7);
  fillRectWith(ctx, "#0c0c0d", 0, oy0 - 14, W, 14);
  fillRectWith(ctx, "#0c0c0d", 0, oy1, W, 10);
  // Tatami with a faint wash of moonlight.
  fillRectWith(ctx, "#141415", 0, oy1 + 10, W, H);
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = lin(ctx, oy1, H, [[0, "#8a8b8e"], [1, "rgba(138,139,142,0)"]]);
  ctx.beginPath();
  ctx.moveTo(ox1 - 120, oy1 + 10);
  ctx.lineTo(ox1, oy1 + 10);
  ctx.lineTo(ox1 + 140, H);
  ctx.lineTo(ox1 - 160, H);
  ctx.fill();
  ctx.restore();
  line(ctx, "rgba(0,0,0,0.6)", 2, W * 0.5, oy1 + 10, W * 0.5 + 60, H);
  line(ctx, "rgba(0,0,0,0.6)", 2, 0, H * 0.84, W, H * 0.84);
}

const SCENES = {
  earth: [earthScene, 11],
  water: [waterScene, 22],
  fire: [fireScene, 33],
  wind: [windScene, 44],
  void: [voidScene, 55],
};

// Paints an arena to fill a width x height canvas (any shape; a 4:3 stage
// crops the design's sides by about 12% each): greys, plus dark red only
// in the outer thirds and the top quarter. The opponent is drawn on top by
// the caller.
export function drawArena(ctx, arenaId, width, height) {
  const scene = SCENES[arenaId];
  if (!scene) throw new Error(`Unknown arena: ${arenaId}`);
  const [paint, seed] = scene;
  // Uniform "cover" scale: the 800x450 design is centred and the overflow
  // cropped equally, so shapes never stretch whatever the canvas shape.
  const scale = Math.max(width / W, height / H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  ctx.translate((width - W * scale) / 2, (height - H * scale) / 2);
  ctx.scale(scale, scale);
  paint(ctx, rng(seed));
  ctx.restore();
}
