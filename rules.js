(() => {
  const tile = 20;
  const cols = 45;
  const rows = 25;
  const size = { width: cols * tile, height: rows * tile };
  const top = 6;
  const bottom = 23;
  const cell = (col, row) => row * cols + col;
  const center = (col, row) => ({ x: (col + .5) * tile, y: (row + .5) * tile });
  const colOf = x => Math.floor(x / tile);
  const rowOf = y => Math.floor(y / tile);
  const cellOf = ({ x, y }) => cell(colOf(x), rowOf(y));
  const pointOf = index => center(index % cols, Math.floor(index / cols));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const cap = (value, min, max) => Math.max(min, Math.min(max, value));

  const at = pairs => pairs.map(([col, row]) => center(col, row));
  const levels = [
    {
      name: "Přístaviště",
      hint: "Rámus odláká nejbližšího volného strážce. Za rohy se schováte před oběma.",
      home: [3, 20], spawn: [[4, 21], [5, 21]], loot: [41, 8],
      walls: [
        [8, 6, 2, 6], [8, 15, 2, 5], [16, 9, 2, 6], [16, 18, 2, 5],
        [24, 6, 2, 7], [24, 16, 2, 5], [32, 9, 2, 6], [32, 18, 2, 5],
        [3, 12, 4, 2], [10, 10, 4, 2], [12, 16, 4, 2], [18, 12, 4, 2],
        [20, 19, 4, 2], [26, 8, 4, 2], [28, 17, 4, 2], [36, 12, 6, 2],
        [36, 18, 5, 2], [39, 6, 2, 3],
      ],
      decoys: [[6, 14], [14, 7], [27, 21], [37, 15]],
      fish: [[11, 14], [22, 18], [35, 10]],
      patrols: [
        [[13, 14], [21, 15], [28, 13], [27, 21], [21, 17], [14, 20], [11, 18], [7, 14]],
        [[41, 10], [35, 10], [34, 7], [37, 7], [43, 9], [42, 16], [36, 15], [34, 16], [40, 20]],
      ],
      vigilance: 1, splashInterval: 1,
    },
    {
      name: "Ledové molo",
      hint: "U průchodů mezi bednami počkejte, až se hlídka otočí.",
      home: [3, 8], spawn: [[4, 8], [5, 8]], loot: [42, 20],
      walls: [
        [9, 6, 2, 7], [9, 16, 2, 7], [18, 10, 2, 6], [18, 19, 2, 4],
        [27, 6, 2, 7], [27, 17, 2, 6], [35, 10, 2, 11],
        [3, 13, 4, 2], [12, 8, 4, 2], [13, 17, 3, 2], [21, 8, 4, 2],
        [21, 18, 4, 2], [30, 8, 4, 2], [31, 19, 3, 2], [39, 12, 4, 2], [40, 21, 3, 2],
      ],
      decoys: [[7, 15], [20, 15], [32, 14], [39, 17]],
      fish: [[13, 14], [23, 13], [32, 12], [38, 20]],
      patrols: [
        [[16, 14], [12, 15], [12, 20], [17, 20], [20, 17], [25, 16], [24, 11], [17, 7]],
        [[39, 16], [42, 18], [43, 20], [37, 20], [33, 17], [31, 11], [34, 7], [42, 9]],
      ],
      vigilance: 1.03, splashInterval: .96,
    },
    {
      name: "Zamrzlý dok",
      hint: "Ryby tu cákají častěji. Kaluže obejděte, ať proklouzne i nosič sardinky.",
      home: [3, 20], spawn: [[4, 21], [5, 21]], loot: [41, 8],
      walls: [
        [8, 6, 2, 9], [8, 18, 2, 5], [17, 10, 2, 13], [26, 6, 2, 10],
        [26, 19, 2, 4], [35, 6, 2, 5], [35, 14, 2, 9],
        [3, 11, 3, 2], [11, 8, 4, 2], [12, 13, 3, 2], [11, 19, 4, 2],
        [20, 13, 3, 2], [22, 6, 2, 3], [21, 19, 3, 2], [29, 8, 3, 2],
        [30, 14, 3, 2], [30, 20, 3, 2], [39, 11, 3, 2], [40, 17, 3, 2],
      ],
      decoys: [[6, 17], [15, 7], [25, 18], [33, 12], [39, 14]],
      fish: [[11, 16], [16, 11], [21, 10], [24, 16], [29, 17], [38, 10]],
      patrols: [
        [[13, 17], [10, 16], [11, 12], [15, 11], [16, 7], [20, 9], [24, 10], [24, 16], [20, 20]],
        [[38, 8], [43, 8], [43, 15], [39, 16], [42, 21], [37, 18], [38, 12], [33, 12], [32, 7]],
      ],
      vigilance: 1.06, splashInterval: .88,
    },
    {
      name: "Celní sklad",
      hint: "Přibyla třetí hlídka. Jeden může dělat rámus, zatímco druhý projde jinudy.",
      home: [41, 20], spawn: [[40, 21], [39, 21]], loot: [3, 8],
      walls: [
        [34, 6, 2, 8], [34, 17, 2, 6], [25, 9, 2, 14], [16, 6, 2, 10],
        [16, 19, 2, 4], [8, 10, 2, 6], [8, 19, 2, 4],
        [3, 11, 3, 2], [4, 17, 3, 2], [11, 9, 3, 2], [11, 19, 3, 2],
        [20, 9, 3, 2], [20, 14, 3, 2], [21, 19, 3, 2], [29, 8, 3, 2],
        [29, 16, 3, 2], [37, 10, 4, 2], [38, 16, 4, 2],
      ],
      decoys: [[38, 15], [32, 13], [23, 11], [15, 18], [6, 9]],
      fish: [[37, 19], [33, 16], [28, 11], [24, 13], [18, 17], [11, 15], [6, 14]],
      patrols: [
        [[38, 13], [42, 14], [42, 8], [37, 8], [36, 14], [32, 15], [32, 19], [29, 21]],
        [[30, 10], [28, 7], [24, 7], [23, 11], [19, 12], [19, 17], [24, 18]],
        [[6, 10], [11, 8], [14, 6], [15, 13], [12, 16], [10, 17], [7, 19], [4, 21], [2, 14], [2, 8]],
      ],
      vigilance: 1.09, splashInterval: .83,
    },
    {
      name: "Noční přístav",
      hint: "Stráže vás zahlédnou dřív. Cestu zpět si připravte ještě před spuštěním poplachu.",
      home: [3, 20], spawn: [[4, 21], [5, 21]], loot: [41, 20],
      walls: [
        [8, 13, 2, 10], [17, 6, 2, 11], [17, 20, 2, 3], [26, 10, 2, 13],
        [35, 6, 2, 9], [35, 18, 2, 5], [3, 12, 3, 2], [5, 16, 2, 2],
        [11, 8, 4, 2], [13, 13, 4, 2], [12, 20, 3, 2], [20, 8, 3, 2],
        [21, 13, 3, 2], [22, 19, 3, 2], [29, 8, 3, 2], [29, 13, 3, 2],
        [30, 19, 3, 2], [38, 10, 3, 2], [40, 15, 3, 2], [38, 19, 2, 3],
      ],
      decoys: [[7, 11], [12, 16], [19, 18], [24, 11], [33, 15], [40, 18]],
      fish: [[7, 14], [10, 11], [15, 18], [20, 12], [23, 8], [28, 11], [32, 17], [37, 16]],
      patrols: [
        [[12, 11], [6, 10], [2, 8], [2, 16], [6, 18], [7, 13], [11, 12], [11, 19], [16, 19], [16, 15]],
        [[20, 17], [24, 16], [25, 10], [24, 7], [28, 7], [28, 12], [33, 11], [33, 7], [29, 7], [25, 8]],
        [[37, 15], [42, 14], [43, 8], [37, 7], [37, 13], [38, 17], [42, 19], [43, 22], [37, 22], [37, 17], [33, 17]],
      ],
      vigilance: 1.12, splashInterval: .78,
    },
  ].map(({ walls, home, loot, spawn, decoys, fish, patrols, ...settings }) => {
    const grid = new Uint8Array(cols * rows);
    for (const [col, row, width, height] of walls) {
      for (let y = row; y < row + height; y += 1) {
        for (let x = col; x < col + width; x += 1) grid[cell(x, y)] = 1;
      }
    }
    return {
      ...settings, grid, tile, cols, rows, top, bottom,
      home: center(...home), homeRadius: 53, loot: center(...loot),
      spawn: at(spawn), decoys: at(decoys), fishBuckets: at([...fish, loot]), patrols: patrols.map(at),
    };
  });
  const maze = levels[0];
  const playerRadius = 7;
  const sealRadius = 9;
  const vision = { far: 169, halfAngle: 1.06, side: 94, sideAngle: 1.76, near: 49 };
  const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  function wallAt(col, row, level = maze) {
    return col < 1 || col >= cols - 1 || row < top || row >= bottom || level.grid[cell(col, row)] === 1;
  }

  function canOccupy({ x, y }, radius, level = maze) {
    for (let row = rowOf(y - radius); row <= rowOf(y + radius); row += 1) {
      for (let col = colOf(x - radius); col <= colOf(x + radius); col += 1) {
        if (!wallAt(col, row, level)) continue;
        const nearestX = cap(x, col * tile, (col + 1) * tile);
        const nearestY = cap(y, row * tile, (row + 1) * tile);
        if ((x - nearestX) ** 2 + (y - nearestY) ** 2 < radius ** 2) return false;
      }
    }
    return true;
  }

  function moveBody(body, dx, dy, radius, level) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3));
    const stepX = dx / steps;
    const stepY = dy / steps;
    for (let step = 0; step < steps; step += 1) {
      if (canOccupy({ x: body.x + stepX, y: body.y }, radius, level)) body.x += stepX;
      if (canOccupy({ x: body.x, y: body.y + stepY }, radius, level)) body.y += stepY;
    }
  }

  function walkPlayer(body, dx, dy, level) {
    const { x, y } = body;
    moveBody(body, dx, dy, playerRadius, level);
    if (dx && dy) return;

    const stride = Math.abs(dx || dy);
    if (distance(body, { x, y }) >= stride - .01) return;
    const orthogonal = dx ? "y" : "x";
    const forward = dx ? "x" : "y";
    const probe = Math.sign(dx || dy) * Math.max(stride, 2);

    // Help when the feet are only a few pixels short of clearing the shoulder.
    for (let gap = 1; gap <= 6; gap += 1) {
      for (const sign of [-1, 1]) {
        const beside = { x: body.x, y: body.y };
        beside[orthogonal] += gap * sign;
        const ahead = { ...beside, [forward]: beside[forward] + probe };
        if (!canOccupy(beside, playerRadius, level) || !canOccupy(ahead, playerRadius, level)) continue;

        const correction = Math.min(gap, stride * .85) * sign;
        moveBody(body, dx ? 0 : correction, dy ? 0 : correction, playerRadius, level);
        return;
      }
    }
  }

  function rayDistance(origin, angle, maxDistance, level = maze) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    let col = colOf(origin.x);
    let row = rowOf(origin.y);
    const colBoundary = (col + (sx > 0 ? 1 : 0)) * tile;
    const rowBoundary = (row + (sy > 0 ? 1 : 0)) * tile;
    let nextX = sx ? (colBoundary - origin.x) / dx : Infinity;
    let nextY = sy ? (rowBoundary - origin.y) / dy : Infinity;
    const strideX = sx ? tile / Math.abs(dx) : Infinity;
    const strideY = sy ? tile / Math.abs(dy) : Infinity;

    while (Math.min(nextX, nextY) < maxDistance) {
      if (Math.abs(nextX - nextY) < 1e-8) {
        if (wallAt(col + sx, row, level) || wallAt(col, row + sy, level) || wallAt(col + sx, row + sy, level)) return nextX;
        col += sx;
        row += sy;
        nextX += strideX;
        nextY += strideY;
      } else if (nextX < nextY) {
        col += sx;
        if (wallAt(col, row, level)) return nextX;
        nextX += strideX;
      } else {
        row += sy;
        if (wallAt(col, row, level)) return nextY;
        nextY += strideY;
      }
    }
    return maxDistance;
  }

  function clearLine(from, to, level = maze) {
    const range = distance(from, to);
    return rayDistance(from, Math.atan2(to.y - from.y, to.x - from.x), range, level) >= range;
  }

  function findPath(from, to, level = maze) {
    const start = cellOf(from);
    const goal = cellOf(to);
    if (start === goal) return [];
    if (wallAt(colOf(to.x), rowOf(to.y), level)) return [];
    const parent = new Int16Array(level.grid.length).fill(-1);
    const queue = new Int16Array(level.grid.length);
    parent[start] = start;
    queue[0] = start;
    let tail = 1;
    for (let head = 0; head < tail && parent[goal] === -1; head += 1) {
      const current = queue[head];
      const col = current % cols;
      const row = Math.floor(current / cols);
      for (const [dx, dy] of directions) {
        const next = cell(col + dx, row + dy);
        if (wallAt(col + dx, row + dy, level) || parent[next] !== -1) continue;
        parent[next] = current;
        queue[tail++] = next;
      }
    }
    if (parent[goal] === -1) return [];
    const path = [];
    for (let index = goal; index !== start; index = parent[index]) path.push(pointOf(index));
    return path.reverse();
  }

  function visionRange(offset, alerted = false, level = maze) {
    const boost = (alerted ? 1.16 : 1) * level.vigilance;
    if (Math.abs(offset) <= vision.halfAngle) return vision.far * boost;
    if (Math.abs(offset) <= vision.sideAngle) return vision.side * boost;
    return vision.near * boost;
  }

  function sees(seal, player, level = maze) {
    const heading = Math.atan2(player.y - seal.y, player.x - seal.x) - seal.angle;
    const offset = Math.atan2(Math.sin(heading), Math.cos(heading));
    return distance(seal, player) <= visionRange(offset, seal.alerted, level) && clearLine(seal, player, level);
  }

  function atHome(player, level) {
    return distance(player, level.home) <= level.homeRadius;
  }

  function behindCover(seals, player, level) {
    const nearby = seals.filter(seal => distance(seal, player) < visionRange(0, seal.alerted, level));
    return nearby.length > 0 && nearby.every(seal => !clearLine(seal, player, level));
  }

  function newSeal(patrol) {
    const [start, next] = patrol;
    return {
      ...start, angle: Math.atan2(next.y - start.y, next.x - start.x),
      patrol, patrolIndex: 1, mode: "patrol", alerted: false, exposure: [0, 0],
      target: null, routeCell: -1, route: [], sighting: null,
      searchPoints: [], searchTime: 0, searchAngle: 0, searchDuration: 0,
    };
  }

  function newHeist(random = Math.random, levelIndex = 0) {
    const level = levels[levelIndex];
    return {
      level, levelIndex,
      players: level.spawn.map(position => ({
        ...position, facing: 1, moving: false, exposure: 0,
        slide: 0, slipX: 0, slipY: 0, grip: 0, hidden: false,
      })),
      seals: level.patrols.map(newSeal),
      phase: "steal",
      carrier: null,
      elapsed: 0,
      caught: 0,
      freeze: 0,
      random,
      events: [],
      decoys: level.decoys.map(point => ({ ...point, cooldown: 0 })),
      buckets: level.fishBuckets.map((position, index) => ({
        ...position, cooldown: 0, next: 1.5 + index * 1.7 + random() * 2.5,
        jump: 0, landing: null, splashAt: 0,
      })),
      puddles: [],
    };
  }

  function setTarget(seal, mode, point, level) {
    if (seal.mode !== mode) seal.routeCell = -1;
    seal.mode = mode;
    const goal = canOccupy(point, sealRadius, level) ? point : pointOf(cellOf(point));
    seal.target = { x: goal.x, y: goal.y };
  }

  function hearingDistance(seal, point, range, level) {
    if (distance(seal, point) > range) return Infinity;
    const path = findPath(seal, point, level);
    if (cellOf(seal) !== cellOf(point) && !path.length) return Infinity;
    return path.length
      ? distance(seal, path[0]) + (path.length - 1) * tile + distance(path.at(-1), point)
      : distance(seal, point);
  }

  function hear(state, point, range, alarm = false) {
    const { level } = state;
    let responder = null;
    let closest = range;
    for (const seal of state.seals) {
      if (alarm && (seal.mode === "investigate" || seal.mode === "chase")) continue;
      if (seal.mode === "chase" && state.players.some(player => !atHome(player, level) && sees(seal, player, level))) continue;
      const trail = hearingDistance(seal, point, closest, level);
      if (trail < closest) {
        responder = seal;
        closest = trail;
      }
    }

    if (!responder) return false;
    setTarget(responder, "investigate", point, level);
    return true;
  }

  function targetFor(state, index) {
    if (state.freeze > 0 || state.phase === "won") return null;
    const { level } = state;
    const player = state.players[index];
    const steady = player.slide <= 0;
    const reachable = point => distance(player, point) < 26 && clearLine(player, point, level);
    const canRattle = bucket => !bucket.cooldown && reachable(bucket);
    if (steady && state.carrier === null && reachable(level.loot)) return { type: "loot", point: level.loot };
    const decoy = state.decoys.find(canRattle);
    if (decoy) return { type: "noise", point: decoy };
    const other = state.players[1 - index];
    if (steady && state.carrier === index && reachable(other)) return { type: "handoff", point: other };
    const fishBucket = state.buckets.find(canRattle);
    return fishBucket ? { type: "noise", point: fishBucket } : null;
  }

  function act(state, index) {
    const target = targetFor(state, index);
    if (!target) return null;
    const { type, point } = target;
    let heard = false;
    switch (type) {
      case "loot":
        state.carrier = index;
        state.phase = "escape";
        state.seals.forEach(seal => { seal.alerted = true; });
        heard = hear(state, point, 280, true);
        break;
      case "noise":
        point.cooldown = 2.8;
        heard = hear(state, point, 375);
        break;
      case "handoff":
        state.carrier = 1 - index;
        break;
    }
    const event = { type, index, x: point.x, y: point.y, heard };
    state.events.push(event);
    return event;
  }

  function spillTarget(state, bucket) {
    const col = colOf(bucket.x);
    const row = rowOf(bucket.y);
    const candidates = directions
      .map(([dx, dy]) => center(col + dx, row + dy))
      .filter(point => canOccupy(point, 9, state.level) && !atHome(point, state.level));
    return candidates[Math.floor(state.random() * candidates.length)] ?? null;
  }

  function updateWater(state) {
    state.puddles = state.puddles.filter(puddle => puddle.until > state.elapsed);
    for (const bucket of state.buckets) {
      if (bucket.landing && bucket.splashAt <= state.elapsed) {
        const { x, y } = bucket.landing;
        state.puddles.push({ x, y, until: state.elapsed + 8.2 });
        state.events.push({ type: "splash", x, y });
        bucket.landing = null;
      }
      if (bucket.next > state.elapsed) continue;
      bucket.jump = state.elapsed + .65;
      bucket.next = state.elapsed + (3.9 + state.random() * 3.8) * state.level.splashInterval;
      if (state.random() < .72) {
        bucket.landing = spillTarget(state, bucket);
        bucket.splashAt = state.elapsed + .52;
      }
    }
  }

  function movePlayer(state, player, index, control, dt) {
    const [dx, dy] = control;
    const drive = Math.hypot(dx, dy);
    const maxSpeed = state.carrier === index ? 81 : 107;
    player.grip = Math.max(0, player.grip - dt);
    if (drive && !player.grip && state.puddles.some(puddle => distance(player, puddle) < 15)) {
      player.slide = .68;
      player.grip = 2.95;
      player.slipX = dx / drive;
      player.slipY = dy / drive;
      const heard = hear(state, player, 320);
      state.events.push({ type: "slip", x: player.x, y: player.y, index, heard });
    }
    player.moving = drive > 0 || player.slide > 0;
    if (player.slide > 0) {
      if (player.slipX) player.facing = Math.sign(player.slipX);
      const slideSpeed = 108 + 64 * player.slide;
      const { x, y } = player;
      moveBody(player, player.slipX * slideSpeed * dt, player.slipY * slideSpeed * dt, playerRadius, state.level);
      player.slide = Math.hypot(player.x - x, player.y - y) < .02 ? 0 : Math.max(0, player.slide - dt);
    } else if (drive) {
      if (dx) player.facing = Math.sign(dx);
      const stride = maxSpeed * dt / Math.max(1, drive);
      walkPlayer(player, dx * stride, dy * stride, state.level);
    }
  }

  function travel(seal, target, speed, dt, level) {
    if (distance(seal, target) < 2) return true;
    const goal = cellOf(target);
    if (seal.routeCell !== goal) {
      seal.route = findPath(seal, target, level);
      seal.routeCell = goal;
      if (seal.route.length) {
        const origin = pointOf(cellOf(seal));
        const first = seal.route[0];
        const offset = first.x === origin.x ? Math.abs(seal.x - origin.x) : Math.abs(seal.y - origin.y);
        if (offset > 2) seal.route.unshift(origin);
      }
    }

    const next = seal.route[0] ?? target;
    const step = distance(seal, next);
    if (step < 1) {
      seal.route.shift();
      return false;
    }
    const amount = Math.min(step, speed * dt);
    const dx = next.x - seal.x;
    const dy = next.y - seal.y;
    seal.angle = Math.atan2(dy, dx);
    moveBody(seal, dx / step * amount, dy / step * amount, sealRadius, level);
    if (distance(seal, next) < 1) seal.route.shift();
    return distance(seal, target) < 2;
  }

  function searchAround(origin, heading, maxSteps, level) {
    const start = cellOf(origin);
    const visited = new Set([start]);
    const queue = [{ cell: start, steps: 0, branch: -1 }];
    const candidates = [];
    for (let head = 0; head < queue.length; head += 1) {
      const current = queue[head];
      if (current.steps >= maxSteps) continue;
      const col = current.cell % cols;
      const row = Math.floor(current.cell / cols);
      for (const [dx, dy] of directions) {
        if (wallAt(col + dx, row + dy, level)) continue;
        const next = cell(col + dx, row + dy);
        if (visited.has(next)) continue;
        const point = pointOf(next);
        if (atHome(point, level)) continue;
        visited.add(next);
        const steps = current.steps + 1;
        const branch = current.steps ? current.branch : next;
        queue.push({ cell: next, steps, branch });
        if (steps < 2) continue;

        const bearing = Math.atan2(point.y - origin.y, point.x - origin.x);
        const alignment = Math.cos(bearing - heading);
        const score = alignment * 3 - steps * .18 + (clearLine(origin, point, level) ? 0 : 4);
        candidates.push({ point, branch, score });
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    const first = candidates[0];
    if (!first) return [];
    const other = candidates.find(candidate => candidate.branch !== first.branch &&
      distance(candidate.point, first.point) >= tile * 2);
    return other ? [first.point, other.point] : [first.point];
  }

  function rememberSighting(seal, player, index, level) {
    const previous = seal.mode === "chase" && seal.sighting?.index === index ? seal.sighting : null;
    let heading = previous?.heading ?? Math.atan2(player.y - seal.y, player.x - seal.x);
    if (previous && distance(player, previous) > .3) {
      heading = Math.atan2(player.y - previous.y, player.x - previous.x);
    }
    seal.sighting = { index, x: player.x, y: player.y, heading };
    setTarget(seal, "chase", player, level);
  }

  function startSearch(seal, level) {
    const lostPlayer = seal.mode === "chase";
    seal.searchPoints = lostPlayer
      ? searchAround(seal.sighting ?? seal.target, seal.sighting?.heading ?? seal.angle, seal.alerted ? 6 : 5, level)
      : [];
    seal.mode = "search";
    seal.searchAngle = seal.angle;
    seal.searchDuration = lostPlayer ? (seal.alerted ? 5.2 : 4.6) : (seal.alerted ? 3.25 : 2.8);
    seal.searchTime = seal.searchDuration;
    seal.routeCell = -1;
  }

  function continueSearch(seal, dt, level) {
    seal.searchTime -= dt;
    if (seal.searchTime <= 0) {
      seal.mode = "patrol";
      seal.routeCell = -1;
      return;
    }
    const next = seal.searchPoints[0];
    if (next) {
      if (travel(seal, next, seal.alerted ? 97 : 84, dt, level)) {
        seal.searchPoints.shift();
        seal.searchDuration = seal.searchTime;
        seal.searchAngle = seal.angle;
      }
      return;
    }
    seal.angle = seal.searchAngle + (seal.searchDuration - seal.searchTime) *
      (Math.PI * 2 / Math.max(seal.searchDuration, .65));
  }

  function updateSeal(state, seal, dt) {
    const { level } = state;
    let noticed = -1;
    let nearest = Infinity;
    const reaction = (seal.alerted ? .13 : .19) / level.vigilance;
    for (const [index, player] of state.players.entries()) {
      const visible = !atHome(player, level) && sees(seal, player, level);
      seal.exposure[index] = cap(seal.exposure[index] + (visible ? dt : -dt * 2.4), 0, 1);
      if (visible && (seal.mode === "chase" || seal.exposure[index] >= reaction)) {
        const range = distance(seal, player);
        if (range < nearest) {
          noticed = index;
          nearest = range;
        }
      }
    }

    if (noticed >= 0) rememberSighting(seal, state.players[noticed], noticed, level);

    switch (seal.mode) {
      case "patrol":
        if (travel(seal, seal.patrol[seal.patrolIndex], (seal.alerted ? 77 : 63) * level.vigilance, dt, level)) {
          seal.patrolIndex = (seal.patrolIndex + 1) % seal.patrol.length;
        }
        break;
      case "investigate":
        if (travel(seal, seal.target, seal.alerted ? 111 : 99, dt, level)) startSearch(seal, level);
        break;
      case "chase":
        if (travel(seal, seal.target, seal.alerted ? 134 : 124, dt, level) && noticed < 0) startSearch(seal, level);
        break;
      case "search":
        continueSearch(seal, dt, level);
        break;
    }

    return state.players.some(player =>
      !atHome(player, level) && distance(seal, player) < 17 && clearLine(seal, player, level));
  }

  function resetAfterCatch(state, { x, y }) {
    const next = newHeist(state.random, state.levelIndex);
    Object.assign(state, {
      players: next.players, seals: next.seals, phase: next.phase, carrier: null,
      decoys: next.decoys, buckets: next.buckets, puddles: [],
      caught: state.caught + 1, freeze: 1.25,
    });
    for (const bucket of state.buckets) bucket.next += state.elapsed;
    state.events.push({ type: "caught", x, y });
  }

  function tick(state, dt, controls) {
    if (state.phase === "won") return;
    state.elapsed += dt;
    if (state.freeze > 0) {
      state.freeze = Math.max(0, state.freeze - dt);
      return;
    }
    for (const bucket of [...state.decoys, ...state.buckets]) {
      bucket.cooldown = Math.max(0, bucket.cooldown - dt);
    }
    updateWater(state);
    state.players.forEach((player, index) => movePlayer(state, player, index, controls[index] ?? [0, 0], dt));
    for (const seal of state.seals) {
      if (updateSeal(state, seal, dt)) {
        resetAfterCatch(state, seal);
        return;
      }
    }
    state.players.forEach((player, index) => {
      player.exposure = Math.max(...state.seals.map(seal => seal.exposure[index]));
      player.hidden = behindCover(state.seals, player, state.level);
    });
    if (state.carrier !== null && state.players.every(player => atHome(player, state.level))) state.phase = "won";
  }

  globalThis.Sardinka = {
    size, maze, levels, newHeist, targetFor, act, tick, wallAt, canOccupy,
    findPath, clearLine, sees, rayDistance, visionRange,
  };
})();
