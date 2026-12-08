const assert = require("node:assert/strict");
const test = require("node:test");
const { planHeist, replayHeist } = require("./support/heist-ai.cjs");
require("../rules.js");
const game = globalThis.Sardinka;

const isHome = (player, level) =>
  Math.hypot(player.x - level.home.x, player.y - level.home.y) <= level.homeRadius;

for (const [levelIndex, level] of game.levels.entries()) {
  test(`AI brings both penguins and the sardine home in ${level.name}`, t => {
    const seed = 20261201;
    const leader = levelIndex % 2;
    const { commands, closest } = planHeist(game, { levelIndex, seed, leader });
    assert.ok(commands, `AI found no winning route for seed ${seed}. Best remaining distance: ${closest} tiles.`);

    const leftIgloo = [false, false];
    let splashes = 0;
    let stolenBy = null;
    const sealStarts = game.newHeist(() => 0, levelIndex).seals;
    let patrolsMoved = false;
    const result = replayHeist(game, { levelIndex, seed, leader }, commands, (state, events) => {
      state.players.forEach((player, index) => {
        leftIgloo[index] ||= !isHome(player, level);
      });
      patrolsMoved ||= state.seals.some((seal, index) =>
        seal.x !== sealStarts[index].x || seal.y !== sealStarts[index].y);
      for (const event of events) {
        if (event.type === "loot") stolenBy = event.index;
        if (event.type === "splash") splashes += 1;
      }
    });

    assert.deepEqual(leftIgloo, [true, true], "both penguins must leave the starting area");
    assert.equal(stolenBy, leader, "the assigned penguin must take the sardine through the action button");
    assert.ok(patrolsMoved && splashes > 0, "patrols and water hazards must run during the replay");
    assert.equal(result.caught, 0);
    assert.equal(result.phase, "won");
    assert.equal(result.carrier, leader);
    assert.ok(result.players.every(player => isHome(player, level)), "both penguins must reach the igloo");
    t.diagnostic(`seed ${seed}, ${result.elapsed.toFixed(1)} s in game, ${splashes} splashes`);
  });
}
