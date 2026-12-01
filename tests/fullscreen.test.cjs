const assert = require("node:assert/strict");
const test = require("node:test");
try { require("../fullscreen.js"); } catch (error) {
  if (error.code !== "MODULE_NOT_FOUND") throw error;
}
const createFullscreen = globalThis.SardinkaFullscreen;

function fixture(options = {}) {
  const calls = [];
  const doc = { documentElement: {}, ...options };
  const full = createFullscreen(doc, {
    navigator: { standalone: options.standalone },
    matchMedia: query => ({ matches: query === options.mode }),
  });
  return { calls, doc, full };
}

test("enter requests native fullscreen immediately with browser chrome hidden", async () => {
  assert.ok(createFullscreen, "fullscreen support is missing");
  const { calls, doc, full } = fixture({ fullscreenEnabled: true });
  doc.documentElement.requestFullscreen = options => {
    calls.push(options);
    doc.fullscreenElement = doc.documentElement;
    return Promise.resolve();
  };
  doc.exitFullscreen = () => { doc.fullscreenElement = null; };
  const waiting = full.enter();
  assert.deepEqual(calls, [{ navigationUI: "hide" }]);
  assert.equal(await waiting, true);
  assert.equal(full.active(), true);
  assert.equal(await full.exit(), true);
  assert.equal(full.active(), false);
});

test("a missing or denied native request lets the page show the Home Screen path", async () => {
  assert.ok(createFullscreen, "fullscreen support is missing");
  const missing = fixture();
  assert.equal(await missing.full.enter(), false);
  const denied = fixture({ fullscreenEnabled: true });
  denied.doc.documentElement.requestFullscreen = async () => { throw new Error("Denied"); };
  assert.equal(await denied.full.enter(), false);
});

test("legacy Safari requests fullscreen on the document and can exit again", async () => {
  assert.ok(createFullscreen, "fullscreen support is missing");
  const { doc, full } = fixture({ webkitFullscreenEnabled: true });
  doc.documentElement.webkitRequestFullscreen = () => { doc.webkitFullscreenElement = doc.documentElement; };
  doc.webkitExitFullscreen = () => { doc.webkitFullscreenElement = null; };
  assert.equal(await full.enter(), true);
  assert.equal(full.active(), true);
  assert.equal(await full.exit(), true);
  assert.equal(full.active(), false);
});

test("Home Screen launch already counts as fullscreen layout", async () => {
  assert.ok(createFullscreen, "fullscreen support is missing");
  for (const options of [{ standalone: true }, { mode: "(display-mode: standalone)" }, { mode: "(display-mode: fullscreen)" }]) {
    const { full } = fixture(options);
    assert.equal(full.standalone(), true);
    assert.equal(await full.enter(), true);
  }
});
