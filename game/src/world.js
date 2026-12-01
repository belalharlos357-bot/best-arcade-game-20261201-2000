// POLARITY DRIFT simulation: player movement and dashing, polarity-matched gunfire,
// five enemy behaviours plus the Crown of Static boss, graze-and-chain scoring that
// pays for risk, pickups, waves and game over. Pure and DOM-free: the browser loop,
// the screenshot scenes and the headless bot test all drive this same code.

import {
  ARENA_HEIGHT,
  ARENA_MARGIN,
  ARENA_WIDTH,
  DEATH_CAUSES,
  ENEMY_STATS,
  INTERMISSION_SECONDS,
  MAX_ACTIVE_ENEMIES,
  PLAYER_TUNING,
  POLARITY_AMBER,
  POLARITY_CYAN,
  SPAWN_TELEGRAPH_SECONDS,
} from './config.js';
import { bossHitPoints, buildWaveQueue, isBossWave } from './enemies.js';
import { angleTo, clamp, createRng, distance } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAYING = 'playing';
export const SCREEN_OVER = 'over';

let nextEntityId = 1;

export function createWorld(seed) {
  const state = {
    seed,
    rng: createRng(seed),
    screen: SCREEN_TITLE,
    paused: false,
    time: 0,
    score: 0,
    finalScore: 0,
    best: 0,
    wave: 1,
    waveTime: 0,
    waveDamageTaken: false,
    lives: PLAYER_TUNING.startLives,
    bombs: PLAYER_TUNING.startBombs,
    shards: 0,
    chainCount: 0,
    chainTimer: 0,
    maxMultiplier: 1,
    kills: 0,
    grazes: 0,
    lastDeathCause: '',
    player: freshPlayer(),
    enemies: [],
    playerBullets: [],
    enemyBullets: [],
    pickups: [],
    spawnQueue: [],
    spawnTimer: 0,
    intermissionTimer: 0,
    banner: null,
    boss: null,
    respawnTimer: 0,
    hurtFlash: 0,
    slowMotionTimer: 0,
    events: [],
    titleDriftTimer: 0,
  };
  seedTitleDrift(state);
  return state;
}

function freshPlayer() {
  return {
    x: ARENA_WIDTH / 2,
    y: ARENA_HEIGHT / 2,
    vx: 0,
    vy: 0,
    radius: PLAYER_TUNING.radius,
    polarity: POLARITY_AMBER,
    aimAngle: -Math.PI / 2,
    fireCooldown: 0,
    dashCooldown: 0,
    dashTimer: 0,
    dashDirectionX: 1,
    dashDirectionY: 0,
    invulnerableTimer: 0,
    alive: true,
    recoil: 0,
    muzzleFlash: 0,
  };
}

export function currentMultiplier(state) {
  const step = Math.floor(state.chainCount / PLAYER_TUNING.chainPerStep);
  return clamp(1 + step, 1, PLAYER_TUNING.maxMultiplier);
}

function emit(state, event) {
  state.events.push(event);
}

function addScore(state, basePoints, x, y, label) {
  const multiplier = currentMultiplier(state);
  const points = Math.round(basePoints * multiplier);
  state.score += points;
  return { points, multiplier, x, y, label };
}

function feedChain(state) {
  state.chainCount++;
  state.chainTimer = PLAYER_TUNING.chainWindow;
  const multiplier = currentMultiplier(state);
  if (multiplier > state.maxMultiplier) state.maxMultiplier = multiplier;
}

export function startRun(state) {
  state.score = 0;
  state.finalScore = 0;
  state.lives = PLAYER_TUNING.startLives;
  state.bombs = PLAYER_TUNING.startBombs;
  state.shards = 0;
  state.chainCount = 0;
  state.chainTimer = 0;
  state.maxMultiplier = 1;
  state.kills = 0;
  state.grazes = 0;
  state.lastDeathCause = '';
  state.player = freshPlayer();
  state.enemies = [];
  state.playerBullets = [];
  state.enemyBullets = [];
  state.pickups = [];
  state.boss = null;
  state.respawnTimer = 0;
  state.hurtFlash = 0;
  state.slowMotionTimer = 0;
  state.paused = false;
  state.screen = SCREEN_PLAYING;
  beginWave(state, 1);
}

function beginWave(state, wave) {
  state.wave = wave;
  state.waveTime = 0;
  state.waveDamageTaken = false;
  state.spawnQueue = buildWaveQueue(wave, state.rng);
  state.spawnTimer = 0.7;
  state.intermissionTimer = 0;
  if (isBossWave(wave)) {
    const boss = spawnEnemyAt(state, 'crown', POLARITY_CYAN, ARENA_WIDTH / 2, 130);
    boss.hp = bossHitPoints(wave);
    boss.maxHp = boss.hp;
    state.boss = boss;
    state.banner = { title: 'CROWN OF STATIC', subtitle: 'WAVE ' + wave, timer: 2.6, total: 2.6 };
    emit(state, { type: 'bossAlarm', wave });
  } else {
    state.banner = { title: 'WAVE ' + wave, subtitle: waveSubtitle(wave), timer: 2.0, total: 2.0 };
  }
  emit(state, { type: 'waveStart', wave });
}

function waveSubtitle(wave) {
  if (wave === 1) return 'MATCH THE COLOUR — SPACE SWAPS';
  if (wave === 2) return 'WEAVERS INBOUND';
  if (wave === 3) return 'ORBITERS CIRCLE THEN DIVE';
  if (wave === 4) return 'SPLITTERS BREAK INTO DARTS';
  if (wave === 5) return 'BULWARK SHIELDS ONLY BREAK TO MATCHING FIRE';
  return 'GRAZE DANGER TO FEED THE CHAIN';
}

export function spawnEnemyAt(state, kind, polarity, x, y) {
  const stats = ENEMY_STATS[kind];
  const enemy = {
    id: nextEntityId++,
    kind,
    polarity,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: stats.hp,
    maxHp: stats.hp,
    radius: stats.radius,
    score: stats.score,
    age: 0,
    spawnTimer: SPAWN_TELEGRAPH_SECONDS,
    hitFlash: 0,
    shieldFlare: 0,
    grazeCooldown: 0,
    phase: state.rng.range(0, Math.PI * 2),
    mode: kind === 'orbiter' ? 'orbit' : 'chase',
    modeTimer: kind === 'orbiter' ? 2.3 : 0,
    orbitAngle: angleTo(state.player.x, state.player.y, x, y),
    diveDirectionX: 0,
    diveDirectionY: 0,
    fireTimer: state.rng.range(1.2, 2.2),
    burstLeft: 0,
    burstTimer: 0,
    ringTimer: 2.2,
    summonTimer: 4.5,
    chargeTimer: 6.5,
    chargeState: 'idle',
    rotation: state.rng.range(0, Math.PI * 2),
    dead: false,
  };
  state.enemies.push(enemy);
  return enemy;
}

export function spawnEnemyBulletAt(state, x, y, vx, vy, polarity, sourceKind) {
  state.enemyBullets.push({
    id: nextEntityId++,
    x,
    y,
    vx,
    vy,
    radius: 6,
    polarity,
    sourceKind,
    grazed: false,
    age: 0,
  });
}

function seedTitleDrift(state) {
  state.enemies = [];
  const kinds = ['dart', 'weaver', 'orbiter', 'splitter', 'dart', 'weaver', 'dart', 'orbiter'];
  for (let i = 0; i < kinds.length; i++) {
    const enemy = spawnEnemyAt(
      state,
      kinds[i],
      i % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN,
      state.rng.range(120, ARENA_WIDTH - 120),
      state.rng.range(120, ARENA_HEIGHT - 120),
    );
    enemy.spawnTimer = 0;
    enemy.vx = state.rng.range(-40, 40);
    enemy.vy = state.rng.range(-30, 30);
  }
}

function stepTitleDrift(state, dt) {
  state.titleDriftTimer += dt;
  for (const enemy of state.enemies) {
    enemy.age += dt;
    enemy.rotation += dt * 0.6;
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    if (enemy.x < 60 || enemy.x > ARENA_WIDTH - 60) enemy.vx *= -1;
    if (enemy.y < 60 || enemy.y > ARENA_HEIGHT - 60) enemy.vy *= -1;
    enemy.x = clamp(enemy.x, 50, ARENA_WIDTH - 50);
    enemy.y = clamp(enemy.y, 50, ARENA_HEIGHT - 50);
  }
}

export function stepWorld(state, input, dt) {
  state.events = [];
  if (state.screen === SCREEN_TITLE) {
    stepTitleDrift(state, dt);
    if (input.startPressed) startRun(state);
    return;
  }
  if (state.screen === SCREEN_OVER) {
    if (input.restartPressed || input.startPressed) startRun(state);
    return;
  }
  if (input.pausePressed) state.paused = !state.paused;
  if (state.paused) return;
  if (input.restartPressed) {
    startRun(state);
    return;
  }

  state.time += dt;
  if (state.banner) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) state.banner = null;
  }
  if (state.hurtFlash > 0) state.hurtFlash = Math.max(0, state.hurtFlash - dt * 1.6);
  if (state.slowMotionTimer > 0) state.slowMotionTimer -= dt;
  if (state.chainTimer > 0) {
    state.chainTimer -= dt;
    if (state.chainTimer <= 0) state.chainCount = 0;
  }

  stepSpawning(state, dt);
  stepPlayer(state, input, dt);
  stepEnemies(state, dt);
  stepBullets(state, dt);
  stepPickups(state, dt);
  stepCollisions(state, dt);
  stepWaveFlow(state, dt);
}

function stepSpawning(state, dt) {
  if (state.spawnQueue.length === 0) return;
  state.spawnTimer -= dt;
  if (state.spawnTimer > 0) return;
  if (state.enemies.length >= MAX_ACTIVE_ENEMIES) return;
  const next = state.spawnQueue.shift();
  spawnEnemyAt(state, next.kind, next.polarity, next.x, next.y);
  state.spawnTimer = next.delay;
}

function stepPlayer(state, input, dt) {
  const player = state.player;
  if (!player.alive) {
    state.respawnTimer -= dt;
    if (state.respawnTimer <= 0 && state.lives > 0) respawnPlayer(state);
    return;
  }

  player.aimAngle = angleTo(player.x, player.y, input.aimX, input.aimY);
  if (player.fireCooldown > 0) player.fireCooldown -= dt;
  if (player.dashCooldown > 0) player.dashCooldown -= dt;
  if (player.invulnerableTimer > 0) player.invulnerableTimer -= dt;
  if (player.recoil > 0) player.recoil = Math.max(0, player.recoil - dt * 9);
  if (player.muzzleFlash > 0) player.muzzleFlash -= dt;

  if (input.swapPressed) {
    player.polarity = player.polarity === POLARITY_AMBER ? POLARITY_CYAN : POLARITY_AMBER;
    emit(state, { type: 'swap', polarity: player.polarity, x: player.x, y: player.y });
  }

  let moveX = input.moveX;
  let moveY = input.moveY;
  const moveLength = Math.hypot(moveX, moveY);
  if (moveLength > 1) {
    moveX /= moveLength;
    moveY /= moveLength;
  }

  if (input.dashPressed && player.dashCooldown <= 0 && player.dashTimer <= 0) {
    player.dashTimer = PLAYER_TUNING.dashTime;
    player.dashCooldown = PLAYER_TUNING.dashCooldown;
    if (moveLength > 0.05) {
      player.dashDirectionX = moveX;
      player.dashDirectionY = moveY;
    } else {
      player.dashDirectionX = Math.cos(player.aimAngle);
      player.dashDirectionY = Math.sin(player.aimAngle);
    }
    emit(state, { type: 'dash', x: player.x, y: player.y, polarity: player.polarity });
  }

  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    player.vx = player.dashDirectionX * PLAYER_TUNING.speed * PLAYER_TUNING.dashSpeedScale;
    player.vy = player.dashDirectionY * PLAYER_TUNING.speed * PLAYER_TUNING.dashSpeedScale;
  } else {
    player.vx = moveX * PLAYER_TUNING.speed;
    player.vy = moveY * PLAYER_TUNING.speed;
  }
  player.x = clamp(player.x + player.vx * dt, ARENA_MARGIN + player.radius, ARENA_WIDTH - ARENA_MARGIN - player.radius);
  player.y = clamp(player.y + player.vy * dt, ARENA_MARGIN + player.radius, ARENA_HEIGHT - ARENA_MARGIN - player.radius);

  if (input.firing && player.fireCooldown <= 0) {
    player.fireCooldown = PLAYER_TUNING.fireInterval;
    player.recoil = 1;
    player.muzzleFlash = 0.05;
    const spread = state.rng.range(-0.018, 0.018);
    const angle = player.aimAngle + spread;
    state.playerBullets.push({
      id: nextEntityId++,
      x: player.x + Math.cos(player.aimAngle) * 18,
      y: player.y + Math.sin(player.aimAngle) * 18,
      vx: Math.cos(angle) * PLAYER_TUNING.bulletSpeed,
      vy: Math.sin(angle) * PLAYER_TUNING.bulletSpeed,
      polarity: player.polarity,
      life: PLAYER_TUNING.bulletLife,
    });
    emit(state, { type: 'shoot', polarity: player.polarity, x: player.x, y: player.y, angle: player.aimAngle });
  }

  if (input.bombPressed && state.bombs > 0) {
    state.bombs--;
    const cleared = state.enemyBullets.length;
    state.enemyBullets = [];
    state.score += cleared * 5;
    for (const enemy of [...state.enemies]) {
      damageEnemy(state, enemy, 3, enemy.polarity, 'bomb');
    }
    emit(state, { type: 'bomb', x: player.x, y: player.y, cleared });
  }
}

function respawnPlayer(state) {
  const player = state.player;
  player.x = ARENA_WIDTH / 2;
  player.y = ARENA_HEIGHT / 2;
  player.vx = 0;
  player.vy = 0;
  player.alive = true;
  player.invulnerableTimer = PLAYER_TUNING.respawnInvulnerable;
  state.enemyBullets = state.enemyBullets.filter(
    (bullet) => distance(bullet.x, bullet.y, player.x, player.y) > 170,
  );
  emit(state, { type: 'respawn', x: player.x, y: player.y, polarity: player.polarity });
}

function stepEnemies(state, dt) {
  const player = state.player;
  const speedScale = 1 + Math.min(0.45, state.wave * 0.022);
  for (const enemy of state.enemies) {
    if (enemy.spawnTimer > 0) {
      enemy.spawnTimer -= dt;
      continue;
    }
    enemy.age += dt;
    enemy.rotation += dt * (enemy.kind === 'crown' ? 0.35 : 1.4);
    if (enemy.hitFlash > 0) enemy.hitFlash -= dt;
    if (enemy.shieldFlare > 0) enemy.shieldFlare -= dt;
    if (enemy.grazeCooldown > 0) enemy.grazeCooldown -= dt;
    const stats = ENEMY_STATS[enemy.kind];
    const toPlayer = angleTo(enemy.x, enemy.y, player.x, player.y);
    const dist = distance(enemy.x, enemy.y, player.x, player.y);

    if (enemy.kind === 'dart') {
      const speed = Math.min(235, stats.speed * speedScale);
      enemy.vx = Math.cos(toPlayer) * speed;
      enemy.vy = Math.sin(toPlayer) * speed;
    } else if (enemy.kind === 'weaver') {
      const sway = Math.sin(enemy.age * 5.2 + enemy.phase) * 135;
      enemy.vx = Math.cos(toPlayer) * stats.speed + Math.cos(toPlayer + Math.PI / 2) * sway;
      enemy.vy = Math.sin(toPlayer) * stats.speed + Math.sin(toPlayer + Math.PI / 2) * sway;
    } else if (enemy.kind === 'orbiter') {
      stepOrbiter(state, enemy, dt, toPlayer, dist);
    } else if (enemy.kind === 'splitter') {
      enemy.vx = Math.cos(toPlayer) * stats.speed;
      enemy.vy = Math.sin(toPlayer) * stats.speed;
    } else if (enemy.kind === 'bulwark') {
      const advance = dist > 185 ? stats.speed : 0;
      enemy.vx = Math.cos(toPlayer) * advance;
      enemy.vy = Math.sin(toPlayer) * advance;
      stepBulwarkFire(state, enemy, dt, toPlayer);
    } else if (enemy.kind === 'crown') {
      stepCrown(state, enemy, dt, toPlayer);
    }

    if (enemy.kind !== 'orbiter' || enemy.mode !== 'orbit') {
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
    }
    enemy.x = clamp(enemy.x, ARENA_MARGIN + enemy.radius * 0.5, ARENA_WIDTH - ARENA_MARGIN - enemy.radius * 0.5);
    enemy.y = clamp(enemy.y, ARENA_MARGIN + enemy.radius * 0.5, ARENA_HEIGHT - ARENA_MARGIN - enemy.radius * 0.5);
  }
  separateEnemies(state);
}

function stepOrbiter(state, enemy, dt, toPlayer, dist) {
  const player = state.player;
  enemy.modeTimer -= dt;
  if (enemy.mode === 'orbit') {
    enemy.orbitAngle += dt * 1.55;
    const radius = 185;
    enemy.x = player.x + Math.cos(enemy.orbitAngle) * radius;
    enemy.y = player.y + Math.sin(enemy.orbitAngle) * radius;
    if (enemy.modeTimer <= 0) {
      enemy.mode = 'telegraph';
      enemy.modeTimer = 0.5;
      enemy.diveDirectionX = Math.cos(toPlayer);
      enemy.diveDirectionY = Math.sin(toPlayer);
    }
  } else if (enemy.mode === 'telegraph') {
    enemy.diveDirectionX = Math.cos(toPlayer);
    enemy.diveDirectionY = Math.sin(toPlayer);
    if (enemy.modeTimer <= 0) {
      enemy.mode = 'dive';
      enemy.modeTimer = 0.85;
    }
  } else {
    enemy.vx = enemy.diveDirectionX * 395;
    enemy.vy = enemy.diveDirectionY * 395;
    if (enemy.modeTimer <= 0 || dist > 340) {
      enemy.mode = 'orbit';
      enemy.modeTimer = 2.3;
      enemy.orbitAngle = angleTo(player.x, player.y, enemy.x, enemy.y);
    }
  }
}

function stepBulwarkFire(state, enemy, dt, toPlayer) {
  if (enemy.burstLeft > 0) {
    enemy.burstTimer -= dt;
    if (enemy.burstTimer <= 0) {
      enemy.burstTimer = 0.13;
      enemy.burstLeft--;
      const speed = 265;
      spawnEnemyBulletAt(state, enemy.x, enemy.y, Math.cos(toPlayer) * speed, Math.sin(toPlayer) * speed, enemy.polarity, 'bulwark');
      emit(state, { type: 'enemyShoot', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
    }
    return;
  }
  enemy.fireTimer -= dt;
  if (enemy.fireTimer <= 0) {
    enemy.fireTimer = 2.5;
    enemy.burstLeft = 3;
    enemy.burstTimer = 0;
  }
}

function stepCrown(state, enemy, dt, toPlayer) {
  const player = state.player;
  const hpFraction = enemy.hp / enemy.maxHp;
  if (enemy.chargeState === 'telegraph') {
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.chargeTimer -= dt;
    if (enemy.chargeTimer <= 0) {
      enemy.chargeState = 'charging';
      enemy.chargeTimer = 0.75;
      enemy.diveDirectionX = Math.cos(toPlayer);
      enemy.diveDirectionY = Math.sin(toPlayer);
    }
    return;
  }
  if (enemy.chargeState === 'charging') {
    enemy.vx = enemy.diveDirectionX * 330;
    enemy.vy = enemy.diveDirectionY * 330;
    enemy.chargeTimer -= dt;
    if (enemy.chargeTimer <= 0) {
      enemy.chargeState = 'idle';
      enemy.chargeTimer = hpFraction < 0.35 ? 5.2 : 7.0;
    }
    return;
  }

  const anchorX = ARENA_WIDTH / 2 + Math.sin(enemy.age * 0.45) * 230;
  const anchorY = 150 + Math.sin(enemy.age * 0.8) * 36;
  enemy.vx = (anchorX - enemy.x) * 0.9;
  enemy.vy = (anchorY - enemy.y) * 0.9;

  enemy.ringTimer -= dt;
  if (enemy.ringTimer <= 0) {
    enemy.ringTimer = hpFraction < 0.35 ? 2.5 : 3.3;
    const count = hpFraction < 0.66 ? 24 : 18;
    const speed = hpFraction < 0.66 ? 168 : 152;
    const offset = state.rng.range(0, Math.PI * 2);
    for (let i = 0; i < count; i++) {
      const angle = offset + (i / count) * Math.PI * 2;
      spawnEnemyBulletAt(
        state, enemy.x, enemy.y,
        Math.cos(angle) * speed, Math.sin(angle) * speed,
        i % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN, 'crown',
      );
    }
    if (hpFraction < 0.35) {
      for (let i = 0; i < count; i++) {
        const angle = offset + Math.PI / count + (i / count) * Math.PI * 2;
        spawnEnemyBulletAt(
          state, enemy.x, enemy.y,
          Math.cos(angle) * (speed * 0.82), Math.sin(angle) * (speed * 0.82),
          i % 2 === 0 ? POLARITY_CYAN : POLARITY_AMBER, 'crown',
        );
      }
    }
    emit(state, { type: 'bossRing', x: enemy.x, y: enemy.y });
  }

  enemy.summonTimer -= dt;
  if (enemy.summonTimer <= 0 && state.enemies.length < MAX_ACTIVE_ENEMIES - 2) {
    enemy.summonTimer = 5.0;
    const summons = hpFraction < 0.35 ? 3 : 2;
    for (let i = 0; i < summons; i++) {
      const dart = spawnEnemyAt(state, 'dart', i % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN, enemy.x + (i - 1) * 70, enemy.y + 60);
      dart.spawnTimer = 0.4;
    }
    emit(state, { type: 'bossSummon', x: enemy.x, y: enemy.y });
  }

  enemy.chargeTimer -= dt;
  if (enemy.chargeTimer <= 0) {
    enemy.chargeState = 'telegraph';
    enemy.chargeTimer = 0.6;
    emit(state, { type: 'bossChargeTelegraph', x: enemy.x, y: enemy.y, angle: toPlayer });
  }
  void player;
}

function separateEnemies(state) {
  const list = state.enemies;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a.spawnTimer > 0 || b.spawnTimer > 0) continue;
      if (a.kind === 'crown' || b.kind === 'crown') continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.radius + b.radius + 4;
      if (dist > 0.01 && dist < minDist) {
        const push = ((minDist - dist) / dist) * 0.5;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

function stepBullets(state, dt) {
  for (const bullet of state.playerBullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
  }
  state.playerBullets = state.playerBullets.filter(
    (b) => b.life > 0 && b.x > 0 && b.x < ARENA_WIDTH && b.y > 0 && b.y < ARENA_HEIGHT,
  );
  for (const bullet of state.enemyBullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.age += dt;
  }
  state.enemyBullets = state.enemyBullets.filter(
    (b) => b.x > -20 && b.x < ARENA_WIDTH + 20 && b.y > -20 && b.y < ARENA_HEIGHT + 20,
  );
}

function damageEnemy(state, enemy, amount, bulletPolarity, source) {
  if (enemy.dead || enemy.spawnTimer > 0) return false;
  const matching = bulletPolarity === enemy.polarity;
  if (enemy.kind === 'bulwark' && !matching && source === 'bullet') {
    enemy.shieldFlare = 0.22;
    emit(state, { type: 'shieldFlare', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
    return false;
  }
  const dealt = matching || source !== 'bullet' ? amount : amount * 0.25;
  enemy.hp -= dealt;
  enemy.hitFlash = 0.07;
  if (enemy.hp > 0) {
    emit(state, { type: 'enemyHit', x: enemy.x, y: enemy.y, polarity: bulletPolarity, resisted: !matching && source === 'bullet' });
    return true;
  }
  killEnemy(state, enemy, matching, source);
  return true;
}

function killEnemy(state, enemy, matching, source) {
  enemy.dead = true;
  state.kills++;
  feedChain(state);
  let base = enemy.score;
  if (matching) base *= 2;
  if (source === 'dash') base += 60;
  const award = addScore(state, base, enemy.x, enemy.y, matching ? 'POLARITY BREAK' : '');
  emit(state, {
    type: 'enemyDie',
    x: enemy.x,
    y: enemy.y,
    kind: enemy.kind,
    polarity: enemy.polarity,
    points: award.points,
    multiplier: award.multiplier,
    matching,
    source,
  });
  if (enemy.kind === 'splitter') {
    for (let i = 0; i < 3; i++) {
      const angle = enemy.rotation + (i / 3) * Math.PI * 2;
      const dart = spawnEnemyAt(state, 'dart', enemy.polarity, enemy.x + Math.cos(angle) * 26, enemy.y + Math.sin(angle) * 26);
      dart.spawnTimer = 0.18;
      dart.vx = Math.cos(angle) * 120;
      dart.vy = Math.sin(angle) * 120;
    }
    emit(state, { type: 'split', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
  }
  if (enemy.kind === 'crown') {
    state.boss = null;
    state.slowMotionTimer = 0.6;
    emit(state, { type: 'bossDie', x: enemy.x, y: enemy.y, points: award.points });
    dropPickup(state, 'bomb', enemy.x - 40, enemy.y);
    dropPickup(state, 'shard', enemy.x + 40, enemy.y);
  } else {
    maybeDropPickup(state, enemy);
  }
}

function maybeDropPickup(state, enemy) {
  if (enemy.kind === 'bulwark') {
    dropPickup(state, state.rng.chance(0.5) ? 'bomb' : 'shard', enemy.x, enemy.y);
    return;
  }
  const roll = state.rng.next();
  if (roll < 0.16) dropPickup(state, 'core', enemy.x, enemy.y);
  else if (roll < 0.215) dropPickup(state, 'shard', enemy.x, enemy.y);
  else if (roll < 0.255) dropPickup(state, 'bomb', enemy.x, enemy.y);
}

function dropPickup(state, kind, x, y) {
  state.pickups.push({
    id: nextEntityId++,
    kind,
    x,
    y,
    vx: state.rng.range(-30, 30),
    vy: state.rng.range(-30, 30),
    age: 0,
  });
}

function stepPickups(state, dt) {
  const player = state.player;
  for (const pickup of state.pickups) {
    pickup.age += dt;
    if (player.alive) {
      const dist = distance(pickup.x, pickup.y, player.x, player.y);
      if (dist < PLAYER_TUNING.magnetRadius && dist > 1) {
        const pull = 620 * dt;
        pickup.vx += ((player.x - pickup.x) / dist) * pull;
        pickup.vy += ((player.y - pickup.y) / dist) * pull;
      }
    }
    pickup.vx *= 0.92;
    pickup.vy *= 0.92;
    pickup.x += pickup.vx * dt;
    pickup.y += pickup.vy * dt;
    pickup.x = clamp(pickup.x, ARENA_MARGIN + 10, ARENA_WIDTH - ARENA_MARGIN - 10);
    pickup.y = clamp(pickup.y, ARENA_MARGIN + 10, ARENA_HEIGHT - ARENA_MARGIN - 10);
  }
  state.pickups = state.pickups.filter((pickup) => pickup.age < 14);
}

function stepCollisions(state, dt) {
  const player = state.player;

  // Player bullets against enemies.
  for (const bullet of state.playerBullets) {
    for (const enemy of state.enemies) {
      if (enemy.dead || enemy.spawnTimer > 0) continue;
      if (distance(bullet.x, bullet.y, enemy.x, enemy.y) < enemy.radius + 6) {
        bullet.life = 0;
        damageEnemy(state, enemy, 1, bullet.polarity, 'bullet');
        break;
      }
    }
  }
  state.playerBullets = state.playerBullets.filter((b) => b.life > 0);
  state.enemies = state.enemies.filter((enemy) => !enemy.dead);

  if (!player.alive) return;
  const dashing = player.dashTimer > 0;
  const untouchable = player.invulnerableTimer > 0;

  // Enemy bullets: graze first, then the hit itself.
  for (const bullet of state.enemyBullets) {
    const dist = distance(bullet.x, bullet.y, player.x, player.y);
    if (!bullet.grazed && dist < PLAYER_TUNING.grazeRadius && dist >= player.radius + bullet.radius) {
      bullet.grazed = true;
      registerGraze(state, bullet.x, bullet.y);
    }
    if (!untouchable && !dashing && dist < player.radius + bullet.radius - 2) {
      bullet.age = 999;
      killPlayer(state, DEATH_CAUSES[bullet.sourceKind] || DEATH_CAUSES.bullet);
      break;
    }
  }
  state.enemyBullets = state.enemyBullets.filter((b) => b.age < 900);
  if (!player.alive) return;

  // Enemy bodies: dashing through one destroys it, touching one otherwise is fatal.
  for (const enemy of [...state.enemies]) {
    if (enemy.spawnTimer > 0) continue;
    const dist = distance(enemy.x, enemy.y, player.x, player.y);
    if (dashing && dist < enemy.radius + player.radius + 6) {
      killEnemy(state, enemy, true, 'dash');
      emit(state, { type: 'dashKill', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
      continue;
    }
    if (dist < enemy.radius + PLAYER_TUNING.grazeRadius - 12 && enemy.grazeCooldown <= 0 && dist >= enemy.radius + player.radius) {
      enemy.grazeCooldown = 0.9;
      registerGraze(state, enemy.x, enemy.y);
    }
    if (!untouchable && !dashing && dist < enemy.radius + player.radius - 3) {
      killPlayer(state, DEATH_CAUSES[enemy.kind] || DEATH_CAUSES.bullet);
      break;
    }
  }
  state.enemies = state.enemies.filter((enemy) => !enemy.dead);
  if (!player.alive) return;

  // Pickups.
  for (const pickup of state.pickups) {
    if (distance(pickup.x, pickup.y, player.x, player.y) < PLAYER_TUNING.pickupRadius + 8) {
      pickup.age = 999;
      collectPickup(state, pickup);
    }
  }
  state.pickups = state.pickups.filter((pickup) => pickup.age < 900);
  void dt;
}

function registerGraze(state, x, y) {
  state.grazes++;
  feedChain(state);
  const award = addScore(state, 10, x, y, 'GRAZE');
  emit(state, { type: 'graze', x, y, points: award.points, multiplier: award.multiplier });
}

function collectPickup(state, pickup) {
  if (pickup.kind === 'core') {
    const award = addScore(state, 50, pickup.x, pickup.y, 'CORE');
    emit(state, { type: 'pickup', kind: 'core', x: pickup.x, y: pickup.y, points: award.points });
  } else if (pickup.kind === 'shard') {
    state.shards++;
    if (state.shards >= PLAYER_TUNING.shardsPerLife) {
      state.shards = 0;
      if (state.lives < PLAYER_TUNING.maxLives) {
        state.lives++;
        emit(state, { type: 'lifeUp', x: pickup.x, y: pickup.y });
      } else {
        state.score += 250;
        emit(state, { type: 'pickup', kind: 'shard', x: pickup.x, y: pickup.y, points: 250 });
      }
    } else {
      emit(state, { type: 'pickup', kind: 'shard', x: pickup.x, y: pickup.y, points: 0 });
    }
  } else {
    if (state.bombs < PLAYER_TUNING.maxBombs) {
      state.bombs++;
      emit(state, { type: 'pickup', kind: 'bomb', x: pickup.x, y: pickup.y, points: 0 });
    } else {
      state.score += 200;
      emit(state, { type: 'pickup', kind: 'bomb', x: pickup.x, y: pickup.y, points: 200 });
    }
  }
}

function killPlayer(state, cause) {
  const player = state.player;
  player.alive = false;
  state.lives--;
  state.waveDamageTaken = true;
  state.lastDeathCause = cause;
  state.hurtFlash = 1;
  state.slowMotionTimer = 0.55;
  state.chainCount = 0;
  state.chainTimer = 0;
  emit(state, { type: 'playerHit', x: player.x, y: player.y, cause, polarity: player.polarity });
  if (state.lives > 0) {
    state.respawnTimer = PLAYER_TUNING.respawnDelay;
  } else {
    state.finalScore = state.score;
    if (state.score > state.best) state.best = state.score;
    state.screen = SCREEN_OVER;
    emit(state, { type: 'gameOver', score: state.finalScore, cause });
  }
}

function stepWaveFlow(state, dt) {
  state.waveTime += dt;
  if (state.intermissionTimer > 0) {
    state.intermissionTimer -= dt;
    if (state.intermissionTimer <= 0) beginWave(state, state.wave + 1);
    return;
  }
  const cleared = state.spawnQueue.length === 0 && state.enemies.length === 0 && state.screen === SCREEN_PLAYING;
  if (!cleared) return;
  let bonus = 100 * state.wave;
  if (!state.waveDamageTaken) bonus += 250;
  bonus += Math.max(0, 220 - Math.floor(state.waveTime) * 3);
  state.score += bonus;
  state.banner = {
    title: 'WAVE CLEAR',
    subtitle: '+' + bonus + (state.waveDamageTaken ? '' : '  FLAWLESS +250'),
    timer: INTERMISSION_SECONDS,
    total: INTERMISSION_SECONDS,
  };
  state.intermissionTimer = INTERMISSION_SECONDS;
  emit(state, { type: 'waveClear', wave: state.wave, bonus });
}

// A compact fingerprint of the run so far; the determinism test compares two of these.
export function hashState(state) {
  const parts = [
    state.screen,
    state.score,
    state.wave,
    state.lives,
    state.kills,
    state.grazes,
    state.enemies.length,
    state.rng.state,
    Math.round(state.player.x * 10),
    Math.round(state.player.y * 10),
  ];
  let hash = 2166136261;
  const text = parts.join('|');
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
