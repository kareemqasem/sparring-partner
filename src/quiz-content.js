// Fight moments for the weekly quote test. Each entry points at a quote in
// QUOTES by index (never retyped) and gives a boxing moment it fits, plus a
// "why" line saying what to do. Original writing; kept in quote-index order.
// The `quote` numbers below are indexes into QUOTES.
import { QUOTES } from "./path-content.js?v=27";

const m = (quote, moment, why) => ({ quote, moment, why });

export const MOMENTS = [
  // 0 "All warfare is based on deception."
  m(0, "He has learned your rhythm: jab, jab, cross, every single time.",
    "Break the pattern he reads. Start the same way, then finish with something else, like a jab feint into a hook."),

  // 1 "Opportunities multiply as they are seized."
  m(1, "Each jab you land makes him lift his gloves a little higher.",
    "Keep landing the jab. Every one that gets in pulls his guard up and opens the body for the next shot."),

  // 2 "He will win who knows when to fight and when not to fight."
  m(2, "He is shelled up tight on the ropes and you have thrown ten punches into his gloves.",
    "This is not an exchange worth having. Step off, reset in the centre, and pick a better moment to attack."),

  // 3 "If you know the enemy and know yourself..."
  m(3, "The bell rings and you have no idea what he likes to do, or how your legs feel today.",
    "Use the first exchanges to learn his habits and check your own timing. Once you know both, the round holds no surprises."),

  // 4 "Let your plans be dark and impenetrable as night..."
  m(4, "He sees every big punch coming because you pull your hand back before you throw.",
    "Give nothing away: no wind-up, no tell. Stay quiet behind your guard, then explode with the whole combination at once."),

  // 5 "The good fighter is able to secure himself against defeat..."
  m(5, "He is slick and you cannot land cleanly on him, whatever you try.",
    "You can't force him to open up, but you can make sure he never lands: hands high, chin down, slip and block until he slips up."),

  // 6 "Water shapes its course according to the nature of the ground..."
  m(6, "Last week's opponent was short and pressing. Today's is tall and keeps you on the end of his jab.",
    "Don't fight today like last week. Change your shape: get past his jab, close the distance and work the body."),

  // 7 "Hence, when able to attack, we must seem unable..."
  m(7, "You still feel fresh late in the round, but he thinks you are tired.",
    "Let him believe it. Lower your pace and look heavy, then catch him with a sharp, fast combination he isn't braced for."),

  // 8 "Rapidity is the essence of war..."
  m(8, "Every round he comes out slowly, and for the first few seconds his hands are not up yet.",
    "Be fast off your stool. Get to him before he is set, and go round his guard to the body while he is still waking up."),

  // 9 "The clever combatant imposes his will on the enemy..."
  m(9, "He keeps walking you backwards and the whole round is being fought at his pace.",
    "Take the centre back. Stand your ground, set the rhythm with your jab and make him fight your fight, not his."),

  // 10 "Therefore the good fighter will be terrible in his onset..."
  m(10, "You see the opening, hesitate for half a second, and it closes.",
    "When you see it, go. Decide at once and commit fully. A half-thrown punch is worse than none."),
  m(10, "You step in to attack but throw a soft, unsure jab, and he simply walks through it.",
    "If you go in, go in hard. Your first punch should make him respect you, with the decision already made before you move."),

  // 11 "Energy may be likened to the bending of a crossbow..."
  m(11, "You are bouncing around, throwing loose punches all round, and none of them has any power.",
    "Store the power first: feet set, knees bent, weight loaded. Hold it, then release one sharp punch the instant he is in range."),

  // 12 "Let your rapidity be that of the wind, your compactness that of the forest."
  m(12, "Your combinations are fast, but your elbows fly wide and he counters through the gaps.",
    "Be fast and tight together: short, straight punches, elbows in, and your guard back home after every single one."),

  // 13 "In raiding and plundering be like fire, in immovability like a mountain."
  m(13, "Two problems: your attacks are timid, and when he leans on you, you get pushed off your spot.",
    "Two modes: when you go, burn through with everything; when he comes, plant your feet, block and do not give an inch."),

  // 14 "The skillful fighter puts himself into a position which makes defeat impossible..."
  m(14, "Your guard is solid and he can't touch you, but when he misses you never punch back.",
    "Safety is only half the job. Stay guarded, and the instant he misses, land your counter before he recovers."),

  // 15 "Ponder and deliberate before you make a move."
  m(15, "Every time you step in, you walk straight onto the end of his jab.",
    "Stop and think before you step. Check his distance and where his hands are, then choose how you come in."),
  m(15, "At the bell you charge straight across the ring swinging, without looking at him.",
    "Take a moment first. Watch his stance and range for a few seconds, then decide on your opening move."),

  // 16 "Do not swallow bait offered by the enemy."
  m(16, "He drops his hands, sticks his chin out and waves you in.",
    "It is a trap: he wants you to lunge so he can counter. Stay patient, keep your distance and keep jabbing."),

  // 17 "Attack him where he is unprepared, appear where you are not expected."
  m(17, "He keeps dropping his right hand after every jab he throws.",
    "His low right is the unguarded spot. Land your left hook there the moment his jab comes back."),

  // 18 "He who is prudent and lies in wait for an enemy who is not..."
  m(18, "When he gets frustrated he loses his head and throws wild, looping hooks.",
    "Stay calm and ready. Let him swing, slip the hook, and counter while he is off balance from the miss."),

  // 19 "The onset of troops is like the rush of a torrent..."
  m(19, "Your attacks stop after one punch, and he recovers before you throw the next.",
    "Keep it flowing. Three, four, five punches in one wave, so he is swept backwards and never gets set."),

  // 20 "Supreme excellence consists in breaking the enemy's resistance without fighting."
  m(20, "He is stronger than you, but he gets discouraged when nothing he throws lands.",
    "Win without trading. Make him miss, take his jab away with your guard and footwork, and let him give up on his own."),
];
