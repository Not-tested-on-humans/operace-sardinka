(() => {
  const deadZone = .22;
  const neutral = { connected: false, movement: [0, 0], action: false, pause: false, restart: false };
  const button = (pad, index) => !!pad.buttons[index]?.pressed;

  // Button and axis indices follow the W3C standard gamepad mapping.
  function movementFor(pad) {
    const horizontal = Number(button(pad, 15)) - Number(button(pad, 14));
    const vertical = Number(button(pad, 13)) - Number(button(pad, 12));
    if (horizontal || vertical) return [horizontal, vertical];

    const [x = 0, y = 0] = pad.axes;
    const length = Math.hypot(x, y);
    if (length <= deadZone) return [0, 0];
    const scale = (Math.min(length, 1) - deadZone) / (1 - deadZone) / length;
    return [x * scale, y * scale];
  }

  globalThis.SardinkaGamepads = function createControllerInput() {
    const seats = [null, null];

    return {
      read(gamepads) {
        const active = new Map(Array.from(gamepads)
          .filter(pad => pad?.connected && pad.mapping === "standard")
          .map(pad => [pad.index, pad]));

        seats.forEach((seat, index) => {
          if (seat && active.get(seat.index)?.id !== seat.id) seats[index] = null;
        });
        for (const pad of active.values()) {
          if (seats.some(seat => seat?.index === pad.index)) continue;
          const free = seats.indexOf(null);
          if (free < 0) break;
          seats[free] = { index: pad.index, id: pad.id, buttons: [] };
        }

        return seats.map(seat => {
          if (!seat) return neutral;
          const pad = active.get(seat.index);
          const held = [0, 9, 3].map(index => button(pad, index));
          const [action, pause, restart] = held.map((down, index) => down && !seat.buttons[index]);
          seat.buttons = held;
          return { connected: true, movement: movementFor(pad), action, pause, restart };
        });
      },
    };
  };
})();
