// Checks how the opponent looks without a browser: draws it in one state
// onto a stand-in canvas and logs the drawing calls. paint-frame.py turns
// the log into a picture.
//
//   node tools/opponent-frame.mjs '{"state":"windup","progress":0.9,"hand":"left","target":"body","punch":"hook","open":"full","cover":0}' out.json
//   python3 tools/paint-frame.py out.json out.png
import fs from "node:fs";
import { drawOpponent } from "../src/ring.js";

const log = [];
const state = {};
const ctx = new Proxy({}, {
  get: (_, k) => (k in state ? state[k] : (...a) => log.push([k, ...a, { ...state }])),
  set: (_, k, x) => { state[k] = x; return true; },
});
drawOpponent(ctx, 960, 720, { cover: 0, shift: 1, open: "full", wasOpen: "full", ...JSON.parse(process.argv[2]) }, 0);
fs.writeFileSync(process.argv[3], JSON.stringify(log));
