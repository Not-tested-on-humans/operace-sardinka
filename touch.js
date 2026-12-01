(() => {
  const neutral = [0, 0];
  const buttons = { noise: "Rozhrkat", loot: "Vzít", handoff: "Předat" };

  function stickVector(dx, dy, radius) {
    const travel = Math.hypot(dx, dy);
    const deadZone = .13;
    if (travel <= radius * deadZone || radius <= 0) return neutral;
    const strength = (Math.min(travel / radius, 1) - deadZone) / (1 - deadZone);
    return [dx / travel * strength, dy / travel * strength];
  }

  function createTouchInput() {
    const slots = [null, null];
    return {
      press(index, id, dx, dy, radius) {
        if (slots[index] || slots.some(slot => slot?.id === id)) return false;
        slots[index] = { id, movement: stickVector(dx, dy, radius) };
        return true;
      },
      move(index, id, dx, dy, radius) {
        if (slots[index]?.id !== id) return false;
        slots[index].movement = stickVector(dx, dy, radius);
        return true;
      },
      release(index, id) {
        if (slots[index]?.id !== id) return false;
        slots[index] = null;
        return true;
      },
      movement(index) {
        return slots[index]?.movement ?? neutral;
      },
      reset() {
        slots.fill(null);
      },
    };
  }

  function mountTouchControls(root, onAction) {
    const input = createTouchInput();
    const rails = Array.from(root.querySelectorAll(".touch-rail"));
    const sticks = rails.map(rail => rail.querySelector(".touch-stick"));
    const actions = rails.map(rail => rail.querySelector(".touch-action"));
    const radiusFor = stick => stick.clientWidth * .34;

    function repaint(index) {
      const [x, y] = input.movement(index);
      const stick = sticks[index];
      const range = radiusFor(stick);
      stick.style.setProperty("--stick-x", `${x * range}px`);
      stick.style.setProperty("--stick-y", `${y * range}px`);
    }

    sticks.forEach((stick, index) => {
      const offsetFor = event => {
        const rect = stick.getBoundingClientRect();
        return [event.clientX - rect.left - rect.width / 2,
          event.clientY - rect.top - rect.height / 2, radiusFor(stick)];
      };

      stick.addEventListener("pointerdown", event => {
        if (event.button !== 0 || !input.press(index, event.pointerId, ...offsetFor(event))) return;
        event.preventDefault();
        stick.setPointerCapture(event.pointerId);
        repaint(index);
      });
      stick.addEventListener("pointermove", event => {
        if (input.move(index, event.pointerId, ...offsetFor(event))) repaint(index);
      });
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
        stick.addEventListener(type, event => {
          if (input.release(index, event.pointerId)) repaint(index);
        });
      }
    });

    actions.forEach((button, index) => {
      button.addEventListener("pointerdown", event => {
        if (event.button !== 0) return;
        event.preventDefault();
        onAction(index);
      });
      button.addEventListener("click", event => {
        if (event.detail === 0 && !event.pointerType) onAction(index);
      });
    });

    return {
      movement: input.movement,
      reset() {
        input.reset();
        sticks.forEach((_, index) => repaint(index));
      },
      showAction(index, type) {
        const button = actions[index];
        const label = buttons[type] ?? "Akce";
        if (button.textContent !== label) {
          button.textContent = label;
          button.dataset.ready = String(!!type);
        }
      },
    };
  }

  globalThis.SardinkaTouch = { createTouchInput, mountTouchControls };
})();
