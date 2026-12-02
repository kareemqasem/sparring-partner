import test from "node:test";
import assert from "node:assert/strict";
import { createOpponent, LEVELS } from "../src/opponent.js";

// A scripted "random" so the opponent's choices are known in each test.
function scripted(values) {
  let i = 0;
  return () => values[i++ % values.length];
}

function setup(randomValues) {
  const events = [];
  const opponent = createOpponent({
    random: scripted(randomValues),
    onEvent: (e) =>
      events.push(
        e.type + (e.result ? ":" + e.result : "") + (e.where === "body" ? ":body" : "") +
          (e.counter ? ":counter" : ""),
      ),
    config: {
      guardMinMs: 1000, guardMaxMs: 1000, attackChance: 0.5, windupMs: 1000, strikeMs: 300,
      recoverMs: 1000, openMs: 1500, hurtMs: 400, coverUpMs: 900, coverShowMs: 300,
      dodgeSideways: 0.28, dodgeDown: 0.3, defenceGraceMs: 400,
    },
  });
  opponent.start(0);
  return { opponent, events };
}

const ATTACK = [0, 0.1, 0.1]; // guard length, then "attack", then which hand
const OPEN = [0, 0.9];        // guard length, then "open up"
const HEAD = { x: 3, y: 4 };  // the boxer's head in guard, in body widths

test("an attack you do nothing about hits you", () => {
  const { opponent, events } = setup(ATTACK);
  opponent.update(1000, { head: HEAD });
  assert.equal(opponent.view(1000).state, "windup");
  opponent.update(2000, { head: HEAD });
  opponent.update(2300, { head: HEAD });
  assert.deepEqual(events, ["windup", "strike:hit", "guard"]);
  assert.deepEqual(opponent.score(), { landed: 0, avoided: 0, taken: 1 });
});

test("moving your head off the line avoids the punch", () => {
  const { opponent, events } = setup(ATTACK);
  opponent.update(1000, { head: HEAD });
  opponent.update(1900, { head: { x: 3.4, y: 4 } });
  opponent.update(2000, { head: { x: 3.4, y: 4 } });
  assert.deepEqual(events, ["windup", "strike:slipped"]);
  assert.deepEqual(opponent.score(), { landed: 0, avoided: 1, taken: 0 });
});

test("ducking avoids the punch, standing taller does not", () => {
  const duck = setup(ATTACK);
  duck.opponent.update(1000, { head: HEAD });
  duck.opponent.update(2000, { head: { x: 3, y: 4.4 } });
  assert.deepEqual(duck.events, ["windup", "strike:slipped"]);

  const tall = setup(ATTACK);
  tall.opponent.update(1000, { head: HEAD });
  tall.opponent.update(2000, { head: { x: 3, y: 3.6 } });
  assert.deepEqual(tall.events, ["windup", "strike:hit"]);
});

test("a small sway is not enough", () => {
  const { opponent, events } = setup(ATTACK);
  opponent.update(1000, { head: HEAD });
  opponent.update(2000, { head: { x: 3.15, y: 4.1 } });
  assert.deepEqual(events, ["windup", "strike:hit"]);
});

test("slipping too early and coming back gets you hit", () => {
  const { opponent, events } = setup(ATTACK);
  opponent.update(1000, { head: HEAD });
  opponent.update(1200, { head: { x: 3.5, y: 4 } });
  opponent.update(1400, { head: HEAD });
  opponent.update(2000, { head: HEAD });
  assert.deepEqual(events, ["windup", "strike:hit"]);
});

test("a slip just before impact still counts after the head returns", () => {
  const { opponent, events } = setup(ATTACK);
  opponent.update(1000, { head: HEAD });
  opponent.update(1700, { head: { x: 3.5, y: 4 } });
  opponent.update(2000, { head: HEAD });
  assert.deepEqual(events, ["windup", "strike:slipped"]);
});

test("a recognised slip during the wind-up counts", () => {
  const { opponent, events } = setup(ATTACK);
  opponent.update(1000);
  opponent.playerMove("slip left", 1800);
  opponent.update(2000);
  assert.deepEqual(events, ["windup", "strike:slipped"]);
});

test("a block as the punch arrives avoids it, even a brief one", () => {
  const { opponent, events } = setup(ATTACK);
  opponent.update(1000, { head: HEAD });
  opponent.update(1700, { head: HEAD, blocking: true });
  opponent.update(2000, { head: HEAD, blocking: false });
  assert.deepEqual(events, ["windup", "strike:blocked"]);
  assert.equal(opponent.score().avoided, 1);
});

test("a block dropped long before the punch arrives does not count", () => {
  const { opponent, events } = setup(ATTACK);
  opponent.update(1000, { head: HEAD });
  opponent.update(1200, { head: HEAD, blocking: true });
  opponent.update(2000, { head: HEAD });
  assert.deepEqual(events, ["windup", "strike:hit"]);
});

test("after you avoid its punch it is open to a counter", () => {
  const { opponent, events } = setup(ATTACK);
  opponent.update(1000, { head: HEAD });
  opponent.update(2000, { head: HEAD, blocking: true });
  opponent.update(2300, { head: HEAD });
  assert.equal(opponent.view(2300).state, "recover");
  opponent.playerMove("cross", 2600);
  assert.deepEqual(events, ["windup", "strike:blocked", "recover", "landed:counter"]);
  assert.equal(opponent.score().landed, 1);
});

test("a punch into the open guard lands, once", () => {
  const { opponent, events } = setup(OPEN);
  opponent.update(1000);
  opponent.playerMove("cross", 1200);
  opponent.playerMove("left hook", 1300); // it is already reacting
  assert.deepEqual(events, ["open", "landed"]);
  assert.equal(opponent.score().landed, 1);
  assert.equal(opponent.view(1300).state, "hurt");
  opponent.update(1600);
  assert.equal(opponent.view(1600).state, "guard");
});

test("it blocks a punch into its guard, shows it, and delays its attack", () => {
  const { opponent, events } = setup(ATTACK);
  opponent.playerMove("jab", 900);
  assert.equal(opponent.view(900).cover, 1);
  assert.equal(opponent.view(1500).cover, 0);
  opponent.update(1000);
  assert.equal(opponent.view(1000).state, "guard");
  opponent.update(1800);
  assert.equal(opponent.view(1800).state, "windup");
  assert.deepEqual(events, ["blocked", "windup"]);
  assert.equal(opponent.score().landed, 0);
});

test("missing the opening just lets it close", () => {
  const { opponent, events } = setup(OPEN);
  opponent.update(1000);
  opponent.update(2500);
  assert.deepEqual(events, ["open", "guard"]);
});

test("a long gap between frames still plays every step in order", () => {
  const { opponent, events } = setup(ATTACK);
  opponent.update(2400, { head: HEAD });
  assert.deepEqual(events, ["windup", "strike:hit", "guard"]);
});

test("nothing happens before start or after stop", () => {
  const events = [];
  const opponent = createOpponent({ onEvent: (e) => events.push(e.type) });
  opponent.update(99999);
  opponent.playerMove("jab", 99999);
  opponent.start(0);
  opponent.stop();
  opponent.update(99999);
  assert.deepEqual(events, []);
});

// --- Hard level: one open target to find, body shots, counters, combinations ---

// Rolls for choosing what to leave open. From a closed guard the four
// targets are equally likely; from an open one the choice is between the
// other three targets and closing up.
const FROM_CLOSED = { head: 0.1, chest: 0.3, liver: 0.6, side: 0.9 };
const FIRST = 0;   // the first of the options on offer
const ANY = 0.5;   // a roll whose value does not matter

function hard(overrides = {}, randomValues = [ANY]) {
  const events = [];
  const opponent = createOpponent({
    random: scripted(randomValues),
    level: "hard",
    onEvent: (e) =>
      events.push(
        e.type + (e.target ? ":" + e.target : "") + (e.result ? ":" + e.result : "") +
          (e.open ? ":" + e.open : "") + (e.where ? ":" + e.where : "") +
          (e.counter ? ":counter" : ""),
      ),
    config: {
      guardMinMs: 6000, guardMaxMs: 6000, shiftMinMs: 800, shiftMaxMs: 800, openGraceMs: 250,
      windupMs: 500, strikeMs: 300, recoverMs: 800, hurtMs: 400, coverUpMs: 600,
      bodyAttackChance: 0, counterChance: 0, counterWindupMs: 300, comboChance: 0, comboWindupMs: 350,
      ...overrides,
    },
  });
  opponent.start(0);
  return { opponent, events };
}

test("hard: only the open target can be hit", () => {
  const { opponent, events } = hard({}, [ANY, FROM_CLOSED.chest, ANY]);
  assert.equal(opponent.view(100).open, "chest");
  opponent.playerMove("jab", 100);
  opponent.playerMove("liver shot", 200);
  opponent.playerMove("chest shot", 300);
  assert.deepEqual(events, ["shift:chest", "blocked:head", "blocked:liver", "landed:chest"]);
  assert.equal(opponent.score().landed, 1);
});

test("hard: each punch goes to its own target", () => {
  for (const [target, move] of [["head", "cross"], ["liver", "liver shot"], ["side", "side shot"]]) {
    const { opponent, events } = hard({}, [ANY, FROM_CLOSED[target], ANY]);
    opponent.playerMove(move, 100);
    assert.equal(events.at(-1), "landed:" + target);
  }
});

test("hard: the open target changes in under a second, never to the same one", () => {
  const { opponent } = hard({}, [ANY, FROM_CLOSED.chest, ANY, FIRST, ANY, FIRST, ANY]);
  const seen = [opponent.view(0).open];
  for (const t of [800, 1600]) {
    opponent.update(t);
    seen.push(opponent.view(t).open);
  }
  assert.equal(seen[0], "chest");
  assert.notEqual(seen[1], seen[0]);
  assert.notEqual(seen[2], seen[1]);
});

test("hard: a punch read just after its target closed still lands, a late one does not", () => {
  const justAfter = hard({}, [ANY, FROM_CLOSED.chest, ANY, FIRST, ANY]);
  justAfter.opponent.update(800);
  justAfter.opponent.playerMove("chest shot", 950);
  assert.equal(justAfter.events.at(-1), "landed:chest");

  const late = hard({}, [ANY, FROM_CLOSED.chest, ANY, FIRST, ANY]);
  late.opponent.update(800);
  late.opponent.playerMove("chest shot", 1200);
  assert.equal(late.events.at(-1), "blocked:chest");
});

test("hard: after being hit it does not leave the same target open", () => {
  const { opponent } = hard({}, [ANY, FROM_CLOSED.chest, ANY]);
  opponent.playerMove("chest shot", 100);
  opponent.update(500);
  assert.equal(opponent.view(500).state, "guard");
  assert.notEqual(opponent.view(500).open, "chest");
  opponent.playerMove("chest shot", 520);
  assert.equal(opponent.score().landed, 1);
});

test("hard: land twice on one target and it always counters when you go back", () => {
  // Counters are switched almost off, so a counter here can only come from
  // it having grown wary of the chest.
  const { opponent, events } = hard(
    { counterChance: 0.001, shiftMinMs: 5000, shiftMaxMs: 5000 },
    [ANY, FROM_CLOSED.chest, ANY],
  );
  opponent.playerMove("chest shot", 100);   // first hit
  opponent.update(500);                      // back in guard, chest covered
  opponent.playerMove("chest shot", 900);   // blocked, and no counter yet
  assert.equal(events.at(-1), "blocked:chest");

  const wary = hard(
    { counterChance: 0.001, shiftMinMs: 5000, shiftMaxMs: 5000, wiseAfter: 1 },
    [ANY, FROM_CLOSED.chest, ANY],
  );
  wary.opponent.playerMove("chest shot", 100);
  wary.opponent.update(500);
  wary.opponent.playerMove("chest shot", 900);
  assert.equal(wary.events.at(-1), "windup:head:counter");
});

test("hard: its body shot can only be ducked", () => {
  const blocked = hard({ bodyAttackChance: 1 });
  blocked.opponent.update(6000, { head: HEAD });
  blocked.opponent.update(6500, { head: { x: 3.5, y: 4 }, blocking: true }); // slip and block
  assert.equal(blocked.events.at(-1), "strike:body:hit");

  const ducked = hard({ bodyAttackChance: 1 });
  ducked.opponent.update(6000, { head: HEAD });
  ducked.opponent.update(6400, { head: { x: 3, y: 4.5 } });
  ducked.opponent.update(6500, { head: { x: 3, y: 4.5 } });
  assert.equal(ducked.events.at(-1), "strike:body:ducked");
});

test("hard: it blocks a body punch and counters to the head in 0.3 seconds", () => {
  const { opponent, events } = hard({ counterChance: 1 }, [ANY, FROM_CLOSED.head, ANY]);
  opponent.playerMove("liver shot", 1000 - 900);
  assert.deepEqual(events.slice(-2), ["blocked:liver", "windup:head:counter"]);
  opponent.update(399, { head: HEAD });
  assert.equal(opponent.view(399).state, "windup");
  opponent.update(400, { head: HEAD });
  assert.equal(events.at(-1), "strike:head:hit");
});

test("hard: a counter can be two punches, the second to the other level", () => {
  const { opponent, events } = hard({ counterChance: 1, comboChance: 1 }, [ANY, FROM_CLOSED.head, ANY]);
  opponent.playerMove("chest shot", 100);          // blocked, counter to the head
  opponent.update(400, { head: HEAD });             // first punch lands
  opponent.update(700, { head: HEAD });             // second punch loads, to the body
  assert.equal(events.at(-1), "windup:body:counter");
  opponent.update(1000, { head: { x: 3, y: 4.5 } }); // ducked
  opponent.update(1050, { head: { x: 3, y: 4.5 } });
  assert.deepEqual(events.slice(-4), ["windup:head:counter", "strike:head:hit", "windup:body:counter", "strike:body:ducked"]);
  assert.deepEqual(opponent.score(), { landed: 0, avoided: 1, taken: 1 });
});

test("easy: a body punch is just another punch, and the guard has no gaps", () => {
  const { opponent, events } = setup(OPEN);
  assert.equal(opponent.view(500).open, "full");
  opponent.playerMove("chest shot", 500);
  opponent.update(1400); // it covered up first, so it opens a little later
  opponent.playerMove("liver shot", 1500);
  assert.deepEqual(events, ["blocked", "open", "landed"]);
});

// --- Medium level: technical sparring ---

test("medium: targets stay open longer than on hard, with more warning and no combinations", async () => {
  const { LEVELS } = await import("../src/opponent.js");
  const { medium, hard, easy } = LEVELS;
  assert.ok(medium.postures);
  assert.ok(medium.shiftMinMs > hard.shiftMaxMs);
  assert.ok(medium.windupMs > hard.windupMs && medium.windupMs < easy.windupMs);
  assert.ok(medium.counterWindupMs > hard.counterWindupMs);
  assert.equal(medium.comboChance, 0);
  assert.ok(medium.bodyAttackChance > 0 && medium.bodyAttackChance < hard.bodyAttackChance);
});

test("medium: the wrong target is blocked, the open one lands", () => {
  const events = [];
  const opponent = createOpponent({
    random: scripted([ANY, FROM_CLOSED.liver, ANY]),
    level: "medium",
    onEvent: (e) => events.push(e.type + (e.where ? ":" + e.where : "")),
    config: { counterChance: 0 },
  });
  opponent.start(0);
  opponent.playerMove("jab", 300);
  opponent.playerMove("liver shot", 900);
  assert.deepEqual(events, ["shift", "blocked:head", "landed:liver"]);
});

// --- Defense mode: it only attacks, and builds up over the round ---

function defense(overrides = {}, randomValues = [ANY]) {
  const events = [];
  const opponent = createOpponent({
    random: scripted(randomValues),
    level: "easy",
    onEvent: (e) =>
      events.push(e.type + (e.target ? ":" + e.target : "") + (e.result ? ":" + e.result : "")),
    config: {
      guardMinMs: 1000, guardMaxMs: 1000, defenseGap: 0.5, windupMs: 1000, strikeMs: 300,
      comboWindupMs: 350, defenseFollowUp: 0.6, defenseBodyChance: 0, maxHits: 5, ...overrides,
    },
  });
  opponent.start(0, { mode: "defense", durationMs: 40000 });
  return { opponent, events };
}

// Plays the round up to `until`, standing still so every punch lands.
function standStill(opponent, until) {
  for (let t = 0; t <= until; t += 50) opponent.update(t, { head: HEAD });
}

test("defense: it attacks on its own and your punches do nothing", () => {
  const { opponent, events } = defense();
  opponent.playerMove("cross", 100);
  opponent.playerMove("chest shot", 200);
  standStill(opponent, 1500);
  assert.deepEqual(events, ["windup:head", "strike:head:hit"]);
  assert.equal(opponent.score().landed, 0);
  assert.equal(opponent.view(300).open, "full");
});

test("defense: you can still slip, duck and block", () => {
  const { opponent, events } = defense();
  opponent.update(500, { head: HEAD });
  opponent.update(1500, { head: HEAD, blocking: true });
  assert.equal(events.at(-1), "strike:head:blocked");
  assert.equal(opponent.score().avoided, 1);
});

test("defense: it builds from singles to body shots to twos to threes", () => {
  const { opponent } = defense({ maxHits: 999 });
  assert.equal(opponent.view(0).stage, 0);
  assert.equal(opponent.view(10000).stage, 1);
  assert.equal(opponent.view(20000).stage, 2);
  assert.equal(opponent.view(30000).stage, 3);
  assert.equal(opponent.view(45000).stage, 3);
});

test("defense: no body shots in the first stage, some later", () => {
  const { opponent, events } = defense({ defenseBodyChance: 1, maxHits: 999 });
  standStill(opponent, 9000);
  assert.ok(events.every((e) => !e.includes("body")));
  standStill(opponent, 19000);
  assert.ok(events.some((e) => e.startsWith("windup:body")));
});

test("defense: later stages throw combinations, each punch needing its own defence", () => {
  const { opponent, events } = defense({ maxHits: 999 });
  standStill(opponent, 19990);
  const before = events.length;
  // One attack in stage 2 is two punches with no return to guard between.
  for (let t = 20000; t <= 24000; t += 50) opponent.update(t, { head: HEAD });
  const later = events.slice(before).join(" ");
  assert.match(later, /windup:head strike:head:hit windup:body strike:body:hit/);
});

test("defense: too many hits stops the round", () => {
  const { opponent, events } = defense({ maxHits: 2 });
  standStill(opponent, 10000);
  assert.equal(events.at(-1), "stopped");
  assert.equal(opponent.view(10000).state, "idle");
  assert.equal(opponent.score().taken, 2);
});

// --- Master level, per-round overrides, aimed attacks ---

// Like setup(), but keeps whole events so aim, hand and punch can be checked.
function raw(config = {}, randomValues = ATTACK, level = "easy") {
  const events = [];
  const opponent = createOpponent({
    random: scripted(randomValues),
    level,
    onEvent: (e) => events.push(e),
    config: {
      guardMinMs: 1000, guardMaxMs: 1000, attackChance: 0.5, windupMs: 1000, strikeMs: 300,
      recoverMs: 1000, openMs: 1500, hurtMs: 400, coverUpMs: 900, coverShowMs: 300,
      dodgeSideways: 0.28, dodgeDown: 0.3, defenceGraceMs: 400, ...config,
    },
  });
  opponent.start(0);
  return { opponent, events };
}
const of = (events, type) => events.find((e) => e.type === type);

test("master is a harder hard", () => {
  assert.equal(LEVELS.master.windupMs, 400);
  assert.equal(LEVELS.master.counterChance, 0.6);
  assert.equal(LEVELS.master.comboChance, 0.6);
  assert.equal(LEVELS.master.guardMinMs, LEVELS.hard.guardMinMs * 0.75);
  assert.equal(LEVELS.master.guardMaxMs, LEVELS.hard.guardMaxMs * 0.75);
  assert.equal(LEVELS.master.postures, true);
});

test("setLevel takes overrides, and dropping them restores the level's own value", () => {
  // No windupMs in config, so the level's own 500 ms shows through.
  const make = () => {
    const events = [];
    const opponent = createOpponent({
      random: scripted(ATTACK),
      level: "easy",
      onEvent: (e) => events.push(e),
      config: { guardMinMs: 1000, guardMaxMs: 1000, attackChance: 0.5, strikeMs: 300 },
    });
    return { opponent, events };
  };
  const strikeTime = (opponent, events) => {
    opponent.start(0);
    for (let t = 0; t <= 3000; t += 10) {
      opponent.update(t, { head: HEAD });
      if (of(events, "strike")) return t;
    }
    return null;
  };

  const over = make();
  over.opponent.setLevel("hard", { windupMs: 250 });
  assert.equal(strikeTime(over.opponent, over.events), 1250);

  const plain = make();
  plain.opponent.setLevel("hard", { windupMs: 250 });
  plain.opponent.setLevel("hard");
  assert.equal(strikeTime(plain.opponent, plain.events), 1500);
});

test("an aimed attack follows the aim", () => {
  const { opponent, events } = raw({}, [0, 0.1, 0.1, 0.9]); // would be a right hook
  opponent.aim({ habit: "guard down", target: "head", hand: "left", punch: "straight", expiresAt: 5000 }, 0);
  opponent.update(1000, { head: HEAD });
  const windup = of(events, "windup");
  assert.equal(windup.hand, "left");
  assert.equal(windup.punch, "straight");
  assert.equal(windup.target, "head");
  assert.equal(windup.aim, "guard down");
  opponent.update(2000, { head: HEAD });
  assert.equal(of(events, "strike").aim, "guard down");
  // The next attack is not aimed.
  opponent.update(3300, { head: HEAD });
  const second = events.filter((e) => e.type === "windup")[1];
  assert.ok(second);
  assert.equal(second.aim, undefined);
});

test("windupScale shortens it", () => {
  const { opponent, events } = raw({ windupMs: 1000 }, ATTACK);
  opponent.aim({ habit: "slow", target: "head", windupScale: 0.75, expiresAt: 5000 }, 0);
  opponent.update(1000, { head: HEAD });
  opponent.update(1749, { head: HEAD });
  assert.equal(of(events, "strike"), undefined);
  opponent.update(1750, { head: HEAD });
  assert.ok(of(events, "strike"));
});

test("an expired aim is dropped", () => {
  const { opponent, events } = raw({}, ATTACK);
  opponent.aim({ habit: "late", target: "body", expiresAt: 500 }, 0);
  opponent.update(1000, { head: HEAD });
  const windup = of(events, "windup");
  assert.equal(windup.aim, undefined);
  assert.equal(windup.target, "head");
});

test("a counter aim fires back at the next blocked punch, once", () => {
  const { opponent, events } = raw({ counterChance: 0 }, [0, 0.9, 0.1, 0.1]);
  opponent.aim({ habit: "slow return", counter: true, target: "head", expiresAt: 9000 }, 0);
  opponent.playerMove("jab", 200);
  const types = events.map((e) => e.type);
  assert.deepEqual(types.slice(0, 2), ["blocked", "windup"]);
  assert.equal(events[1].counter, true);
  assert.equal(events[1].aim, "slow return");
  assert.equal(events[1].target, "head");
  // Used once: after the counter is over, the next block does not fire back.
  opponent.update(900, { head: HEAD });
  assert.equal(opponent.view(900).state, "guard");
  const before = events.length;
  opponent.playerMove("jab", 900);
  assert.deepEqual(events.slice(before).map((e) => e.type), ["blocked"]);
  assert.equal(events.filter((e) => e.type === "windup" && e.aim).length, 1);
});

test("a plain aim is not spent by a counter", () => {
  const { opponent, events } = raw({ counterChance: 1 }, [0.1]);
  opponent.aim({ habit: "guard down", target: "head", expiresAt: 9000 }, 0);
  opponent.playerMove("jab", 200); // blocked, counter fired by chance
  const counter = of(events, "windup");
  assert.equal(counter.counter, true);
  assert.equal(counter.aim, undefined);
  opponent.update(1800, { head: HEAD }); // counter over, back in guard, then attacks
  const windups = events.filter((e) => e.type === "windup");
  assert.equal(windups.length, 2);
  assert.equal(windups[1].aim, "guard down");
});

test("a counter aim is not spent by a plain attack, and still fires at the next block", () => {
  const { opponent, events } = raw({ counterChance: 0 }, [0.1]);
  opponent.aim({ habit: "slow return", counter: true, target: "head", expiresAt: 9000 }, 0);
  opponent.update(1000, { head: HEAD }); // plain attack from guard
  assert.equal(of(events, "windup").aim, undefined);
  opponent.update(2400, { head: HEAD }); // strike done, back in guard
  assert.equal(opponent.view(2400).state, "guard");
  opponent.playerMove("jab", 2400);
  const last = events.at(-1);
  assert.equal(last.type, "windup");
  assert.equal(last.counter, true);
  assert.equal(last.aim, "slow return");
});

test("start clears a leftover aim", () => {
  const { opponent, events } = raw({}, ATTACK);
  opponent.aim({ habit: "old round", target: "head", expiresAt: 99999 }, 0);
  opponent.start(0);
  opponent.update(1000, { head: HEAD });
  assert.equal(of(events, "windup").aim, undefined);
});

test("aiming works in defense mode", () => {
  const events = [];
  const opponent = createOpponent({
    random: scripted([0, 0.9]),
    onEvent: (e) => events.push(e),
    config: {
      guardMinMs: 1000, guardMaxMs: 1000, defenseGap: 1, windupMs: 500, strikeMs: 100,
      defenseBodyChance: 0, maxHits: 5,
    },
  });
  opponent.start(0, { mode: "defense", durationMs: 60000 });
  opponent.aim({ habit: "hands low", target: "head", hand: "right", punch: "hook", expiresAt: 5000 }, 0);
  for (let t = 0; t <= 1100; t += 50) opponent.update(t, { head: HEAD });
  const windup = of(events, "windup");
  assert.equal(windup.aim, "hands low");
  assert.equal(windup.target, "head");
  assert.equal(windup.hand, "right");
  assert.equal(windup.punch, "hook");
  for (let t = 1150; t <= 20000; t += 50) opponent.update(t, { head: HEAD });
  const windups = events.filter((e) => e.type === "windup");
  assert.ok(windups.length > 1);
  assert.equal(windups[1].aim, undefined);
  assert.equal(events.at(-1).type, "stopped");
  assert.equal(opponent.score().taken, 5);
});

test("a hunted counter wind-up never drops under 200 ms", () => {
  const { opponent, events } = raw({ counterChance: 0, counterWindupMs: 210 }, [0, 0.9, 0.1, 0.1]);
  opponent.aim({ habit: "slow return", counter: true, target: "head", windupScale: 0.75, expiresAt: 9000 }, 0);
  opponent.playerMove("jab", 200);
  assert.equal(events[1].type, "windup");
  opponent.update(399, { head: HEAD });
  assert.equal(of(events, "strike"), undefined);
  opponent.update(400, { head: HEAD });
  assert.ok(of(events, "strike"));
});

test("a scaled attack wind-up: 280 -> 210, 1000 -> 750", () => {
  for (const [windupMs, want] of [[280, 210], [1000, 750]]) {
    const { opponent, events } = raw({ windupMs }, ATTACK);
    opponent.aim({ habit: "x", target: "head", windupScale: 0.75, expiresAt: 9000 }, 0);
    opponent.update(1000, { head: HEAD });
    opponent.update(1000 + want - 1, { head: HEAD });
    assert.equal(of(events, "strike"), undefined, "early " + windupMs);
    opponent.update(1000 + want, { head: HEAD });
    assert.ok(of(events, "strike"), "on time " + windupMs);
  }
});
