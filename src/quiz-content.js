// Fight moments for the weekly quote test. Each entry points at a quote in
// QUOTES (src/path-content.js) by index, never retyped, and gives a boxing
// moment it fits plus a "why" line saying what to do. Original writing; kept
// in quote-index order.

const m = (quote, moment, why) => ({ quote, moment, why });

export const MOMENTS = [
  // 0 "All warfare is..."
  m(0, "He has learned your rhythm: jab, jab, cross, every single time.",
    "Break the pattern he reads. Start the same way, then finish with something else, like a jab feint into a hook."),

  // 1 "Opportunities multiply as..."
  m(1, "You land one clean jab and now he flinches at everything you throw.",
    "Keep taking what he gives. Each shot that lands makes him flinch more, and each flinch hands you another punch to land."),

  // 2 "He will win..."
  m(2, "He is shelled up tight on the ropes and you have thrown ten punches into his gloves.",
    "Stop punching gloves. Change angle and go to the body, or step off if you're only punching yourself out."),

  // 3 "If you know..."
  m(3, "The bell rings and you have no idea what he likes to do, or how your legs feel today.",
    "Use the first exchanges to learn his habits and check your own timing. Once you know both, the round holds no surprises."),

  // 4 "Let your plans..."
  m(4, "For a minute you have only moved and watched, and he has no idea what you mean to do.",
    "Keep him guessing, then strike all at once: a sudden burst of three or four punches at full speed, and away."),

  // 5 "The good fighter..."
  m(5, "You can't find a way to hurt him today, and every wild try leaves you open to his counter.",
    "Make yourself hard to beat first: guard up, chin down, no wild swings. Whether you win then depends on his mistakes."),

  // 6 "Water shapes its..."
  m(6, "Last week's opponent was short and pressing. Today's is tall and keeps you on the end of his jab.",
    "Don't fight today like last week. Change your shape: get past his jab, close the distance and work the body."),

  // 7 "Hence, when able..."
  m(7, "Your right hand is fine, but he thinks it's hurt because you have stopped throwing it.",
    "Let him keep thinking it. When he stops respecting your right and leans in, fire it."),

  // 8 "Rapidity is the..."
  m(8, "After every combination he throws, he squares up and needs a moment to reset his feet.",
    "Be quick: punch in that moment, while he is still resetting and not ready, before he gets set again."),

  // 9 "The clever combatant..."
  m(9, "He keeps walking you backwards and the whole round is being fought at his pace.",
    "Take the centre back. Stand your ground, set the rhythm with your jab and make him fight your fight, not his."),

  // 10 "Therefore the good..."
  m(10, "He is hurt and stumbling, and you stand there wondering whether to go.",
    "Decide on the spot and go at him hard. A hurt opponent needs a fierce attack now, not a pause."),
  m(10, "You step in to attack but throw a soft, unsure jab, and he simply walks through it.",
    "If you go in, go in hard. Your first punch should make him respect you, with the decision already made before you move."),

  // 11 "Energy may be..."
  m(11, "You are bouncing around, throwing loose punches all round, and none of them has any power.",
    "Store the power first: feet set, knees bent, weight loaded. Hold it, then release one sharp punch the instant he is in range."),

  // 12 "Let your rapidity..."
  m(12, "Your combinations are fast, but your elbows fly wide and he counters through the gaps.",
    "Be fast and tight together: short, straight punches, elbows in, and your guard back home after every single one."),

  // 13 "In raiding and..."
  m(13, "Your attacks are half-hearted, and on defence you dance about instead of standing firm.",
    "Switch between two modes: on attack, go all out; on defence, plant your feet, block and don't move an inch."),

  // 14 "The skillful fighter..."
  m(14, "Your guard is solid and he can't touch you, but when he misses you never punch back.",
    "Safety is only half the job. Stay guarded, and the instant he misses, land your counter before he recovers."),

  // 15 "Ponder and deliberate..."
  m(15, "Every time you step in, you walk straight onto the end of his jab.",
    "Stop and think before you step. Check his distance and where his hands are, then choose how you come in."),
  m(15, "You are about to throw your big right hand from well out of range.",
    "Think before you throw: is he in range, are your feet set, where are his hands? Then pick the punch."),

  // 16 "Do not swallow..."
  m(16, "He drops his hands, sticks his chin out and waves you in.",
    "It is a trap: he wants you to lunge so he can counter. Stay patient, keep your distance and keep jabbing."),

  // 17 "Attack him where..."
  m(17, "He keeps dropping his right hand after every jab he throws.",
    "His low right leaves a gap. Land your left hook there the moment his jab comes back."),

  // 18 "He who is..."
  m(18, "He gets frustrated and starts rushing in, wild and careless.",
    "Stay patient and composed. Let him come to you, wait for him to overreach, and make him pay for being rash."),

  // 19 "The onset of..."
  m(19, "Your attacks stop after one punch, and he recovers before you throw the next.",
    "Keep it flowing. Three, four, five punches in one wave, so he is swept backwards and never gets set."),

  // 20 "Supreme excellence consists..."
  m(20, "He is stronger than you, but he gets discouraged when nothing he throws lands.",
    "Win without trading. Make him miss, take his jab away with your guard and footwork, and let him give up on his own."),
];

// Quote pairs still close in meaning: never offer both in one question.
export const CLOSE_PAIRS = [
  [0, 4],   // deception / dark plans
  [0, 7],   // deception / seeming unable
  [2, 5],   // when not to fight / securing against defeat
  [4, 7],   // quiet then strike / seeming inactive
  [4, 10],  // sudden strike / terrible onset
  [5, 14],  // secure against defeat, both
  [8, 12],  // rapidity, both
  [8, 17],  // unreadiness / where he is unprepared
  [10, 11], // decision, both
  [10, 14], // prompt decision / not missing the moment
  [10, 19], // terrible onset / torrent onset
];
