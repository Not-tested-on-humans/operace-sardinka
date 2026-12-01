const assert = require("node:assert/strict");
const test = require("node:test");
try { require("../touch.js"); } catch (error) {
  if (error.code !== "MODULE_NOT_FOUND") throw error;
}
const createInput = globalThis.SardinkaTouch?.createTouchInput;

test("simultaneous thumbs steer distinct players and releasing one leaves the other active", () => {
  assert.ok(createInput, "touch input is missing");
  const input = createInput();
  assert.equal(input.press(0, 7, 40, 0, 28), true);
  assert.equal(input.press(1, 21, 0, -40, 28), true);
  assert.deepEqual(input.movement(0), [1, 0]);
  assert.deepEqual(input.movement(1), [0, -1]);

  assert.equal(input.release(0, 7), true);
  assert.deepEqual(input.movement(0), [0, 0]);
  assert.deepEqual(input.movement(1), [0, -1]);
});

test("a second finger cannot steal a player's stick or move the other slot", () => {
  assert.ok(createInput, "touch input is missing");
  const input = createInput();
  input.press(0, 7, 40, 0, 28);
  assert.equal(input.press(0, 9, 0, 40, 28), false);
  assert.equal(input.press(1, 7, 0, -40, 28), false);
  assert.equal(input.move(0, 9, 0, -40, 28), false);
  assert.equal(input.release(0, 9), false);
  assert.deepEqual(input.movement(0), [1, 0]);
  assert.deepEqual(input.movement(1), [0, 0]);
});

test("the joystick honors a dead zone and limits the diagonal to full deflection", () => {
  assert.ok(createInput, "touch input is missing");
  const input = createInput();
  input.press(0, 1, 1, 1, 28);
  assert.deepEqual(input.movement(0), [0, 0]);
  input.move(0, 1, 56, 56, 28);
  const [x, y] = input.movement(0);
  assert.ok(Math.abs(Math.hypot(x, y) - 1) < 1e-10);
  assert.equal(x, y);
});

test("clearing input on pause discards stale events from both thumbs", () => {
  assert.ok(createInput, "touch input is missing");
  const input = createInput();
  input.press(0, 1, 28, 0, 28);
  input.press(1, 2, 0, 28, 28);
  input.reset();
  assert.deepEqual(input.movement(0), [0, 0]);
  assert.deepEqual(input.movement(1), [0, 0]);
  assert.equal(input.move(1, 2, 0, -28, 28), false);
  assert.equal(input.press(1, 9, 0, -28, 28), true);
  assert.deepEqual(input.movement(1), [0, -1]);
});
