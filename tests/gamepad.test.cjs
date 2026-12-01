const assert = require("node:assert/strict");
const test = require("node:test");
try { require("../gamepad.js"); } catch (error) {
  if (error.code !== "MODULE_NOT_FOUND") throw error;
}
const createInput = globalThis.SardinkaGamepads;

function pad(index, axes = [0, 0], down = []) {
  return {
    id: `Gamepad ${index}`, index, mapping: "standard", connected: true, axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })),
  };
}

test("two controllers move independently and action buttons only fire when pressed", () => {
  assert.ok(createInput, "gamepad input is missing");
  const input = createInput();
  const first = pad(0, [1, 0], [0]);
  const second = pad(2, [0, -1], [9]);
  const [red, blue] = input.read([first, null, second]);
  assert.deepEqual(red.movement, [1, 0]);
  assert.deepEqual(blue.movement, [0, -1]);
  assert.equal(red.action, true);
  assert.equal(red.pause, false);
  assert.equal(blue.action, false);
  assert.equal(blue.pause, true);
  assert.equal(input.read([first, second])[0].action, false);
  input.read([pad(0), second]);
  assert.equal(input.read([first, second])[0].action, true);
});

test("controller disconnect preserves the other player's assignment and clears old input", () => {
  assert.ok(createInput, "gamepad input is missing");
  const input = createInput();
  input.read([pad(0), pad(1)]);
  const [red, blue] = input.read([null, pad(1, [0, 1])]);
  assert.equal(red.connected, false);
  assert.deepEqual(red.movement, [0, 0]);
  assert.equal(blue.connected, true);
  assert.deepEqual(blue.movement, [0, 1]);
  assert.equal(input.read([pad(3, [0, 0], [3]), pad(1)])[0].restart, true);
});

test("D-pad works without stick drift and the analog stick preserves partial deflection", () => {
  assert.ok(createInput, "gamepad input is missing");
  const input = createInput();
  assert.deepEqual(input.read([pad(0, [.11, .13])])[0].movement, [0, 0]);
  assert.deepEqual(input.read([pad(0, [.8, 0], [14])])[0].movement, [-1, 0]);
  const [x, y] = input.read([pad(0, [.5, 0])])[0].movement;
  assert.ok(x > 0 && x < .5);
  assert.equal(y, 0);
});

test("an unsupported mapping leaves both keyboard player slots available", () => {
  assert.ok(createInput, "gamepad input is missing");
  const input = createInput();
  assert.ok(input.read([{ ...pad(0), mapping: "" }]).every(player => !player.connected));
});
