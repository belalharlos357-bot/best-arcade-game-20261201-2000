// POLARITY DRIFT v4 screenshot scenes: scripted inputs drive the real sim to honest peak moments (Serpent cover under a gravity well with the NOVA banked, 4-mode title, Eclipse wall in a shrinking ring, 40-feat game over).
import { ARENA_HEIGHT, ARENA_WIDTH, FEATS, POLARITY_AMBER, POLARITY_CYAN } from './config.js'; import { bossForWave } from './enemies.js';
import { applyEvent, createEffects, emitEngineTrail, updateEffects } from './effects.js'; import { idleInput } from './input.js';
import {
  SCREEN_OVER, createWorld, spawnBoss, spawnEnemyAt, spawnEnemyBulletAt, startEvent, startRun, stepWorld,
} from './world.js';
const STEP = 1 / 60; const A = POLARITY_AMBER; const C = POLARITY_CYAN;
function runSteps(state, fx, steps, inputFor) {
  for (let i = 0; i < steps; i++) {
    stepWorld(state, inputFor(i, state), STEP);
    for (const event of state.events) applyEvent(fx, event);
    emitEngineTrail(fx, state.player); updateEffects(fx, STEP); if (state.screen === SCREEN_OVER) break;
  }
}
function aimInput(x, y, mods) { const input = idleInput(x, y); if (mods) Object.assign(input, mods); return input; }
function shielded(inputFor) {
  return (i, s) => {
    s.player.invulnerableTimer = 1;
    return inputFor(i, s);
  };
}
function pilotInput(state) {
  const player = state.player; const { nearest, nearestDist } = nearestEnemy(state); const input = idleInput(player.x, player.y - 200);
  if (state.draft) { const dmg = state.draft.choices.indexOf('damage'); input.modePick = dmg >= 0 ? dmg : 0; }
  if (state.ultCharge >= 40 && state.enemies.length >= 5) input.ultimatePressed = true; if (!nearest) return input; input.aimX = nearest.x; input.aimY = nearest.y;
  input.firing = true; if (player.polarity !== nearest.polarity) input.swapPressed = true; const away = Math.atan2(player.y - nearest.y, player.x - nearest.x);
  const strafe = Math.sin(state.time * 1.7) * 0.8; const keep = nearestDist < 215 ? 1 : 0.35; input.moveX = Math.cos(away + strafe) * keep; input.moveY = Math.sin(away + strafe) * keep;
  const push = (angle, weight) => { input.moveX += Math.cos(angle) * weight; input.moveY += Math.sin(angle) * weight; };
  for (const bullet of state.enemyBullets) {
    const dist = Math.hypot(bullet.x - player.x, bullet.y - player.y);
    if (dist < 120) { push(Math.atan2(player.y - bullet.y, player.x - bullet.x), 1.3); if (dist < 55 && player.dashCooldown <= 0) input.dashPressed = true; }
  }
  for (const enemy of state.enemies) {
    if (enemy.kind === 'mine' && enemy.mode === 'fuse') push(Math.atan2(player.y - enemy.y, player.x - enemy.x), 1.8);
    if (enemy.kind === 'lancer' && enemy.mode === 'windup') push(Math.atan2(enemy.diveDirectionY, enemy.diveDirectionX) + Math.PI / 2, 1.6);
  }
  if (state.event && state.event.id === 'ring' && Math.hypot(player.x - 640, player.y - 360) > state.event.ringRadius * 0.5) {
    push(Math.atan2(360 - player.y, 640 - player.x), 1.4);
  }
  const len = Math.hypot(input.moveX, input.moveY) || 1; input.moveX /= len; input.moveY /= len;
  return input;
}
const STAGED_BOSSES = new Set(['prism', 'eclipse', 'serpent', 'bastion', 'conductor']);
function place(state, list) {
  for (const [kind, polarity, x, y, elite] of list) {
    const enemy = spawnEnemyAt(state, kind, polarity, x, y, elite); enemy.spawnTimer = 0;
    if (!STAGED_BOSSES.has(kind)) { enemy.hp = Math.max(enemy.hp, 60); enemy.maxHp = enemy.hp; }
  }
}
function nearestEnemy(state) {
  const player = state.player; let nearest = null; let nearestDist = Infinity;
  for (const enemy of state.enemies) {
    if (enemy.spawnTimer > 0) continue; const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (dist < nearestDist) { nearestDist = dist; nearest = enemy; }
  }
  return { nearest, nearestDist };
}
function stageCover(seed) {
  const state = createWorld(seed); const fx = createEffects(seed); startRun(state, 'endless');
  Object.assign(state, { wave: 30, spawnQueue: [], enemies: [], score: 512800, kills: 704, grazes: 196, perfectSwaps: 23, swaps: 121, lives: 3, bombs: 3, shards: 2, ultCharge: 40, ultimatesUsed: 2, upgradePicks: 15 });
  state.upgrades = { damage: 3, rate: 3, speed: 1, dash: 2, magnet: 1, chain: 2, graze: 2, bomb: 1 }; state.featsEarned = FEATS.slice(0, 19).map((f) => f.id);
  state.powerups = { rapid: 0, twin: 0, magnet: 0, aegis: false, scatter: 6.2, chrono: 0, arc: 5.4, phoenix: 1, overdrive: 4.0, orbit: 6.5, siphon: 0, nova: 5.0 };
  state.player.x = 590; state.player.y = 525; state.player.polarity = POLARITY_CYAN; spawnBoss(state, bossForWave(30, 'endless'), 30); const serpent = state.boss.entity; serpent.hp = Math.round(serpent.maxHp * 0.45); serpent.x = 860; serpent.y = 190;
  place(state, [
    ['sniper', A, 210, 180], ['turret', C, 1085, 330], ['mirror', A, 330, 560], ['bulwark', C, 1015, 585],
    ['splitter', A, 180, 380, 2], ['lancer', C, 1140, 150], ['carrier', A, 980, 95], ['spitter', C, 700, 620],
    ['orbiter', A, 1050, 640], ['mine', C, 250, 640], ['weaver', C, 640, 95], ['dart', A, 930, 640],
  ]); const sniper = state.enemies.find((e) => e.kind === 'sniper'); sniper.mode = 'aim'; sniper.modeTimer = 0.55;
  sniper.aimAngle = Math.atan2(state.player.y - sniper.y, state.player.x - sniper.x); state.pickups.push({ id: 9001, kind: 'power:overdrive', x: 470, y: 585, vx: 0, vy: 0, age: 1 });
  state.pickups.push({ id: 9002, kind: 'core', x: 760, y: 545, vx: 0, vy: 0, age: 1 }); runSteps(state, fx, 70, shielded(() => pilotInput(state)));
  startEvent(state, 'gravity'); // gravity arrives late so the cast stays spread
  state.banner = null; state.event.timer = 8.4;
  runSteps(state, fx, 26, shielded(() => aimInput(serpent.x, serpent.y, { moveX: 0.2, moveY: -0.1 })));
  const liveSniper = state.enemies.find((e) => e.kind === 'sniper');
  if (liveSniper) { liveSniper.x = 225; liveSniper.y = 315; liveSniper.mode = 'aim'; liveSniper.modeTimer = 0.6; liveSniper.aimAngle = Math.atan2(state.player.y - liveSniper.y, state.player.x - liveSniper.x); }
  const liveMine = state.enemies.find((e) => e.kind === 'mine');
  if (liveMine) { liveMine.mode = 'fuse'; liveMine.modeTimer = 0.35; }
  state.ultCharge = 40; state.chainCount = 24; state.chainTimer = 3.9; state.maxMultiplier = 9; state.chainMilestone = 9; fx.floats = []; fx.grazeFloat = null;
  fx.perfectSwapFloat = null; const player = state.player; spawnEnemyBulletAt(state, player.x - 48, player.y - 30, 95, 62, A, 'serpent');
  spawnEnemyBulletAt(state, player.x + 44, player.y - 42, -75, 85, C, 'turret'); spawnEnemyBulletAt(state, player.x - 28, player.y + 46, 80, -70, A, 'sniper');
  runSteps(state, fx, 9, shielded((i) => aimInput(serpent.x, serpent.y, { firing: true, moveX: 0.45, moveY: 0.2, swapPressed: i === 4, dashPressed: i === 7 })));
  state.player.invulnerableTimer = 0; state.ultCharge = 40;
  for (const enemy of state.enemies) enemy.hitFlash = 0;
  state.chainTimer = Math.max(state.chainTimer, 3.2); if (state.event) state.event.timer = Math.max(state.event.timer, 7.5);
  return { state, fx, aimX: serpent.x, aimY: serpent.y, clock: 12.4 };
}
function stageTitle(seed) {
  const state = createWorld(seed); const fx = createEffects(seed); state.selectedMode = 1; state.modeBests = { endless: 900589, bossrush: 370758, blitz: 325836, iron: 57541 };
  runSteps(state, fx, 150, () => idleInput());
  return { state, fx, aimX: 640, aimY: 300, clock: 4.2 };
}
function stageEclipse(seed) {
  const state = createWorld(seed); const fx = createEffects(seed); startRun(state, 'endless');
  Object.assign(state, { wave: 25, spawnQueue: [], enemies: [], score: 428600, kills: 612, grazes: 178, chainCount: 24, chainTimer: 3.7, maxMultiplier: 9, chainMilestone: 9, lives: 2, bombs: 2, shards: 3, ultCharge: 27, upgradePicks: 10 });
  state.upgrades = { damage: 2, rate: 2, speed: 1, dash: 1, magnet: 0, chain: 2, graze: 1, bomb: 1 }; state.featsEarned = FEATS.slice(0, 16).map((f) => f.id);
  state.powerups = { rapid: 0, twin: 5.1, magnet: 3.2, aegis: true, scatter: 0, chrono: 3.8, arc: 0, phoenix: 0, overdrive: 0, orbit: 4.2, siphon: 5.0, nova: 0 };
  state.player.x = 640; state.player.y = 525; state.player.polarity = POLARITY_AMBER; spawnBoss(state, bossForWave(25, 'endless'), 25); const eclipse = state.boss.entity; eclipse.hp = Math.round(eclipse.maxHp * 0.55); eclipse.x = 640; eclipse.y = 255;
  place(state, [
    ['spitter', C, 300, 300], ['dart', A, 980, 300], ['weaver', C, 220, 520], ['sniper', A, 1060, 520],
    ['mirror', C, 640, 640], ['turret', A, 350, 150], ['lancer', C, 930, 150], ['carrier', A, 330, 600], ['mine', A, 920, 620],
  ]); startEvent(state, 'ring'); state.banner = null; state.event.ringRadius = 330; state.event.timer = 6.8;
  runSteps(state, fx, 120, shielded((i, s) => {
    const input = idleInput(eclipse.x, eclipse.y); input.firing = i % 50 < 26; if (s.player.polarity !== eclipse.polarity) input.swapPressed = true; input.moveX = i < 70 ? 0.4 : -0.35; input.moveY = i < 70 ? -0.3 : 0.15;
    return input;
  }));
  eclipse.wallState = 'telegraph'; eclipse.wallTimer = 0.7; eclipse.gapAngle = Math.atan2(state.player.y - eclipse.y, state.player.x - eclipse.x); const player = state.player;
  for (let i = 0; i < 4; i++) {
    const angle = -Math.PI / 2 + (i - 1.5) * 0.6;
    spawnEnemyBulletAt(state, player.x + Math.cos(angle) * 58, player.y + Math.sin(angle) * 58, Math.cos(angle + 2.6) * 110, Math.sin(angle + 2.6) * 110, i % 2 === 0 ? A : C, 'eclipse');
  }
  runSteps(state, fx, 8, shielded(() => aimInput(eclipse.x, eclipse.y, { firing: true, moveX: 0.25 })));
  state.player.invulnerableTimer = 0; state.chainTimer = Math.max(state.chainTimer, 3.2); if (state.event) state.event.timer = Math.max(state.event.timer, 6.2);
  return { state, fx, aimX: eclipse.x, aimY: eclipse.y, clock: 21.7 };
}
function stageGameOver(seed) {
  const state = createWorld(seed); const fx = createEffects(seed); startRun(state, 'endless'); runSteps(state, fx, 60 * 170, () => pilotInput(state));
  if (state.screen !== SCREEN_OVER) {
    state.lives = 1; state.player.invulnerableTimer = 0; state.powerups.aegis = false; state.powerups.phoenix = 0;
    runSteps(state, fx, 60 * 20, () => {
      const player = state.player; const { nearest } = nearestEnemy(state);
      if (!nearest) return idleInput(player.x, player.y - 100);
      const angle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
      return aimInput(nearest.x, nearest.y, { moveX: Math.cos(angle), moveY: Math.sin(angle) });
    });
  }
  if (state.screen !== SCREEN_OVER) { const dart = spawnEnemyAt(state, 'dart', A, state.player.x + 16, state.player.y); dart.spawnTimer = 0; runSteps(state, fx, 30, () => idleInput()); }
  runSteps(state, fx, 115, () => idleInput()); fx.floats = []; fx.grazeFloat = null; fx.perfectSwapFloat = null;
  return { state, fx, aimX: ARENA_WIDTH / 2, aimY: ARENA_HEIGHT / 2, clock: 9.4 };
}
const STAGES = { cover: stageCover, title: stageTitle, eclipse: stageEclipse, gameover: stageGameOver };
export function stageShot(name, seed) { return STAGES[name] ? STAGES[name](seed) : null; }
