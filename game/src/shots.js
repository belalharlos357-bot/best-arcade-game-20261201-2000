// POLARITY DRIFT screenshot scenes. Each scene drives the real simulation forward
// with scripted inputs until it reaches a photogenic, honest moment — dense mid-wave
// combat for the cover, the title over its live drift, a boss-wave graze, and a real
// game over earned by playing badly on purpose at the end. Same seed, same frame.

import { ARENA_HEIGHT, ARENA_WIDTH, POLARITY_AMBER, POLARITY_CYAN } from './config.js';
import { applyEvent, createEffects, emitEngineTrail, updateEffects } from './effects.js';
import { idleInput } from './input.js';
import {
  SCREEN_OVER,
  createWorld,
  spawnEnemyAt,
  spawnEnemyBulletAt,
  startRun,
  stepWorld,
} from './world.js';

const STEP = 1 / 60;

function runSteps(state, fx, steps, inputFor) {
  for (let i = 0; i < steps; i++) {
    const input = inputFor(i, state);
    stepWorld(state, input, STEP);
    for (const event of state.events) applyEvent(fx, event);
    emitEngineTrail(fx, state.player);
    updateEffects(fx, STEP);
    if (state.screen === SCREEN_OVER) break;
  }
}

// A simple pilot used by the staged scenes: aim at the nearest foe, swap to its
// colour, keep a respectful distance, and fire the whole time.
function pilotInput(state, aggression) {
  const player = state.player;
  let nearest = null;
  let nearestDist = Infinity;
  for (const enemy of state.enemies) {
    if (enemy.spawnTimer > 0) continue;
    const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = enemy;
    }
  }
  const input = idleInput(player.x, player.y - 200);
  if (!nearest) return input;
  input.aimX = nearest.x;
  input.aimY = nearest.y;
  input.firing = true;
  if (player.polarity !== nearest.polarity) input.swapPressed = true;
  const away = Math.atan2(player.y - nearest.y, player.x - nearest.x);
  const strafe = Math.sin(state.time * 1.7) * 0.8;
  const keepAway = nearestDist < 210 ? 1 : aggression;
  input.moveX = Math.cos(away + strafe) * keepAway;
  input.moveY = Math.sin(away + strafe) * keepAway;
  for (const bullet of state.enemyBullets) {
    const dist = Math.hypot(bullet.x - player.x, bullet.y - player.y);
    if (dist < 70 && player.dashCooldown <= 0) input.dashPressed = true;
  }
  return input;
}

function stageCover(seed) {
  const state = createWorld(seed);
  const fx = createEffects(seed);
  startRun(state);
  // Jump straight to a dense wave 7 and dress the arena by hand: a shielded bulwark
  // to shoot at, a splitter about to burst, both colours everywhere. The pilot flies
  // with respawn invulnerability refreshed each step so the staged moment is peak
  // action, not a death scene.
  state.wave = 7;
  state.spawnQueue = [];
  state.enemies = [];
  state.score = 48250;
  state.kills = 96;
  state.grazes = 41;
  state.lives = 3;
  state.bombs = 2;
  state.shards = 2;
  state.player.x = 620;
  state.player.y = 420;
  state.player.polarity = POLARITY_AMBER;
  state.banner = null;

  const bulwark = spawnEnemyAt(state, 'bulwark', POLARITY_AMBER, 930, 235);
  bulwark.spawnTimer = 0;
  const splitter = spawnEnemyAt(state, 'splitter', POLARITY_CYAN, 325, 235);
  splitter.spawnTimer = 0;
  splitter.hp = 1;
  const placements = [
    ['dart', POLARITY_CYAN, 300, 480], ['dart', POLARITY_AMBER, 1020, 470],
    ['weaver', POLARITY_CYAN, 520, 150], ['weaver', POLARITY_AMBER, 1110, 150],
    ['orbiter', POLARITY_AMBER, 210, 330], ['orbiter', POLARITY_CYAN, 990, 600],
    ['dart', POLARITY_AMBER, 720, 130], ['dart', POLARITY_CYAN, 450, 610],
    ['weaver', POLARITY_AMBER, 790, 615], ['splitter', POLARITY_AMBER, 1140, 330],
    ['dart', POLARITY_CYAN, 150, 150], ['weaver', POLARITY_CYAN, 1180, 560],
  ];
  for (const [kind, polarity, x, y] of placements) {
    const enemy = spawnEnemyAt(state, kind, polarity, x, y);
    enemy.spawnTimer = 0;
  }
  // A few enemy bullets already in flight so the frame reads as combat, not a parade.
  spawnEnemyBulletAt(state, 880, 275, -150, 120, POLARITY_AMBER, 'bulwark');
  spawnEnemyBulletAt(state, 895, 255, -170, 90, POLARITY_AMBER, 'bulwark');
  spawnEnemyBulletAt(state, 910, 295, -130, 150, POLARITY_AMBER, 'bulwark');
  // Pickups waiting on the floor: a core to chase and a life shard.
  state.pickups.push({ id: 9001, kind: 'core', x: 500, y: 540, vx: 0, vy: 0, age: 1 });
  state.pickups.push({ id: 9002, kind: 'shard', x: 780, y: 555, vx: 0, vy: 0, age: 1 });

  const shielded = (inputFor) => (i, s) => {
    s.player.invulnerableTimer = 1;
    return inputFor(i, s);
  };

  // Phase A: matching amber fire chews into the bulwark's hull (it survives, shield up).
  runSteps(state, fx, 30, shielded(() => {
    const input = idleInput(bulwark.x, bulwark.y);
    input.firing = true;
    input.moveX = -0.2;
    input.moveY = 0.3;
    return input;
  }));
  // Phase B: swap to cyan and burst the splitter into its three darts.
  const liveSplitter = state.enemies.find((enemy) => enemy.kind === 'splitter' && enemy.hp <= 1);
  if (liveSplitter) {
    runSteps(state, fx, 30, shielded(() => {
      const input = idleInput(liveSplitter.x, liveSplitter.y);
      input.firing = true;
      if (state.player.polarity !== POLARITY_CYAN) input.swapPressed = true;
      input.moveX = 0.15;
      input.moveY = -0.2;
      return input;
    }));
  }
  // Phase C: back to amber, chain fed to ×5, a dash toward the bulwark through
  // traffic, graze bullets skimming the hull, guns hot for the final frame.
  state.chainCount = 14;
  state.chainTimer = 3.9;
  state.maxMultiplier = 5;
  const player = state.player;
  spawnEnemyBulletAt(state, player.x - 44, player.y - 30, 90, 60, POLARITY_CYAN, 'weaver');
  spawnEnemyBulletAt(state, player.x + 40, player.y - 38, -70, 80, POLARITY_AMBER, 'bulwark');
  runSteps(state, fx, 15, shielded((i) => {
    const input = idleInput(bulwark.x, bulwark.y);
    input.firing = true;
    if (state.player.polarity !== POLARITY_AMBER) input.swapPressed = true;
    input.moveX = 0.55;
    input.moveY = -0.45;
    if (i === 3) input.dashPressed = true;
    return input;
  }));
  state.player.invulnerableTimer = 0;
  state.chainTimer = Math.max(state.chainTimer, 3.2);
  return { state, fx, aimX: bulwark.x, aimY: bulwark.y, clock: 12.4 };
}

function stageTitle(seed) {
  const state = createWorld(seed);
  const fx = createEffects(seed);
  state.best = 96400;
  runSteps(state, fx, 150, () => idleInput());
  return { state, fx, aimX: 640, aimY: 300, clock: 4.2 };
}

function stageGraze(seed) {
  const state = createWorld(seed);
  const fx = createEffects(seed);
  startRun(state);
  state.wave = 10;
  state.spawnQueue = [];
  state.enemies = [];
  state.score = 128400;
  state.kills = 210;
  state.grazes = 88;
  state.chainCount = 22;
  state.chainTimer = 3.7;
  state.maxMultiplier = 8;
  state.lives = 2;
  state.bombs = 3;
  state.shards = 3;
  state.player.x = 560;
  state.player.y = 500;
  state.player.polarity = POLARITY_CYAN;
  state.banner = null;

  const crown = spawnEnemyAt(state, 'crown', POLARITY_CYAN, 680, 340);
  crown.spawnTimer = 0;
  crown.hp = Math.round(crown.maxHp * 0.58);
  crown.ringTimer = 0.4;
  state.boss = crown;
  const escorts = [
    ['dart', POLARITY_AMBER, 300, 300], ['dart', POLARITY_CYAN, 980, 300],
    ['weaver', POLARITY_AMBER, 220, 480], ['weaver', POLARITY_CYAN, 1060, 480],
    ['orbiter', POLARITY_AMBER, 640, 330],
  ];
  for (const [kind, polarity, x, y] of escorts) {
    const enemy = spawnEnemyAt(state, kind, polarity, x, y);
    enemy.spawnTimer = 0;
  }

  // Let the crown loose one ring, then thread the player through it so graze
  // callouts and the ×8 chain are on screen together with the boss bar. The pilot
  // flies shielded so the staged moment cannot end in a death.
  const shielded = (inputFor) => (i, s) => {
    s.player.invulnerableTimer = 1;
    return inputFor(i, s);
  };
  runSteps(state, fx, 70, shielded((i) => {
    const input = idleInput(crown.x, crown.y);
    input.firing = true;
    input.moveX = i < 40 ? 0.55 : -0.2;
    input.moveY = -0.3;
    return input;
  }));
  // Top up the moment: a fresh fan of bullets skimming the hull, spread wide so
  // each graze callout lands in its own patch of sky.
  const player = state.player;
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i - 2) * 0.55;
    spawnEnemyBulletAt(
      state,
      player.x + Math.cos(angle) * 58,
      player.y + Math.sin(angle) * 58,
      Math.cos(angle + 2.6) * 110,
      Math.sin(angle + 2.6) * 110,
      i % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN,
      'crown',
    );
  }
  runSteps(state, fx, 10, shielded(() => {
    const input = idleInput(crown.x, crown.y);
    input.firing = true;
    input.moveX = 0.3;
    return input;
  }));
  state.player.invulnerableTimer = 0;
  state.chainTimer = Math.max(state.chainTimer, 3.2);
  return { state, fx, aimX: crown.x, aimY: crown.y, clock: 21.7 };
}

function stageGameOver(seed) {
  const state = createWorld(seed);
  const fx = createEffects(seed);
  startRun(state);
  // Earn an honest score first: ninety seconds of competent piloting.
  runSteps(state, fx, 60 * 75, () => pilotInput(state, 0.5));
  if (state.screen !== SCREEN_OVER) {
    // Then fly straight at the nearest foe with no firing until the hull gives out,
    // the way a tired player's last life actually ends.
    state.lives = 1;
    state.player.invulnerableTimer = 0;
    runSteps(state, fx, 60 * 20, () => {
      const player = state.player;
      let nearest = null;
      let nearestDist = Infinity;
      for (const enemy of state.enemies) {
        const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearest = enemy;
        }
      }
      const input = idleInput(player.x, player.y - 100);
      if (nearest) {
        const angle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
        input.moveX = Math.cos(angle);
        input.moveY = Math.sin(angle);
        input.aimX = nearest.x;
        input.aimY = nearest.y;
      }
      return input;
    });
  }
  if (state.screen !== SCREEN_OVER) {
    const dart = spawnEnemyAt(state, 'dart', POLARITY_AMBER, state.player.x + 16, state.player.y);
    dart.spawnTimer = 0;
    runSteps(state, fx, 30, () => idleInput());
  }
  // Let the last explosion settle and its callouts fade before the still frame.
  runSteps(state, fx, 70, () => idleInput());
  return { state, fx, aimX: ARENA_WIDTH / 2, aimY: ARENA_HEIGHT / 2, clock: 9.4 };
}

export function stageShot(name, seed) {
  if (name === 'cover') return stageCover(seed);
  if (name === 'title') return stageTitle(seed);
  if (name === 'graze') return stageGraze(seed);
  if (name === 'gameover') return stageGameOver(seed);
  return null;
}
