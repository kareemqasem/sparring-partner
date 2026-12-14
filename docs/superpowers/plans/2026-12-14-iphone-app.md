# The Code of War on the owner's iPhone

Status: waiting for the owner's approval.
Phone page with the mockups: https://claude.ai/artifact/CtdQ58QszPhrTQim87qHQ9

Owner's choices: stay on GitHub Pages (same address, laptop keeps its
progress); iPhone; boxing with the phone on its side; option A (home-screen
app + sideways fight screen + screen kept awake). No offline copy.

## Why

The owner wants to open the app from an icon on his iPhone. Today, on a
sideways iPhone (about 750 × 340 points), the page is taller than the screen:
during a round the ring scrolls off and only the Stop button and readouts show.

## What he gets

```mermaid
flowchart LR
  icon[Tap the icon<br/>on the home screen] --> full[App opens full screen<br/>no Safari bars]
  full --> cam[Start camera<br/>iPhone asks once]
  cam --> begin[Begin a round or Path session]
  begin --> fight[Sideways: ring fills the screen<br/>slim bar: clock, score, Stop<br/>screen stays awake]
  fight --> results[Results, home panel<br/>scroll as normal]
```

## How the parts connect

```mermaid
flowchart LR
  manifest[manifest.webmanifest<br/>name, icons, full screen] --> html[index.html<br/>iPhone tags, icon links]
  icons[icons/*.png<br/>his face, made from one SVG] --> manifest
  html --> css[style.css<br/>sideways fight screen]
  main[src/main.js<br/>fighting flag + keep awake] --> css
  wake[Screen Wake Lock<br/>browser feature] --> main
```

## Steps

1. **Icon and full screen.**
   - `icons/icon.svg`: the opponent's head on the app's near-black ground, with
     red glowing eyes and black pupils. It's original and drawn in the app's
     own style.
   - PNGs made from it once with a small script and committed:
     `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`.
   - `manifest.webmanifest` sets the name "The Code of War" and the short name
     "Code of War". It also sets `start_url: "./"`, `display: "standalone"`,
     background and theme `#0b0b0d`, and the icons.
   - `index.html` gets `apple-touch-icon`, `apple-mobile-web-app-capable`, the
     web-app title, `black-translucent` status bar and `viewport-fit=cover`.
2. **Sideways fight screen.**
   - `main.js` puts a `fighting` class on `<body>` while a sparring round or a
     Path session runs (warm-up and rests included), and takes it off at the end.
   - `style.css` applies it only when the screen is short and sideways
     (`orientation: landscape` and `max-height: 500px`), so the laptop is
     unchanged. In that mode:
     - `#stage` fills the screen;
     - the session bar becomes a slim strip over the top with the block name
       and clock;
     - the score stays over the ring;
     - the Stop button becomes small, top right;
     - the teaching card shows over the ring;
     - everything else is hidden.
   - Safe-area padding keeps clear of the notch.
3. **Screen stays awake.** While `fighting` is on, ask the browser for a screen
   wake lock. Ask again when the app comes back into view, and release it at
   the end. If the phone doesn't support it, nothing breaks.
4. **Check and ship.**
   - `npm test`.
   - Browser checks at iPhone sideways size (750 × 340) on the sparring round,
     a Path lesson, results and the home panel: the ring stays fully on screen
     during the fight, there's no sideways scroll and no page errors. Also check
     that the laptop size looks unchanged.
   - The manifest and icons load.
   - Version 30 → 31.
   - Pull request and merge, then the owner adds it from Safari's Share menu
     → Add to Home Screen.

## Not in this change

- No offline copy (option B).
- No move to Vercel.
- Progress on the phone is separate from the laptop. Copying it over can be a
  one-off step later if he wants.
- Camera video still never leaves the device. No new network calls.

Cost: medium-small. New files (`manifest.webmanifest`, `icons/`), about 60
lines of CSS, about 30 lines in `main.js`, and the version bump.
