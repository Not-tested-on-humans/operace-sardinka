const assert = require("node:assert/strict");
const test = require("node:test");
require("../rules.js");
const game = globalThis.Sardinka;
const at = (col, row) => ({x: col * 20 + 10, y: row * 20 + 10});
const put = Object.assign;
const step = (state, duration, input = []) => {
  for (let t = 0; t < duration; t += 1 / 60) game.tick(state, 1 / 60, input);
};
// The fixed coordinates in these rule tests belong to Přístaviště.
const harborIndex = game.levels.findIndex(level => level.name === "Přístaviště");
const customsIndex = game.levels.findIndex(level => level.name === "Celní sklad");
const harbor = game.levels[harborIndex];
const fresh = () => game.newHeist(() => 0.5, harborIndex);

test("maze has multiple turns, routes around solid walls and uses circular corner collisions", () => {
  assert.ok(game.findPath, "maze pathfinding is missing");
  const a = at(7, 9);
  const b = at(11, 9);
  assert.equal(game.clearLine(a, b, harbor), false);
  assert.equal(game.sees({ ...a, angle:0 }, b, harbor), false);
  const path = game.findPath(a, b, harbor);
  assert.ok(path.length > 4);
  assert.ok(path.every(pos => game.canOccupy(pos, 9, harbor)));
  assert.deepEqual(path.at(-1), b);
  assert.equal(game.canOccupy({x:155,y:245}, 7, harbor), true);
  assert.equal(game.canOccupy({x:156,y:244}, 7, harbor), false);
});

test("either penguin can make noise, carry the sardine, and hand it to the other", () => {
  assert.ok(harbor, "maze and its shared interactions are missing");
  for (const index of [0, 1]) {
    const state = fresh();
    put(state.players[index], harbor.decoys[0]);
    assert.equal(game.act(state, index).type, "noise");
    put(state.players[index], harbor.loot);
    assert.equal(game.act(state, index).type, "loot");
    assert.equal(state.carrier, index);
    put(state.players[index], at(34, 8));
    put(state.players[1-index], at(34, 8));
    assert.equal(game.act(state, index).type, "handoff");
    assert.equal(state.carrier, 1-index);
  }
});

test("seal follows sound around a wall and then searches", () => {
  assert.ok(harbor, "maze and the guard's sound routing are missing");
  const state = fresh();
  put(state.seals[0], at(11, 16));
  put(state.players[0], harbor.decoys[0]);
  assert.equal(game.act(state, 0).type, "noise");
  assert.equal(state.seals[0].mode, "investigate");
  put(state.players[0], harbor.home);
  let searching = false;
  for (let frame = 0; frame < 360; frame++) {
    game.tick(state, 1/60, []);
    assert.ok(game.canOccupy(state.seals[0], 9, harbor), "guard entered a solid wall");
    if (state.seals[0].mode === "search") { searching = true; break; }
  }
  assert.ok(searching, "guard never got around the wall to the sound");
});

test("a visible penguin is chased, disappearing behind a wall keeps last known position", () => {
  assert.ok(harbor, "stealth map is missing");
  const state = fresh();
  put(state.seals[0], at(7, 9), {angle: Math.PI / 2});
  const visible = {x: 150, y: 255};
  put(state.players[0], visible);
  step(state, .28);
  assert.equal(state.seals[0].mode, "chase");
  put(state.players[0], at(10,9));
  step(state, .3);
  assert.deepEqual(state.seals[0].target, visible);
});

test("fish bucket activity creates a puddle, which makes noise when slipped on", () => {
  assert.ok(harbor, "fish buckets are missing");
  const state = fresh();
  const bucket = state.buckets[0];
  bucket.next = .01;
  step(state, 1.1);
  assert.ok(state.puddles.length, "the jump did not splash");
  const puddle = state.puddles[0];
  assert.ok(game.canOccupy(puddle, 7, harbor));
  put(state.players[0], puddle);
  put(state.seals[0], at(13, 14));
  game.tick(state, 1/60, [[1,0]]);
  assert.ok(state.players[0].slide > 0);
  assert.equal(state.seals[0].mode, "investigate");
  assert.ok(state.events.some(event => event.type === "slip"));
});

test("carrying the sardine home still needs both players", () => {
  assert.ok(harbor, "maze extraction is missing");
  const state = fresh();
  put(state.players[0], harbor.loot);
  game.act(state, 0);
  put(state.players[0], harbor.home);
  put(state.players[1], at(7, 20));
  step(state, .1);
  assert.equal(state.phase, "escape");
  put(state.players[1], harbor.home);
  step(state, .1);
  assert.equal(state.phase, "won");
});

test("diagonal input rounds the drawn corner instead of snagging", () => {
  const state = fresh();
  put(state.players[0], { x:151,y:223 });
  step(state, 1.1, [[1,1]]);
  assert.ok(state.players[0].x > 201, "player did not round the wall");
  assert.ok(game.canOccupy(state.players[0], 7, harbor));
});

test("both patrols traverse their own circuits without crossing walls", () => {
  const state = fresh();
  assert.equal(state.seals.length, 2);
  assert.notDeepEqual(state.seals[0].patrol, state.seals[1].patrol);
  const waypoints = state.seals.map(() => new Set());
  for (let frame = 0; frame < 60 * 90; frame++) {
    game.tick(state, 1 / 60, []);
    state.seals.forEach((seal, index) => {
      waypoints[index].add(seal.patrolIndex);
      assert.ok(game.canOccupy(seal, 9, harbor));
    });
  }
  state.seals.forEach((seal, index) => assert.equal(waypoints[index].size, seal.patrol.length));
});

test("a caught team returns to the igloo and loses the sardine", () => {
  const state = fresh();
  put(state.players[0], harbor.loot);
  game.act(state, 0);
  put(state.seals[0], state.players[0]);
  game.tick(state, 1/60, []);
  assert.equal(state.caught, 1);
  assert.equal(state.carrier, null);
  assert.equal(state.phase, "steal");
  assert.ok(state.players.every(player => Math.hypot(player.x - harbor.home.x, player.y - harbor.home.y) <= harbor.homeRadius));
});


test("one noise draws the closest available guard and leaves the other on patrol", () => {
  const state = fresh();
  put(state.seals[0], at(7, 14));
  put(state.seals[1], at(11, 16));
  put(state.players[0], harbor.decoys[0]);
  assert.equal(game.act(state, 0).heard, true);
  assert.deepEqual(state.seals.map(seal => seal.mode), ["investigate", "patrol"]);
});

test("stealing activates wider vision and faster patrol without interrupting a diversion", () => {
  const quiet = fresh();
  const alarm = fresh();
  alarm.seals[1].mode = "investigate";
  alarm.seals[1].target = harbor.decoys[3];
  put(alarm.players[1], harbor.loot);
  assert.equal(game.act(alarm, 1).type, "loot");
  assert.ok(alarm.seals.every(seal => seal.alerted));
  assert.deepEqual(alarm.seals[1].target, harbor.decoys[3]);
  assert.ok(game.visionRange(0, true, harbor) > game.visionRange(0, false, harbor));
  const start = quiet.seals[0].x;
  step(quiet, .1);
  step(alarm, .1);
  assert.ok(alarm.seals[0].x - start > quiet.seals[0].x - start);
});

test("the second guard can raise a chase independently", () => {
  const state = fresh();
  const lookout = state.seals[1];
  put(lookout, at(7, 6), { angle: Math.PI / 2, mode: "investigate", target: at(7, 10) });
  put(state.players[1], at(7, 10));
  step(state, .23);
  assert.equal(lookout.mode, "chase");
  assert.equal(state.seals[0].mode, "patrol");
});

test("holding a direction clears the upper shoulder of a crate from either side", () => {
  for (const [direction, start, end] of [[1, 228, 320], [-1, 332, 240]]) {
    const state = fresh();
    put(state.seals[0], at(34, 8));
    const penguin = state.players[0];
    put(penguin, { x: start, y: 316 });
    for (let frame = 0; frame < 60; frame += 1) {
      step(state, 1 / 60, [[direction, 0]]);
      assert.equal(state.caught, 0);
      assert.ok(game.canOccupy(penguin, 7, harbor));
    }
    assert.ok(direction * (penguin.x - end) > 0, "penguin snags on the upper edge despite aiming past it");
    assert.ok(penguin.y <= 313);
  }
});

test("pressing into the middle of a wall does not pull the penguin around its edge", () => {
  const state = fresh();
  const penguin = state.players[0];
  put(penguin, { x: 228, y: 330 });
  step(state, .5, [[1, 0]]);
  assert.ok(penguin.x <= 233 && penguin.x > 228);
  assert.equal(penguin.y, 330);
});

test("after losing sight, the guard checks a hidden corridor beyond a corner before resuming patrol", () => {
  const state = fresh();
  const seal = state.seals[0];
  const last = { x: 309, y: 170 };
  put(seal, { x: 287, y: 170, angle: 0, mode: "chase", target: last });
  let checkedAroundWall = false;
  let returnedToPatrol = false;
  for (let frame = 0; frame < 600; frame += 1) {
    step(state, 1 / 60);
    assert.ok(game.canOccupy(seal, 9, harbor));
    if (seal.mode === "search" && !game.clearLine(last, seal, harbor)) checkedAroundWall = true;
    if (seal.mode === "patrol") {
      returnedToPatrol = true;
      break;
    }
  }
  assert.ok(checkedAroundWall, "guard only looked around at the last visible spot");
  assert.ok(returnedToPatrol, "the search needs to end once the nearby corridors have been checked");
});

test("partial analog movement is slower than a fully pressed direction", () => {
  const full = fresh();
  const partial = fresh();
  step(full, .2, [[1, 0]]);
  step(partial, .2, [[.5, 0]]);
  assert.ok(full.players[0].x > partial.players[0].x);
  assert.ok(partial.players[0].x > 90);
});

test("either player can hit a fish bucket after a splash and the puddle stays slippery", () => {
  for (const index of [0, 1]) {
    const state = fresh();
    const bucket = state.buckets[0];
    bucket.next = .01;
    step(state, 1.1);
    const puddle = state.puddles[0];
    const expiry = puddle.until;
    put(state.players[index], bucket);

    const bang = game.act(state, index);
    assert.equal(bang?.type, "noise");
    assert.equal(bang.heard, true);
    assert.equal(game.act(state, index), null, "hit should respect the bucket cooldown");
    assert.equal(state.puddles[0], puddle);
    assert.equal(puddle.until, expiry);

    put(state.players[index], harbor.home);
    put(state.players[1 - index], puddle);
    const inputs = index === 0 ? [[0, 0], [1, 0]] : [[1, 0], [0, 0]];
    game.tick(state, 1 / 60, inputs);
    assert.ok(state.players[1 - index].slide > 0);
    assert.equal(state.puddles[0], puddle);
  }
});

test("the sardine can still be taken and its empty bucket then makes noise", () => {
  const state = fresh();
  put(state.players[0], harbor.loot);
  assert.equal(game.act(state, 0)?.type, "loot");
  assert.equal(game.act(state, 0)?.type, "noise");
});

test("a reachable bucket can be hit during a slide", () => {
  const state = fresh();
  put(state.players[0], harbor.fishBuckets[0], { slide: .4 });
  assert.equal(game.act(state, 0)?.type, "noise");
});

test("the added wet-bucket action does not override a ready handoff", () => {
  const state = fresh();
  put(state.players[0], harbor.loot);
  game.act(state, 0);
  put(state.players[1], harbor.loot);
  assert.equal(game.act(state, 0)?.type, "handoff");
  assert.equal(state.carrier, 1);
});

test("the campaign starts at the gentler Ledové molo before Přístaviště", () => {
  const first = game.newHeist(() => .5);
  const second = game.newHeist(() => .5, 1);
  assert.deepEqual(game.levels.map(level => level.name), [
    "Ledové molo", "Přístaviště", "Celní sklad", "Zamrzlý dok", "Noční přístav",
  ]);
  assert.equal(first.level, game.levels[0]);
  assert.equal(first.seals.length, 1);
  assert.ok(first.buckets.length < second.buckets.length, "let the team learn the controls with fewer puddles");
  assert.ok(game.visionRange(0, true, first.level) < game.visionRange(0, true, second.level),
    "the first guard should see less far even after the alarm");

  const routeLength = ({ level }) => game.findPath(level.home, level.loot, level).length;
  assert.ok(routeLength(first) < routeLength(second));
});

test("each heist has a connected route for both penguins and room for every patrol", () => {
  assert.ok(game.levels?.length >= 4, "the campaign needs several heists");
  const layouts = new Set();
  for (const [index, level] of game.levels.entries()) {
    const state = game.newHeist(() => .5, index);
    assert.equal(state.level, level);
    for (const player of state.players) {
      assert.ok(Math.hypot(player.x - level.home.x, player.y - level.home.y) <= level.homeRadius, level.name);
      assert.ok(game.findPath(player, level.loot, level).length, level.name);
    }
    for (const point of [level.home, level.loot, ...state.decoys, ...state.buckets]) {
      assert.ok(game.canOccupy(point, 9, level), `${level.name}: blocked point at ${point.x}, ${point.y}`);
    }
    for (const seal of state.seals) {
      for (const [i, point] of seal.patrol.entries()) {
        const next = seal.patrol[(i + 1) % seal.patrol.length];
        assert.ok(game.canOccupy(point, 9, level), `${level.name}: blocked patrol at ${point.x}, ${point.y}`);
        assert.ok(game.findPath(point, next, level).length, level.name);
      }
    }
    const walls = [];
    for (let row = level.top; row < level.bottom; row++) {
      for (let col = 1; col < level.cols - 1; col++) walls.push(game.wallAt(col, row, level));
    }
    layouts.add(walls.join(""));
  }
  assert.equal(layouts.size, game.levels.length);
});

test("the final map blocks movement and sight where Přístaviště is open", () => {
  const state = game.newHeist(() => .5, game.levels.length - 1);
  assert.ok(state.level, "the final map is missing");
  const from = at(7, 21);
  const across = at(10, 21);
  assert.equal(game.clearLine(from, across, harbor), true);
  assert.equal(game.clearLine(from, across, state.level), false);
  put(state.players[0], from);
  step(state, .5, [[1, 0]]);
  assert.equal(state.caught, 0);
  assert.ok(state.players[0].x <= 153);
});

test("getting caught on a later map restores that same heist at its own igloo", () => {
  const state = game.newHeist(() => .5, customsIndex);
  assert.ok(state.level && state.level !== game.maze, "starting a later heist should select its map");
  const { level } = state;
  put(state.players[0], level.loot);
  assert.equal(game.act(state, 0)?.type, "loot");
  put(state.seals[0], state.players[0]);
  step(state, .05);
  assert.equal(state.phase, "steal");
  assert.equal(state.level, level);
  assert.equal(state.caught, 1);
  assert.equal(state.seals.length, 3);
  assert.equal(state.carrier, null);
  assert.ok(state.players.every(player => Math.hypot(player.x - level.home.x, player.y - level.home.y) <= level.homeRadius));
});

test("both penguins must return to the current igloo to complete a later heist", () => {
  const state = game.newHeist(() => .5, customsIndex);
  assert.ok(state.level && state.level !== game.maze, "starting a later heist should select its map");
  put(state.players[0], state.level.loot);
  assert.equal(game.act(state, 0)?.type, "loot");
  put(state.players[0], state.level.home);
  put(state.players[1], at(43, 6));
  step(state, .01);
  assert.equal(state.phase, "escape");
  put(state.players[1], state.level.home);
  step(state, .01);
  assert.equal(state.phase, "won");
});
