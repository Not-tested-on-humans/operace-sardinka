const step = 1 / 60;
const walkSpeed = 107;
const carrySpeed = 81;
const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const moves = directions.map(direction => ({ direction }));
const wait = {};
const gather = { direction: [0, 0] };
const maxDecisions = 280;

const coordinates = ({ x, y }, tile) => [Math.floor(x / tile), Math.floor(y / tile)];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function randomFrom(seed) {
  const random = () => {
    random.seed = (Math.imul(random.seed, 1664525) + 1013904223) >>> 0;
    return random.seed / 2 ** 32;
  };
  random.seed = seed;
  return random;
}

function fork(state) {
  // The rules replace sighting, target and puddle objects. Patrol paths are shared level data.
  return {
    ...state,
    random: randomFrom(state.random.seed),
    players: state.players.map(player => ({ ...player })),
    seals: state.seals.map(seal => ({
      ...seal, exposure: [...seal.exposure], route: [...seal.route], searchPoints: [...seal.searchPoints],
    })),
    decoys: state.decoys.map(decoy => ({ ...decoy })),
    buckets: state.buckets.map(bucket => ({ ...bucket })),
    events: [],
  };
}

function distancesTo(game, level, target) {
  const { tile, cols, rows } = level;
  const index = (col, row) => row * cols + col;
  const distances = new Int16Array(cols * rows).fill(-1);
  const cells = [coordinates(target, tile)];
  distances[index(...cells[0])] = 0;
  for (const [col, row] of cells) {
    for (const [dx, dy] of directions) {
      const nextCol = col + dx;
      const nextRow = row + dy;
      const next = index(nextCol, nextRow);
      if (game.wallAt(nextCol, nextRow, level) || distances[next] !== -1) continue;
      distances[next] = distances[index(col, row)] + 1;
      cells.push([nextCol, nextRow]);
    }
  }
  return player => {
    const remaining = distances[index(...coordinates(player, tile))];
    return remaining >= 0 ? remaining : Infinity;
  };
}

function joystick(player, destination, playerSpeed, teamSpeed) {
  if (!destination) return [0, 0];
  const dx = destination.x - player.x;
  const dy = destination.y - player.y;
  const stride = playerSpeed * step;
  const scale = Math.max(stride, Math.hypot(dx, dy) * playerSpeed / teamSpeed);
  return [dx / scale, dy / scale];
}

function drive(game, state, leader, command, onFrame) {
  const { direction, press } = command;
  const { tile } = state.level;
  const [col, row] = coordinates(state.players[leader], tile);
  const destination = direction && {
    x: (col + direction[0] + .5) * tile,
    y: (row + direction[1] + .5) * tile,
  };
  if (press !== undefined && !game.act(state, press)) return false;
  const teamSpeed = state.carrier === null ? walkSpeed : carrySpeed;
  const frames = press === undefined ? Math.ceil(tile / (teamSpeed * step)) : 1;
  for (let frame = 0; frame < frames; frame += 1) {
    const controls = state.players.map((player, index) =>
      joystick(player, destination, state.carrier === index ? carrySpeed : walkSpeed, teamSpeed));
    game.tick(state, step, controls);
    onFrame?.(state, state.events.splice(0));
    if (state.caught || state.phase === "won") break;
  }
  return true;
}

function commandsFor(game, state, leader) {
  const [col, row] = coordinates(state.players[leader], state.level.tile);
  const commands = moves.filter(({ direction: [dx, dy] }) =>
    !game.wallAt(col + dx, row + dy, state.level));
  commands.push(wait);
  for (const index of [leader, 1 - leader]) {
    const target = game.targetFor(state, index);
    if (target?.type === "noise" || (index === leader && target?.type === "loot")) {
      commands.push({ press: index });
    }
  }
  return commands;
}

function score(state, remaining) {
  const exposure = Math.max(...state.players.map(player => player.exposure));
  let pursuit = 0;
  for (const seal of state.seals) {
    if (seal.mode !== "chase") continue;
    const nearest = Math.min(...state.players.map(player => distance(player, seal)));
    pursuit = Math.max(pursuit, 4 + Math.max(0, 100 - nearest) / 10);
  }
  return remaining + state.elapsed * .52 + exposure * 3 + pursuit;
}

function stateKey(state) {
  // Similar positions still need different candidates when a guard is turning or a player is sliding.
  const players = state.players.flatMap(player => [
    Math.round(player.x / 10), Math.round(player.y / 10), player.slide > 0,
  ]);
  const seals = state.seals.flatMap(seal => [
    seal.mode, Math.round(seal.x / 16), Math.round(seal.y / 16), seal.patrolIndex,
  ]);
  return [state.phase, Math.floor(state.elapsed * 2), ...players, ...seals].join(",");
}

function bestCandidates(candidates, beamWidth, leader) {
  candidates.sort((a, b) => a.score - b.score);
  const limitPerCell = Math.ceil(beamWidth / 11);
  const selected = [];
  const counts = new Map();
  for (const candidate of candidates) {
    const { state } = candidate;
    const key = [state.phase, ...coordinates(state.players[leader], state.level.tile)].join(",");
    const count = counts.get(key) ?? 0;
    if (count === limitPerCell) continue;
    counts.set(key, count + 1);
    selected.push(candidate);
    if (selected.length === beamWidth) break;
  }
  return selected;
}

function planHeist(game, { levelIndex, seed, leader, beamWidth = 160 }) {
  const initial = game.newHeist(randomFrom(seed), levelIndex);
  drive(game, initial, leader, gather);
  const { level } = initial;
  const toLoot = distancesTo(game, level, level.loot);
  const toHome = distancesTo(game, level, level.home);
  const returnDistance = toHome(level.loot);
  let frontier = [{ state: initial, path: null }];
  const seen = new Map();
  let closest = Infinity;

  // Look ahead with the real rules. Keep several approaches to each crossing so the team can
  // wait for a patrol to pass or draw it away with a bucket instead of taking the shortest path.
  for (let decision = 0; decision < maxDecisions && frontier.length; decision += 1) {
    const candidates = [];
    for (const node of frontier) {
      for (const command of commandsFor(game, node.state, leader)) {
        const state = fork(node.state);
        if (!drive(game, state, leader, command) || state.caught) continue;
        const path = { command, previous: node.path };
        if (state.phase === "won") {
          const commands = [];
          for (let move = path; move; move = move.previous) commands.push(move.command);
          return { commands: commands.reverse(), closest: 0 };
        }

        const remaining = state.carrier === null
          ? toLoot(state.players[leader]) + returnDistance
          : Math.max(...state.players.map(toHome));
        closest = Math.min(closest, remaining);
        const rating = score(state, remaining);
        const key = stateKey(state);
        if ((seen.get(key) ?? Infinity) <= rating) continue;
        seen.set(key, rating);
        candidates.push({ state, path, score: rating });
      }
    }
    frontier = bestCandidates(candidates, beamWidth, leader);
  }
  return { commands: null, closest };
}

function replayHeist(game, { levelIndex, seed, leader }, commands, onFrame) {
  const state = game.newHeist(randomFrom(seed), levelIndex);
  drive(game, state, leader, gather, onFrame);
  for (const command of commands) {
    if (!drive(game, state, leader, command, onFrame) || state.caught || state.phase === "won") break;
  }
  return state;
}

module.exports = { planHeist, replayHeist };
