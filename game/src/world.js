// POLARITY DRIFT simulation: polarity-matched gunfire, nine foes, five
// bosses, graze-chain scoring, eight power-ups, four arena events, three
// modes, 24 feats. Pure and DOM-free — browser, shots and bot share it.

import {
  ARENA_HEIGHT, ARENA_MARGIN, ARENA_WIDTH, BLITZ_SECONDS, DEATH_CAUSES,
  ELITE_TUNING, ENEMY_STATS, EVENTS, EVENT_SECONDS, FEATS, INTERMISSION_SECONDS,
  MAX_ACTIVE_ENEMIES, MODES, PLAYER_TUNING, POLARITY_AMBER, POLARITY_CYAN,
  POWERUP_KINDS, POWERUP_TUNING, SPAWN_TELEGRAPH_SECONDS,
} from './config.js';
import { bossForWave, bossHitPoints, buildWaveQueue, isBossWave } from './enemies.js';
import { angleTo, clamp, createRng, distance } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAYING = 'playing';
export const SCREEN_OVER = 'over';

let nextEntityId = 1;

export function createWorld(seed) {
  const state = {
    seed, rng: createRng(seed), screen: SCREEN_TITLE, paused: false,
    time: 0, score: 0, finalScore: 0, best: 0, wave: 1, waveTime: 0,
    waveDamageTaken: false, lives: PLAYER_TUNING.startLives,
    bombs: PLAYER_TUNING.startBombs, shards: 0, chainCount: 0, chainTimer: 0,
    chainMilestone: 0, maxMultiplier: 1, kills: 0, grazes: 0, dashKills: 0,
    polarityBreaks: 0, perfectSwaps: 0, bossesDown: 0, flawlessWaves: 0,
    swaps: 0, bombsUsed: 0, powerupsTaken: 0, elitesDown: 0,
    eventsSurvived: 0, eventKills: 0, featsEarned: [], lastSwapAt: -99,
    powerups: { rapid: 0, twin: 0, magnet: 0, aegis: false, scatter: 0, chrono: 0, arc: 0, phoenix: 0 },
    mode: 'endless', selectedMode: 0, modeBests: { endless: 0, bossrush: 0, blitz: 0 },
    blitzTimer: 0, runTime: 0, event: null, eventIndex: 0, lastDeathCause: '',
    player: freshPlayer(), enemies: [], playerBullets: [], enemyBullets: [],
    pickups: [], spawnQueue: [], spawnTimer: 0, intermissionTimer: 0,
    banner: null, boss: null, respawnTimer: 0, hurtFlash: 0,
    slowMotionTimer: 0, events: [], titleDriftTimer: 0,
  };
  seedTitleDrift(state);
  return state;
}

function freshPlayer() {
  return {
    x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2, vx: 0, vy: 0,
    radius: PLAYER_TUNING.radius, polarity: POLARITY_AMBER, aimAngle: -Math.PI / 2,
    fireCooldown: 0, dashCooldown: 0, dashTimer: 0, dashDirectionX: 1, dashDirectionY: 0,
    invulnerableTimer: 0, alive: true, recoil: 0, muzzleFlash: 0,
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
  const gold = state.event && state.event.id === 'gold' ? 2 : 1;
  const points = Math.round(basePoints * multiplier * gold);
  state.score += points;
  return { points, multiplier, x, y, label };
}

function feedChain(state) {
  state.chainCount++;
  state.chainTimer = PLAYER_TUNING.chainWindow;
  const multiplier = currentMultiplier(state);
  if (multiplier > state.maxMultiplier) state.maxMultiplier = multiplier;
  if (multiplier >= 9 && state.chainMilestone < 9) {
    state.chainMilestone = 9;
    emit(state, { type: 'chainMilestone', multiplier: 9, x: state.player.x, y: state.player.y });
  } else if (multiplier >= 5 && state.chainMilestone < 5) {
    state.chainMilestone = 5;
    emit(state, { type: 'chainMilestone', multiplier: 5, x: state.player.x, y: state.player.y });
  }
}

function checkFeats(state) {
  for (const feat of FEATS) {
    if (state.featsEarned.includes(feat.id)) continue;
    const value = state[feat.counter] || 0;
    if (value >= feat.need) {
      state.featsEarned.push(feat.id);
      emit(state, { type: 'feat', id: feat.id, name: feat.name, x: state.player.x, y: state.player.y - 70 });
    }
  }
}

export function startRun(state, modeId) {
  state.mode = modeId || (state.screen === SCREEN_TITLE ? MODES[state.selectedMode].id : state.mode || 'endless');
  state.best = state.modeBests[state.mode] || 0;
  state.score = 0;
  state.finalScore = 0;
  state.lives = PLAYER_TUNING.startLives;
  state.bombs = PLAYER_TUNING.startBombs;
  state.shards = 0;
  state.chainCount = 0;
  state.chainTimer = 0;
  state.chainMilestone = 0;
  state.maxMultiplier = 1;
  state.kills = 0; state.grazes = 0; state.dashKills = 0; state.polarityBreaks = 0;
  state.perfectSwaps = 0; state.bossesDown = 0; state.flawlessWaves = 0;
  state.swaps = 0; state.bombsUsed = 0; state.powerupsTaken = 0; state.elitesDown = 0;
  state.eventsSurvived = 0; state.eventKills = 0;
  state.featsEarned = [];
  state.lastSwapAt = -99;
  state.powerups = { rapid: 0, twin: 0, magnet: 0, aegis: false, scatter: 0, chrono: 0, arc: 0, phoenix: 0 };
  state.blitzTimer = state.mode === 'blitz' ? BLITZ_SECONDS : 0;
  state.runTime = 0;
  state.event = null;
  state.eventIndex = 0;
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
  state.spawnQueue = buildWaveQueue(wave, state.rng, state.mode);
  state.spawnTimer = 0.7;
  state.intermissionTimer = 0;
  if (isBossWave(wave, state.mode)) {
    const bossDef = bossForWave(wave, state.mode);
    spawnBoss(state, bossDef, wave);
    const rush = state.mode === 'bossrush';
    state.banner = {
      title: bossDef.name,
      subtitle: rush ? 'BOSS RUSH #' + wave + ' — ' + bossDef.subtitle : bossDef.subtitle,
      timer: 2.6, total: 2.6, boss: true,
    };
    emit(state, { type: 'bossAlarm', wave });
  } else {
    state.banner = { title: 'WAVE ' + wave, subtitle: waveSubtitle(wave), timer: 2.0, total: 2.0 };
    if (wave >= 4 && wave % 3 === 1) startEvent(state);
  }
  emit(state, { type: 'waveStart', wave });
}

export function startEvent(state, forcedId) {
  const def = forcedId ? EVENTS.find((e) => e.id === forcedId) : EVENTS[state.eventIndex % EVENTS.length];
  state.eventIndex++;
  state.event = { id: def.id, name: def.name, tag: def.tag, timer: EVENT_SECONDS, tickTimer: def.id === 'storm' ? 1.2 : 0.5, ringRadius: 560 };
  state.banner = { title: def.name, subtitle: def.tag, timer: 2.4, total: 2.4, event: true };
  emit(state, { type: 'eventStart', id: def.id, x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 });
}

function stepEvent(state, dt) {
  const event = state.event;
  if (!event) return;
  event.timer -= dt;
  if (event.timer <= 0) {
    state.event = null;
    state.eventsSurvived++;
    emit(state, { type: 'eventEnd', id: event.id, x: state.player.x, y: state.player.y });
    return;
  }
  event.tickTimer -= dt;
  if (event.id === 'storm' && event.tickTimer <= 0) {
    event.tickTimer = 2.4;
    for (const enemy of state.enemies) {
      if (enemy.kind === 'crown' || enemy.kind === 'maw' || enemy.kind === 'prism' || enemy.kind === 'eclipse' || enemy.kind === 'helixCore') continue;
      enemy.polarity = 1 - enemy.polarity;
    }
    emit(state, { type: 'stormFlip', x: state.player.x, y: state.player.y, polarity: state.player.polarity });
  } else if (event.id === 'rain' && event.tickTimer <= 0) {
    event.tickTimer = 0.85;
    for (let i = 0; i < 6; i++) {
      const x = state.rng.range(ARENA_MARGIN + 30, ARENA_WIDTH - ARENA_MARGIN - 30);
      spawnEnemyBulletAt(state, x, ARENA_MARGIN + 8, state.rng.range(-45, 45), state.rng.range(235, 315), state.rng.chance(0.5) ? POLARITY_AMBER : POLARITY_CYAN, 'rain');
    }
    emit(state, { type: 'rainVolley', x: ARENA_WIDTH / 2, y: 80 });
  } else if (event.id === 'ring') {
    event.ringRadius = Math.max(270, event.ringRadius - dt * 48);
    const player = state.player;
    if (player.alive) {
      const dx = player.x - ARENA_WIDTH / 2;
      const dy = player.y - ARENA_HEIGHT / 2;
      const dist = Math.hypot(dx, dy);
      if (dist > event.ringRadius) {
        player.x = ARENA_WIDTH / 2 + (dx / dist) * event.ringRadius;
        player.y = ARENA_HEIGHT / 2 + (dy / dist) * event.ringRadius;
      }
    }
  }
}

function waveSubtitle(wave) {
  if (wave === 1) return 'MATCH THE COLOUR — SPACE SWAPS';
  if (wave === 2) return 'WEAVERS INBOUND';
  if (wave === 3) return 'ORBITERS CIRCLE THEN DIVE';
  if (wave === 4) return 'SPLITTERS BREAK INTO DARTS';
  if (wave === 5) return 'BULWARK SHIELDS ONLY BREAK TO MATCHING FIRE';
  if (wave === 6) return 'LANCERS TELEGRAPH THEN CHARGE';
  if (wave === 7) return 'SNIPERS AIM — KEEP MOVING';
  if (wave === 8) return 'VORTEX TURRETS SPIRAL FIRE';
  if (wave === 9) return 'MIRRORS BLINK AND FAN FIRE';
  return 'GRAZE DANGER TO FEED THE CHAIN';
}

export function spawnBoss(state, bossDef, wave) {
  const totalHp = bossHitPoints(wave, state.mode);
  if (bossDef.kind === 'crown') {
    const boss = spawnEnemyAt(state, 'crown', POLARITY_CYAN, ARENA_WIDTH / 2, 140);
    boss.hp = totalHp;
    boss.maxHp = totalHp;
    state.boss = { kind: 'crown', name: bossDef.name, entity: boss, maxHp: totalHp };
  } else if (bossDef.kind === 'prism') {
    const boss = spawnEnemyAt(state, 'prism', POLARITY_AMBER, ARENA_WIDTH / 2, 190);
    boss.hp = Math.round(totalHp * 1.1);
    boss.maxHp = boss.hp;
    boss.crossAngle = 0;
    boss.fireTimer = 0.4;
    boss.summonTimer = 9;
    state.boss = { kind: 'prism', name: bossDef.name, entity: boss, maxHp: boss.hp };
  } else if (bossDef.kind === 'eclipse') {
    const boss = spawnEnemyAt(state, 'eclipse', POLARITY_CYAN, ARENA_WIDTH / 2, 170);
    boss.hp = Math.round(totalHp * 1.25);
    boss.maxHp = boss.hp;
    boss.wallTimer = 3.4;
    boss.wallState = 'idle';
    boss.gapAngle = 0;
    boss.fanTimer = 2.0;
    boss.summonTimer = 8;
    state.boss = { kind: 'eclipse', name: bossDef.name, entity: boss, maxHp: boss.hp };
  } else if (bossDef.kind === 'maw') {
    const boss = spawnEnemyAt(state, 'maw', POLARITY_AMBER, ARENA_WIDTH / 2, 150);
    boss.hp = Math.round(totalHp * 1.15);
    boss.maxHp = boss.hp;
    boss.shiftTimer = 6;
    boss.fanTimer = 2.4;
    boss.fanState = 'idle';
    boss.fanLeft = 0;
    boss.summonTimer = 5.5;
    state.boss = { kind: 'maw', name: bossDef.name, entity: boss, maxHp: boss.hp };
  } else {
    const amber = spawnEnemyAt(state, 'helixCore', POLARITY_AMBER, ARENA_WIDTH / 2 - 95, 210);
    const cyan = spawnEnemyAt(state, 'helixCore', POLARITY_CYAN, ARENA_WIDTH / 2 + 95, 210);
    amber.hp = Math.round(totalHp * 0.55);
    amber.maxHp = amber.hp;
    cyan.hp = Math.round(totalHp * 0.45);
    cyan.maxHp = cyan.hp;
    amber.spawnTimer = 0.5;
    cyan.spawnTimer = 0.5;
    state.boss = {
      kind: 'helix',
      name: bossDef.name,
      cores: [amber, cyan],
      maxHp: amber.maxHp + cyan.maxHp,
      cx: ARENA_WIDTH / 2,
      cy: 210,
      angle: 0,
      fireTimer: 0.8,
      fireSide: 0,
      spiralAngle: 0,
      ringTimer: 3.2,
      beamGrazeCooldown: 0,
      enraged: false,
    };
  }
}

export function bossHealth(state) {
  const boss = state.boss;
  if (!boss) return null;
  if (boss.kind === 'helix') {
    const hp = boss.cores.reduce((sum, core) => sum + Math.max(0, core.hp), 0);
    return { name: boss.name, fraction: hp / boss.maxHp };
  }
  if (boss.entity.dead) return null;
  return { name: boss.name, fraction: Math.max(0, boss.entity.hp / boss.maxHp) };
}

export function spawnEnemyAt(state, kind, polarity, x, y, elite) {
  const stats = ENEMY_STATS[kind];
  const isElite = Boolean(elite);
  const enemy = {
    id: nextEntityId++, kind, polarity, elite: isElite, x, y, vx: 0, vy: 0,
    hp: isElite ? Math.ceil(stats.hp * ELITE_TUNING.hpScale) : stats.hp,
    maxHp: isElite ? Math.ceil(stats.hp * ELITE_TUNING.hpScale) : stats.hp,
    radius: isElite ? stats.radius * ELITE_TUNING.radiusScale : stats.radius,
    score: isElite ? stats.score * ELITE_TUNING.scoreScale : stats.score,
    age: 0, spawnTimer: SPAWN_TELEGRAPH_SECONDS, hitFlash: 0, shieldFlare: 0,
    grazeCooldown: 0, phase: state.rng.range(0, Math.PI * 2),
    mode: kind === 'orbiter' ? 'orbit' : kind === 'lancer' || kind === 'sniper' ? 'stalk' : 'chase',
    modeTimer: kind === 'orbiter' ? 2.3 : kind === 'sniper' ? 1.4 : 0,
    aimAngle: 0, spiralAngle: state.rng.range(0, Math.PI * 2), spiralShots: 0,
    blinkTimer: state.rng.range(2.6, 4.2), crossAngle: 0, wallTimer: 3.4,
    wallState: 'idle', gapAngle: 0, fanTimer: 2.0, fanState: 'idle', fanLeft: 0,
    shiftTimer: 6, orbitAngle: angleTo(state.player.x, state.player.y, x, y),
    diveDirectionX: 0, diveDirectionY: 0, fireTimer: state.rng.range(1.2, 2.2),
    burstLeft: 0, burstTimer: 0, ringTimer: 2.2, summonTimer: 4.5,
    chargeTimer: 6.5, chargeState: 'idle', rotation: state.rng.range(0, Math.PI * 2),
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
  const kinds = ['dart', 'weaver', 'orbiter', 'splitter', 'sniper', 'turret', 'mirror', 'lancer', 'dart', 'weaver'];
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
    if (input.modePrevPressed) state.selectedMode = (state.selectedMode + MODES.length - 1) % MODES.length;
    if (input.modeNextPressed) state.selectedMode = (state.selectedMode + 1) % MODES.length;
    if (input.modePick >= 0 && input.modePick < MODES.length) state.selectedMode = input.modePick;
    if (input.startPressed) startRun(state);
    return;
  }
  if (state.screen === SCREEN_OVER) {
    if (input.pausePressed) {
      state.screen = SCREEN_TITLE;
      seedTitleDrift(state);
      return;
    }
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
  state.runTime += dt;
  if (state.mode === 'blitz') {
    state.blitzTimer -= dt;
    if (state.blitzTimer <= 0) {
      state.blitzTimer = 0;
      endRun(state, 'TIME UP — THE CLOCK WINS');
      return;
    }
  }
  if (state.banner) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) state.banner = null;
  }
  if (state.hurtFlash > 0) state.hurtFlash = Math.max(0, state.hurtFlash - dt * 1.6);
  if (state.slowMotionTimer > 0) state.slowMotionTimer -= dt;
  if (state.chainTimer > 0) {
    state.chainTimer -= dt;
    if (state.chainTimer <= 0) {
      state.chainCount = 0;
      state.chainMilestone = 0;
    }
  }
  for (const kind of ['rapid', 'twin', 'magnet', 'scatter', 'chrono', 'arc']) {
    if (state.powerups[kind] > 0) state.powerups[kind] = Math.max(0, state.powerups[kind] - dt);
  }
  const edt = state.powerups.chrono > 0 ? dt * POWERUP_TUNING.chrono.slowScale : dt;

  stepSpawning(state, dt);
  stepPlayer(state, input, dt);
  stepEvent(state, dt);
  stepEnemies(state, edt);
  stepBoss(state, edt);
  stepBullets(state, dt, edt);
  stepPickups(state, dt);
  stepCollisions(state, dt);
  stepWaveFlow(state, dt);
  checkFeats(state);
}

function stepSpawning(state, dt) {
  if (state.spawnQueue.length === 0) return;
  state.spawnTimer -= dt;
  if (state.spawnTimer > 0) return;
  if (state.enemies.length >= MAX_ACTIVE_ENEMIES) return;
  const next = state.spawnQueue.shift();
  spawnEnemyAt(state, next.kind, next.polarity, next.x, next.y, next.elite);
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
    state.swaps++;
    state.lastSwapAt = state.time;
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
    const rapidScale = state.powerups.rapid > 0 ? POWERUP_TUNING.rapid.fireScale : 1;
    player.fireCooldown = PLAYER_TUNING.fireInterval * rapidScale;
    player.recoil = 1;
    player.muzzleFlash = 0.05;
    const offsets = state.powerups.twin > 0 ? [-8, 8] : [0];
    const fans = state.powerups.scatter > 0 ? [-0.17, 0, 0.17] : [0];
    for (const offset of offsets) {
     for (const fan of fans) {
      const spread = state.rng.range(-0.018, 0.018);
      const angle = player.aimAngle + spread + fan;
      const perpX = -Math.sin(player.aimAngle) * offset;
      const perpY = Math.cos(player.aimAngle) * offset;
      state.playerBullets.push({
        id: nextEntityId++,
        x: player.x + Math.cos(player.aimAngle) * 18 + perpX,
        y: player.y + Math.sin(player.aimAngle) * 18 + perpY,
        vx: Math.cos(angle) * PLAYER_TUNING.bulletSpeed,
        vy: Math.sin(angle) * PLAYER_TUNING.bulletSpeed,
        polarity: player.polarity,
        life: PLAYER_TUNING.bulletLife,
      });
     }
    }
    emit(state, { type: 'shoot', polarity: player.polarity, x: player.x, y: player.y, angle: player.aimAngle });
  }

  if (input.bombPressed && state.bombs > 0) {
    state.bombs--;
    state.bombsUsed++;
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
  const speedScale = 1 + Math.min(0.6, state.wave * 0.03);
  for (const enemy of state.enemies) {
    if (enemy.spawnTimer > 0) {
      enemy.spawnTimer -= dt;
      continue;
    }
    enemy.age += dt;
    enemy.rotation += dt * (enemy.kind === 'crown' || enemy.kind === 'maw' || enemy.kind === 'prism' || enemy.kind === 'eclipse' ? 0.35 : 1.4);
    if (enemy.hitFlash > 0) enemy.hitFlash -= dt;
    if (enemy.shieldFlare > 0) enemy.shieldFlare -= dt;
    if (enemy.grazeCooldown > 0) enemy.grazeCooldown -= dt;
    const stats = ENEMY_STATS[enemy.kind];
    const speedMul = enemy.elite ? ELITE_TUNING.speedScale : 1;
    const toPlayer = angleTo(enemy.x, enemy.y, player.x, player.y);
    const dist = distance(enemy.x, enemy.y, player.x, player.y);

    if (enemy.kind === 'dart') {
      const speed = Math.min(245, stats.speed * speedScale) * speedMul;
      enemy.vx = Math.cos(toPlayer) * speed;
      enemy.vy = Math.sin(toPlayer) * speed;
    } else if (enemy.kind === 'weaver') {
      const sway = Math.sin(enemy.age * 5.2 + enemy.phase) * 135;
      enemy.vx = (Math.cos(toPlayer) * stats.speed + Math.cos(toPlayer + Math.PI / 2) * sway) * speedMul;
      enemy.vy = (Math.sin(toPlayer) * stats.speed + Math.sin(toPlayer + Math.PI / 2) * sway) * speedMul;
    } else if (enemy.kind === 'orbiter') {
      stepOrbiter(state, enemy, dt, toPlayer, dist);
    } else if (enemy.kind === 'splitter') {
      enemy.vx = Math.cos(toPlayer) * stats.speed * speedMul;
      enemy.vy = Math.sin(toPlayer) * stats.speed * speedMul;
    } else if (enemy.kind === 'bulwark') {
      const advance = dist > 185 ? stats.speed * speedMul : 0;
      enemy.vx = Math.cos(toPlayer) * advance;
      enemy.vy = Math.sin(toPlayer) * advance;
      stepBulwarkFire(state, enemy, dt, toPlayer);
    } else if (enemy.kind === 'lancer') {
      stepLancer(state, enemy, dt, toPlayer, dist, speedMul);
    } else if (enemy.kind === 'sniper') {
      stepSniper(state, enemy, dt, toPlayer, dist, speedMul);
    } else if (enemy.kind === 'turret') {
      stepTurret(state, enemy, dt, toPlayer, dist);
    } else if (enemy.kind === 'mirror') {
      stepMirror(state, enemy, dt, toPlayer, dist, speedMul);
    } else if (enemy.kind === 'crown') {
      stepCrown(state, enemy, dt, toPlayer);
    } else if (enemy.kind === 'maw') {
      stepMaw(state, enemy, dt, toPlayer, dist);
    } else if (enemy.kind === 'prism') {
      stepPrism(state, enemy, dt, toPlayer);
    } else if (enemy.kind === 'eclipse') {
      stepEclipse(state, enemy, dt, toPlayer, dist);
    } else if (enemy.kind === 'helixCore') {
      enemy.vx = 0;
      enemy.vy = 0;
    }

    if (enemy.kind !== 'orbiter' || enemy.mode !== 'orbit') {
      if (enemy.kind !== 'helixCore') {
        enemy.x += enemy.vx * dt;
        enemy.y += enemy.vy * dt;
      }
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

function stepLancer(state, enemy, dt, toPlayer, dist, speedMul) {
  enemy.modeTimer -= dt;
  if (enemy.mode === 'stalk') {
    const speed = ENEMY_STATS.lancer.speed * speedMul * (dist > 340 ? 1.5 : 0.85);
    enemy.vx = Math.cos(toPlayer) * speed;
    enemy.vy = Math.sin(toPlayer) * speed;
    if (dist < 350 && dist > 90) {
      enemy.mode = 'windup';
      enemy.modeTimer = 0.55;
      emit(state, { type: 'lancerTelegraph', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
    }
  } else if (enemy.mode === 'windup') {
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.diveDirectionX = Math.cos(toPlayer);
    enemy.diveDirectionY = Math.sin(toPlayer);
    if (enemy.modeTimer <= 0) {
      enemy.mode = 'charge';
      enemy.modeTimer = 0.5;
      emit(state, { type: 'lancerCharge', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
    }
  } else if (enemy.mode === 'charge') {
    enemy.vx = enemy.diveDirectionX * 545;
    enemy.vy = enemy.diveDirectionY * 545;
    if (enemy.modeTimer <= 0) {
      enemy.mode = 'recover';
      enemy.modeTimer = 0.9;
    }
  } else {
    enemy.vx = Math.cos(toPlayer) * 38;
    enemy.vy = Math.sin(toPlayer) * 38;
    if (enemy.modeTimer <= 0) enemy.mode = 'stalk';
  }
}

function stepSniper(state, enemy, dt, toPlayer, dist, speedMul) {
  enemy.modeTimer -= dt;
  if (enemy.mode === 'stalk') {
    const want = dist > 430 ? 1 : dist < 300 ? -0.9 : 0;
    const strafe = Math.sin(enemy.age * 0.9 + enemy.phase) * 0.55;
    enemy.vx = (Math.cos(toPlayer) * want + Math.cos(toPlayer + Math.PI / 2) * strafe) * ENEMY_STATS.sniper.speed * speedMul;
    enemy.vy = (Math.sin(toPlayer) * want + Math.sin(toPlayer + Math.PI / 2) * strafe) * ENEMY_STATS.sniper.speed * speedMul;
    if (enemy.modeTimer <= 0 && dist < 560) {
      enemy.mode = 'aim';
      enemy.modeTimer = 1.05;
      enemy.aimAngle = toPlayer;
      emit(state, { type: 'sniperAim', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
    }
  } else if (enemy.mode === 'aim') {
    enemy.vx *= 0.8;
    enemy.vy *= 0.8;
    let diff = toPlayer - enemy.aimAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    enemy.aimAngle += Math.max(-1.9 * dt, Math.min(1.9 * dt, diff));
    if (enemy.modeTimer <= 0) {
      const speed = 545;
      spawnEnemyBulletAt(state, enemy.x, enemy.y, Math.cos(enemy.aimAngle) * speed, Math.sin(enemy.aimAngle) * speed, enemy.polarity, 'sniper');
      emit(state, { type: 'sniperFire', x: enemy.x, y: enemy.y, polarity: enemy.polarity, angle: enemy.aimAngle });
      enemy.mode = 'recover';
      enemy.modeTimer = 1.5;
    }
  } else {
    const side = enemy.phase > Math.PI ? 1 : -1;
    enemy.vx = Math.cos(toPlayer + side * Math.PI / 2) * 120 * speedMul;
    enemy.vy = Math.sin(toPlayer + side * Math.PI / 2) * 120 * speedMul;
    if (enemy.modeTimer <= 0) {
      enemy.mode = 'stalk';
      enemy.modeTimer = 0.7;
    }
  }
}

function stepTurret(state, enemy, dt, toPlayer, dist) {
  const advance = dist > 300 ? ENEMY_STATS.turret.speed : 0;
  enemy.vx = Math.cos(toPlayer) * advance;
  enemy.vy = Math.sin(toPlayer) * advance;
  enemy.fireTimer -= dt;
  if (enemy.fireTimer <= 0) {
    enemy.fireTimer = 0.17;
    enemy.spiralAngle += 0.52;
    enemy.spiralShots++;
    const speed = 168;
    for (const arm of [0, Math.PI]) {
      const angle = enemy.spiralAngle + arm;
      spawnEnemyBulletAt(state, enemy.x, enemy.y, Math.cos(angle) * speed, Math.sin(angle) * speed, enemy.polarity, 'turret');
    }
    if (enemy.spiralShots % 6 === 0) emit(state, { type: 'enemyShoot', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
  }
}

function stepMirror(state, enemy, dt, toPlayer, dist, speedMul) {
  const player = state.player;
  const mirrorX = ARENA_WIDTH - player.x;
  const mirrorY = ARENA_HEIGHT - player.y;
  const toMirror = angleTo(enemy.x, enemy.y, mirrorX, mirrorY);
  const mirrorDist = distance(enemy.x, enemy.y, mirrorX, mirrorY);
  const speed = ENEMY_STATS.mirror.speed * speedMul * (mirrorDist > 240 ? 1.25 : 0.7);
  enemy.vx = Math.cos(toMirror) * speed;
  enemy.vy = Math.sin(toMirror) * speed;
  enemy.blinkTimer -= dt;
  if (enemy.blinkTimer <= 0) {
    enemy.blinkTimer = state.rng.range(2.8, 4.0);
    const fromX = enemy.x;
    const fromY = enemy.y;
    enemy.x = clamp(mirrorX + state.rng.range(-30, 30), ARENA_MARGIN + 30, ARENA_WIDTH - ARENA_MARGIN - 30);
    enemy.y = clamp(mirrorY + state.rng.range(-30, 30), ARENA_MARGIN + 30, ARENA_HEIGHT - ARENA_MARGIN - 30);
    emit(state, { type: 'mirrorBlink', x: enemy.x, y: enemy.y, fromX, fromY, polarity: enemy.polarity });
    for (const fan of [-0.22, 0, 0.22]) {
      const angle = toPlayer + fan;
      spawnEnemyBulletAt(state, enemy.x, enemy.y, Math.cos(angle) * 285, Math.sin(angle) * 285, enemy.polarity, 'mirror');
    }
  }
}

function stepPrism(state, enemy, dt, toPlayer) {
  const hpFraction = enemy.hp / enemy.maxHp;
  const orbitAngle = enemy.age * 0.32;
  const anchorX = ARENA_WIDTH / 2 + Math.cos(orbitAngle) * 215;
  const anchorY = ARENA_HEIGHT / 2 - 90 + Math.sin(orbitAngle) * 85;
  enemy.vx = (anchorX - enemy.x) * 1.1;
  enemy.vy = (anchorY - enemy.y) * 1.1;
  enemy.crossAngle += dt * (hpFraction < 0.25 ? 0.85 : 0.6);
  enemy.fireTimer -= dt;
  if (enemy.fireTimer <= 0) {
    enemy.fireTimer = hpFraction < 0.25 ? 0.1 : 0.13;
    const speed = 185;
    for (let arm = 0; arm < 4; arm++) {
      const angle = enemy.crossAngle + (arm * Math.PI) / 2;
      spawnEnemyBulletAt(state, enemy.x, enemy.y, Math.cos(angle) * speed, Math.sin(angle) * speed, arm % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN, 'prism');
    }
    if (hpFraction < 0.5) {
      for (let arm = 0; arm < 4; arm++) {
        const angle = -enemy.crossAngle * 0.8 + (arm * Math.PI) / 2 + Math.PI / 4;
        spawnEnemyBulletAt(state, enemy.x, enemy.y, Math.cos(angle) * speed * 0.85, Math.sin(angle) * speed * 0.85, arm % 2 === 0 ? POLARITY_CYAN : POLARITY_AMBER, 'prism');
      }
    }
    if (state.rng.chance(0.25)) emit(state, { type: 'enemyShoot', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
  }
  enemy.summonTimer -= dt;
  if (hpFraction < 0.5 && enemy.summonTimer <= 0 && state.enemies.length < MAX_ACTIVE_ENEMIES - 2) {
    enemy.summonTimer = 9;
    const turret = spawnEnemyAt(state, 'turret', state.rng.chance(0.5) ? POLARITY_AMBER : POLARITY_CYAN, enemy.x + state.rng.range(-160, 160), enemy.y + 120);
    turret.spawnTimer = 0.4;
    emit(state, { type: 'bossSummon', x: enemy.x, y: enemy.y });
  }
}

function stepEclipse(state, enemy, dt, toPlayer, dist) {
  const hpFraction = enemy.hp / enemy.maxHp;
  const anchorX = ARENA_WIDTH / 2 + Math.sin(enemy.age * 0.4) * 250;
  const anchorY = 165 + Math.sin(enemy.age * 0.7) * 30;
  enemy.vx = (anchorX - enemy.x) * 0.9;
  enemy.vy = (anchorY - enemy.y) * 0.9;

  enemy.wallTimer -= dt;
  if (enemy.wallState === 'telegraph') {
    if (enemy.wallTimer <= 0) {
      enemy.wallState = 'idle';
      enemy.wallTimer = hpFraction < 0.4 ? 3.6 : 4.4;
      const count = 30;
      const speed = 148;
      const gapHalf = 0.42;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        let diff = Math.abs(angle - enemy.gapAngle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < gapHalf) continue;
        spawnEnemyBulletAt(state, enemy.x, enemy.y, Math.cos(angle) * speed, Math.sin(angle) * speed, enemy.polarity, 'eclipse');
      }
      enemy.polarity = 1 - enemy.polarity;
      emit(state, { type: 'bossWall', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
    }
  } else if (enemy.wallTimer <= 0) {
    enemy.wallState = 'telegraph';
    enemy.wallTimer = 0.7;
    enemy.gapAngle = state.rng.range(0, Math.PI * 2);
    emit(state, { type: 'bossWallTelegraph', x: enemy.x, y: enemy.y });
  }

  enemy.fanTimer -= dt;
  if (enemy.fanTimer <= 0) {
    enemy.fanTimer = hpFraction < 0.4 ? 1.9 : 2.5;
    for (let i = 0; i < 5; i++) {
      const angle = toPlayer + (i - 2) * 0.12;
      spawnEnemyBulletAt(state, enemy.x, enemy.y, Math.cos(angle) * 250, Math.sin(angle) * 250, enemy.polarity, 'eclipse');
    }
    emit(state, { type: 'bossFan', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
  }

  enemy.summonTimer -= dt;
  if (hpFraction < 0.4 && enemy.summonTimer <= 0 && state.enemies.length < MAX_ACTIVE_ENEMIES - 2) {
    enemy.summonTimer = 8;
    const sniper = spawnEnemyAt(state, 'sniper', state.rng.chance(0.5) ? POLARITY_AMBER : POLARITY_CYAN, enemy.x + state.rng.range(-220, 220), enemy.y + 90);
    sniper.spawnTimer = 0.4;
    emit(state, { type: 'bossSummon', x: enemy.x, y: enemy.y });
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
    const rings = hpFraction < 0.35 ? [1, 0.82] : [1];
    for (const scale of rings) {
      for (let i = 0; i < count; i++) {
        const angle = offset + (scale < 1 ? Math.PI / count : 0) + (i / count) * Math.PI * 2;
        spawnEnemyBulletAt(state, enemy.x, enemy.y, Math.cos(angle) * speed * scale, Math.sin(angle) * speed * scale, (i + (scale < 1 ? 1 : 0)) % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN, 'crown');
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
}

function stepMaw(state, enemy, dt, toPlayer, dist) {
  const hpFraction = enemy.hp / enemy.maxHp;

  enemy.shiftTimer -= dt;
  if (enemy.shiftTimer <= 0) {
    enemy.shiftTimer = hpFraction < 0.4 ? 4.5 : 6;
    enemy.polarity = enemy.polarity === POLARITY_AMBER ? POLARITY_CYAN : POLARITY_AMBER;
    emit(state, { type: 'bossShift', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
  }

  if (enemy.chargeState === 'telegraph') {
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.chargeTimer -= dt;
    if (enemy.chargeTimer <= 0) {
      enemy.chargeState = 'charging';
      enemy.chargeTimer = 0.7;
      enemy.diveDirectionX = Math.cos(toPlayer);
      enemy.diveDirectionY = Math.sin(toPlayer);
    }
    return;
  }
  if (enemy.chargeState === 'charging') {
    enemy.vx = enemy.diveDirectionX * 315;
    enemy.vy = enemy.diveDirectionY * 315;
    enemy.chargeTimer -= dt;
    if (enemy.chargeTimer <= 0) {
      enemy.chargeState = 'idle';
      enemy.chargeTimer = hpFraction < 0.4 ? 4.2 : 6.5;
    }
    return;
  }

  const drift = dist > 230 ? ENEMY_STATS.maw.speed : ENEMY_STATS.maw.speed * 0.35;
  enemy.vx = Math.cos(toPlayer) * drift;
  enemy.vy = Math.sin(toPlayer) * drift;

  enemy.fanTimer -= dt;
  if (enemy.fanState === 'telegraph') {
    if (enemy.fanTimer <= 0) {
      enemy.fanState = 'idle';
      enemy.fanTimer = hpFraction < 0.4 ? 2.2 : 2.9;
      const fans = hpFraction < 0.4 ? 2 : 1;
      for (let f = 0; f < fans; f++) {
        const base = toPlayer + (f === 0 ? 0 : 0.18);
        for (let i = 0; i < 9; i++) {
          const angle = base + (i - 4) * 0.13;
          spawnEnemyBulletAt(state, enemy.x, enemy.y, Math.cos(angle) * 235, Math.sin(angle) * 235, (i + f) % 2 === 0 ? enemy.polarity : 1 - enemy.polarity, 'maw');
        }
      }
      emit(state, { type: 'bossFan', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
    }
  } else if (enemy.fanTimer <= 0) {
    enemy.fanState = 'telegraph';
    enemy.fanTimer = 0.5;
    emit(state, { type: 'bossFanTelegraph', x: enemy.x, y: enemy.y });
  }

  enemy.summonTimer -= dt;
  if (enemy.summonTimer <= 0 && state.enemies.length < MAX_ACTIVE_ENEMIES - 2) {
    enemy.summonTimer = 6.0;
    for (let i = 0; i < 2; i++) {
      const dart = spawnEnemyAt(state, 'dart', i % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN, enemy.x + (i === 0 ? -90 : 90), enemy.y + 30);
      dart.spawnTimer = 0.4;
    }
    emit(state, { type: 'bossSummon', x: enemy.x, y: enemy.y });
  }

  enemy.chargeTimer -= dt;
  if (enemy.chargeTimer <= 0 && hpFraction < 0.75) {
    enemy.chargeState = 'telegraph';
    enemy.chargeTimer = 0.6;
    emit(state, { type: 'bossChargeTelegraph', x: enemy.x, y: enemy.y, angle: toPlayer });
  }
}

function stepBoss(state, dt) {
  const boss = state.boss;
  if (!boss || boss.kind !== 'helix') return;
  const player = state.player;
  const alive = boss.cores.filter((core) => !core.dead);
  if (alive.length === 0) return;

  if (boss.beamGrazeCooldown > 0) boss.beamGrazeCooldown -= dt;

  const t = state.time;
  const targetX = ARENA_WIDTH / 2 + Math.sin(t * 0.31) * 260;
  const targetY = 250 + Math.sin(t * 0.53) * 90;
  boss.cx += (targetX - boss.cx) * Math.min(1, dt * 0.7);
  boss.cy += (targetY - boss.cy) * Math.min(1, dt * 0.7);
  boss.angle += dt * (boss.enraged ? 1.15 : 0.72);

  const orbitRadius = 98;
  boss.cores.forEach((core, i) => {
    if (core.dead) return;
    const a = boss.angle + i * Math.PI;
    core.x = boss.cx + Math.cos(a) * orbitRadius;
    core.y = boss.cy + Math.sin(a) * orbitRadius * 0.72;
    core.rotation += dt * 2.2;
  });

  boss.fireTimer -= dt;
  if (boss.fireTimer <= 0) {
    boss.fireTimer = boss.enraged ? 0.09 : 0.14;
    const core = alive[boss.fireSide % alive.length];
    boss.fireSide++;
    boss.spiralAngle += 0.62;
    spawnEnemyBulletAt(state, core.x, core.y, Math.cos(boss.spiralAngle) * 175, Math.sin(boss.spiralAngle) * 175, core.polarity, 'helixCore');
    emit(state, { type: 'enemyShoot', x: core.x, y: core.y, polarity: core.polarity });
  }

  if (boss.enraged) {
    boss.ringTimer -= dt;
    if (boss.ringTimer <= 0) {
      boss.ringTimer = 3.0;
      const core = alive[0];
      const count = 16;
      const offset = state.rng.range(0, Math.PI * 2);
      for (let i = 0; i < count; i++) {
        const angle = offset + (i / count) * Math.PI * 2;
        spawnEnemyBulletAt(state, core.x, core.y, Math.cos(angle) * 155, Math.sin(angle) * 155, core.polarity, 'helixCore');
      }
      emit(state, { type: 'bossRing', x: core.x, y: core.y });
    }
  }
}

function separateEnemies(state) {
  const list = state.enemies;
  const immovable = (e) => e.kind === 'crown' || e.kind === 'maw' || e.kind === 'helixCore' || e.kind === 'prism' || e.kind === 'eclipse' || e.kind === 'turret';
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a.spawnTimer > 0 || b.spawnTimer > 0) continue;
      if (immovable(a) || immovable(b)) continue;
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

function stepBullets(state, dt, edt) {
  const enemyDt = edt === undefined ? dt : edt;
  for (const bullet of state.playerBullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
  }
  state.playerBullets = state.playerBullets.filter(
    (b) => b.life > 0 && b.x > 0 && b.x < ARENA_WIDTH && b.y > 0 && b.y < ARENA_HEIGHT,
  );
  for (const bullet of state.enemyBullets) {
    bullet.x += bullet.vx * enemyDt;
    bullet.y += bullet.vy * enemyDt;
    bullet.age += enemyDt;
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
  if (enemy.elite) state.elitesDown++;
  if (state.event) state.eventKills++;
  feedChain(state);
  if (matching) state.polarityBreaks++;
  if (source === 'dash') state.dashKills++;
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
    elite: enemy.elite,
    points: award.points,
    multiplier: award.multiplier,
    matching,
    source,
  });
  if (matching && source === 'bullet' && state.time - state.lastSwapAt <= PLAYER_TUNING.perfectSwapWindow) {
    state.perfectSwaps++;
    const bonus = addScore(state, PLAYER_TUNING.perfectSwapBonus, enemy.x, enemy.y, 'PERFECT SWAP');
    emit(state, { type: 'perfectSwap', x: enemy.x, y: enemy.y, points: bonus.points, polarity: enemy.polarity });
  }
  if (enemy.kind === 'splitter') {
    for (let i = 0; i < 3; i++) {
      const angle = enemy.rotation + (i / 3) * Math.PI * 2;
      const dart = spawnEnemyAt(state, 'dart', enemy.polarity, enemy.x + Math.cos(angle) * 28, enemy.y + Math.sin(angle) * 28);
      dart.spawnTimer = 0.18;
      dart.vx = Math.cos(angle) * 120;
      dart.vy = Math.sin(angle) * 120;
    }
    emit(state, { type: 'split', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
  }
  if (enemy.kind === 'crown' || enemy.kind === 'maw' || enemy.kind === 'prism' || enemy.kind === 'eclipse') {
    bossDown(state, enemy);
  } else if (enemy.kind === 'helixCore') {
    const boss = state.boss;
    const survivor = boss && boss.cores.find((core) => !core.dead);
    if (survivor) {
      boss.enraged = true;
      emit(state, { type: 'bossEnrage', x: survivor.x, y: survivor.y, polarity: survivor.polarity });
      dropPowerup(state, enemy.x, enemy.y);
    } else {
      bossDown(state, enemy);
    }
  } else if (enemy.elite) {
    dropPowerup(state, enemy.x, enemy.y);
  } else {
    maybeDropPickup(state, enemy);
  }
}

function bossDown(state, enemy) {
  state.boss = null;
  state.bossesDown++;
  state.slowMotionTimer = 0.6;
  emit(state, { type: 'bossDie', x: enemy.x, y: enemy.y });
  dropPickup(state, 'bomb', enemy.x - 50, enemy.y);
  dropPickup(state, 'shard', enemy.x + 50, enemy.y);
  dropPowerup(state, enemy.x - 20, enemy.y + 30);
  dropPowerup(state, enemy.x + 20, enemy.y + 30);
}

function maybeDropPickup(state, enemy) {
  if (enemy.kind === 'bulwark') {
    if (state.rng.chance(0.55)) dropPowerup(state, enemy.x, enemy.y);
    else dropPickup(state, state.rng.chance(0.5) ? 'bomb' : 'shard', enemy.x, enemy.y);
    return;
  }
  const roll = state.rng.next();
  if (roll < 0.16) dropPickup(state, 'core', enemy.x, enemy.y);
  else if (roll < 0.215) dropPickup(state, 'shard', enemy.x, enemy.y);
  else if (roll < 0.255) dropPickup(state, 'bomb', enemy.x, enemy.y);
  else if (roll < 0.275) dropPowerup(state, enemy.x, enemy.y);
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

function dropPowerup(state, x, y) {
  const kind = POWERUP_KINDS[state.rng.int(0, POWERUP_KINDS.length - 1)];
  dropPickup(state, 'power:' + kind, x, y);
}

function stepPickups(state, dt) {
  const player = state.player;
  const magnetRadius = PLAYER_TUNING.magnetRadius * (state.powerups.magnet > 0 ? POWERUP_TUNING.magnet.radiusScale : 1);
  for (const pickup of state.pickups) {
    pickup.age += dt;
    if (player.alive) {
      const dist = distance(pickup.x, pickup.y, player.x, player.y);
      if (dist < magnetRadius && dist > 1) {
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

function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  let t = lengthSq > 0 ? ((px - ax) * dx + (py - ay) * dy) / lengthSq : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

function stepCollisions(state, dt) {
  const player = state.player;

  for (const bullet of state.playerBullets) {
    for (const enemy of state.enemies) {
      if (enemy.dead || enemy.spawnTimer > 0) continue;
      if (distance(bullet.x, bullet.y, enemy.x, enemy.y) < enemy.radius + 6) {
        bullet.life = 0;
        const hitX = enemy.x;
        const hitY = enemy.y;
        damageEnemy(state, enemy, 1, bullet.polarity, 'bullet');
        if (state.powerups.arc > 0) {
          let target = null;
          let targetDist = POWERUP_TUNING.arc.chainRange;
          for (const other of state.enemies) {
            if (other === enemy || other.dead || other.spawnTimer > 0) continue;
            const d = distance(hitX, hitY, other.x, other.y);
            if (d < targetDist) {
              targetDist = d;
              target = other;
            }
          }
          if (target) {
            emit(state, { type: 'arcZap', x: hitX, y: hitY, x2: target.x, y2: target.y, polarity: bullet.polarity });
            damageEnemy(state, target, 1, bullet.polarity, 'bullet');
          }
        }
        break;
      }
    }
  }
  state.playerBullets = state.playerBullets.filter((b) => b.life > 0);
  state.enemies = state.enemies.filter((enemy) => !enemy.dead);

  if (!player.alive) return;
  const dashing = player.dashTimer > 0;
  const untouchable = player.invulnerableTimer > 0;

  for (const bullet of state.enemyBullets) {
    const dist = distance(bullet.x, bullet.y, player.x, player.y);
    if (!bullet.grazed && dist < PLAYER_TUNING.grazeRadius && dist >= player.radius + bullet.radius) {
      bullet.grazed = true;
      registerGraze(state, bullet.x, bullet.y);
    }
    if (!untouchable && !dashing && dist < player.radius + bullet.radius - 2) {
      bullet.age = 999;
      tryKillPlayer(state, DEATH_CAUSES[bullet.sourceKind] || DEATH_CAUSES.bullet);
      break;
    }
  }
  state.enemyBullets = state.enemyBullets.filter((b) => b.age < 900);
  if (!player.alive) return;

  const boss = state.boss;
  if (boss && boss.kind === 'helix' && boss.cores.every((core) => !core.dead)) {
    const [a, b] = boss.cores;
    const dist = segmentDistance(player.x, player.y, a.x, a.y, b.x, b.y);
    if (dist < PLAYER_TUNING.grazeRadius && boss.beamGrazeCooldown <= 0) {
      boss.beamGrazeCooldown = 0.9;
      registerGraze(state, player.x, player.y - 20);
    }
    if (!untouchable && !dashing && dist < player.radius + 8) {
      tryKillPlayer(state, DEATH_CAUSES.helixBeam);
      if (!player.alive) return;
    }
  }

  for (const enemy of [...state.enemies]) {
    if (enemy.spawnTimer > 0) continue;
    const dist = distance(enemy.x, enemy.y, player.x, player.y);
    if (dashing && dist < enemy.radius + player.radius + 6) {
      const isBossBody = enemy.kind === 'crown' || enemy.kind === 'maw' || enemy.kind === 'prism' || enemy.kind === 'eclipse' || enemy.kind === 'helixCore';
      if (isBossBody) {
        damageEnemy(state, enemy, 4, enemy.polarity, 'dash');
        emit(state, { type: 'dashKill', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
        continue;
      }
      killEnemy(state, enemy, true, 'dash');
      emit(state, { type: 'dashKill', x: enemy.x, y: enemy.y, polarity: enemy.polarity });
      continue;
    }
    if (dist < enemy.radius + PLAYER_TUNING.grazeRadius - 12 && enemy.grazeCooldown <= 0 && dist >= enemy.radius + player.radius) {
      enemy.grazeCooldown = 0.9;
      registerGraze(state, enemy.x, enemy.y);
    }
    if (!untouchable && !dashing && dist < enemy.radius + player.radius - 3) {
      tryKillPlayer(state, DEATH_CAUSES[enemy.kind] || DEATH_CAUSES.bullet);
      break;
    }
  }
  state.enemies = state.enemies.filter((enemy) => !enemy.dead);
  if (!player.alive) return;

  for (const pickup of state.pickups) {
    if (distance(pickup.x, pickup.y, player.x, player.y) < PLAYER_TUNING.pickupRadius + 8) {
      pickup.age = 999;
      collectPickup(state, pickup);
    }
  }
  state.pickups = state.pickups.filter((pickup) => pickup.age < 900);
}

function registerGraze(state, x, y) {
  state.grazes++;
  feedChain(state);
  const award = addScore(state, 10, x, y, 'GRAZE');
  emit(state, { type: 'graze', x, y, points: award.points, multiplier: award.multiplier });
}

function collectPickup(state, pickup) {
  if (pickup.kind.startsWith('power:')) {
    const kind = pickup.kind.slice(6);
    state.powerupsTaken++;
    if (kind === 'phoenix') {
      if (state.powerups.phoenix >= 2) {
        state.score += 300;
        emit(state, { type: 'powerup', kind, x: pickup.x, y: pickup.y, points: 300 });
      } else {
        state.powerups.phoenix++;
        emit(state, { type: 'powerup', kind, x: pickup.x, y: pickup.y, points: 0 });
      }
    } else if (kind === 'aegis') {
      if (state.powerups.aegis) {
        state.score += 300;
        emit(state, { type: 'powerup', kind, x: pickup.x, y: pickup.y, points: 300 });
      } else {
        state.powerups.aegis = true;
        emit(state, { type: 'powerup', kind, x: pickup.x, y: pickup.y, points: 0 });
      }
    } else {
      state.powerups[kind] = POWERUP_TUNING[kind].seconds;
      emit(state, { type: 'powerup', kind, x: pickup.x, y: pickup.y, points: 0 });
    }
    return;
  }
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

function tryKillPlayer(state, cause) {
  const player = state.player;
  if (state.powerups.phoenix > 0) {
    state.powerups.phoenix--;
    state.waveDamageTaken = true;
    player.invulnerableTimer = Math.max(player.invulnerableTimer, 1.5);
    state.enemyBullets = state.enemyBullets.filter(
      (bullet) => distance(bullet.x, bullet.y, player.x, player.y) > 230,
    );
    emit(state, { type: 'phoenixSave', x: player.x, y: player.y, polarity: player.polarity });
    return;
  }
  if (state.powerups.aegis) {
    state.powerups.aegis = false;
    state.waveDamageTaken = true;
    player.invulnerableTimer = Math.max(player.invulnerableTimer, 1.5);
    state.enemyBullets = state.enemyBullets.filter(
      (bullet) => distance(bullet.x, bullet.y, player.x, player.y) > 230,
    );
    emit(state, { type: 'aegisSave', x: player.x, y: player.y, polarity: player.polarity });
    return;
  }
  killPlayer(state, cause);
}

function killPlayer(state, cause) {
  const player = state.player;
  player.alive = false;
  state.waveDamageTaken = true;
  state.lastDeathCause = cause;
  state.hurtFlash = 1;
  state.slowMotionTimer = 0.55;
  state.chainCount = 0;
  state.chainTimer = 0;
  state.chainMilestone = 0;
  emit(state, { type: 'playerHit', x: player.x, y: player.y, cause, polarity: player.polarity });
  if (state.mode === 'blitz') {
    state.blitzTimer = Math.max(0, state.blitzTimer - 3);
    if (state.blitzTimer > 0) {
      state.respawnTimer = PLAYER_TUNING.respawnDelay;
    } else {
      endRun(state, cause);
    }
    return;
  }
  state.lives--;
  if (state.lives > 0) {
    state.respawnTimer = PLAYER_TUNING.respawnDelay;
  } else {
    endRun(state, cause);
  }
}

function endRun(state, cause) {
  state.finalScore = state.score;
  if (state.score > (state.modeBests[state.mode] || 0)) state.modeBests[state.mode] = state.score;
  state.best = state.modeBests[state.mode];
  state.screen = SCREEN_OVER;
  emit(state, { type: 'gameOver', score: state.finalScore, cause });
}

function stepWaveFlow(state, dt) {
  state.waveTime += dt;
  if (state.intermissionTimer > 0) {
    state.intermissionTimer -= dt;
    if (state.intermissionTimer <= 0) beginWave(state, state.wave + 1);
    return;
  }
  if (state.mode === 'blitz' && state.waveTime > 15 && state.screen === SCREEN_PLAYING) {
    beginWave(state, state.wave + 1);
    return;
  }
  const cleared = state.spawnQueue.length === 0 && state.enemies.length === 0 && state.screen === SCREEN_PLAYING;
  if (!cleared) return;
  let bonus = state.mode === 'bossrush' ? 500 * state.wave : 100 * state.wave;
  if (!state.waveDamageTaken) {
    bonus += 250;
    state.flawlessWaves++;
  }
  bonus += Math.max(0, 220 - Math.floor(state.waveTime) * 3);
  if (state.event && state.event.id === 'gold') bonus *= 2;
  state.score += bonus;
  const wait = state.mode === 'bossrush' ? 1.6 : INTERMISSION_SECONDS;
  state.banner = {
    title: state.mode === 'bossrush' ? 'BOSS DOWN' : 'WAVE CLEAR',
    subtitle: '+' + bonus + (state.waveDamageTaken ? '' : '  FLAWLESS +250'),
    timer: wait,
    total: wait,
  };
  state.intermissionTimer = wait;
  emit(state, { type: 'waveClear', wave: state.wave, bonus });
}

export function hashState(state) {
  const parts = [
    state.screen, state.mode, state.score, state.wave, state.lives, state.kills,
    state.grazes, state.bossesDown, state.featsEarned.length, state.enemies.length,
    state.rng.state, Math.round(state.player.x * 10), Math.round(state.player.y * 10),
  ];
  let hash = 2166136261;
  const text = parts.join('|');
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
