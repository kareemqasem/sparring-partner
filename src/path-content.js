// The Path: Circle I as data. Five rings, each with one 15-minute lesson
// (warm-up, teaching, two drills, one 3-minute round) and one trial.
// Quotes are word for word from Lionel Giles's 1910 translation of
// The Art of War (public domain). No other quotes belong in this file.
import { LEVELS } from "./opponent.js?v=26";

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

const opp = (id, name, description, level, overrides = {}, mode = "spar") =>
  ({ id, name, description, level, overrides, mode });
const withOverrides = (o, extra) => ({ ...o, overrides: { ...o.overrides, ...extra } });
const drill = (title, instruction, opponent) => ({ title, instruction, opponent });
const target = (metric, op, value, label) => ({ metric, op, value, label });

const sentinel = opp("sentinel", "The Sentinel",
  "Easy settings: a one-second warning before each punch, head shots only, and a guard that drops by itself now and then.",
  "easy");
const tide = opp("tide", "The Tide",
  "Easy settings in defence mode: it only attacks, and you only defend. Over the round it builds from single head punches, to body shots, to two-punch and then three-punch combinations.",
  "easy", {}, "defense");
const mirror = opp("mirror", "The Mirror",
  "Medium settings: it throws head and body punches. One target is open at a time and it changes, and punching a covered target gets blocked and sometimes answered.",
  "medium");
const bull = opp("bull", "The Bull",
  "Hard settings with a shorter guard time and more combinations: it covers up for less time and follows its counters with a second punch more often.",
  "hard", {
    guardMinMs: Math.round(hard.guardMinMs * 0.7),
    guardMaxMs: Math.round(hard.guardMaxMs * 0.7),
    comboChance: 0.8,
  });
const shade = opp("shade", "The Shade",
  "Hard settings with a much shorter warning: its punches arrive after about 0.3 seconds of loading.",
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

export const CIRCLES = [[earth, water, fire, wind, voidRing]];
