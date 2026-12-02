// POLARITY DRIFT screenshot scenes. Each scene drives the real simulation forward
// with scripted inputs until it reaches a photogenic, honest moment — a dense
// wave-8 swap moment for the cover, the title over its live drift, the Twin
// Helix boss with its beam and a ×9 graze, and a real game over with feats
// earned by playing well first and badly at the end. Same seed, same frame.

import { ARENA_HEIGHT, ARENA_WIDTH, POLARITY_AMBER, POLARITY_CYAN } from './config.js';
import { bossForWave } from './enemies.js';
import { applyEvent, createEffects, emitEngineTrail, updateEffects } from './effects.js';
import { idleInput } from './input.js';
import {
  SCREEN_OVER,
  createWorld,
  spawnBoss,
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
  // Jump straight to a dense wave 8 and dress the arena by hand: a shielded
  // bulwark under matching fire, two gold-crowned elites, a lancer mid-windup,
  // a splitter about to burst, both colours everywhere. The pilot flies with
  // respawn invulnerability refreshed each step so the staged moment is peak
  // action, not a death scene.
  state.wave = 8;
  state.spawnQueue = [];
  state.enemies = [];
  state.score = 86400;
  state.kills = 132;
  state.grazes = 52;
  state.perfectSwaps = 5;
  state.lives = 3;
  state.bombs = 2;
  state.shards = 3;
  state.featsEarned = ['firstBlood', 'chain5', 'chain9', 'flawless', 'breaker', 'grazeMaster', 'centurion', 'perfectSwap'];
  state.powerups = { rapid: 5.2, twin: 6.8, magnet: 0, aegis: true };
  state.player.x = 600;
  state.player.y = 430;
  state.player.polarity = POLARITY_AMBER;
  state.banner = null;

  const bulwark = spawnEnemyAt(state, 'bulwark', POLARITY_AMBER, 920, 255);
  bulwark.spawnTimer = 0;
  const splitter = spawnEnemyAt(state, 'splitter', POLARITY_CYAN, 400, 185);
  splitter.spawnTimer = 0;
  splitter.hp = 1;
  const lancer = spawnEnemyAt(state, 'lancer', POLARITY_CYAN, 265, 475);
  lancer.spawnTimer = 0;
  lancer.mode = 'windup';
  lancer.modeTimer = 0.5;
  const placements = [
    ['weaver', POLARITY_CYAN, 330, 215, true], ['orbiter', POLARITY_AMBER, 1015, 515, true],
    ['dart', POLARITY_CYAN, 300, 500, false], ['dart', POLARITY_AMBER, 1030, 460, false],
    ['weaver', POLARITY_AMBER, 560, 140, false], ['weaver', POLARITY_CYAN, 1120, 140, false],
    ['orbiter', POLARITY_AMBER, 205, 320, false], ['orbiter', POLARITY_CYAN, 990, 610, false],
    ['dart', POLARITY_AMBER, 740, 120, false], ['dart', POLARITY_CYAN, 470, 615, false],
    ['weaver', POLARITY_AMBER, 810, 620, false], ['splitter', POLARITY_AMBER, 1150, 320, false],
    ['dart', POLARITY_CYAN, 150, 150, false], ['weaver', POLARITY_CYAN, 1185, 565, false],
    ['dart', POLARITY_AMBER, 170, 600, false], ['lancer', POLARITY_AMBER, 1090, 640, false],
  ];
  for (const [kind, polarity, x, y, elite] of placements) {
    const enemy = spawnEnemyAt(state, kind, polarity, x, y, elite);
    enemy.spawnTimer = 0;
  }
  // Enemy bullets already in flight so the frame reads as combat, not a parade.
  spawnEnemyBulletAt(state, 905, 265, -160, 120, POLARITY_AMBER, 'bulwark');
  spawnEnemyBulletAt(state, 920, 245, -180, 90, POLARITY_AMBER, 'bulwark');
  spawnEnemyBulletAt(state, 935, 285, -140, 150, POLARITY_AMBER, 'bulwark');
  spawnEnemyBulletAt(state, 700, 300, -60, 140, POLARITY_CYAN, 'weaver');
  spawnEnemyBulletAt(state, 480, 350, 120, 90, POLARITY_AMBER, 'weaver');
  // Pickups waiting on the floor: a magnet power-up to chase and a core.
  state.pickups.push({ id: 9001, kind: 'power:magnet', x: 520, y: 555, vx: 0, vy: 0, age: 1 });
  state.pickups.push({ id: 9002, kind: 'core', x: 805, y: 545, vx: 0, vy: 0, age: 1 });

  const shielded = (inputFor) => (i, s) => {
    s.player.invulnerableTimer = 1;
    return inputFor(i, s);
  };

  // Phase A: matching amber twin fire chews into the bulwark's hull.
  runSteps(state, fx, 26, shielded(() => {
    const input = idleInput(bulwark.x, bulwark.y);
    input.firing = true;
    input.moveX = -0.2;
    input.moveY = 0.3;
    return input;
  }));
  // Phase B: swap to cyan and burst the splitter into its three darts.
  const liveSplitter = state.enemies.find((enemy) => enemy.kind === 'splitter' && enemy.hp <= 1);
  if (liveSplitter) {
    runSteps(state, fx, 20, shielded(() => {
      const input = idleInput(liveSplitter.x, liveSplitter.y);
      input.firing = true;
      if (state.player.polarity !== POLARITY_CYAN) input.swapPressed = true;
      input.moveX = 0.15;
      input.moveY = -0.2;
      return input;
    }));
  }
  // A quiet beat: guns down, drift through traffic while the burst's callouts
  // fade, so the final frame carries one clean story instead of a label stack.
  runSteps(state, fx, 12, shielded(() => {
    const input = idleInput(bulwark.x, bulwark.y);
    input.moveX = 0.3;
    input.moveY = -0.15;
    return input;
  }));
  // Phase C: the money moment — swap back to amber (ring + SWAP! on screen),
  // dash toward the bulwark through traffic, graze bullets skimming the hull,
  // ×9 chain burning, guns hot for the final frame.
  state.chainCount = 24;
  state.chainTimer = 3.9;
  state.maxMultiplier = 9;
  state.chainMilestone = 9;
  const player = state.player;
  spawnEnemyBulletAt(state, player.x - 46, player.y - 32, 95, 62, POLARITY_CYAN, 'weaver');
  spawnEnemyBulletAt(state, player.x + 42, player.y - 40, -75, 85, POLARITY_AMBER, 'bulwark');
  spawnEnemyBulletAt(state, player.x - 30, player.y + 44, 80, -70, POLARITY_CYAN, 'orbiter');
  runSteps(state, fx, 12, shielded((i) => {
    const input = idleInput(bulwark.x, bulwark.y);
    input.firing = true;
    if (i === 2 && state.player.polarity !== POLARITY_AMBER) input.swapPressed = true;
    input.moveX = 0.55;
    input.moveY = -0.45;
    if (i === 5) input.dashPressed = true;
    return input;
  }));
  state.player.invulnerableTimer = 0;
  state.chainTimer = Math.max(state.chainTimer, 3.2);
  state.powerups.rapid = Math.max(state.powerups.rapid, 4.6);
  state.powerups.twin = Math.max(state.powerups.twin, 5.4);
  return { state, fx, aimX: bulwark.x, aimY: bulwark.y, clock: 12.4 };
}

function stageTitle(seed) {
  const state = createWorld(seed);
  const fx = createEffects(seed);
  state.best = 142800;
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
  state.score = 142800;
  state.kills = 226;
  state.grazes = 93;
  state.chainCount = 24;
  state.chainTimer = 3.7;
  state.maxMultiplier = 9;
  state.chainMilestone = 9;
  state.lives = 2;
  state.bombs = 3;
  state.shards = 2;
  state.featsEarned = ['firstBlood', 'chain5', 'chain9', 'flawless', 'breaker', 'bossDown'];
  state.powerups = { rapid: 4.2, twin: 0, magnet: 0, aegis: true };
  state.player.x = 560;
  state.player.y = 520;
  state.player.polarity = POLARITY_CYAN;
  state.banner = null;

  spawnBoss(state, bossForWave(10), 10);
  const escorts = [
    ['dart', POLARITY_AMBER, 270, 280], ['dart', POLARITY_CYAN, 1010, 280],
    ['weaver', POLARITY_AMBER, 175, 530], ['weaver', POLARITY_CYAN, 1105, 530],
    ['lancer', POLARITY_AMBER, 640, 640],
  ];
  for (const [kind, polarity, x, y] of escorts) {
    const enemy = spawnEnemyAt(state, kind, polarity, x, y);
    enemy.spawnTimer = 0;
    enemy.hp = 8;
    enemy.maxHp = 8;
  }

  // Let the helix spin up its spiral streams, then thread the player under the
  // beam so the beam graze, the merged graze counter and the ×9 chain share
  // the frame with the boss bar. The pilot flies shielded so the staged
  // moment cannot end in a death.
  const shielded = (inputFor) => (i, s) => {
    s.player.invulnerableTimer = 1;
    return inputFor(i, s);
  };
  runSteps(state, fx, 165, shielded((i, s) => {
    if (i === 150) {
      const extra1 = spawnEnemyAt(s, 'weaver', POLARITY_AMBER, 240, 360);
      extra1.spawnTimer = 0;
      extra1.hp = 8;
      extra1.maxHp = 8;
      const extra2 = spawnEnemyAt(s, 'dart', POLARITY_CYAN, 1040, 360);
      extra2.spawnTimer = 0;
      extra2.hp = 8;
      extra2.maxHp = 8;
    }
    const boss = s.boss;
    const core = boss && boss.cores ? boss.cores[1] : null;
    const input = idleInput(core ? core.x : 640, core ? core.y : 210);
    // Fire in bursts so the spiral streams accumulate and the escorts live.
    input.firing = i % 50 < 35;
    input.moveX = i < 60 ? 0.45 : -0.3;
    input.moveY = i < 60 ? -0.55 : 0.05;
    return input;
  }));
  // Top up the moment: a fan of bullets skimming the hull so the merged graze
  // counter is live in the final frame.
  const player = state.player;
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i - 2) * 0.55;
    spawnEnemyBulletAt(
      state,
      player.x + Math.cos(angle) * 60,
      player.y + Math.sin(angle) * 60,
      Math.cos(angle + 2.6) * 115,
      Math.sin(angle + 2.6) * 115,
      i % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN,
      'helixCore',
    );
  }
  runSteps(state, fx, 10, shielded((i, s) => {
    const boss = s.boss;
    const core = boss && boss.cores ? boss.cores[1] : null;
    const input = idleInput(core ? core.x : 640, core ? core.y : 210);
    input.firing = true;
    input.moveX = 0.3;
    return input;
  }));
  state.player.invulnerableTimer = 0;
  state.chainTimer = Math.max(state.chainTimer, 3.2);
  const core = state.boss && state.boss.cores ? state.boss.cores[1] : null;
  return { state, fx, aimX: core ? core.x : 640, aimY: core ? core.y : 210, clock: 21.7 };
}

function stageGameOver(seed) {
  const state = createWorld(seed);
  const fx = createEffects(seed);
  startRun(state);
  // Earn an honest score and a fistful of feats first: a hundred seconds of
  // competent piloting through the Crown on wave 5.
  runSteps(state, fx, 60 * 100, () => pilotInput(state, 0.5));
  if (state.screen !== SCREEN_OVER) {
    // Then fly straight at the nearest foe with no firing until the hull gives
    // out, the way a tired player's last life actually ends.
    state.lives = 1;
    state.player.invulnerableTimer = 0;
    state.powerups.aegis = false;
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
  runSteps(state, fx, 115, () => idleInput());
  return { state, fx, aimX: ARENA_WIDTH / 2, aimY: ARENA_HEIGHT / 2, clock: 9.4 };
}

export function stageShot(name, seed) {
  if (name === 'cover') return stageCover(seed);
  if (name === 'title') return stageTitle(seed);
  if (name === 'graze') return stageGraze(seed);
  if (name === 'gameover') return stageGameOver(seed);
  return null;
}
