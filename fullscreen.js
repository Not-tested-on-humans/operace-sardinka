(() => {
  globalThis.SardinkaFullscreen = function createFullscreen(doc, browser) {
    const root = doc.documentElement;
    const standaloneMode = browser.matchMedia("(display-mode: standalone)");
    const fullscreenMode = browser.matchMedia("(display-mode: fullscreen)");

    const active = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
    const standalone = () => !!browser.navigator.standalone || standaloneMode.matches ||
      (fullscreenMode.matches && !active());

    async function enter() {
      if (active() || standalone()) return true;
      try {
        if (doc.fullscreenEnabled && typeof root.requestFullscreen === "function") {
          await root.requestFullscreen({ navigationUI: "hide" });
        } else if (doc.webkitFullscreenEnabled && typeof root.webkitRequestFullscreen === "function") {
          await root.webkitRequestFullscreen();
        } else {
          return false;
        }
        return true;
      } catch {
        return false;
      }
    }

    async function exit() {
      if (!active()) return true;
      try {
        if (typeof doc.exitFullscreen === "function" && doc.fullscreenElement) {
          await doc.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === "function") {
          await doc.webkitExitFullscreen();
        } else {
          return false;
        }
        return true;
      } catch {
        return false;
      }
    }

    return { active, standalone, enter, exit };
  };
})();
