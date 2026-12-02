// POLARITY DRIFT v4 simulation: polarity-matched gunfire, 12 foes, 8 bosses, graze-chain scoring with 4 milestones, 12 power-ups, 6 arena events, 4 modes, 40 feats, wave-clear upgrade draft (40 levels) and the bank-40 POLARITY NOVA ultimate. Pure and DOM-free — browser, shots and bot share it.
import {
  ARENA_HEIGHT, ARENA_MARGIN, ARENA_WIDTH, BLITZ_SECONDS, DEATH_CAUSES,
  ELITE_TUNING, ENEMY_STATS, EVENTS, EVENT_SECONDS, FEATS, FORMATIONS,
  INTERMISSION_SECONDS, MAX_ACTIVE_ENEMIES, MODES, PLAYER_TUNING, POLARITY_AMBER,
  POLARITY_CYAN, POWERUP_KINDS, POWERUP_TUNING, SPAWN_TELEGRAPH_SECONDS,
  TIMED_KINDS, ULTIMATE_TUNING, UPGRADES, UPGRADE_PER,
} from './config.js';
import { bossForWave, bossHitPoints, buildWaveQueue, isBossWave } from './enemies.js'; import { angleTo, clamp, createRng, distance } from './random.js'; const TAU = Math.PI * 2;
export const SCREEN_TITLE = 'title'; export const SCREEN_PLAYING = 'playing'; export const SCREEN_OVER = 'over'; let nextEntityId = 1;
const RUN_COUNTERS = ['score', 'finalScore', 'shards', 'chainCount', 'chainTimer', 'chainMilestone', 'kills', 'grazes', 'dashKills', 'polarityBreaks', 'perfectSwaps', 'bossesDown', 'flawlessWaves', 'swaps', 'bombsUsed', 'powerupsTaken', 'elitesDown', 'eventsSurvived', 'eventKills', 'ultimatesUsed', 'upgradePicks', 'bladeKills', 'siphonKills', 'novaKills', 'championsDown', 'minesDown', 'carriersDown', 'ultCharge', 'runTime', 'eventIndex', 'respawnTimer', 'hurtFlash', 'slowMotionTimer'];
export function createWorld(seed) {
  const state = {
    seed, rng: createRng(seed), screen: SCREEN_TITLE, paused: false, time: 0, best: 0, wave: 1, waveTime: 0,
    waveDamageTaken: false, lives: PLAYER_TUNING.startLives, bombs: PLAYER_TUNING.startBombs, maxMultiplier: 1,
    featsEarned: [], lastSwapAt: -99, upgrades: freshUpgrades(), draft: null, powerups: freshPowerups(),
    mode: 'endless', selectedMode: 0, modeBests: { endless: 0, bossrush: 0, blitz: 0, iron: 0 },
    blitzTimer: 0, event: null, lastDeathCause: '', player: freshPlayer(), enemies: [], playerBullets: [],
    enemyBullets: [], pickups: [], spawnQueue: [], spawnTimer: 0, intermissionTimer: 0, banner: null,
    boss: null, events: [], titleDriftTimer: 0,
  };
  for (const key of RUN_COUNTERS) state[key] = 0;
  seedTitleDrift(state);
  return state;
}
function freshPowerups() {
  return { rapid: 0, twin: 0, magnet: 0, aegis: false, scatter: 0, chrono: 0, arc: 0, phoenix: 0, overdrive: 0, orbit: 0, siphon: 0, nova: 0 };
}
function freshUpgrades() { return Object.fromEntries(UPGRADES.map((u) => [u.id, 0])); }
export function chainWindowOf(state) { return PLAYER_TUNING.chainWindow + UPGRADE_PER.chain * state.upgrades.chain; }
export function grazeRadiusOf(state) { return PLAYER_TUNING.grazeRadius + UPGRADE_PER.graze * state.upgrades.graze; }
export function totalUpgradeLevels(state) { return UPGRADES.reduce((n, u) => n + state.upgrades[u.id], 0); }
function freshPlayer() {
  return {
    x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2, vx: 0, vy: 0, radius: PLAYER_TUNING.radius, polarity: POLARITY_AMBER,
    aimAngle: -Math.PI / 2, fireCooldown: 0, dashCooldown: 0, dashTimer: 0, dashDirectionX: 1, dashDirectionY: 0,
    invulnerableTimer: 0, alive: true, recoil: 0, muzzleFlash: 0,
  };
}
export function currentMultiplier(state) { const step = Math.floor(state.chainCount / PLAYER_TUNING.chainPerStep); return clamp(1 + step, 1, PLAYER_TUNING.maxMultiplier); }
function emit(state, event) { state.events.push(event); }
function ev(state, type, fields) {
  state.events.push({ type, ...fields });
}
function evAt(state, type, enemy, extra) {
  state.events.push({ type, x: enemy.x, y: enemy.y, polarity: enemy.polarity, ...extra });
}
function addScore(state, basePoints, x, y, label) {
  const multiplier = currentMultiplier(state); let bonus = state.event && state.event.id === 'gold' ? 2 : 1;
  if (state.event && state.event.id === 'frenzy') bonus *= 1.5; if (state.mode === 'iron') bonus *= 1.5; const points = Math.round(basePoints * multiplier * bonus);
  state.score += points;
  return { points, multiplier, x, y, label };
}
function feedChain(state) {
  state.chainCount++; state.chainTimer = chainWindowOf(state); const multiplier = currentMultiplier(state); if (multiplier > state.maxMultiplier) state.maxMultiplier = multiplier;
  for (const mark of [3, 5, 7, 9]) { // four combo milestones
    if (multiplier >= mark && state.chainMilestone < mark) {
      state.chainMilestone = mark; ev(state, 'chainMilestone', { multiplier: mark, x: state.player.x, y: state.player.y });
    }
  }
}
function bankUltimate(state, amount) {
  if (state.ultCharge >= ULTIMATE_TUNING.bank) return; state.ultCharge = Math.min(ULTIMATE_TUNING.bank, state.ultCharge + amount);
  if (state.ultCharge >= ULTIMATE_TUNING.bank) {
    ev(state, 'ultReady', { x: state.player.x, y: state.player.y });
  }
}
function checkFeats(state) {
  for (const feat of FEATS) {
    if (state.featsEarned.includes(feat.id)) continue; const value = state[feat.counter] || 0;
    if (value >= feat.need) {
      state.featsEarned.push(feat.id); ev(state, 'feat', { id: feat.id, name: feat.name, x: state.player.x, y: state.player.y - 70 });
    }
  }
}
export function startRun(state, modeId) {
  state.mode = modeId || (state.screen === SCREEN_TITLE ? MODES[state.selectedMode].id : state.mode || 'endless'); state.best = state.modeBests[state.mode] || 0;
  for (const key of RUN_COUNTERS) state[key] = 0;
  state.lives = state.mode === 'iron' ? 1 : PLAYER_TUNING.startLives; state.bombs = PLAYER_TUNING.startBombs; state.maxMultiplier = 1;
  state.upgrades = freshUpgrades(); state.draft = null; state.featsEarned = []; state.lastSwapAt = -99; state.powerups = freshPowerups();
  state.blitzTimer = state.mode === 'blitz' ? BLITZ_SECONDS : 0; state.event = null; state.lastDeathCause = ''; state.player = freshPlayer(); state.enemies = [];
  state.playerBullets = []; state.enemyBullets = []; state.pickups = []; state.boss = null; state.paused = false; state.screen = SCREEN_PLAYING; beginWave(state, 1);
}
function beginWave(state, wave) {
  state.wave = wave; state.waveTime = 0; state.waveDamageTaken = false; state.spawnQueue = buildWaveQueue(wave, state.rng, state.mode); state.spawnTimer = 0.7; state.intermissionTimer = 0;
  if (isBossWave(wave, state.mode)) {
    const bossDef = bossForWave(wave, state.mode); spawnBoss(state, bossDef, wave); const rush = state.mode === 'bossrush';
    state.banner = {
      title: bossDef.name,
      subtitle: rush ? 'BOSS RUSH #' + wave + ' — ' + bossDef.subtitle : bossDef.subtitle,
      timer: 2.6, total: 2.6, boss: true,
    };
    ev(state, 'bossAlarm', { wave });
  } else {
    state.banner = { title: 'WAVE ' + wave, subtitle: waveSubtitle(wave) + ' · ' + FORMATIONS[wave % 8] + ' FORMATION', timer: 2.0, total: 2.0 }; if (wave >= 4 && wave % 3 === 1) startEvent(state);
  }
  ev(state, 'waveStart', { wave });
}
export function startEvent(state, forcedId) {
  const def = forcedId ? EVENTS.find((e) => e.id === forcedId) : EVENTS[state.eventIndex % EVENTS.length]; state.eventIndex++;
  state.event = { id: def.id, name: def.name, tag: def.tag, timer: EVENT_SECONDS, tickTimer: def.id === 'storm' ? 1.2 : 0.5, ringRadius: 560 };
  state.banner = { title: def.name, subtitle: def.tag, timer: 2.4, total: 2.4, event: true }; ev(state, 'eventStart', { id: def.id, x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 });
}
const STORM_PROOF = new Set(['crown', 'maw', 'prism', 'eclipse', 'helixCore', 'serpent', 'bastion', 'conductor']);
function stepEvent(state, dt) {
  const event = state.event; if (!event) return; event.timer -= dt;
  if (event.timer <= 0) {
    state.event = null; state.eventsSurvived++; ev(state, 'eventEnd', { id: event.id, x: state.player.x, y: state.player.y });
    return;
  }
  event.tickTimer -= dt;
  if (event.id === 'storm' && event.tickTimer <= 0) {
    event.tickTimer = 2.4;
    for (const enemy of state.enemies) {
      if (STORM_PROOF.has(enemy.kind)) continue; enemy.polarity = 1 - enemy.polarity;
    }
    ev(state, 'stormFlip', { x: state.player.x, y: state.player.y, polarity: state.player.polarity });
  } else if (event.id === 'rain' && event.tickTimer <= 0) {
    event.tickTimer = 0.85;
    for (let i = 0; i < 6; i++) {
      const x = state.rng.range(ARENA_MARGIN + 30, ARENA_WIDTH - ARENA_MARGIN - 30);
      spawnEnemyBulletAt(state, x, ARENA_MARGIN + 8, state.rng.range(-45, 45), state.rng.range(235, 315), state.rng.chance(0.5) ? POLARITY_AMBER : POLARITY_CYAN, 'rain');
    }
    ev(state, 'rainVolley', { x: ARENA_WIDTH / 2, y: 80 });
  } else if (event.id === 'ring') {
    event.ringRadius = Math.max(270, event.ringRadius - dt * 48); const player = state.player;
    if (player.alive) {
      const dx = player.x - ARENA_WIDTH / 2; const dy = player.y - ARENA_HEIGHT / 2; const dist = Math.hypot(dx, dy);
      if (dist > event.ringRadius) { player.x = ARENA_WIDTH / 2 + (dx / dist) * event.ringRadius; player.y = ARENA_HEIGHT / 2 + (dy / dist) * event.ringRadius; }
    }
  } else if (event.id === 'gravity') {
    const pull = 46 * dt;
    const drift = (body) => {
      const dx = ARENA_WIDTH / 2 - body.x; const dy = ARENA_HEIGHT / 2 - body.y; const dist = Math.hypot(dx, dy);
      if (dist > 30) { body.x += (dx / dist) * pull; body.y += (dy / dist) * pull; }
    };
    if (state.player.alive) drift(state.player);
    for (const enemy of state.enemies) {
      if (enemy.kind === 'helixCore') continue; drift(enemy);
    }
  }
}
const WAVE_SUBTITLES = [
  'MATCH THE COLOUR — SPACE SWAPS', 'WEAVERS INBOUND', 'ORBITERS CIRCLE THEN DIVE', 'SPLITTERS BREAK INTO DARTS',
  'BULWARK SHIELDS ONLY BREAK TO MATCHING FIRE', 'LANCERS TELEGRAPH THEN CHARGE', 'SNIPERS AIM — KEEP MOVING',
  'VORTEX TURRETS SPIRAL FIRE', 'MIRRORS BLINK AND FAN FIRE', 'DRIFT MINES BURST INTO RINGS',
  'CARRIERS LAUNCH DARTS — SINK THEM', 'SPITTERS VOLLEY — KEEP MOVING',
];
function waveSubtitle(wave) { return WAVE_SUBTITLES[wave - 1] || 'GRAZE DANGER TO FEED THE CHAIN'; }
const BOSS_SPAWNS = { // polarity, x, y, hp scale, field overrides
  crown: [POLARITY_CYAN, ARENA_WIDTH / 2, 140, 1, {}],
  prism: [POLARITY_AMBER, ARENA_WIDTH / 2, 190, 1.1, { crossAngle: 0, fireTimer: 0.4, summonTimer: 9 }],
  eclipse: [POLARITY_CYAN, ARENA_WIDTH / 2, 170, 1.25, { wallTimer: 3.4, wallState: 'idle', gapAngle: 0, fanTimer: 2.0, summonTimer: 8 }],
  maw: [POLARITY_AMBER, ARENA_WIDTH / 2, 150, 1.15, { shiftTimer: 6, fanTimer: 2.4, fanState: 'idle', fanLeft: 0, summonTimer: 5.5 }],
  serpent: [POLARITY_CYAN, ARENA_WIDTH / 2, 200, 1.2, { fireTimer: 0.3, fanTimer: 2.2, summonTimer: 9 }],
  bastion: [POLARITY_AMBER, ARENA_WIDTH / 2, 190, 1.4, { shiftTimer: 4, ringTimer: 2.4, summonTimer: 9 }],
  conductor: [POLARITY_CYAN, 200, 160, 1.25, { blinkTimer: 3.2, fanTimer: 2.0, summonTimer: 9 }],
};
export function spawnBoss(state, bossDef, wave) {
  const totalHp = bossHitPoints(wave, state.mode); const spec = BOSS_SPAWNS[bossDef.kind];
  if (spec) {
    const boss = spawnEnemyAt(state, bossDef.kind, spec[0], spec[1], spec[2]); boss.hp = Math.round(totalHp * spec[3]); boss.maxHp = boss.hp; Object.assign(boss, spec[4]);
    state.boss = { kind: bossDef.kind, name: bossDef.name, entity: boss, maxHp: boss.hp };
    return;
  }
  const amber = spawnEnemyAt(state, 'helixCore', POLARITY_AMBER, ARENA_WIDTH / 2 - 95, 210); const cyan = spawnEnemyAt(state, 'helixCore', POLARITY_CYAN, ARENA_WIDTH / 2 + 95, 210);
  amber.hp = Math.round(totalHp * 0.55); amber.maxHp = amber.hp; cyan.hp = Math.round(totalHp * 0.45); cyan.maxHp = cyan.hp; amber.spawnTimer = 0.5; cyan.spawnTimer = 0.5;
  state.boss = {
    kind: 'helix', name: bossDef.name, cores: [amber, cyan], maxHp: amber.maxHp + cyan.maxHp,
    cx: ARENA_WIDTH / 2, cy: 210, angle: 0, fireTimer: 0.8, fireSide: 0, spiralAngle: 0,
    ringTimer: 3.2, beamGrazeCooldown: 0, enraged: false,
  };
}
export function bossHealth(state) {
  const boss = state.boss; if (!boss) return null;
  if (boss.kind === 'helix') {
    const hp = boss.cores.reduce((sum, core) => sum + Math.max(0, core.hp), 0);
    return { name: boss.name, fraction: hp / boss.maxHp };
  }
  if (boss.entity.dead) return null;
  return { name: boss.name, fraction: Math.max(0, boss.entity.hp / boss.maxHp) };
}
export function spawnEnemyAt(state, kind, polarity, x, y, elite) {
  const stats = ENEMY_STATS[kind]; const rng = state.rng;
  const tier = elite === 2 ? 2 : elite ? 1 : 0; // 0 normal, 1 Elite, 2 Champion
  const hpScale = tier === 2 ? ELITE_TUNING.championHpScale : tier === 1 ? ELITE_TUNING.hpScale : 1;
  const hp = Math.ceil(stats.hp * hpScale);
  const enemy = {
    id: nextEntityId++, kind, polarity, elite: tier, x, y, vx: 0, vy: 0, hp, maxHp: hp,
    radius: stats.radius * (tier === 2 ? ELITE_TUNING.championRadiusScale : tier === 1 ? ELITE_TUNING.radiusScale : 1),
    score: stats.score * (tier === 2 ? ELITE_TUNING.championScoreScale : tier === 1 ? ELITE_TUNING.scoreScale : 1),
    age: 0, spawnTimer: SPAWN_TELEGRAPH_SECONDS, hitFlash: 0, shieldFlare: 0, grazeCooldown: 0, bladeTimer: 0,
    phase: rng.range(0, TAU), mode: kind === 'orbiter' ? 'orbit' : kind === 'lancer' || kind === 'sniper' ? 'stalk' : 'chase',
    modeTimer: kind === 'orbiter' ? 2.3 : kind === 'sniper' ? 1.4 : 0, aimAngle: 0, spiralAngle: rng.range(0, TAU), spiralShots: 0,
    blinkTimer: rng.range(2.6, 4.2), crossAngle: 0, wallTimer: 3.4, wallState: 'idle', gapAngle: 0, fanTimer: 2.0,
    fanState: 'idle', fanLeft: 0, shiftTimer: 6, orbitAngle: angleTo(state.player.x, state.player.y, x, y),
    diveDirectionX: 0, diveDirectionY: 0, fireTimer: rng.range(1.2, 2.2), burstLeft: 0, burstTimer: 0, ringTimer: 2.2,
    summonTimer: 4.5, chargeTimer: 6.5, chargeState: 'idle', rotation: rng.range(0, TAU), dead: false,
  };
  state.enemies.push(enemy);
  return enemy;
}
export function spawnEnemyBulletAt(state, x, y, vx, vy, polarity, sourceKind) {
  state.enemyBullets.push({ id: nextEntityId++, x, y, vx, vy, radius: 6, polarity, sourceKind, grazed: false, age: 0 });
}
function seedTitleDrift(state) {
  state.enemies = []; const kinds = ['dart', 'weaver', 'orbiter', 'splitter', 'sniper', 'turret', 'mirror', 'lancer', 'mine', 'carrier', 'spitter', 'weaver'];
  for (let i = 0; i < kinds.length; i++) {
    const enemy = spawnEnemyAt(state, kinds[i], i % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN, state.rng.range(120, ARENA_WIDTH - 120), state.rng.range(120, ARENA_HEIGHT - 120));
    enemy.spawnTimer = 0; enemy.vx = state.rng.range(-40, 40); enemy.vy = state.rng.range(-30, 30);
  }
}
function stepTitleDrift(state, dt) {
  state.titleDriftTimer += dt;
  for (const enemy of state.enemies) {
    enemy.age += dt; enemy.rotation += dt * 0.6; enemy.x += enemy.vx * dt; enemy.y += enemy.vy * dt; if (enemy.x < 60 || enemy.x > ARENA_WIDTH - 60) enemy.vx *= -1;
    if (enemy.y < 60 || enemy.y > ARENA_HEIGHT - 60) enemy.vy *= -1; enemy.x = clamp(enemy.x, 50, ARENA_WIDTH - 50); enemy.y = clamp(enemy.y, 50, ARENA_HEIGHT - 50);
  }
}
export function stepWorld(state, input, dt) {
  state.events = [];
  if (state.screen === SCREEN_TITLE) {
    stepTitleDrift(state, dt); if (input.modePrevPressed) state.selectedMode = (state.selectedMode + MODES.length - 1) % MODES.length; if (input.modeNextPressed) state.selectedMode = (state.selectedMode + 1) % MODES.length;
    if (input.modePick >= 0 && input.modePick < MODES.length) state.selectedMode = input.modePick; if (input.startPressed) startRun(state);
    return;
  }
  if (state.screen === SCREEN_OVER) {
    if (input.pausePressed) { state.screen = SCREEN_TITLE; seedTitleDrift(state); return; }
    if (input.restartPressed || input.startPressed) startRun(state);
    return;
  }
  if (input.pausePressed) state.paused = !state.paused; if (state.paused) return;
  if (input.restartPressed) { startRun(state); return; }
  state.time += dt; state.runTime += dt;
  if (state.mode === 'blitz') {
    state.blitzTimer -= dt;
    if (state.blitzTimer <= 0) { state.blitzTimer = 0; endRun(state, 'TIME UP — THE CLOCK WINS'); return; }
  }
  if (state.banner) { state.banner.timer -= dt; if (state.banner.timer <= 0) state.banner = null; }
  if (state.hurtFlash > 0) state.hurtFlash = Math.max(0, state.hurtFlash - dt * 1.6); if (state.slowMotionTimer > 0) state.slowMotionTimer -= dt;
  if (state.chainTimer > 0) {
    state.chainTimer -= dt;
    if (state.chainTimer <= 0) { state.chainCount = 0; state.chainMilestone = 0; }
  }
  for (const kind of TIMED_KINDS) {
    if (state.powerups[kind] > 0) state.powerups[kind] = Math.max(0, state.powerups[kind] - dt);
  }
  const edt = state.powerups.chrono > 0 ? dt * POWERUP_TUNING.chrono.slowScale : dt; stepSpawning(state, dt); stepPlayer(state, input, dt); stepEvent(state, dt);
  stepEnemies(state, edt); stepBoss(state, edt); stepBullets(state, dt, edt); stepPickups(state, dt); stepCollisions(state, dt); stepWaveFlow(state, input, dt); checkFeats(state);
}
function stepSpawning(state, dt) {
  if (state.spawnQueue.length === 0) return; state.spawnTimer -= dt; if (state.spawnTimer > 0) return; if (state.enemies.length >= MAX_ACTIVE_ENEMIES) return;
  const next = state.spawnQueue.shift(); spawnEnemyAt(state, next.kind, next.polarity, next.x, next.y, next.elite); state.spawnTimer = next.delay;
}
function stepPlayer(state, input, dt) {
  const player = state.player;
  if (!player.alive) { state.respawnTimer -= dt; if (state.respawnTimer <= 0 && state.lives > 0) respawnPlayer(state); return; }
  player.aimAngle = angleTo(player.x, player.y, input.aimX, input.aimY);
  for (const timer of ['fireCooldown', 'dashCooldown', 'invulnerableTimer', 'muzzleFlash']) if (player[timer] > 0) player[timer] -= dt;
  if (player.recoil > 0) player.recoil = Math.max(0, player.recoil - dt * 9);
  if (input.swapPressed) {
    player.polarity = player.polarity === POLARITY_AMBER ? POLARITY_CYAN : POLARITY_AMBER; state.swaps++; state.lastSwapAt = state.time; evAt(state, 'swap', player);
    if (state.powerups.nova > 0) { // NOVA: every swap shockwaves nearby foes
      evAt(state, 'novaSwap', player);
      for (const enemy of [...state.enemies]) if (distance(enemy.x, enemy.y, player.x, player.y) < 135) damageEnemy(state, enemy, 1, player.polarity, 'nova');
      pruneDead(state);
    }
  }
  if (input.ultimatePressed && state.ultCharge >= ULTIMATE_TUNING.bank) {
    state.ultCharge = 0; state.ultimatesUsed++; const cleared = state.enemyBullets.length; state.enemyBullets = [];
    addScore(state, cleared * ULTIMATE_TUNING.bulletPoints, player.x, player.y, 'NOVA'); player.invulnerableTimer = Math.max(player.invulnerableTimer, 1.0); evAt(state, 'ultimate', player, { cleared });
    for (const enemy of [...state.enemies]) damageEnemy(state, enemy, ULTIMATE_TUNING.damage, enemy.polarity, 'ultimate');
    pruneDead(state);
  }
  let moveX = input.moveX; let moveY = input.moveY; const moveLength = Math.hypot(moveX, moveY);
  if (moveLength > 1) { moveX /= moveLength; moveY /= moveLength; }
  if (input.dashPressed && player.dashCooldown <= 0 && player.dashTimer <= 0) {
    player.dashTimer = PLAYER_TUNING.dashTime; player.dashCooldown = PLAYER_TUNING.dashCooldown * (1 - UPGRADE_PER.dash * state.upgrades.dash);
    player.dashDirectionX = moveLength > 0.05 ? moveX : Math.cos(player.aimAngle); player.dashDirectionY = moveLength > 0.05 ? moveY : Math.sin(player.aimAngle);
    evAt(state, 'dash', player);
  }
  const moveSpeed = PLAYER_TUNING.speed * (1 + UPGRADE_PER.speed * state.upgrades.speed);
  if (player.dashTimer > 0) { player.dashTimer -= dt; vel(player, Math.atan2(player.dashDirectionY, player.dashDirectionX), moveSpeed * PLAYER_TUNING.dashSpeedScale); }
  else { player.vx = moveX * moveSpeed; player.vy = moveY * moveSpeed; }
  player.x = clamp(player.x + player.vx * dt, ARENA_MARGIN + player.radius, ARENA_WIDTH - ARENA_MARGIN - player.radius); player.y = clamp(player.y + player.vy * dt, ARENA_MARGIN + player.radius, ARENA_HEIGHT - ARENA_MARGIN - player.radius);
  if (input.firing && player.fireCooldown <= 0) {
    let fireScale = state.powerups.rapid > 0 ? POWERUP_TUNING.rapid.fireScale : 1; if (state.powerups.overdrive > 0) fireScale *= POWERUP_TUNING.overdrive.fireScale;
    player.fireCooldown = PLAYER_TUNING.fireInterval * fireScale * (1 - UPGRADE_PER.rate * state.upgrades.rate); player.recoil = 1; player.muzzleFlash = 0.05;
    const bulletDamage = (state.powerups.overdrive > 0 ? POWERUP_TUNING.overdrive.damage : 1) * (1 + UPGRADE_PER.damage * state.upgrades.damage);
    const offsets = state.powerups.twin > 0 ? [-8, 8] : [0]; const fans = state.powerups.scatter > 0 ? [-0.17, 0, 0.17] : [0];
    for (const offset of offsets) {
      for (const fan of fans) {
        const angle = player.aimAngle + state.rng.range(-0.018, 0.018) + fan;
        state.playerBullets.push({ id: nextEntityId++, x: player.x + Math.cos(player.aimAngle) * 18 - Math.sin(player.aimAngle) * offset, y: player.y + Math.sin(player.aimAngle) * 18 + Math.cos(player.aimAngle) * offset, vx: Math.cos(angle) * PLAYER_TUNING.bulletSpeed, vy: Math.sin(angle) * PLAYER_TUNING.bulletSpeed, polarity: player.polarity, life: PLAYER_TUNING.bulletLife, dmg: bulletDamage });
      }
    }
    evAt(state, 'shoot', player, { angle: player.aimAngle });
  }
  if (input.bombPressed && state.bombs > 0) {
    state.bombs--; state.bombsUsed++; const cleared = state.enemyBullets.length; state.enemyBullets = []; state.score += cleared * 5;
    for (const enemy of [...state.enemies]) damageEnemy(state, enemy, 3 + UPGRADE_PER.bomb * state.upgrades.bomb, enemy.polarity, 'bomb');
    ev(state, 'bomb', { x: player.x, y: player.y, cleared });
  }
}
function respawnPlayer(state) {
  const player = state.player; player.x = ARENA_WIDTH / 2; player.y = ARENA_HEIGHT / 2; player.vx = 0; player.vy = 0; player.alive = true; player.invulnerableTimer = PLAYER_TUNING.respawnInvulnerable;
  state.enemyBullets = state.enemyBullets.filter(
    (bullet) => distance(bullet.x, bullet.y, player.x, player.y) > 170,
  );
  ev(state, 'respawn', { x: player.x, y: player.y, polarity: player.polarity });
}
function stepEnemies(state, dt) {
  const player = state.player; const speedScale = 1 + Math.min(0.6, state.wave * 0.03);
  for (const enemy of state.enemies) {
    if (enemy.spawnTimer > 0) { enemy.spawnTimer -= dt; continue; }
    enemy.age += dt; enemy.rotation += dt * (STORM_PROOF.has(enemy.kind) ? 0.35 : 1.4);
    for (const timer of ['hitFlash', 'shieldFlare', 'grazeCooldown', 'bladeTimer']) if (enemy[timer] > 0) enemy[timer] -= dt;
    const stats = ENEMY_STATS[enemy.kind]; const speedMul = enemy.elite === 2 ? ELITE_TUNING.championSpeedScale : enemy.elite ? ELITE_TUNING.speedScale : 1;
    const toPlayer = angleTo(enemy.x, enemy.y, player.x, player.y); const dist = distance(enemy.x, enemy.y, player.x, player.y); ENEMY_STEPPERS[enemy.kind](state, enemy, dt, toPlayer, dist, speedMul, stats, speedScale);
    if (state.event && state.event.id === 'frenzy' && enemy.kind !== 'helixCore' && !(enemy.kind === 'orbiter' && enemy.mode === 'orbit')) { enemy.vx *= 1.3; enemy.vy *= 1.3; }
    if (enemy.kind !== 'helixCore' && !(enemy.kind === 'orbiter' && enemy.mode === 'orbit')) { enemy.x += enemy.vx * dt; enemy.y += enemy.vy * dt; }
    enemy.x = clamp(enemy.x, ARENA_MARGIN + enemy.radius * 0.5, ARENA_WIDTH - ARENA_MARGIN - enemy.radius * 0.5); enemy.y = clamp(enemy.y, ARENA_MARGIN + enemy.radius * 0.5, ARENA_HEIGHT - ARENA_MARGIN - enemy.radius * 0.5);
  }
  separateEnemies(state);
}
const ENEMY_STEPPERS = {
  dart(state, enemy, dt, toPlayer, dist, speedMul, stats, speedScale) {
    vel(enemy, toPlayer, Math.min(245, stats.speed * speedScale) * speedMul);
  },
  weaver(state, enemy, dt, toPlayer, dist, speedMul, stats) {
    const sway = Math.sin(enemy.age * 5.2 + enemy.phase) * 135; enemy.vx = (Math.cos(toPlayer) * stats.speed + Math.cos(toPlayer + Math.PI / 2) * sway) * speedMul;
    enemy.vy = (Math.sin(toPlayer) * stats.speed + Math.sin(toPlayer + Math.PI / 2) * sway) * speedMul;
  },
  splitter(state, enemy, dt, toPlayer, dist, speedMul, stats) {
    vel(enemy, toPlayer, stats.speed * speedMul);
  },
  bulwark(state, enemy, dt, toPlayer, dist, speedMul, stats) {
    vel(enemy, toPlayer, dist > 185 ? stats.speed * speedMul : 0); stepBulwarkFire(state, enemy, dt, toPlayer);
  },
  helixCore(state, enemy) { enemy.vx = 0; enemy.vy = 0; },
  orbiter: stepOrbiter, lancer: stepLancer, sniper: stepSniper, turret: stepTurret, mirror: stepMirror,
  mine: stepMine, carrier: stepCarrier, spitter: stepSpitter, crown: stepCrown, maw: stepMaw,
  prism: stepPrism, eclipse: stepEclipse, serpent: stepSerpent, bastion: stepBastion, conductor: stepConductor,
};
function stepOrbiter(state, enemy, dt, toPlayer, dist) {
  const player = state.player; enemy.modeTimer -= dt;
  if (enemy.mode === 'orbit') {
    enemy.orbitAngle += dt * 1.55; const radius = 185; enemy.x = player.x + Math.cos(enemy.orbitAngle) * radius; enemy.y = player.y + Math.sin(enemy.orbitAngle) * radius;
    if (enemy.modeTimer <= 0) { enemy.mode = 'telegraph'; enemy.modeTimer = 0.5; enemy.diveDirectionX = Math.cos(toPlayer); enemy.diveDirectionY = Math.sin(toPlayer); }
  } else if (enemy.mode === 'telegraph') {
    enemy.diveDirectionX = Math.cos(toPlayer); enemy.diveDirectionY = Math.sin(toPlayer);
    if (enemy.modeTimer <= 0) { enemy.mode = 'dive'; enemy.modeTimer = 0.85; }
  } else {
    enemy.vx = enemy.diveDirectionX * 395; enemy.vy = enemy.diveDirectionY * 395;
    if (enemy.modeTimer <= 0 || dist > 340) { enemy.mode = 'orbit'; enemy.modeTimer = 2.3; enemy.orbitAngle = angleTo(player.x, player.y, enemy.x, enemy.y); }
  }
}
function stepLancer(state, enemy, dt, toPlayer, dist, speedMul) {
  enemy.modeTimer -= dt;
  if (enemy.mode === 'stalk') {
    vel(enemy, toPlayer, ENEMY_STATS.lancer.speed * speedMul * (dist > 340 ? 1.5 : 0.85));
    if (dist < 350 && dist > 90) { enemy.mode = 'windup'; enemy.modeTimer = 0.55; evAt(state, 'lancerTelegraph', enemy); }
  } else if (enemy.mode === 'windup') {
    enemy.vx = 0; enemy.vy = 0; enemy.diveDirectionX = Math.cos(toPlayer); enemy.diveDirectionY = Math.sin(toPlayer);
    if (enemy.modeTimer <= 0) { enemy.mode = 'charge'; enemy.modeTimer = 0.5; evAt(state, 'lancerCharge', enemy); }
  } else if (enemy.mode === 'charge') {
    enemy.vx = enemy.diveDirectionX * 545; enemy.vy = enemy.diveDirectionY * 545;
    if (enemy.modeTimer <= 0) { enemy.mode = 'recover'; enemy.modeTimer = 0.9; }
  } else {
    vel(enemy, toPlayer, 38); if (enemy.modeTimer <= 0) enemy.mode = 'stalk';
  }
}
function stepSniper(state, enemy, dt, toPlayer, dist, speedMul) {
  enemy.modeTimer -= dt;
  if (enemy.mode === 'stalk') {
    const want = dist > 430 ? 1 : dist < 300 ? -0.9 : 0; strafeMove(enemy, toPlayer, want * ENEMY_STATS.sniper.speed, Math.sin(enemy.age * 0.9 + enemy.phase) * 0.55 * ENEMY_STATS.sniper.speed, speedMul);
    if (enemy.modeTimer <= 0 && dist < 560) { enemy.mode = 'aim'; enemy.modeTimer = 1.05; enemy.aimAngle = toPlayer; evAt(state, 'sniperAim', enemy); }
  } else if (enemy.mode === 'aim') {
    enemy.vx *= 0.8; enemy.vy *= 0.8; let diff = toPlayer - enemy.aimAngle; while (diff > Math.PI) diff -= TAU; while (diff < -Math.PI) diff += TAU; enemy.aimAngle += Math.max(-1.9 * dt, Math.min(1.9 * dt, diff));
    if (enemy.modeTimer <= 0) {
      foeBullet(state, enemy, enemy.aimAngle, 545, 'sniper'); evAt(state, 'sniperFire', enemy, { angle: enemy.aimAngle }); enemy.mode = 'recover'; enemy.modeTimer = 1.5;
    }
  } else {
    vel(enemy, toPlayer + (enemy.phase > Math.PI ? 1 : -1) * Math.PI / 2, 120 * speedMul);
    if (enemy.modeTimer <= 0) { enemy.mode = 'stalk'; enemy.modeTimer = 0.7; }
  }
}
function stepTurret(state, enemy, dt, toPlayer, dist) {
  vel(enemy, toPlayer, dist > 300 ? ENEMY_STATS.turret.speed : 0); enemy.fireTimer -= dt;
  if (enemy.fireTimer <= 0) {
    enemy.fireTimer = 0.17; enemy.spiralAngle += 0.52; enemy.spiralShots++; foeBullet(state, enemy, enemy.spiralAngle, 168, 'turret');
    foeBullet(state, enemy, enemy.spiralAngle + Math.PI, 168, 'turret'); if (enemy.spiralShots % 6 === 0) evAt(state, 'enemyShoot', enemy);
  }
}
function stepMirror(state, enemy, dt, toPlayer, dist, speedMul) {
  const player = state.player; const mirrorX = ARENA_WIDTH - player.x; const mirrorY = ARENA_HEIGHT - player.y; const toMirror = angleTo(enemy.x, enemy.y, mirrorX, mirrorY); const mirrorDist = distance(enemy.x, enemy.y, mirrorX, mirrorY);
  vel(enemy, toMirror, ENEMY_STATS.mirror.speed * speedMul * (mirrorDist > 240 ? 1.25 : 0.7));
  enemy.blinkTimer -= dt;
  if (enemy.blinkTimer <= 0) {
    enemy.blinkTimer = state.rng.range(2.8, 4.0); const fromX = enemy.x; const fromY = enemy.y; enemy.x = clamp(mirrorX + state.rng.range(-30, 30), ARENA_MARGIN + 30, ARENA_WIDTH - ARENA_MARGIN - 30);
    enemy.y = clamp(mirrorY + state.rng.range(-30, 30), ARENA_MARGIN + 30, ARENA_HEIGHT - ARENA_MARGIN - 30); ev(state, 'mirrorBlink', { x: enemy.x, y: enemy.y, fromX, fromY, polarity: enemy.polarity });
    fanFire(state, enemy, toPlayer, 3, 0.22, 285, 'mirror');
  }
}
function pruneDead(state) { state.enemies = state.enemies.filter((enemy) => !enemy.dead); }
function foeBullet(state, enemy, angle, speed, kind, polarity) {
  spawnEnemyBulletAt(state, enemy.x, enemy.y, Math.cos(angle) * speed, Math.sin(angle) * speed, polarity === undefined ? enemy.polarity : polarity, kind);
}
function fanFire(state, enemy, base, count, step, speed, kind, alternate) {
  for (let i = 0; i < count; i++) {
    foeBullet(state, enemy, base + (i - (count - 1) / 2) * step, speed, kind, alternate ? (i % 2 === 0 ? enemy.polarity : 1 - enemy.polarity) : undefined);
  }
}
function ringFire(state, enemy, count, speed, kind, offset, alternate) {
  for (let i = 0; i < count; i++) {
    foeBullet(state, enemy, offset + (i / count) * TAU, speed, kind, alternate ? (i % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN) : undefined);
  }
}
function bossSummon(state, enemy, kind, spread, dy) {
  const foe = spawnEnemyAt(state, kind, state.rng.chance(0.5) ? POLARITY_AMBER : POLARITY_CYAN, enemy.x + state.rng.range(-spread, spread), enemy.y + dy); foe.spawnTimer = 0.4; evAt(state, 'bossSummon', enemy);
  return foe;
}
function anchorTo(enemy, ax, ay, k) { enemy.vx = (ax - enemy.x) * k; enemy.vy = (ay - enemy.y) * k; }
function roomForSummon(state) { return state.enemies.length < MAX_ACTIVE_ENEMIES - 2; }
function maybeSummon(state, enemy, dt, hpFraction, hpGate, reset, kind, spread, dy) {
  enemy.summonTimer -= dt;
  if (hpFraction < hpGate && enemy.summonTimer <= 0 && roomForSummon(state)) { enemy.summonTimer = reset; bossSummon(state, enemy, kind, spread, dy); }
}
function summonDarts(state, enemy, dt, reset, count, spread, dy) {
  enemy.summonTimer -= dt;
  if (enemy.summonTimer <= 0 && roomForSummon(state)) {
    enemy.summonTimer = reset;
    for (let i = 0; i < count; i++) {
      const dart = spawnEnemyAt(state, 'dart', i % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN, enemy.x + (i - (count - 1) / 2) * spread, enemy.y + dy); dart.spawnTimer = 0.4;
    }
    evAt(state, 'bossSummon', enemy);
  }
}
function bossFan(state, enemy, dt, toPlayer, hpFraction, slowT, fastT, count, step, speed, kind) {
  enemy.fanTimer -= dt; if (enemy.fanTimer > 0) return false; enemy.fanTimer = hpFraction < 0.4 ? fastT : slowT; fanFire(state, enemy, toPlayer, count, step, speed, kind); evAt(state, 'bossFan', enemy);
  return true;
}
function bossCharge(state, enemy, dt, toPlayer, chargeTime, speed, idleFast, idleSlow, hpGate, hpFast) {
  const hpFraction = enemy.hp / enemy.maxHp;
  if (enemy.chargeState === 'telegraph') {
    enemy.vx = 0; enemy.vy = 0; enemy.chargeTimer -= dt;
    if (enemy.chargeTimer <= 0) { enemy.chargeState = 'charging'; enemy.chargeTimer = chargeTime; enemy.diveDirectionX = Math.cos(toPlayer); enemy.diveDirectionY = Math.sin(toPlayer); }
    return true;
  }
  if (enemy.chargeState === 'charging') {
    enemy.vx = enemy.diveDirectionX * speed; enemy.vy = enemy.diveDirectionY * speed; enemy.chargeTimer -= dt;
    if (enemy.chargeTimer <= 0) { enemy.chargeState = 'idle'; enemy.chargeTimer = hpFraction < hpFast ? idleFast : idleSlow; }
    return true;
  }
  enemy.chargeTimer -= dt;
  if (enemy.chargeTimer <= 0 && hpFraction < hpGate) {
    enemy.chargeState = 'telegraph'; enemy.chargeTimer = 0.6; ev(state, 'bossChargeTelegraph', { x: enemy.x, y: enemy.y, angle: toPlayer });
  }
  return false;
}
function stepMine(state, enemy, dt, toPlayer, dist, speedMul) {
  if (enemy.mode === 'fuse') { enemy.vx *= 0.82; enemy.vy *= 0.82; enemy.modeTimer -= dt; if (enemy.modeTimer <= 0) detonateMine(state, enemy); return; }
  const wobble = Math.sin(enemy.age * 3.1 + enemy.phase) * 0.35; enemy.vx = Math.cos(toPlayer + wobble) * ENEMY_STATS.mine.speed * speedMul; enemy.vy = Math.sin(toPlayer + wobble) * ENEMY_STATS.mine.speed * speedMul;
  if (dist < 82) { enemy.mode = 'fuse'; enemy.modeTimer = 0.55; evAt(state, 'mineFuse', enemy); }
}
function detonateMine(state, enemy) { ringFire(state, enemy, 10, 205, 'mine', enemy.phase); evAt(state, 'mineBurst', enemy); killEnemy(state, enemy, false, 'mine'); }
function vel(enemy, angle, speed) { enemy.vx = Math.cos(angle) * speed; enemy.vy = Math.sin(angle) * speed; }
function strafeMove(enemy, toPlayer, forward, strafe, speedMul) {
  enemy.vx = (Math.cos(toPlayer) * forward + Math.cos(toPlayer + Math.PI / 2) * strafe) * speedMul; enemy.vy = (Math.sin(toPlayer) * forward + Math.sin(toPlayer + Math.PI / 2) * strafe) * speedMul;
}
function stepCarrier(state, enemy, dt, toPlayer, dist, speedMul) {
  const advance = dist > 265 ? ENEMY_STATS.carrier.speed * speedMul : 0; strafeMove(enemy, toPlayer, advance, Math.sin(enemy.age * 0.7 + enemy.phase) * 12, speedMul); enemy.summonTimer -= dt;
  if (enemy.summonTimer <= 0 && state.enemies.length < MAX_ACTIVE_ENEMIES - 1) {
    enemy.summonTimer = 3.2; const dart = spawnEnemyAt(state, 'dart', state.rng.chance(0.5) ? POLARITY_AMBER : POLARITY_CYAN, enemy.x + state.rng.range(-24, 24), enemy.y + 30); dart.spawnTimer = 0.35; evAt(state, 'carrierSpawn', enemy);
  }
}
function stepSpitter(state, enemy, dt, toPlayer, dist, speedMul) {
  enemy.aimAngle = toPlayer; const want = dist > 330 ? 1 : dist < 240 ? -0.8 : 0;
  strafeMove(enemy, toPlayer, want * ENEMY_STATS.spitter.speed, Math.sin(enemy.age * 1.3 + enemy.phase) * 0.6 * ENEMY_STATS.spitter.speed, speedMul); enemy.fireTimer -= dt;
  if (enemy.fireTimer <= 0) { enemy.fireTimer = 2.2; fanFire(state, enemy, toPlayer, 3, 0.16, 255, 'spitter'); evAt(state, 'enemyShoot', enemy); }
}
function stepSerpent(state, enemy, dt, toPlayer) {
  const hpFraction = enemy.hp / enemy.maxHp; anchorTo(enemy, ARENA_WIDTH / 2 + Math.sin(enemy.age * 0.55) * 300, 215 + Math.sin(enemy.age * 1.1) * 80, 1.3); enemy.fireTimer -= dt;
  if (enemy.fireTimer <= 0) { enemy.fireTimer = hpFraction < 0.4 ? 0.11 : 0.15; enemy.spiralAngle += 0.55; foeBullet(state, enemy, enemy.spiralAngle, 178, 'serpent'); }
  if (bossFan(state, enemy, dt, toPlayer, hpFraction, 2.6, 2.0, 7, 0.11, 242, 'serpent')) enemy.polarity = 1 - enemy.polarity; // flips colour with every fan
  maybeSummon(state, enemy, dt, hpFraction, 0.5, 9, 'mirror', 180, 110);
}
function stepBastion(state, enemy, dt, toPlayer) {
  const hpFraction = enemy.hp / enemy.maxHp; anchorTo(enemy, ARENA_WIDTH / 2 + Math.sin(enemy.age * 0.3) * 170, 200 + Math.sin(enemy.age * 0.5) * 40, 0.8); enemy.shiftTimer -= dt;
  if (enemy.shiftTimer <= 0) { // shield polarity rotates — swap with it
    enemy.shiftTimer = hpFraction < 0.4 ? 3.0 : 4.0; enemy.polarity = 1 - enemy.polarity; evAt(state, 'bossShift', enemy);
  }
  enemy.ringTimer -= dt;
  if (enemy.ringTimer <= 0) {
    enemy.ringTimer = hpFraction < 0.4 ? 2.3 : 3.0; const offset = state.rng.range(0, TAU); ringFire(state, enemy, 20, 158, 'bastion', offset, true);
    if (hpFraction < 0.4) ringFire(state, enemy, 20, 158 * 0.8, 'bastion', offset + Math.PI / 20, true); evAt(state, 'bossRing', enemy);
  }
  maybeSummon(state, enemy, dt, hpFraction, 0.5, 9, 'turret', 200, 130); void toPlayer;
}
function stepConductor(state, enemy, dt, toPlayer) {
  const hpFraction = enemy.hp / enemy.maxHp; vel(enemy, toPlayer, ENEMY_STATS.conductor.speed * 0.5); enemy.blinkTimer -= dt;
  if (enemy.blinkTimer <= 0) {
    enemy.blinkTimer = hpFraction < 0.4 ? 2.6 : 3.4; const fromX = enemy.x; const fromY = enemy.y;
    const corners = [[190, 150], [1090, 150], [190, 570], [1090, 570]].filter(
      (c) => Math.hypot(c[0] - enemy.x, c[1] - enemy.y) > 300,
    ); const corner = corners[state.rng.int(0, corners.length - 1)]; enemy.x = corner[0] + state.rng.range(-30, 30); enemy.y = corner[1] + state.rng.range(-30, 30);
    enemy.polarity = 1 - enemy.polarity; ev(state, 'mirrorBlink', { x: enemy.x, y: enemy.y, fromX, fromY, polarity: enemy.polarity }); ringFire(state, enemy, 12, 172, 'conductor', enemy.phase);
  }
  bossFan(state, enemy, dt, toPlayer, hpFraction, 2.3, 1.8, 5, 0.12, 252, 'conductor'); maybeSummon(state, enemy, dt, hpFraction, 0.5, 9, 'lancer', 120, 80);
}
function stepPrism(state, enemy, dt, toPlayer) {
  const hpFraction = enemy.hp / enemy.maxHp; anchorTo(enemy, ARENA_WIDTH / 2 + Math.cos(enemy.age * 0.32) * 215, ARENA_HEIGHT / 2 - 90 + Math.sin(enemy.age * 0.32) * 85, 1.1);
  enemy.crossAngle += dt * (hpFraction < 0.25 ? 0.85 : 0.6); enemy.fireTimer -= dt;
  if (enemy.fireTimer <= 0) {
    enemy.fireTimer = hpFraction < 0.25 ? 0.1 : 0.13; ringFire(state, enemy, 4, 185, 'prism', enemy.crossAngle, true); if (hpFraction < 0.5) ringFire(state, enemy, 4, 185 * 0.85, 'prism', -enemy.crossAngle * 0.8 + Math.PI / 4, true);
    if (state.rng.chance(0.25)) evAt(state, 'enemyShoot', enemy);
  }
  maybeSummon(state, enemy, dt, hpFraction, 0.5, 9, 'turret', 160, 120);
}
function stepEclipse(state, enemy, dt, toPlayer, dist) {
  const hpFraction = enemy.hp / enemy.maxHp; anchorTo(enemy, ARENA_WIDTH / 2 + Math.sin(enemy.age * 0.4) * 250, 165 + Math.sin(enemy.age * 0.7) * 30, 0.9); enemy.wallTimer -= dt;
  if (enemy.wallState === 'telegraph') {
    if (enemy.wallTimer <= 0) {
      enemy.wallState = 'idle'; enemy.wallTimer = hpFraction < 0.4 ? 3.6 : 4.4; const count = 30; const speed = 148; const gapHalf = 0.42;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * TAU; let diff = Math.abs(angle - enemy.gapAngle); if (diff > Math.PI) diff = TAU - diff; if (diff < gapHalf) continue; foeBullet(state, enemy, angle, speed, 'eclipse');
      }
      enemy.polarity = 1 - enemy.polarity; evAt(state, 'bossWall', enemy);
    }
  } else if (enemy.wallTimer <= 0) { enemy.wallState = 'telegraph'; enemy.wallTimer = 0.7; enemy.gapAngle = state.rng.range(0, TAU); evAt(state, 'bossWallTelegraph', enemy); }
  bossFan(state, enemy, dt, toPlayer, hpFraction, 2.5, 1.9, 5, 0.12, 250, 'eclipse'); maybeSummon(state, enemy, dt, hpFraction, 0.4, 8, 'sniper', 220, 90);
}
function stepBulwarkFire(state, enemy, dt, toPlayer) {
  if (enemy.burstLeft > 0) {
    enemy.burstTimer -= dt;
    if (enemy.burstTimer <= 0) { enemy.burstTimer = 0.13; enemy.burstLeft--; foeBullet(state, enemy, toPlayer, 265, 'bulwark'); evAt(state, 'enemyShoot', enemy); }
    return;
  }
  enemy.fireTimer -= dt;
  if (enemy.fireTimer <= 0) { enemy.fireTimer = 2.5; enemy.burstLeft = 3; enemy.burstTimer = 0; }
}
function stepCrown(state, enemy, dt, toPlayer) {
  const hpFraction = enemy.hp / enemy.maxHp; if (bossCharge(state, enemy, dt, toPlayer, 0.75, 330, 5.2, 7.0, 1.01, 0.35)) return;
  anchorTo(enemy, ARENA_WIDTH / 2 + Math.sin(enemy.age * 0.45) * 230, 150 + Math.sin(enemy.age * 0.8) * 36, 0.9); enemy.ringTimer -= dt;
  if (enemy.ringTimer <= 0) {
    enemy.ringTimer = hpFraction < 0.35 ? 2.5 : 3.3; const count = hpFraction < 0.66 ? 24 : 18; const speed = hpFraction < 0.66 ? 168 : 152; const offset = state.rng.range(0, TAU); ringFire(state, enemy, count, speed, 'crown', offset, true);
    if (hpFraction < 0.35) ringFire(state, enemy, count, speed * 0.82, 'crown', offset + Math.PI / count, true); evAt(state, 'bossRing', enemy);
  }
  summonDarts(state, enemy, dt, 5.0, hpFraction < 0.35 ? 3 : 2, 70, 60);
}
function stepMaw(state, enemy, dt, toPlayer, dist) {
  const hpFraction = enemy.hp / enemy.maxHp; enemy.shiftTimer -= dt;
  if (enemy.shiftTimer <= 0) { enemy.shiftTimer = hpFraction < 0.4 ? 4.5 : 6; enemy.polarity = enemy.polarity === POLARITY_AMBER ? POLARITY_CYAN : POLARITY_AMBER; evAt(state, 'bossShift', enemy); }
  if (bossCharge(state, enemy, dt, toPlayer, 0.7, 315, 4.2, 6.5, 0.75, 0.4)) return; const drift = dist > 230 ? ENEMY_STATS.maw.speed : ENEMY_STATS.maw.speed * 0.35; enemy.vx = Math.cos(toPlayer) * drift; enemy.vy = Math.sin(toPlayer) * drift;
  enemy.fanTimer -= dt;
  if (enemy.fanState === 'telegraph') {
    if (enemy.fanTimer <= 0) {
      enemy.fanState = 'idle'; enemy.fanTimer = hpFraction < 0.4 ? 2.2 : 2.9; const fans = hpFraction < 0.4 ? 2 : 1;
      for (let f = 0; f < fans; f++) fanFire(state, enemy, toPlayer + f * 0.18, 9, 0.13, 235, 'maw', true);
      evAt(state, 'bossFan', enemy);
    }
  } else if (enemy.fanTimer <= 0) { enemy.fanState = 'telegraph'; enemy.fanTimer = 0.5; evAt(state, 'bossFanTelegraph', enemy); }
  summonDarts(state, enemy, dt, 6.0, 2, 180, 30);
}
function stepBoss(state, dt) {
  const boss = state.boss; if (!boss || boss.kind !== 'helix') return; const player = state.player; const alive = boss.cores.filter((core) => !core.dead);
  if (alive.length === 0) return; if (boss.beamGrazeCooldown > 0) boss.beamGrazeCooldown -= dt; const t = state.time;
  const targetX = ARENA_WIDTH / 2 + Math.sin(t * 0.31) * 260; const targetY = 250 + Math.sin(t * 0.53) * 90; boss.cx += (targetX - boss.cx) * Math.min(1, dt * 0.7);
  boss.cy += (targetY - boss.cy) * Math.min(1, dt * 0.7); boss.angle += dt * (boss.enraged ? 1.15 : 0.72); const orbitRadius = 98;
  boss.cores.forEach((core, i) => {
    if (core.dead) return; const a = boss.angle + i * Math.PI; core.x = boss.cx + Math.cos(a) * orbitRadius; core.y = boss.cy + Math.sin(a) * orbitRadius * 0.72; core.rotation += dt * 2.2;
  });
  boss.fireTimer -= dt;
  if (boss.fireTimer <= 0) {
    boss.fireTimer = boss.enraged ? 0.09 : 0.14; const core = alive[boss.fireSide % alive.length]; boss.fireSide++; boss.spiralAngle += 0.62;
    foeBullet(state, core, boss.spiralAngle, 175, 'helixCore'); ev(state, 'enemyShoot', { x: core.x, y: core.y, polarity: core.polarity });
  }
  if (boss.enraged) {
    boss.ringTimer -= dt;
    if (boss.ringTimer <= 0) { boss.ringTimer = 3.0; ringFire(state, alive[0], 16, 155, 'helixCore', state.rng.range(0, TAU)); ev(state, 'bossRing', { x: alive[0].x, y: alive[0].y }); }
  }
}
const IMMOVABLE = new Set(['crown', 'maw', 'helixCore', 'prism', 'eclipse', 'serpent', 'bastion', 'conductor', 'turret', 'carrier']);
function separateEnemies(state) {
  const list = state.enemies; const immovable = (e) => IMMOVABLE.has(e.kind);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]; const b = list[j]; if (a.spawnTimer > 0 || b.spawnTimer > 0) continue; if (immovable(a) || immovable(b)) continue; const dx = b.x - a.x;
      const dy = b.y - a.y; const dist = Math.hypot(dx, dy); const minDist = a.radius + b.radius + 4;
      if (dist > 0.01 && dist < minDist) { const push = ((minDist - dist) / dist) * 0.5; a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push; }
    }
  }
}
function stepBullets(state, dt, edt) {
  const enemyDt = edt === undefined ? dt : edt;
  for (const bullet of state.playerBullets) {
    bullet.x += bullet.vx * dt; bullet.y += bullet.vy * dt; bullet.life -= dt;
  }
  state.playerBullets = state.playerBullets.filter(
    (b) => b.life > 0 && b.x > 0 && b.x < ARENA_WIDTH && b.y > 0 && b.y < ARENA_HEIGHT,
  );
  for (const bullet of state.enemyBullets) {
    bullet.x += bullet.vx * enemyDt; bullet.y += bullet.vy * enemyDt; bullet.age += enemyDt;
  }
  state.enemyBullets = state.enemyBullets.filter(
    (b) => b.x > -20 && b.x < ARENA_WIDTH + 20 && b.y > -20 && b.y < ARENA_HEIGHT + 20,
  );
}
function damageEnemy(state, enemy, amount, bulletPolarity, source) {
  if (enemy.dead || enemy.spawnTimer > 0) return false; const matching = bulletPolarity === enemy.polarity;
  if ((enemy.kind === 'bulwark' || enemy.kind === 'bastion') && !matching && source === 'bullet') { enemy.shieldFlare = 0.22; evAt(state, 'shieldFlare', enemy); return false; }
  const dealt = matching || source !== 'bullet' ? amount : amount * 0.25; enemy.hp -= dealt; enemy.hitFlash = 0.07;
  if (enemy.hp > 0) {
    ev(state, 'enemyHit', { x: enemy.x, y: enemy.y, polarity: bulletPolarity, resisted: !matching && source === 'bullet' });
    return true;
  }
  killEnemy(state, enemy, matching, source);
  return true;
}
const BOSS_KINDS = ['crown', 'maw', 'prism', 'eclipse', 'serpent', 'bastion', 'conductor'];
function killEnemy(state, enemy, matching, source) {
  enemy.dead = true; state.kills++; if (enemy.elite) state.elitesDown++; if (enemy.elite === 2) state.championsDown++; if (enemy.kind === 'mine') state.minesDown++;
  if (enemy.kind === 'carrier') state.carriersDown++; if (state.event) state.eventKills++; feedChain(state); bankUltimate(state, BOSS_KINDS.includes(enemy.kind) || enemy.kind === 'helixCore' ? ULTIMATE_TUNING.bossBank : 1);
  if (matching) state.polarityBreaks++; if (source === 'dash') state.dashKills++; if (source === 'blade') state.bladeKills++; if (source === 'nova') state.novaKills++;
  if (state.powerups.siphon > 0 && source !== 'mine') { state.siphonKills++; if (state.siphonKills % 10 === 0) dropPickup(state, 'shard', enemy.x, enemy.y); }
  let base = enemy.score; if (matching) base *= 2; if (source === 'dash') base += 60; const award = addScore(state, base, enemy.x, enemy.y, matching ? 'POLARITY BREAK' : '');
  ev(state, 'enemyDie', { x: enemy.x, y: enemy.y, kind: enemy.kind, polarity: enemy.polarity, elite: enemy.elite, points: award.points, multiplier: award.multiplier, matching, source });
  if (matching && source === 'bullet' && state.time - state.lastSwapAt <= PLAYER_TUNING.perfectSwapWindow) {
    state.perfectSwaps++; const bonus = addScore(state, PLAYER_TUNING.perfectSwapBonus, enemy.x, enemy.y, 'PERFECT SWAP'); ev(state, 'perfectSwap', { x: enemy.x, y: enemy.y, points: bonus.points, polarity: enemy.polarity });
  }
  if (enemy.kind === 'splitter') {
    for (let i = 0; i < 3; i++) {
      const angle = enemy.rotation + (i / 3) * TAU; const dart = spawnEnemyAt(state, 'dart', enemy.polarity, enemy.x + Math.cos(angle) * 28, enemy.y + Math.sin(angle) * 28);
      dart.spawnTimer = 0.18; dart.vx = Math.cos(angle) * 120; dart.vy = Math.sin(angle) * 120;
    }
    evAt(state, 'split', enemy);
  }
  if (enemy.kind === 'mine' && source !== 'mine') { // shot down: still bursts
    ringFire(state, enemy, 8, 185, 'mine', enemy.phase); evAt(state, 'mineBurst', enemy);
  }
  if (BOSS_KINDS.includes(enemy.kind)) {
    bossDown(state, enemy);
  } else if (enemy.kind === 'helixCore') {
    const boss = state.boss; const survivor = boss && boss.cores.find((core) => !core.dead);
    if (survivor) {
      boss.enraged = true; ev(state, 'bossEnrage', { x: survivor.x, y: survivor.y, polarity: survivor.polarity }); dropPowerup(state, enemy.x, enemy.y);
    } else {
      bossDown(state, enemy);
    }
  } else if (enemy.elite === 2) {
    dropPowerup(state, enemy.x - 22, enemy.y); dropPowerup(state, enemy.x + 22, enemy.y);
  } else if (enemy.elite) {
    dropPowerup(state, enemy.x, enemy.y);
  } else {
    maybeDropPickup(state, enemy);
  }
}
function bossDown(state, enemy) {
  state.boss = null; state.bossesDown++; state.slowMotionTimer = 0.6; evAt(state, 'bossDie', enemy); dropPickup(state, 'bomb', enemy.x - 50, enemy.y); dropPickup(state, 'shard', enemy.x + 50, enemy.y); dropPowerup(state, enemy.x - 20, enemy.y + 30);
  dropPowerup(state, enemy.x + 20, enemy.y + 30);
}
function maybeDropPickup(state, enemy) {
  if (enemy.kind === 'bulwark' || enemy.kind === 'carrier') { if (state.rng.chance(0.55)) dropPowerup(state, enemy.x, enemy.y); else dropPickup(state, state.rng.chance(0.5) ? 'bomb' : 'shard', enemy.x, enemy.y); return; }
  const roll = state.rng.next(); if (roll < 0.16) dropPickup(state, 'core', enemy.x, enemy.y); else if (roll < 0.215) dropPickup(state, 'shard', enemy.x, enemy.y);
  else if (roll < 0.255) dropPickup(state, 'bomb', enemy.x, enemy.y); else if (roll < 0.275) dropPowerup(state, enemy.x, enemy.y);
}
function dropPickup(state, kind, x, y) {
  state.pickups.push({ id: nextEntityId++, kind, x, y, vx: state.rng.range(-30, 30), vy: state.rng.range(-30, 30), age: 0 });
}
function dropPowerup(state, x, y) { const kind = POWERUP_KINDS[state.rng.int(0, POWERUP_KINDS.length - 1)]; dropPickup(state, 'power:' + kind, x, y); }
function stepPickups(state, dt) {
  const player = state.player;
  const magnetRadius = PLAYER_TUNING.magnetRadius * (state.powerups.magnet > 0 ? POWERUP_TUNING.magnet.radiusScale : 1) * (1 + UPGRADE_PER.magnet * state.upgrades.magnet);
  for (const pickup of state.pickups) {
    pickup.age += dt;
    if (player.alive) {
      const dist = distance(pickup.x, pickup.y, player.x, player.y);
      if (dist < magnetRadius && dist > 1) { const pull = 620 * dt; pickup.vx += ((player.x - pickup.x) / dist) * pull; pickup.vy += ((player.y - pickup.y) / dist) * pull; }
    }
    pickup.vx *= 0.92; pickup.vy *= 0.92; pickup.x += pickup.vx * dt; pickup.y += pickup.vy * dt;
    pickup.x = clamp(pickup.x, ARENA_MARGIN + 10, ARENA_WIDTH - ARENA_MARGIN - 10); pickup.y = clamp(pickup.y, ARENA_MARGIN + 10, ARENA_HEIGHT - ARENA_MARGIN - 10);
  }
  state.pickups = state.pickups.filter((pickup) => pickup.age < 14);
}
function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax; const dy = by - ay; const lengthSq = dx * dx + dy * dy; let t = lengthSq > 0 ? ((px - ax) * dx + (py - ay) * dy) / lengthSq : 0; t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
function stepCollisions(state, dt) {
  const player = state.player;
  for (const bullet of state.playerBullets) {
    for (const enemy of state.enemies) {
      if (enemy.dead || enemy.spawnTimer > 0) continue;
      if (distance(bullet.x, bullet.y, enemy.x, enemy.y) < enemy.radius + 6) {
        bullet.life = 0; const hitX = enemy.x; const hitY = enemy.y; damageEnemy(state, enemy, bullet.dmg || 1, bullet.polarity, 'bullet');
        if (state.powerups.arc > 0) {
          let target = null; let targetDist = POWERUP_TUNING.arc.chainRange;
          for (const other of state.enemies) {
            if (other === enemy || other.dead || other.spawnTimer > 0) continue; const d = distance(hitX, hitY, other.x, other.y);
            if (d < targetDist) { targetDist = d; target = other; }
          }
          if (target) {
            ev(state, 'arcZap', { x: hitX, y: hitY, x2: target.x, y2: target.y, polarity: bullet.polarity }); damageEnemy(state, target, bullet.dmg || 1, bullet.polarity, 'bullet');
          }
        }
        break;
      }
    }
  }
  state.playerBullets = state.playerBullets.filter((b) => b.life > 0); pruneDead(state);
  if (player.alive && state.powerups.orbit > 0) { // ORBIT: two blades circle the ship
    const bladeAngle = state.time * 3.4;
    for (const side of [0, Math.PI]) {
      const bx = player.x + Math.cos(bladeAngle + side) * 48; const by = player.y + Math.sin(bladeAngle + side) * 48;
      for (const enemy of state.enemies) {
        if (enemy.dead || enemy.spawnTimer > 0 || enemy.bladeTimer > 0) continue;
        if (distance(bx, by, enemy.x, enemy.y) < enemy.radius + 15) {
          enemy.bladeTimer = 0.35; ev(state, 'bladeHit', { x: enemy.x, y: enemy.y, polarity: player.polarity }); damageEnemy(state, enemy, 1, player.polarity, 'blade');
        }
      }
    }
    pruneDead(state);
  }
  if (!player.alive) return; const dashing = player.dashTimer > 0; const untouchable = player.invulnerableTimer > 0; const grazeRadius = grazeRadiusOf(state);
  for (const bullet of state.enemyBullets) {
    const dist = distance(bullet.x, bullet.y, player.x, player.y);
    if (!bullet.grazed && dist < grazeRadius && dist >= player.radius + bullet.radius) { bullet.grazed = true; registerGraze(state, bullet.x, bullet.y); }
    if (!untouchable && !dashing && dist < player.radius + bullet.radius - 2) { bullet.age = 999; tryKillPlayer(state, DEATH_CAUSES[bullet.sourceKind] || DEATH_CAUSES.bullet); break; }
  }
  state.enemyBullets = state.enemyBullets.filter((b) => b.age < 900); if (!player.alive) return; const boss = state.boss;
  if (boss && boss.kind === 'helix' && boss.cores.every((core) => !core.dead)) {
    const [a, b] = boss.cores; const dist = segmentDistance(player.x, player.y, a.x, a.y, b.x, b.y);
    if (dist < grazeRadius && boss.beamGrazeCooldown <= 0) { boss.beamGrazeCooldown = 0.9; registerGraze(state, player.x, player.y - 20); }
    if (!untouchable && !dashing && dist < player.radius + 8) { tryKillPlayer(state, DEATH_CAUSES.helixBeam); if (!player.alive) return; }
  }
  for (const enemy of [...state.enemies]) {
    if (enemy.spawnTimer > 0) continue; const dist = distance(enemy.x, enemy.y, player.x, player.y);
    if (dashing && dist < enemy.radius + player.radius + 6) {
      const isBossBody = BOSS_KINDS.includes(enemy.kind) || enemy.kind === 'helixCore';
      if (isBossBody) { damageEnemy(state, enemy, 4 + state.upgrades.dash, enemy.polarity, 'dash'); evAt(state, 'dashKill', enemy); continue; }
      killEnemy(state, enemy, true, 'dash'); evAt(state, 'dashKill', enemy); continue;
    }
    if (dist < enemy.radius + grazeRadius - 12 && enemy.grazeCooldown <= 0 && dist >= enemy.radius + player.radius) { enemy.grazeCooldown = 0.9; registerGraze(state, enemy.x, enemy.y); }
    if (!untouchable && !dashing && dist < enemy.radius + player.radius - 3) { tryKillPlayer(state, DEATH_CAUSES[enemy.kind] || DEATH_CAUSES.bullet); break; }
  }
  pruneDead(state); if (!player.alive) return;
  for (const pickup of state.pickups) {
    if (distance(pickup.x, pickup.y, player.x, player.y) < PLAYER_TUNING.pickupRadius + 8) { pickup.age = 999; collectPickup(state, pickup); }
  }
  state.pickups = state.pickups.filter((pickup) => pickup.age < 900);
}
function registerGraze(state, x, y) {
  state.grazes++; feedChain(state); const award = addScore(state, 10 + 2 * state.upgrades.graze, x, y, 'GRAZE'); ev(state, 'graze', { x, y, points: award.points, multiplier: award.multiplier });
}
function collectPickup(state, pickup) {
  const at = { x: pickup.x, y: pickup.y };
  if (pickup.kind.startsWith('power:')) {
    const kind = pickup.kind.slice(6); state.powerupsTaken++; const capped = kind === 'phoenix' ? state.powerups.phoenix >= 2 : kind === 'aegis' ? state.powerups.aegis : false; if (capped) state.score += 300;
    else if (kind === 'phoenix') state.powerups.phoenix++;
    else if (kind === 'aegis') state.powerups.aegis = true;
    else state.powerups[kind] = POWERUP_TUNING[kind].seconds;
    ev(state, 'powerup', { kind, ...at, points: capped ? 300 : 0 });
    return;
  }
  if (pickup.kind === 'core') {
    const award = addScore(state, 50, pickup.x, pickup.y, 'CORE'); ev(state, 'pickup', { kind: 'core', ...at, points: award.points });
  } else if (pickup.kind === 'shard') {
    state.shards++;
    if (state.shards < PLAYER_TUNING.shardsPerLife) {
      ev(state, 'pickup', { kind: 'shard', ...at, points: 0 });
    } else {
      state.shards = 0;
      if (state.mode !== 'iron' && state.lives < PLAYER_TUNING.maxLives) { state.lives++; ev(state, 'lifeUp', { ...at }); }
      else { state.score += 250; ev(state, 'pickup', { kind: 'shard', ...at, points: 250 }); }
    }
  } else if (state.bombs < PLAYER_TUNING.maxBombs) {
    state.bombs++; ev(state, 'pickup', { kind: 'bomb', ...at, points: 0 });
  } else {
    state.score += 200; ev(state, 'pickup', { kind: 'bomb', ...at, points: 200 });
  }
}
function tryKillPlayer(state, cause) {
  const player = state.player; const saved = state.powerups.phoenix > 0 ? 'phoenixSave' : state.powerups.aegis ? 'aegisSave' : null;
  if (!saved) { killPlayer(state, cause); return; }
  if (saved === 'phoenixSave') state.powerups.phoenix--; else state.powerups.aegis = false; state.waveDamageTaken = true; player.invulnerableTimer = Math.max(player.invulnerableTimer, 1.5);
  state.enemyBullets = state.enemyBullets.filter((bullet) => distance(bullet.x, bullet.y, player.x, player.y) > 230); emit(state, { type: saved, x: player.x, y: player.y, polarity: player.polarity });
}
function killPlayer(state, cause) {
  const player = state.player; player.alive = false; state.waveDamageTaken = true; state.lastDeathCause = cause; state.hurtFlash = 1; state.slowMotionTimer = 0.55;
  state.chainCount = 0; state.chainTimer = 0; state.chainMilestone = 0; ev(state, 'playerHit', { x: player.x, y: player.y, cause, polarity: player.polarity });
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
  state.finalScore = state.score; if (state.score > (state.modeBests[state.mode] || 0)) state.modeBests[state.mode] = state.score; state.best = state.modeBests[state.mode]; state.screen = SCREEN_OVER;
  ev(state, 'gameOver', { score: state.finalScore, cause });
}
export function applyUpgrade(state, id) {
  const def = UPGRADES.find((u) => u.id === id); if (!def || state.upgrades[id] >= def.max) return false; state.upgrades[id]++; state.upgradePicks++;
  ev(state, 'upgrade', { id, name: def.name, level: state.upgrades[id], x: state.player.x, y: state.player.y });
  return true;
}
function openDraft(state) {
  const available = UPGRADES.filter((u) => state.upgrades[u.id] < u.max).map((u) => u.id); if (available.length === 0) return null;
  for (let i = available.length - 1; i > 0; i--) { // seeded shuffle
    const j = state.rng.int(0, i); const tmp = available[i]; available[i] = available[j]; available[j] = tmp;
  }
  return { choices: available.slice(0, 3), timer: 5 };
}
function stepWaveFlow(state, input, dt) {
  state.waveTime += dt;
  if (state.intermissionTimer > 0) {
    if (state.draft) {
      state.draft.timer -= dt;
      if (input.modePick >= 0 && input.modePick < state.draft.choices.length) {
        applyUpgrade(state, state.draft.choices[input.modePick]); state.draft = null; state.intermissionTimer = Math.min(state.intermissionTimer, 0.6);
      } else if (state.draft.timer <= 0) { applyUpgrade(state, state.draft.choices[0]); state.draft = null; }
    }
    state.intermissionTimer -= dt; if (state.intermissionTimer <= 0) beginWave(state, state.wave + 1);
    return;
  }
  if (state.mode === 'blitz' && state.waveTime > 15 && state.screen === SCREEN_PLAYING) { beginWave(state, state.wave + 1); return; }
  const cleared = state.spawnQueue.length === 0 && state.enemies.length === 0 && state.screen === SCREEN_PLAYING; if (!cleared) return; let bonus = state.mode === 'bossrush' ? 500 * state.wave : 100 * state.wave;
  if (!state.waveDamageTaken) { bonus += 250; state.flawlessWaves++; }
  bonus += Math.max(0, 220 - Math.floor(state.waveTime) * 3); if (state.event && state.event.id === 'gold') bonus *= 2; state.score += bonus;
  state.draft = openDraft(state); const wait = state.draft ? 5 : state.mode === 'bossrush' ? 1.6 : INTERMISSION_SECONDS;
  state.banner = { title: state.mode === 'bossrush' ? 'BOSS DOWN' : 'WAVE CLEAR', subtitle: '+' + bonus + (state.waveDamageTaken ? '' : '  FLAWLESS +250') + (state.draft ? '  —  PICK AN UPGRADE (1/2/3)' : ''), timer: wait, total: wait };
  state.intermissionTimer = wait; ev(state, 'waveClear', { wave: state.wave, bonus });
}
export function hashState(state) {
  const parts = [
    state.screen, state.mode, state.score, state.wave, state.lives, state.kills,
    state.grazes, state.bossesDown, state.featsEarned.length, state.enemies.length,
    state.rng.state, Math.round(state.player.x * 10), Math.round(state.player.y * 10),
  ]; let hash = 2166136261; const text = parts.join('|');
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i); hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
