# The Code of War

A virtual sparring partner for boxing practice at home. An on-screen opponent
attacks and defends, and the camera watches you to judge what happened.

It is a plain web page: no install and no build step. Body tracking runs in
the browser, so no video leaves your device.

## Status

Version 1 goal: one working 3-minute round that scores hits and misses.

- [x] Step 0: project setup
- [x] Step 1: camera and body tracking (skeleton drawn over the video)
- [x] Step 2: recognise moves (jab, cross, hook, slip, block), spoken out loud. Tuned on one labelled recording of one boxer; needs checking on fresh recordings. Punches to the body are recognised by zone: chest, liver or the other side.
- [x] Step 3: on-screen opponent (simple boxer figure; blocks your punches, winds up before punching, and is open to a counter when you make it miss)
- [x] Easy, Medium and Hard levels. Medium is technical sparring: slower than Hard, with one target open at a time for long enough to read and pick. Hard has a half-second warning, body shots you must duck, one open target at a time (head, chest, liver or side) that keeps changing, a guard that learns what you keep hitting, and fast counters that can be two punches
- [x] Timed rounds of 1, 2 or 3 minutes with a bell and a results screen
- [x] Defense mode: it only attacks and builds from single punches to body shots to combinations of two and three; five hits stops the round
- [x] Cyber theme (black, grey, red) and a spoken welcome
- [x] 3D replay after a round: two glowing skeletons in a ring, as a full-round side view or a short highlight clip, with a button to save either as a video
- [x] Calibration: learns your punches and your guard
- [x] Guard tracking: tells you when your hands drop
- [x] Free sparring: the Ronin hunts your habits (and names the one it hunted after the round), five arenas, and a Master level
- [x] The Path: a daily 15-minute lesson or trial through five rings (Earth, Water, Fire, Wind, Void), with progress saved on this device
- [x] Train: eight exercises shown by a 3D trainer, and a guided workout of 1 to 3 rounds (30 seconds on, 30 seconds off)
- [ ] Test and tune at home

## Run it

Browsers only allow the camera on secure pages, so opening `index.html`
directly from a folder will not work. Either:

- **GitHub Pages:** in the repo, go to Settings, then Pages, and deploy from
  the `main` branch. Open the address it gives you.
- **On your laptop:** run `python3 -m http.server --bind 127.0.0.1` in this folder and open
  `http://localhost:8000`.

## Files

- `index.html`, `style.css`: the page
- `src/main.js`: camera, drawing, and the main loop
- `src/pose.js`: body tracking (MediaPipe Pose Landmarker)
- `src/moves.js`: turns tracked points into moves; the `TUNING` numbers at the top control sensitivity
- `src/opponent.js`: what the opponent does and how your moves affect it; the `LEVELS` numbers set each level's timing and behaviour
- `src/ring.js`: draws the opponent
- `src/ronin.js`: the Ronin: spots your habits and aims the opponent at them
- `src/arenas.js`: the five arenas, their rules and scenery
- `src/sparring-setup.js`: remembers your arena, difficulty, length and mode
- `src/path-content.js`: the Path's circles, rings, lessons, trials and their targets
- `src/path.js`: saved Path progress and what today's session is
- `src/runner.js`: plays a session as timed blocks, and pauses a trial when you step out of view
- `src/metrics.js`: counts a session's numbers and judges a trial
- `src/skeleton.js`: draws the boxer as an anatomical skeleton over the camera picture
- `src/session.js`: remembers a round for the replay and picks its highlights
- `src/replay3d.js`: the 3D replay, drawn with its own small 3D camera onto an ordinary canvas
- `train.html`, `train.css`, `src/train.js`: the Train page: exercise library and guided workout
- `src/exercises.js`: the exercises' names, steps and captions
- `src/workout.js`: the workout's order and timer
- `src/trainer-moves.js`, `src/trainer3d.js`: how the 3D trainer moves, and how it is drawn (Three.js, in `vendor/three/`)
- `assets/trainer/`: the 3D trainer's body, clothes and pictures
- `tools/`: draws the opponent or a replay frame to a picture without a browser, for checking how things look
- `tests/`: checks for move recognition and opponent behaviour, run with `npm test`
