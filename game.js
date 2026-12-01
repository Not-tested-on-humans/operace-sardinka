(() => {
  const { size, levels, newHeist, targetFor, act, tick, wallAt, rayDistance, visionRange } = globalThis.Sardinka;
  const byId = id => document.getElementById(id);
  const introMusic = byId("intro-music");
  const canvas = byId("board");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const players = [
    { color: "#ff9288", key: "E", code: "KeyE", movement: ["KeyA", "KeyD", "KeyW", "KeyS"] },
    { color: "#67ead9", key: "Enter", code: "Enter", movement: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"] },
  ];
  const atlas = {
    red: [125, 49, 303, 438, 35],
    blue: [530, 99, 381, 387, 34],
    seal: [981, 76, 512, 409, 40],
    slide: [51, 630, 447, 332, 27],
    walk: [546, 635, 391, 326, 31],
    surprise: [981, 561, 519, 418, 40],
  };
  const guardLabels = {
    patrol: "hlídkuje",
    investigate: "jde za hlukem",
    search: "prohledává okolí",
    chase: "honí vás!",
  };
  const shortGuardLabels = { investigate: "slyší hluk", search: "hledá" };
  const guardPosts = [
    { name: "Přístav", marker: "P", color: "#ffe097", field: "#f4a75449" },
    { name: "Sklad", marker: "S", color: "#d9c7ff", field: "#a87be94e" },
    { name: "Záloha", marker: "Z", color: "#acedec", field: "#43a6ac55" },
  ];
  const visionAngles = Array.from({ length: 140 }, (_, i) => (i - 70) * Math.PI / 70);

  const pressed = new Set();
  const controlKeys = new Set(players.flatMap(player => [...player.movement, player.code]));
  const gamepads = globalThis.SardinkaGamepads();
  const padIndicators = players.map((_, index) => byId(`pad-${index}`));
  let getGamepads = navigator.getGamepads?.bind(navigator);
  let padControls = gamepads.read([]);
  const touchLandscape = matchMedia("(pointer: coarse) and (orientation: landscape)");
  const touchPortrait = matchMedia("(pointer: coarse) and (orientation: portrait)");
  const compactHud = matchMedia("(pointer: coarse) and (orientation: landscape) and (max-width: 700px)");
  const touchControls = globalThis.SardinkaTouch.mountTouchControls(byId("play"), useAction);
  const fullscreen = globalThis.SardinkaFullscreen?.(document, window);
  const fullscreenButtons = Array.from(document.querySelectorAll(".fullscreen-button"));
  const fullscreenHelp = byId("fullscreen-help");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const background = new Image();
  const sprites = new Image();
  const scenery = document.createElement("canvas");
  scenery.width = size.width;
  scenery.height = size.height;
  background.addEventListener("load", () => paintTerrain(state?.level ?? levels[0]));
  background.src = "art/pristav.png";
  sprites.src = "art/postavy.png";
  paintTerrain(levels[0]);

  let state;
  let campaignTime = 0;
  let campaignCaught = 0;
  let retryTime = 0;
  let retryCaught = 0;
  let screen = "intro";
  let paused = false;
  let previousFrame = performance.now();
  let hudKey = "";
  let guardModes = "";
  let effects = [];
  let audio;
  let soundOn = false;
  let resumeAfterHelp = false;

  function fill(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function polygon(color, points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function text(value, x, y, color, sizePx = 10) {
    if (touchLandscape.matches) sizePx = Math.ceil(sizePx * 1.66);
    ctx.font = `bold ${sizePx}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const width = Math.ceil(ctx.measureText(value).width) + 9;
    const inset = width / 2 + 2;
    x = Math.max(inset, Math.min(size.width - inset, x));
    fill("#222745", x - width / 2, y - sizePx, width, sizePx + 4);
    ctx.fillStyle = color;
    ctx.fillText(value, Math.round(x), Math.round(y));
  }

  function shadow(x, y, width, height) {
    ctx.beginPath();
    ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#25245438";
    ctx.fill();
  }

  function sprite(frameName, x, y, facing = 1, squash = 0) {
    if (!sprites.complete || !sprites.naturalWidth) return;
    const [sx, sy, sw, sh, height] = atlas[frameName];
    const width = Math.round(sw * height / sh);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(facing, 1);
    ctx.drawImage(sprites, sx, sy, sw, sh, -Math.round(width / 2), -height + squash, width, height - squash);
    ctx.restore();
  }

  function fish(x, y, scale = 1, golden = true) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(scale, scale);
    polygon(golden ? "#6d3e35" : "#384d79", [[-15,-2],[-8,-7],[6,-7],[12,-3],[20,-7],[19,6],[12,3],[6,7],[-8,7],[-15,2]]);
    polygon(golden ? "#ffad31" : "#6f9bc7", [[-13,-1],[-7,-6],[5,-6],[12,-2],[18,-5],[17,4],[12,2],[5,6],[-7,6],[-13,1]]);
    polygon(golden ? "#ffe977" : "#b5d7ee", [[-12,-1],[-6,-4],[7,-4],[10,-1],[4,2],[-8,3],[-13,1]]);
    fill("#572b36", -8, -2, 3, 3);
    fill("#fff1ac", 0, -4, 5, 2);
    ctx.restore();
  }

  function bucket(x, y, lean, liquid = "#4c4a70") {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(lean);
    polygon("#3d3957", [[-10,-11],[10,-11],[7,4],[-7,4]]);
    polygon("#818aba", [[-8,-10],[8,-10],[5,2],[-5,2]]);
    fill("#b4bfe5", -6, -7, 3, 8);
    fill("#bcc8ee", -10, -12, 20, 4);
    fill(liquid, -7, -11, 14, 2);
    ctx.restore();
  }

  function paintTerrain(level) {
    const { width, height } = size;
    const { tile, cols, top, bottom, loot } = level;
    const upperEdge = top * tile;
    const lowerEdge = bottom * tile;
    const pen = scenery.getContext("2d");
    pen.imageSmoothingEnabled = false;
    const block = (color, x, y, w, h) => {
      pen.fillStyle = color;
      pen.fillRect(x, y, w, h);
    };

    block("#b8b4ef", 0, 0, width, height);
    if (background.naturalWidth) {
      const w = background.naturalWidth;
      const h = background.naturalHeight;
      pen.drawImage(background, 0, 0, w, h * .368, 0, 0, width, upperEdge);
      pen.drawImage(background, 0, h * .37, w, h * .469, 0, upperEdge, width, lowerEdge - upperEdge);
      pen.drawImage(background, 0, h * .84, w, h * .16, 0, lowerEdge, width, height - lowerEdge);
    }

    const storeCol = Math.max(1, Math.min(cols - 11, Math.floor(loot.x / tile) - 5));
    const storeRow = Math.max(top, Math.min(bottom - 6, Math.floor(loot.y / tile) - 3));
    block("#dcaa6850", tile * storeCol, tile * storeRow, tile * 10, tile * 6);
    block("#6b6eb0", 0, upperEdge, tile, lowerEdge - upperEdge);
    block("#6b6eb0", width - tile, upperEdge, tile, lowerEdge - upperEdge);
    block("#e2defc", tile - 4, upperEdge, 4, lowerEdge - upperEdge);
    block("#e2defc", width - tile, upperEdge, 4, lowerEdge - upperEdge);
    block("#897fbe", tile, upperEdge, width - tile * 2, 2);

    for (let row = top; row < bottom; row += 1) {
      for (let col = 1; col < cols - 1; col += 1) {
        if (!wallAt(col, row, level)) continue;
        const x = col * tile;
        const y = row * tile;
        const bottomside = !wallAt(col, row + 1, level);
        const topside = !wallAt(col, row - 1, level) || row === top;
        const leftside = !wallAt(col - 1, row, level);
        const rightside = !wallAt(col + 1, row, level);
        const grain = (col * 5 + row * 3) % 4;

        block(bottomside ? "#794c4d" : "#b17c6c", x, y, tile, tile);
        block("#a56953", x + 1, y + 3, 18, 12);
        block("#c88962", x + 3, y + 4, 14, 3);
        block("#764a4a", x + 5, y + 8 + grain, 10, 2);
        block("#865450", x + 2, y + 14, 16, 3);
        block("#d6c6ef", x + 1, y + 1, 18, 3 + grain);
        block(topside ? "#f1e9ff" : "#dbd3fa", x + 3, y + 1, 13, 3);
        block("#d6cfec", x + 4, y + 5 + grain, 4, 2);
        if (leftside) block("#624350", x, y + 2, 2, 18);
        if (rightside) block("#664450", x + 18, y + 2, 2, 18);
        if (bottomside) {
          block("#573b4c", x, y + 17, 20, 3);
          block("#48446c3b", x, y + 20, 20, 3);
        }
      }
    }
  }

  function drawHome() {
    const { home: { x, y }, homeRadius } = state.level;
    ctx.beginPath();
    ctx.arc(x, y, homeRadius, 0, Math.PI * 2);
    ctx.fillStyle = "#91ded447";
    ctx.fill();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = "#357e8588";
    ctx.stroke();
    ctx.setLineDash([]);

    const roof = [[-22,7],[-22,-6],[-16,-17],[-7,-22],[9,-22],[18,-15],[22,-6],[22,7]];
    shadow(x, y + 8, 24, 6);
    polygon("#7775b0", roof.map(([dx, dy]) => [x + dx, y + dy]));
    polygon("#e4dfff", roof.map(([dx, dy]) => [x + dx * .9, y + dy + 1]));
    fill("#aba9e5", x - 18, y - 9, 35, 2);
    fill("#aca7e7", x - 15, y - 1, 30, 2);
    fill("#aba9e5", x - 1, y - 19, 2, 10);
    fill("#aba9e5", x - 10, y - 7, 2, 6);
    fill("#aba9e5", x + 12, y - 7, 2, 6);
    polygon("#575079", [[x-9,y+6],[x-9,y-3],[x-5,y-8],[x+5,y-8],[x+9,y-3],[x+9,y+6]]);
    fill("#ffd272", x - 5, y - 3, 10, 9);
    fill("#fff2a1", x - 4, y - 3, 6, 3);
  }

  function drawPuddle({ x, y, until }) {
    const drops = [[-8,-10,14,4], [-13,-6,26,10], [-8,4,21,5], [-2,9,10,3]];
    const alpha = Math.min(1, (until - state.elapsed) / 1.15);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.fillStyle = "#5b9dde5e";
    ctx.fill();
    for (const [dx, dy, w, h] of drops) fill("#3265aa", x + dx, y + dy, w, h);
    fill("#58b8e3", x - 10, y - 4, 19, 6);
    fill("#7cdeef", x - 7, y - 7, 10, 3);
    fill("#e4fdff", x - 4, y - 5, 6, 2);
    fill("#b5f9fb", x + 3, y + 3, 5, 2);
    ctx.restore();
  }

  function drawProps() {
    function rattle(point) {
      const rattling = effects.some(effect => effect.type === "noise" && effect.x === point.x && effect.y === point.y);
      return rattling && !reducedMotion.matches ? Math.sin(state.elapsed * 42) * .32 : 0;
    }

    const { decoys, loot } = state.level;
    for (const point of decoys) {
      const bounce = rattle(point);
      shadow(point.x, point.y + 3, 16, 4);
      bucket(point.x - 6, point.y - 1, bounce - .18);
      bucket(point.x + 7, point.y, -bounce + .16);
      fill("#f8ce78", point.x + 9, point.y - 7, 3, 4);
    }

    for (const pot of state.buckets) {
      const { x, y, jump, landing, splashAt } = pot;
      const loaded = x === loot.x && y === loot.y && state.carrier === null;
      const lift = jump > state.elapsed && !reducedMotion.matches
        ? Math.sin((jump - state.elapsed) / .65 * Math.PI) * 21
        : 0;
      shadow(x, y + 4, 14, 4);
      bucket(x, y, rattle(pot), loaded ? "#f9c778" : "#84cfe8");
      if (loaded || lift > 2) fish(x, y - 10 - lift, loaded ? .72 : .49, loaded);
      if (landing) {
        const part = Math.max(0, Math.min(1, 1 - (splashAt - state.elapsed) / .52));
        const arc = reducedMotion.matches ? 0 : Math.sin(part * Math.PI) * 28;
        fill("#a4eff6", x + (landing.x - x) * part - 2, y + (landing.y - y) * part - arc - 6, 4, 5);
        fill("#76b8dd", landing.x - 3, landing.y, 6, 2);
      }
    }
    drawHome();
  }

  function drawSealVision(seal, guardIndex) {
    const { x, y, angle, mode, alerted } = seal;
    const { level } = state;
    ctx.beginPath();
    visionAngles.forEach((offset, index) => {
      const bearing = angle + offset;
      const range = rayDistance(seal, bearing, visionRange(offset, alerted, level), level);
      const endX = x + Math.cos(bearing) * range;
      const endY = y + Math.sin(bearing) * range;
      if (index === 0) ctx.moveTo(endX, endY);
      else ctx.lineTo(endX, endY);
    });
    ctx.closePath();
    ctx.fillStyle = mode === "chase" ? "#d64b655c" : guardPosts[guardIndex].field;
    ctx.strokeStyle = mode === "chase" ? "#b0496cb5" : "#ad6c5685";
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
  }

  function drawPenguin(player, index) {
    shadow(player.x, player.y, 11, 3);
    const motion = !reducedMotion.matches && player.moving;
    const bump = motion ? Math.round((Math.sin(state.elapsed * 22) + 1) * 1.3) : 0;
    const sliding = player.slide > 0;
    const costume = index === 0 ? (sliding ? "slide" : "red") : (motion ? "walk" : "blue");
    ctx.save();
    if (sliding && index === 1 && !reducedMotion.matches) {
      ctx.translate(player.x, player.y);
      ctx.rotate(player.facing * .43);
      ctx.translate(-player.x, -player.y);
    }
    sprite(costume, player.x, player.y - bump, player.facing, motion && !bump ? 2 : 0);
    ctx.restore();

    if (state.carrier === index) fish(player.x + 11 * player.facing, player.y - 13 - bump, .53);
    const ready = targetFor(state, index);
    const spotting = player.exposure >= .08;
    const actionKey = touchLandscape.matches ? "AKCE" : padControls[index].connected ? "A/✕" : players[index].key;
    const marker = spotting ? "!" : ready ? actionKey : player.hidden ? `${index + 1} · KRYT` : String(index + 1);
    text(marker, player.x, player.y - 35 - bump, spotting ? "#ffac9e" : players[index].color, 9);
  }

  function drawTarget() {
    const { home, loot } = state.level;
    const { x, y } = state.carrier === null ? loot : home;
    const bob = reducedMotion.matches ? 0 : Math.round(Math.sin(state.elapsed * 4) * 2);
    const top = y - 44 + bob;
    text(state.carrier === null ? "ZLATÁ SARDINKA" : "IGLÚ", x, top, "#ffe9a7", 9);
    polygon("#ffd675", [[x - 4, top + 6], [x + 4, top + 6], [x, top + 11]]);
  }

  function drawEffects(dt) {
    effects = effects.filter(effect => effect.life > 0);
    for (const effect of effects) {
      effect.life -= dt;
      const progress = 1 - effect.life;
      if (effect.type === "caught" || effect.type === "splash") {
        for (let i = 0; i < 10; i += 1) {
          const spread = reducedMotion.matches ? 9 : 8 + 30 * Math.max(0, progress);
          const angle = i * Math.PI / 5;
          fill(effect.type === "caught" ? "#fbf5ff" : "#b8f5fb",
            effect.x + Math.cos(angle) * spread, effect.y + Math.sin(angle) * spread * .62 - 8, 3, 3);
        }
        continue;
      }

      if (effect.heard) {
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, reducedMotion.matches ? 24 : 9 + Math.max(0, progress) * 42, 0, Math.PI * 2);
        ctx.strokeStyle = "#a76b43aa";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      const words = { noise: "BŘINK!", loot: "MÁM JI!", handoff: "CHYTEJ!", slip: "ŽBLUŇK!" };
      const y = effect.y - 41 - (reducedMotion.matches ? 0 : progress * 19);
      text(words[effect.type], effect.x, y, "#fee2a1", 10);
    }
  }

  function draw(dt = 0) {
    ctx.drawImage(scenery, 0, 0);
    state.seals.forEach(drawSealVision);
    state.puddles.forEach(drawPuddle);
    drawProps();

    const actors = [
      ...state.seals.map((seal, index) => ({ y: seal.y, draw: () => {
        shadow(seal.x, seal.y, 21, 4);
        sprite(seal.mode === "patrol" ? "seal" : "surprise", seal.x, seal.y, Math.cos(seal.angle) >= 0 ? 1 : -1);
        const { marker, color } = guardPosts[index];
        const chase = seal.mode === "chase";
        const suffix = chase ? " !" : seal.mode === "patrol" ? "" : " ?";
        text(marker + suffix, seal.x, seal.y - 42, chase ? "#ff9f91" : color);
      } })),
      ...state.players.map((player, index) => ({ y: player.y, draw: () => drawPenguin(player, index) })),
    ];
    actors.sort((a, b) => a.y - b.y).forEach(actor => actor.draw());
    drawTarget();
    drawEffects(dt);
  }

  function playSound(type) {
    if (!soundOn || !audio) return;
    const sounds = {
      noise: [300, 240, 349], loot: [659, 523, 784, 523], handoff: [523, 784],
      splash: [440, 350], slip: [560, 440, 230], caught: [330, 247, 165], won: [523, 659, 784, 1047],
    };
    sounds[type].forEach((frequency, index) => {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const start = audio.currentTime + index * .082;
      oscillator.type = "triangle";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.07, start);
      gain.gain.exponentialRampToValueAtTime(.001, start + .13);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + .14);
    });
  }

  function missionDetails() {
    if (state.freeze > 0) {
      return ["Stráž vás načapala!", "Jste zpátky u iglú. Sardinka je zase v kýblu."];
    }
    if (state.phase === "escape") {
      return ["Poplach! Oba do iglú!", "Tuleni zrychlili a vidí dál. Odlákejte je od trasy, kudy půjde nosič."];
    }
    return ["Propašujte sardinku ze skladu", state.level.hint];
  }

  function updateHud() {
    const key = `${state.phase}:${state.freeze > 0}`;
    if (key !== hudKey) {
      hudKey = key;
      const details = missionDetails();
      byId("objective").textContent = details[0];
      byId("instruction").textContent = details[1];
    }
    const compact = compactHud.matches;
    const modes = `${compact}:${state.seals.map(seal => seal.mode).join(":")}`;
    if (guardModes !== modes) {
      guardModes = modes;
      state.seals.forEach((seal, index) => {
        const badge = byId("guard-status").children[index];
        const { name, marker } = guardPosts[index];
        const label = guardLabels[seal.mode];
        badge.dataset.mode = seal.mode;
        badge.title = `${name} · ${label}`;
        badge.textContent = compact ? `${marker} · ${shortGuardLabels[seal.mode] ?? label}` : badge.title;
      });
    }
    if (touchLandscape.matches) {
      players.forEach((_, index) => touchControls.showAction(index, targetFor(state, index)?.type));
    }
  }

  function motionFor(player, index) {
    const [left, right, up, down] = player.movement;
    const keyboard = [
      Number(pressed.has(right)) - Number(pressed.has(left)),
      Number(pressed.has(down)) - Number(pressed.has(up)),
    ];
    if (keyboard.some(Boolean)) return keyboard;
    const touch = touchControls.movement(index);
    return touch.some(Boolean) ? touch : padControls[index].movement;
  }

  function useAction(index) {
    if (screen === "play" && !paused && !touchPortrait.matches && act(state, index)) updateHud();
  }

  function sampleGamepads() {
    try {
      padControls = gamepads.read(getGamepads?.() ?? []);
    } catch (error) {
      if (error.name !== "SecurityError") throw error;
      getGamepads = null;
      padControls = gamepads.read([]);
    }

    padControls.forEach(({ connected }, index) => {
      if (padIndicators[index].hidden === connected) padIndicators[index].hidden = !connected;
    });
  }

  function handleGamepadButtons() {
    const action = padControls.some(pad => pad.action);
    const menu = padControls.some(pad => pad.pause);
    if (screen !== "play") {
      if (action || menu) continueFromCover();
      return;
    }
    if (paused) {
      if (padControls.some(pad => pad.restart)) restartLevel();
      else if (action || menu) setPause(false);
      return;
    }
    if (menu) {
      setPause(true);
      return;
    }
    padControls.forEach((pad, index) => {
      if (pad.action) useAction(index);
    });
  }

  function stopIntroMusic() {
    introMusic.pause();
    introMusic.currentTime = 0;
  }

  function showScreen(name) {
    screen = name;
    document.body.dataset.screen = name;
    for (const id of ["intro", "play", "finish"]) byId(id).hidden = id !== name;
  }

  function finish() {
    playSound("won");
    const next = levels[state.levelIndex + 1];
    const levelTime = retryTime + state.elapsed;
    const levelCaught = retryCaught + state.caught;
    campaignTime += levelTime;
    campaignCaught += levelCaught;
    const total = Math.floor(next ? levelTime : campaignTime);
    const clock = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
    const caught = next ? levelCaught : campaignCaught;
    byId("finish-note").textContent = next ? state.level.name : `${levels.length} z ${levels.length} levelů`;
    byId("finish-heading").textContent = next ? `Level ${state.levelIndex + 1}` : "Operace";
    byId("finish-accent").textContent = next ? "splněn!" : "splněna!";
    byId("summary").textContent = `${next ? "Čas" : "Celkový čas"} ${clock} · Dopadení ${caught}×`;
    if (next) {
      byId("next-level-name").textContent = `Další mapa · ${next.name}`;
      byId("next-level-hint").textContent = next.hint;
    }
    byId("next-mission").hidden = !next;
    byId("again").textContent = next ? "Další level" : "Zahrát znovu";
    pressed.clear();
    touchControls.reset();
    showScreen("finish");
    byId("again").focus({ preventScroll: true });
  }

  function loop(now) {
    const dt = Math.max(0, Math.min(.05, (now - previousFrame) / 1000));
    previousFrame = now;
    sampleGamepads();
    if (document.hasFocus() && !fullscreenHelp?.open) handleGamepadButtons();
    requestAnimationFrame(loop);
    if (screen !== "play" || paused) return;
    tick(state, dt, players.map(motionFor));
    for (const event of state.events.splice(0)) {
      effects.push({ ...event, life: event.type === "splash" ? .48 : .95 });
      playSound(event.type);
    }
    if (state.phase === "won") {
      finish();
      return;
    }
    updateHud();
    draw(dt);
  }

  function setPause(value) {
    if (screen !== "play" || paused === value) return;
    if (!value && touchPortrait.matches) return;
    paused = value;
    pressed.clear();
    touchControls.reset();
    byId("paused").hidden = !paused;
    if (paused) {
      byId("resume").focus({ preventScroll: true });
    } else {
      byId("play").focus({ preventScroll: true });
    }
  }

  function begin(levelIndex) {
    if (touchPortrait.matches) return;
    pressed.clear();
    touchControls.reset();
    paused = false;
    effects = [];
    state = newHeist(Math.random, levelIndex);
    hudKey = "";
    guardModes = "";
    byId("level-number").textContent = `Level ${levelIndex + 1}/${levels.length}`;
    byId("level-name").textContent = state.level.name;
    byId("guard-status").replaceChildren(...state.seals.map(() => document.createElement("span")));
    byId("paused").hidden = true;
    paintTerrain(state.level);
    showScreen("play");
    byId("play").focus({ preventScroll: true });
    updateHud();
    draw();
  }

  function continueFromCover() {
    if (touchPortrait.matches) return;
    retryTime = 0;
    retryCaught = 0;
    if (screen === "finish" && state.levelIndex + 1 < levels.length) {
      begin(state.levelIndex + 1);
      return;
    }
    campaignTime = 0;
    campaignCaught = 0;
    begin(0);
  }

  function restartLevel() {
    if (touchPortrait.matches) return;
    retryTime += state.elapsed;
    retryCaught += state.caught;
    begin(state.levelIndex);
  }

  function continueFromButton() {
    if (touchLandscape.matches) void fullscreen?.enter();
    continueFromCover();
  }

  function updateFullscreenButtons() {
    if (!fullscreen) return;
    const active = fullscreen.active();
    const label = active ? "Opustit celou obrazovku" : "Celá obrazovka";
    fullscreenButtons.forEach(button => {
      button.hidden = fullscreen.standalone();
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(active));
      button.title = label;
    });
  }

  async function toggleFullscreen() {
    if (!fullscreen || !fullscreenHelp) return;
    if (fullscreen.active()) {
      await fullscreen.exit();
    } else if (!await fullscreen.enter() && !fullscreenHelp.open) {
      resumeAfterHelp = screen === "play" && !paused;
      if (resumeAfterHelp) setPause(true);
      fullscreenHelp.showModal();
    }
    updateFullscreenButtons();
  }

  window.addEventListener("keydown", event => {
    if (screen !== "play" || fullscreenHelp?.open) return;
    if (event.code === "Escape" && !event.repeat) {
      event.preventDefault();
      setPause(!paused);
      return;
    }
    if (paused || !controlKeys.has(event.code) || event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    pressed.add(event.code);
    if (event.repeat) return;
    const index = players.findIndex(player => player.code === event.code);
    if (index < 0) return;
    useAction(index);
  });
  window.addEventListener("keyup", event => pressed.delete(event.code));
  window.addEventListener("blur", () => setPause(true));
  touchPortrait.addEventListener("change", ({ matches }) => {
    if (matches) setPause(true);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) setPause(true);
  });

  for (const id of ["start", "again"]) byId(id).addEventListener("click", continueFromButton);
  byId("restart").addEventListener("click", restartLevel);
  fullscreenButtons.forEach(button => button.addEventListener("click", toggleFullscreen));
  for (const event of ["fullscreenchange", "webkitfullscreenchange"]) {
    document.addEventListener(event, updateFullscreenButtons);
  }
  fullscreenHelp?.addEventListener("close", () => {
    if (resumeAfterHelp) setPause(false);
    resumeAfterHelp = false;
  });
  byId("pause").addEventListener("click", () => setPause(true));
  byId("resume").addEventListener("click", () => setPause(false));
  byId("sound").addEventListener("click", () => {
    soundOn = !soundOn;
    if (soundOn) {
      if (screen === "intro") introMusic.play().catch(() => {});
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        audio ||= new AudioContext();
        audio.resume().catch(() => {});
      }
    } else {
      stopIntroMusic();
    }
    byId("sound").setAttribute("aria-pressed", String(soundOn));
    byId("sound").textContent = soundOn ? "Zvuk zapnutý" : "Zvuk vypnutý";
    if (screen === "play" && !paused) byId("play").focus({ preventScroll: true });
  });

  updateFullscreenButtons();
  requestAnimationFrame(loop);
})();
