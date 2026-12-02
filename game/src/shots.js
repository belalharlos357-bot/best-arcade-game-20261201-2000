// POLARITY DRIFT screenshot scenes: scripted inputs drive the real sim to
// honest peak moments (Prism cover, mode title, Eclipse wall, game over).

import { ARENA_HEIGHT, ARENA_WIDTH, FEATS, POLARITY_AMBER, POLARITY_CYAN } from './config.js';
import { bossForWave } from './enemies.js';
import { applyEvent, createEffects, emitEngineTrail, updateEffects } from './effects.js';
import { idleInput } from './input.js';
import {
  SCREEN_OVER, createWorld, spawnBoss, spawnEnemyAt, spawnEnemyBulletAt, startEvent, startRun, stepWorld,
} from './world.js';

const STEP = 1 / 60;

function runSteps(state, fx, steps, inputFor) {
  for (let i = 0; i < steps; i++) {
    stepWorld(state, inputFor(i, state), STEP);
    for (const event of state.events) applyEvent(fx, event);
    emitEngineTrail(fx, state.player);
    updateEffects(fx, STEP);
    if (state.screen === SCREEN_OVER) break;
  }
}

function shielded(inputFor) {
  return (i, s) => {
    s.player.invulnerableTimer = 1;
    return inputFor(i, s);
  };
}

function pilotInput(state) {
  const player = state.player;
  let nearest = null;
  let nearestDist = Infinity;
  for (const enemy of state.enemies) {
    if (enemy.spawnTimer > 0) continue;
    const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (dist < nearestDist) { nearestDist = dist; nearest = enemy; }
  }
  const input = idleInput(player.x, player.y - 200);
  if (!nearest) return input;
  input.aimX = nearest.x;
  input.aimY = nearest.y;
  input.firing = true;
  if (player.polarity !== nearest.polarity) input.swapPressed = true;
  const away = Math.atan2(player.y - nearest.y, player.x - nearest.x);
  const strafe = Math.sin(state.time * 1.7) * 0.8;
  const keep = nearestDist < 215 ? 1 : 0.35;
  input.moveX = Math.cos(away + strafe) * keep;
  input.moveY = Math.sin(away + strafe) * keep;
  for (const bullet of state.enemyBullets) {
    const dist = Math.hypot(bullet.x - player.x, bullet.y - player.y);
    if (dist < 120) {
      const flee = Math.atan2(player.y - bullet.y, player.x - bullet.x);
      input.moveX += Math.cos(flee) * 1.3;
      input.moveY += Math.sin(flee) * 1.3;
      if (dist < 55 && player.dashCooldown <= 0) input.dashPressed = true;
    }
  }
  if (state.event && state.event.id === 'ring') {
    const toCentre = Math.atan2(360 - player.y, 640 - player.x);
    if (Math.hypot(player.x - 640, player.y - 360) > state.event.ringRadius * 0.5) {
      input.moveX += Math.cos(toCentre) * 1.4;
      input.moveY += Math.sin(toCentre) * 1.4;
    }
  }
  const len = Math.hypot(input.moveX, input.moveY) || 1;
  input.moveX /= len;
  input.moveY /= len;
  return input;
}

function place(state, list) {
  for (const [kind, polarity, x, y, elite] of list) {
    const enemy = spawnEnemyAt(state, kind, polarity, x, y, elite);
    enemy.spawnTimer = 0;
    if (kind !== 'prism' && kind !== 'eclipse') { enemy.hp = Math.max(enemy.hp, 11); enemy.maxHp = enemy.hp; }
  }
}

function stageCover(seed) {
  const state = createWorld(seed);
  const fx = createEffects(seed);
  startRun(state, 'endless');
  state.wave = 20;
  state.spawnQueue = [];
  state.enemies = [];
  state.score = 312400; state.kills = 486; state.grazes = 141;
  state.perfectSwaps = 17; state.swaps = 88; state.lives = 3; state.bombs = 3; state.shards = 2;
  state.featsEarned = FEATS.slice(0, 11).map((f) => f.id);
  state.powerups = { rapid: 4.5, twin: 0, magnet: 0, aegis: false, scatter: 6.2, chrono: 0, arc: 5.4, phoenix: 1 };
  state.player.x = 590;
  state.player.y = 525;
  state.player.polarity = POLARITY_CYAN;
  spawnBoss(state, bossForWave(20, 'endless'), 20);
  const prism = state.boss.entity;
  prism.hp = Math.round(prism.maxHp * 0.42);
  prism.x = 830;
  prism.y = 215;
  place(state, [
    ['sniper', POLARITY_AMBER, 210, 180, false], ['turret', POLARITY_CYAN, 1085, 330, false],
    ['mirror', POLARITY_AMBER, 330, 560, false], ['bulwark', POLARITY_CYAN, 1015, 585, false],
    ['weaver', POLARITY_AMBER, 180, 380, true], ['lancer', POLARITY_CYAN, 1140, 150, false],
    ['dart', POLARITY_AMBER, 420, 130, false], ['dart', POLARITY_CYAN, 700, 620, false],
    ['orbiter', POLARITY_AMBER, 1050, 640, false], ['splitter', POLARITY_CYAN, 250, 640, false],
    ['weaver', POLARITY_CYAN, 560, 110, false], ['dart', POLARITY_AMBER, 930, 640, false],
  ]);
  const sniper = state.enemies.find((e) => e.kind === 'sniper');
  sniper.mode = 'aim';
  sniper.modeTimer = 0.55;
  sniper.aimAngle = Math.atan2(state.player.y - sniper.y, state.player.x - sniper.x);
  state.pickups.push({ id: 9001, kind: 'power:chrono', x: 470, y: 585, vx: 0, vy: 0, age: 1 });
  state.pickups.push({ id: 9002, kind: 'core', x: 760, y: 545, vx: 0, vy: 0, age: 1 });
  startEvent(state, 'storm');
  state.banner = null;
  state.event.timer = 8.4;
  runSteps(state, fx, 70, shielded(() => pilotInput(state)));
  runSteps(state, fx, 26, shielded(() => {
    const input = idleInput(prism.x, prism.y);
    input.moveX = 0.2;
    input.moveY = -0.1;
    return input;
  }));
  const liveSniper = state.enemies.find((e) => e.kind === 'sniper');
  if (liveSniper) {
    liveSniper.x = 225;
    liveSniper.y = 315;
    liveSniper.mode = 'aim';
    liveSniper.modeTimer = 0.6;
    liveSniper.aimAngle = Math.atan2(state.player.y - liveSniper.y, state.player.x - liveSniper.x);
  }
  state.chainCount = 24;
  state.chainTimer = 3.9;
  state.maxMultiplier = 9;
  state.chainMilestone = 9;
  const player = state.player;
  spawnEnemyBulletAt(state, player.x - 48, player.y - 30, 95, 62, POLARITY_AMBER, 'prism');
  spawnEnemyBulletAt(state, player.x + 44, player.y - 42, -75, 85, POLARITY_CYAN, 'turret');
  spawnEnemyBulletAt(state, player.x - 28, player.y + 46, 80, -70, POLARITY_AMBER, 'sniper');
  runSteps(state, fx, 9, shielded((i) => {
    const input = idleInput(prism.x, prism.y);
    input.firing = true;
    if (i === 4) input.swapPressed = true;
    input.moveX = 0.45;
    input.moveY = 0.2;
    if (i === 7) input.dashPressed = true;
    return input;
  }));
  state.player.invulnerableTimer = 0;
  state.chainTimer = Math.max(state.chainTimer, 3.2);
  if (state.event) state.event.timer = Math.max(state.event.timer, 7.5);
  return { state, fx, aimX: prism.x, aimY: prism.y, clock: 12.4 };
}

function stageTitle(seed) {
  const state = createWorld(seed);
  const fx = createEffects(seed);
  state.selectedMode = 1;
  state.modeBests = { endless: 486200, bossrush: 312800, blitz: 198400 };
  runSteps(state, fx, 150, () => idleInput());
  return { state, fx, aimX: 640, aimY: 300, clock: 4.2 };
}

function stageEclipse(seed) {
  const state = createWorld(seed);
  const fx = createEffects(seed);
  startRun(state, 'endless');
  state.wave = 25;
  state.spawnQueue = [];
  state.enemies = [];
  state.score = 428600; state.kills = 612; state.grazes = 178;
  state.chainCount = 24; state.chainTimer = 3.7; state.maxMultiplier = 9; state.chainMilestone = 9;
  state.lives = 2; state.bombs = 2; state.shards = 3;
  state.featsEarned = FEATS.slice(0, 13).map((f) => f.id);
  state.powerups = { rapid: 0, twin: 5.1, magnet: 3.2, aegis: true, scatter: 0, chrono: 3.8, arc: 0, phoenix: 0 };
  state.player.x = 640;
  state.player.y = 525;
  state.player.polarity = POLARITY_AMBER;
  spawnBoss(state, bossForWave(25, 'endless'), 25);
  const eclipse = state.boss.entity;
  eclipse.hp = Math.round(eclipse.maxHp * 0.55);
  eclipse.x = 640;
  eclipse.y = 255;
  place(state, [
    ['dart', POLARITY_CYAN, 300, 300, false], ['dart', POLARITY_AMBER, 980, 300, false],
    ['weaver', POLARITY_CYAN, 220, 520, false], ['sniper', POLARITY_AMBER, 1060, 520, false],
    ['mirror', POLARITY_CYAN, 640, 640, false], ['turret', POLARITY_AMBER, 350, 150, false],
    ['lancer', POLARITY_CYAN, 930, 150, false], ['orbiter', POLARITY_AMBER, 480, 620, false],
    ['weaver', POLARITY_AMBER, 830, 620, false],
  ]);
  startEvent(state, 'ring');
  state.banner = null;
  state.event.ringRadius = 330;
  state.event.timer = 6.8;
  runSteps(state, fx, 120, shielded((i, s) => {
    const input = idleInput(eclipse.x, eclipse.y);
    input.firing = i % 50 < 26;
    if (s.player.polarity !== eclipse.polarity) input.swapPressed = true;
    input.moveX = i < 70 ? 0.4 : -0.35;
    input.moveY = i < 70 ? -0.3 : 0.15;
    return input;
  }));
  eclipse.wallState = 'telegraph';
  eclipse.wallTimer = 0.7;
  eclipse.gapAngle = Math.atan2(state.player.y - eclipse.y, state.player.x - eclipse.x);
  const player = state.player;
  for (let i = 0; i < 4; i++) {
    const angle = -Math.PI / 2 + (i - 1.5) * 0.6;
    spawnEnemyBulletAt(state, player.x + Math.cos(angle) * 58, player.y + Math.sin(angle) * 58, Math.cos(angle + 2.6) * 110, Math.sin(angle + 2.6) * 110, i % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN, 'eclipse');
  }
  runSteps(state, fx, 8, shielded(() => {
    const input = idleInput(eclipse.x, eclipse.y);
    input.firing = true;
    input.moveX = 0.25;
    return input;
  }));
  state.player.invulnerableTimer = 0;
  state.chainTimer = Math.max(state.chainTimer, 3.2);
  if (state.event) state.event.timer = Math.max(state.event.timer, 6.2);
  return { state, fx, aimX: eclipse.x, aimY: eclipse.y, clock: 21.7 };
}

function stageGameOver(seed) {
  const state = createWorld(seed);
  const fx = createEffects(seed);
  startRun(state, 'endless');
  runSteps(state, fx, 60 * 170, () => pilotInput(state));
  if (state.screen !== SCREEN_OVER) {
    state.lives = 1;
    state.player.invulnerableTimer = 0;
    state.powerups.aegis = false;
    state.powerups.phoenix = 0;
    runSteps(state, fx, 60 * 20, () => {
      const player = state.player;
      let nearest = null;
      let nearestDist = Infinity;
      for (const enemy of state.enemies) {
        const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
        if (dist < nearestDist) { nearestDist = dist; nearest = enemy; }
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
  runSteps(state, fx, 115, () => idleInput());
  return { state, fx, aimX: ARENA_WIDTH / 2, aimY: ARENA_HEIGHT / 2, clock: 9.4 };
}

export function stageShot(name, seed) {
  if (name === 'cover') return stageCover(seed);
  if (name === 'title') return stageTitle(seed);
  if (name === 'eclipse') return stageEclipse(seed);
  if (name === 'gameover') return stageGameOver(seed);
  return null;
}
