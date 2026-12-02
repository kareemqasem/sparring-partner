// The Path: Circles I to III as data, and the rules for going on after them. Five rings, each with one 15-minute lesson
// (warm-up, teaching, two drills, one 3-minute round) and one trial.
// Quotes are word for word from Lionel Giles's 1910 translation of
// The Art of War (public domain). No other quotes belong in this file.
import { LEVELS } from "./opponent.js?v=27";

export const RINGS = ["earth", "water", "fire", "wind", "void"];
export const SESSION_MINUTES = 15;

export const QUOTES = [
  "All warfare is based on deception.",
  "Opportunities multiply as they are seized.",
  "He will win who knows when to fight and when not to fight.",
  "If you know the enemy and know yourself, you need not fear the result of a hundred battles.",
  "Let your plans be dark and impenetrable as night, and when you move, fall like a thunderbolt.",
  "The good fighter is able to secure himself against defeat, but cannot make certain of defeating the enemy.",
  "Water shapes its course according to the nature of the ground over which it flows; the soldier works out his victory in relation to the foe whom he is facing.",
  "Hence, when able to attack, we must seem unable; when using our forces, we must seem inactive.",
  "Rapidity is the essence of war: take advantage of the enemy's unreadiness, make your way by unexpected routes, and attack unguarded spots.",
  "The clever combatant imposes his will on the enemy, but does not allow the enemy's will to be imposed on him.",
  "Therefore the good fighter will be terrible in his onset, and prompt in his decision.",
  "Energy may be likened to the bending of a crossbow; decision, to the releasing of a trigger.",
  "Let your rapidity be that of the wind, your compactness that of the forest.",
  "In raiding and plundering be like fire, in immovability like a mountain.",
  "The skillful fighter puts himself into a position which makes defeat impossible, and does not miss the moment for defeating the enemy.",
  "Ponder and deliberate before you make a move.",
  "Do not swallow bait offered by the enemy.",
  "Attack him where he is unprepared, appear where you are not expected.",
  "He who is prudent and lies in wait for an enemy who is not, will be victorious.",
  "The onset of troops is like the rush of a torrent which will even roll stones along in its course.",
  "Supreme excellence consists in breaking the enemy's resistance without fighting.",
];

const q = (i) => ({ text: QUOTES[i], source: "Sun Tzu" });
const hard = LEVELS.hard;

// description: what it is on the Path. sparLine: what it adds on top of the
// difficulty you pick in free sparring (its overrides only).
const PICKED = "Fights at the difficulty you pick.";
const opp = (id, name, description, sparLine, level, overrides = {}, mode = "spar") =>
  ({ id, name, description, sparLine, level, overrides, mode });
const withOverrides = (o, extra) => ({ ...o, overrides: { ...o.overrides, ...extra } });
const drill = (title, instruction, opponent) => ({ title, instruction, opponent });
const target = (metric, op, value, label) => ({ metric, op, value, label });

const sentinel = opp("sentinel", "The Sentinel",
  "Easy settings: a one-second warning before each punch, head shots only, and a guard that drops by itself now and then.",
  PICKED,
  "easy");
const tide = opp("tide", "The Tide",
  "Easy settings in defence mode: it only attacks, and you only defend. Over the round it builds from single head punches, to body shots, to two-punch and then three-punch combinations.",
  PICKED,
  "easy", {}, "defense");
const mirror = opp("mirror", "The Mirror",
  "Medium settings: it throws head and body punches. One target is open at a time and it changes, and punching a covered target gets blocked and sometimes answered.",
  PICKED,
  "medium");
const bull = opp("bull", "The Bull",
  "Hard settings with a shorter guard time and more combinations: it covers up for less time and follows its counters with a second punch more often.",
  "Shorter pauses between attacks, and more two-punch replies when you punch into its guard.",
  "hard", {
    guardMinMs: Math.round(hard.guardMinMs * 0.7),
    guardMaxMs: Math.round(hard.guardMaxMs * 0.7),
    comboChance: 0.8,
  });
const shade = opp("shade", "The Shade",
  "Hard settings with a much shorter warning: its punches arrive after about 0.3 seconds of loading.",
  "A much shorter warning: its punches arrive after about 0.3 seconds of loading.",
  "hard", { windupMs: 300 });

const earth = {
  ring: "earth",
  arena: "earth",
  opponent: sentinel,
  lesson: {
    title: "Clean jab and cross",
    quote: q(15),
    teaching: "Think before you throw. A jab and cross that you aim and finish cleanly will land more than a flurry thrown in a hurry.",
    drills: [
      drill("Jab, then reset", "Throw a single jab at the open guard, then bring your hand back to your chin before the next one.", sentinel),
      drill("Jab and cross", "Throw a jab, then a cross straight after it, and return both hands to guard.",
        withOverrides(sentinel, { guardMinMs: 1800, guardMaxMs: 3400 })),
    ],
    round: { opponent: sentinel, minutes: 3 },
  },
  trial: {
    rounds: 2, roundMinutes: 2, opponent: sentinel,
    moves: ["jab", "cross"],
    targets: [
      target("landed", ">=", 12, "Punches landed"),
      target("accuracy", ">=", 50, "Accuracy"),
      target("guardDrops", "<=", 3, "Guard drops"),
    ],
  },
  passQuote: q(10),
};

const water = {
  ring: "water",
  arena: "water",
  opponent: tide,
  lesson: {
    title: "Slips and blocks",
    quote: q(6),
    teaching: "Change what you do to suit the punch coming at you: slip the ones aimed at your head, and block when slipping is too late.",
    drills: [
      drill("Slip left, slip right", "Move your head off the line of each punch as it loads. Slip to the side the punch is not on.", tide),
      drill("Block when it is close", "Raise both gloves to block each punch. Use a block when you read it late.",
        withOverrides(tide, { windupMs: 750 })),
    ],
    round: { opponent: tide, minutes: 3 },
  },
  trial: {
    rounds: 2, roundMinutes: 2, opponent: tide,
    moves: ["slip left", "slip right", "block"],
    targets: [
      target("defence", ">=", 70, "Defence"),
      target("taken", "<=", 4, "Hits taken"),
    ],
  },
  passQuote: q(5),
};

const fire = {
  ring: "fire",
  arena: "fire",
  opponent: mirror,
  lesson: {
    title: "The open target",
    quote: q(1),
    teaching: "The Mirror leaves one target open at a time. Hit that one at once, and counter right after a punch of its misses.",
    drills: [
      drill("Find the open target", "Look for the one target left open and hit it before it closes.",
        withOverrides(mirror, { shiftMinMs: 1800, shiftMaxMs: 2600 })),
      drill("Counter the miss", "Slip or block its punch, then hit back while it is exposed.", mirror),
    ],
    round: { opponent: mirror, minutes: 3 },
  },
  trial: {
    rounds: 2, roundMinutes: 3, opponent: mirror,
    moves: ["jab", "cross", "left hook", "right hook", "body jab", "body left hook", "body right hook", "slip left", "slip right", "block"],
    targets: [
      target("counters", ">=", 6, "Counters"),
      target("accuracy", ">=", 45, "Accuracy"),
      target("taken", "<=", 5, "Hits taken"),
    ],
  },
  passQuote: q(2),
};

const wind = {
  ring: "wind",
  arena: "wind",
  opponent: bull,
  lesson: {
    title: "Facing pressure",
    quote: q(12),
    teaching: "The Bull pauses only briefly between attacks, and when you punch into its guard it often fires back with two punches. Punch with care, and be ready to defend both of its replies.",
    drills: [
      drill("Defend the reply", "Throw a punch into its guard, then defend the punch it fires back, and the second one if it follows.", bull),
      drill("Answer and move", "After you defend, hit once and get your guard back up before it covers and attacks again.", bull),
    ],
    round: { opponent: bull, minutes: 3 },
  },
  trial: {
    rounds: 2, roundMinutes: 3, opponent: bull,
    moves: ["jab", "cross", "left hook", "right hook", "slip left", "slip right", "block"],
    targets: [
      target("landed", ">=", 10, "Punches landed"),
      target("defence", ">=", 60, "Defence"),
    ],
  },
  passQuote: q(8),
};

const voidRing = {
  ring: "void",
  arena: "void",
  opponent: shade,
  lesson: {
    title: "Almost no warning",
    quote: q(3),
    teaching: "The Shade's punches arrive with almost no warning. Keep your guard up and move your head before you see the punch, not after.",
    drills: [
      drill("Guard up, head moving", "Keep your hands high and keep your head moving, so you are never standing still when a punch comes.",
        withOverrides(shade, { windupMs: 400 })),
      drill("Fast block", "Block as soon as you see it start. There is no time to think.", shade),
    ],
    round: { opponent: shade, minutes: 3 },
  },
  trial: {
    rounds: 2, roundMinutes: 2, opponent: shade,
    moves: ["jab", "cross", "slip left", "slip right", "block"],
    targets: [
      target("defence", ">=", 50, "Defence"),
      target("landed", ">=", 8, "Punches landed"),
    ],
  },
  passQuote: q(20),
};


const circle1 = [earth, water, fire, wind, voidRing];

// Scaling. A target's value moves up 10% a step (or down 10% for "at most"
// targets, never below 1); the 1e-9 keeps 10 * 1.1 from rounding up to 12.
const PERCENT_METRICS = ["accuracy", "defence"];
export function scaleTarget(t, steps) {
  if (t.op === ">=") {
    const raw = Math.ceil(t.value * 1.1 ** steps - 1e-9);
    return { ...t, value: PERCENT_METRICS.includes(t.metric) ? Math.min(95, raw) : raw };
  }
  return { ...t, value: Math.max(1, Math.floor(t.value * 0.9 ** steps + 1e-9)) };
}

const TIMINGS = ["windupMs", "guardMinMs", "guardMaxMs", "shiftMinMs", "shiftMaxMs"];
const CHANCES = ["counterChance", "comboChance", "bodyAttackChance"];
export function scaleOpponent(o, steps) {
  const base = { ...LEVELS[o.level], ...o.overrides };
  const overrides = { ...o.overrides };
  for (const k of TIMINGS) overrides[k] = Math.max(200, Math.round(base[k] * 0.92 ** steps));
  for (const k of CHANCES) overrides[k] = Math.min(0.9, Math.round((base[k] + 0.05 * steps) * 1000) / 1000);
  let description = o.description;
  let sparLine = o.sparLine;
  if (steps > 0) {
    const more = o.mode === "defense"
      ? ` Stepped up ${steps} more: its timings are about 8% shorter each step, never under 0.2 seconds.`
      : ` Stepped up ${steps} more: its timings are about 8% shorter each step, never under 0.2 seconds, and its chances of firing back, following with a second punch and going to the body are 5 points higher each step, up to 90%.`;
    description += more;
    sparLine += more;
  }
  return { ...o, description, sparLine, overrides };
}

// Circle II and III opponents, stepped up from the same ring's opponent before.
const gatekeeper = opp("gatekeeper", "The Gatekeeper",
  "Easy settings with a shorter warning and less time covered up: its punches arrive after about 0.85 seconds of loading. When you punch into its guard it sometimes fires back with a single punch.",
  "Its punches arrive after about 0.85 seconds of loading, it covers up for 1.2 to 2.6 seconds at a time, and it fires back at about one in five of your punches into its guard.",
  "easy", { windupMs: 850, guardMinMs: 1200, guardMaxMs: 2600, counterChance: 0.2 });
const warden = opp("warden", "The Warden",
  "Easy settings with a still shorter warning, about 0.7 seconds, and less time covered up. Some of its punches go to the body, and when you punch into its guard it fires back more often, sometimes with a second punch.",
  "Its punches arrive after about 0.7 seconds of loading, it covers up for 1 to 2.2 seconds at a time, about one attack in seven goes to the body, and it fires back at about a third of your punches into its guard, a quarter of the time with a second punch.",
  "easy", { windupMs: 700, guardMinMs: 1000, guardMaxMs: 2200, bodyAttackChance: 0.15, counterChance: 0.35, comboChance: 0.25 });
const undertow = opp("undertow", "The Undertow",
  "Easy settings in defence mode, with a warning of about 0.85 seconds, shorter gaps between attacks and more body shots. It builds over the round from single head punches, to body shots, to two-punch and then three-punch combinations.",
  "Its punches arrive after about 0.85 seconds of loading. In defence mode it leaves shorter gaps between attacks, and once body shots begin half its punches go to the body.",
  "easy", { windupMs: 850, defenseGap: 0.5, defenseBodyChance: 0.5 }, "defense");
const riptide = opp("riptide", "The Riptide",
  "Easy settings in defence mode, with a warning of about 0.7 seconds, even shorter gaps between attacks, and once body shots begin they are more often than head shots. It builds over the round from single head punches, to body shots, to two-punch and then three-punch combinations.",
  "Its punches arrive after about 0.7 seconds of loading. In defence mode it leaves even shorter gaps between attacks, and once body shots begin more of its punches go to the body than the head.",
  "easy", { windupMs: 700, defenseGap: 0.4, defenseBodyChance: 0.6 }, "defense");
const trap = opp("trap", "The Trap",
  "Medium settings with a shorter warning of about 0.7 seconds and a target that changes faster. It throws more body punches, and punching a covered target gets blocked and answered more often, sometimes with a second punch.",
  "Its punches arrive after about 0.7 seconds of loading, its open target changes faster, about a third of its attacks go to the body, and it fires back at about two in five of your punches into its guard, sometimes with a second punch.",
  "medium", { windupMs: 700, shiftMinMs: 1100, shiftMaxMs: 1700, bodyAttackChance: 0.3, counterChance: 0.4, comboChance: 0.2 });
const ambush = opp("ambush", "The Ambush",
  "Medium settings with a warning of about 0.6 seconds and a target that changes quickly. It answers a covered target more than half the time, with a second punch about a third of the time, and sends more punches to the body.",
  "Its punches arrive after about 0.6 seconds of loading, its open target changes quickly, about a third of its attacks go to the body, and it fires back at more than half your punches into its guard, a third of the time with a second punch.",
  "medium", { windupMs: 600, shiftMinMs: 900, shiftMaxMs: 1500, bodyAttackChance: 0.35, counterChance: 0.55, comboChance: 0.35 });
const avalanche = opp("avalanche", "The Avalanche",
  "Hard settings with an even shorter guard time and a warning of about 0.45 seconds. It fires back at most punches into its guard and usually follows with a second punch.",
  "Its punches arrive after about 0.45 seconds of loading, it covers up for only 0.5 to 1.2 seconds at a time, and it fires back at most of your punches into its guard, usually with a second punch.",
  "hard", {
    windupMs: 450,
    guardMinMs: Math.round(hard.guardMinMs * 0.6),
    guardMaxMs: Math.round(hard.guardMaxMs * 0.6),
    counterChance: 0.6,
    comboChance: 0.85,
  });
const storm = opp("storm", "The Storm",
  "Hard settings with half the usual time covered up and a warning of about 0.4 seconds. It fires back at most punches into its guard, nearly always with a second punch, and sends half its attacks to the body.",
  "Its punches arrive after about 0.4 seconds of loading, it covers up for half the usual time on Hard, it fires back at most of your punches into its guard, nearly always with a second punch, and half its attacks go to the body.",
  "hard", {
    windupMs: 400,
    guardMinMs: Math.round(hard.guardMinMs * 0.5),
    guardMaxMs: Math.round(hard.guardMaxMs * 0.5),
    bodyAttackChance: 0.5,
    counterChance: 0.7,
    comboChance: 0.9,
  });
const flicker = opp("flicker", "The Flicker",
  "Hard settings with a shorter warning than The Shade: its punches arrive after about 0.25 seconds of loading.",
  "Its punches arrive after about 0.25 seconds of loading.",
  "hard", { windupMs: 250 });
const whisper = opp("whisper", "The Whisper",
  "Hard settings with the shortest warning there is: its punches arrive after about 0.2 seconds of loading. It fires back at more of your blocked punches, follows with a second punch more often, and sends more attacks to the body.",
  "Its punches arrive after about 0.2 seconds of loading, the shortest warning there is. It fires back at more of your punches into its guard, follows with a second punch more often, and sends half its attacks to the body.",
  "hard", { windupMs: 200, bodyAttackChance: 0.5, counterChance: 0.6, comboChance: 0.6 });

// Trials keep the ring's rounds, moves and target metrics; only the targets
// climb and the opponent changes.
const trialFor = (ring, opponent, steps) => ({
  ...ring.trial,
  opponent,
  moves: [...ring.trial.moves],
  targets: ring.trial.targets.map((t) => scaleTarget(t, steps)),
});
const ringFor = (base, opponent, steps, lesson, passQuote) => ({
  ring: base.ring,
  arena: base.arena,
  opponent,
  lesson: { ...lesson, round: { opponent, minutes: 3 } },
  trial: trialFor(base, opponent, steps),
  passQuote,
});

const earth2 = ringFor(earth, gatekeeper, 1, {
  title: "Wait for the opening",
  quote: q(18),
  teaching: "The Gatekeeper sometimes fires a single punch back when you punch into its guard. Lie in wait for the guard to open, hit it, and bring your hands straight back up.",
  drills: [
    drill("Let it come", "Keep your guard up and wait. Throw only when its guard drops, and not before.", gatekeeper),
    drill("Hit and cover", "Land one clean punch, then get your hands back to your chin before it can answer.",
      withOverrides(gatekeeper, { guardMinMs: 1800, guardMaxMs: 3200 })),
  ],
}, q(13));

const water2 = ringFor(water, undertow, 1, {
  title: "Keep your rhythm",
  quote: q(9),
  teaching: "The Undertow leaves shorter gaps and sends more body shots. Do not let it set the pace: stay loose, defend each punch in turn, and use the gap to breathe and reset.",
  drills: [
    drill("Loose and steady", "Keep your knees soft and your hands up. Slip or block each punch, then settle before the next.",
      withOverrides(undertow, { windupMs: 1000 })),
    drill("Short gaps", "Defend a punch and be ready again at once. The next one comes soon after.", undertow),
  ],
}, q(14));

const fire2 = ringFor(fire, trap, 1, {
  title: "Do not take the bait",
  quote: q(16),
  teaching: "The Trap answers a punch at a covered target, sometimes with two punches. Throw only at the target that is open, and be ready to defend its reply when you are wrong.",
  drills: [
    drill("Only the open one", "Wait for the open target and hit that one. Do not throw at a covered one.",
      withOverrides(trap, { shiftMinMs: 1800, shiftMaxMs: 2600 })),
    drill("Defend the reply", "Slip or block when it fires back, then hit again once it has missed.", trap),
  ],
}, q(17));

const wind2 = ringFor(wind, avalanche, 1, {
  title: "Stand your ground",
  quote: q(19),
  teaching: "The Avalanche covers up for very little time and usually follows its counter with a second punch. Do not back away from it: hit once, defend both replies, and hit again.",
  drills: [
    drill("Both replies", "Punch into its guard, then defend the counter and the second punch that usually follows.", avalanche),
    drill("One and out", "Throw a single punch, and return your hands to guard before it comes back.",
      withOverrides(avalanche, { guardMinMs: 900, guardMaxMs: 1800 })),
  ],
}, q(10));

const void2 = ringFor(voidRing, flicker, 1, {
  title: "Move before it moves",
  quote: q(7),
  teaching: "The Flicker gives about a quarter of a second of warning. Keep your gloves high and your head moving all the time, so a punch never finds you still.",
  drills: [
    drill("Never still", "Keep your head moving off the line, side to side, between every punch.",
      withOverrides(flicker, { windupMs: 350 })),
    drill("Block on the flash", "Block the moment you see it start. There is no time to read it.", flicker),
  ],
}, q(4));

const earth3 = ringFor(earth, warden, 2, {
  title: "Pick your moment",
  quote: q(11),
  teaching: "The Warden mixes in some body punches and fires back more often when you punch into its guard. Hold your punch until the moment is right, then release it with purpose.",
  drills: [
    drill("Wait, then throw", "Keep your guard high and let it come to you. Throw a clean jab and cross only when its guard opens.", warden),
    drill("Keep the guard high", "After every punch your hands go back up, in case it fires back.",
      withOverrides(warden, { counterChance: 0.5 })),
  ],
}, q(12));

const water3 = ringFor(water, riptide, 2, {
  title: "Through the combination",
  quote: q(5),
  teaching: "The Riptide leaves very short gaps and goes to the body more often than the head once body shots begin. In a combination, do not stop after the first punch: defend each one until the last has passed.",
  drills: [
    drill("Every punch counts", "Treat each punch as if it were the only one. Slip or block it, then look for the next.", riptide),
    drill("Short breath", "Use the small gap between attacks to settle your hands and your feet.",
      withOverrides(riptide, { windupMs: 850 })),
  ],
}, q(6));

const fire3 = ringFor(fire, ambush, 2, {
  title: "Hit, then be ready",
  quote: q(0),
  teaching: "The Ambush changes its open target quickly and answers a covered one more than half the time. Hit the open target at once, and expect to defend afterwards.",
  drills: [
    drill("Quick to the open one", "Hit the open target the moment it shows, before it changes.", ambush),
    drill("Hit and defend", "Land a punch, then slip or block straight away, whether it answers or not.",
      withOverrides(ambush, { shiftMinMs: 1300, shiftMaxMs: 2000 })),
  ],
}, q(3));

const wind3 = ringFor(wind, storm, 2, {
  title: "Hold like a mountain",
  quote: q(13),
  teaching: "The Storm hardly covers up and nearly always follows a counter with a second punch. Stay planted, keep your hands up, and defend what comes before you hit back.",
  drills: [
    drill("Planted", "Stand your ground, defend the counter and its second punch, and throw nothing until both have passed.", storm),
    drill("Breathe between", "Take the short gap to settle, then hit once and cover again.",
      withOverrides(storm, { guardMinMs: 700, guardMaxMs: 1500 })),
  ],
}, q(8));

const void3 = ringFor(voidRing, whisper, 2, {
  title: "No warning at all",
  quote: q(20),
  teaching: "The Whisper loads for only about a fifth of a second. Do not wait to see it: keep guarding and moving, so that when it goes you are already out of the way.",
  drills: [
    drill("Out of the way", "Keep your head moving and your gloves high, and treat every moment as a punch about to land.",
      withOverrides(whisper, { windupMs: 300 })),
    drill("Instant block", "Block on the first sign of movement. It fires back at your blocked punches, so cover up again.", whisper),
  ],
}, q(14));

export const CIRCLES = [
  circle1,
  [earth2, water2, fire2, wind2, void2],
  [earth3, water3, fire3, wind3, void3],
];

// The content for any circle (1 and up) and ring. Past Circle III the path
// goes on from Circle III's content: opponents step up one more each circle,
// and targets climb from Circle I's.
export function contentFor(circle, ring) {
  if (!Number.isInteger(circle) || circle < 1) throw new Error(`No such circle: ${circle}`);
  const i = RINGS.indexOf(ring);
  if (i < 0) throw new Error(`No such ring: ${ring}`);
  if (circle <= CIRCLES.length) return CIRCLES[circle - 1][i];
  const base = CIRCLES[CIRCLES.length - 1][i];
  const steps = circle - CIRCLES.length;
  const up = (o) => scaleOpponent(o, steps);
  const opponent = up(base.opponent);
  return {
    ring: base.ring,
    arena: base.arena,
    opponent,
    lesson: {
      ...base.lesson,
      quote: { ...base.lesson.quote },
      drills: base.lesson.drills.map((d) => ({ ...d, opponent: up(d.opponent) })),
      round: { ...base.lesson.round, opponent: up(base.lesson.round.opponent) },
    },
    trial: {
      ...base.trial,
      opponent: up(base.trial.opponent),
      moves: [...base.trial.moves],
      targets: circle1[i].trial.targets.map((t) => scaleTarget(t, circle - 1)),
    },
    passQuote: { ...base.passQuote },
  };
}
