// POLARITY DRIFT v4 headless bot test. Drives the pure simulation with a
// pilot that aims at the nearest foe, swaps to its polarity, kites, skims
// bullets for graze, dash-kills through close foes, sidesteps beams, sniper
// aim lines and fusing mines, respects the shrinking ring, bombs when
// swarmed, picks wave-clear upgrades and fires the bank-40 POLARITY NOVA.
// Checks the design's promises across all four modes plus unit checks for
// the 12 foes, 8 bosses, 12 power-ups, 6 events, 40 feats, 40 upgrade
// levels, 8 formations, 2 elite tiers and 4 combo milestones.

import {
  SCREEN_OVER, SCREEN_PLAYING, applyUpgrade, bossHealth, createWorld, hashState,
  spawnBoss, spawnEnemyAt, spawnEnemyBulletAt, startEvent, startRun, stepWorld,
} from '../game/src/world.js';
import { idleInput } from '../game/src/input.js';
import { BOSS_ROSTER, EVENTS, FEATS, FORMATIONS, MODES, POWERUP_KINDS, UPGRADE_LEVELS } from '../game/src/config.js';
import { bossForWave } from '../game/src/enemies.js';

const STEP = 1 / 60;

const DRAFT_PRIORITY = ['damage', 'rate', 'chain', 'graze', 'dash', 'speed', 'bomb', 'magnet'];

function botInput(state) {
  const player = state.player;
  const input = idleInput(player.x, player.y - 200);
  if (state.draft) {
    let best = 0;
    let bestRank = Infinity;
    state.draft.choices.forEach((id, i) => {
      const rank = DRAFT_PRIORITY.indexOf(id);
      if (rank < bestRank) { bestRank = rank; best = i; }
    });
    input.modePick = best;
  }
  if (!player.alive) return input;
  if (state.ultCharge >= 40 && (state.enemies.length >= 5 || state.boss || state.enemyBullets.length > 16)) input.ultimatePressed = true;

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

  // Dodge the closest enemy bullet first; it is the fastest way to die.
  let threat = null;
  let threatDist = Infinity;
  for (const bullet of state.enemyBullets) {
    const dist = Math.hypot(bullet.x - player.x, bullet.y - player.y);
    if (dist < threatDist) {
      threatDist = dist;
      threat = bullet;
    }
  }

  if (nearest) {
    // Lead the target a little so shots land on movers.
    const lead = Math.min(0.35, nearestDist / 740);
    input.aimX = nearest.x + nearest.vx * lead;
    input.aimY = nearest.y + nearest.vy * lead;
    input.firing = true;
    if (player.polarity !== nearest.polarity) input.swapPressed = true;
  }

  let moveX = 0;
  let moveY = 0;
  if (nearest && nearestDist < 230) {
    const away = Math.atan2(player.y - nearest.y, player.x - nearest.x);
    const strafe = Math.sin(state.time * 2.1) * 0.9;
    moveX += Math.cos(away + strafe) * 1.1;
    moveY += Math.sin(away + strafe) * 1.1;
  } else {
    moveX += Math.sin(state.time * 0.9) * 0.5;
    moveY += Math.cos(state.time * 0.7) * 0.4;
  }
  if (threat && threatDist < 155) {
    const away = Math.atan2(player.y - threat.y, player.x - threat.x);
    if (threatDist < 58) {
      moveX += Math.cos(away) * 1.6;
      moveY += Math.sin(away) * 1.6;
      if (threatDist < 44 && player.dashCooldown <= 0) input.dashPressed = true;
    } else {
      // Skim the graze band: orbit the bullet at ~42 px instead of fleeing.
      const tangent = away + Math.PI / 2;
      moveX += Math.cos(tangent) * 1.1 + Math.cos(away) * 0.25;
      moveY += Math.sin(tangent) * 1.1 + Math.sin(away) * 0.25;
    }
  }
  // Dash through a close foe for the dash-kill bonus when the lane is safe
  // (never into a tank's burst lane).
  if (nearest && nearestDist < 135 && nearest.kind !== 'bulwark' && nearest.kind !== 'carrier' && player.dashCooldown <= 0 && (!threat || threatDist > 95)) {
    const toward = Math.atan2(nearest.y - player.y, nearest.x - player.x);
    moveX = Math.cos(toward) * 2;
    moveY = Math.sin(toward) * 2;
    input.dashPressed = true;
  }
  // Strafe hard across a sniper's aim line.
  for (const enemy of state.enemies) {
    if (enemy.kind === 'sniper' && enemy.mode === 'aim') {
      const perp = enemy.aimAngle + Math.PI / 2;
      moveX += Math.cos(perp) * 1.7;
      moveY += Math.sin(perp) * 1.7;
    }
    if (enemy.kind === 'mine' && enemy.mode === 'fuse') {
      const away = Math.atan2(player.y - enemy.y, player.x - enemy.x);
      moveX += Math.cos(away) * 2.2;
      moveY += Math.sin(away) * 2.2;
      if (Math.hypot(enemy.x - player.x, enemy.y - player.y) < 120 && player.dashCooldown <= 0) input.dashPressed = true;
    }
    if (enemy.kind === 'spitter' && enemy.fireTimer < 0.45) {
      const perp = enemy.aimAngle + Math.PI / 2;
      moveX += Math.cos(perp) * 1.2;
      moveY += Math.sin(perp) * 1.2;
    }
    if (enemy.kind === 'lancer' && (enemy.mode === 'windup' || enemy.mode === 'charge')) {
      const lane = Math.atan2(enemy.diveDirectionY, enemy.diveDirectionX);
      const perp = lane + Math.PI / 2;
      moveX += Math.cos(perp) * 2.0;
      moveY += Math.sin(perp) * 2.0;
      if (Math.hypot(enemy.x - player.x, enemy.y - player.y) < 170 && player.dashCooldown <= 0) input.dashPressed = true;
    }
  }
  // Ride the gravity well back out toward the rim.
  if (state.event && state.event.id === 'gravity') {
    const centreDist = Math.hypot(player.x - 640, player.y - 360);
    if (centreDist < 200) {
      const out = Math.atan2(player.y - 360, player.x - 640);
      moveX += Math.cos(out) * 1.2;
      moveY += Math.sin(out) * 1.2;
    }
  }
  // Respect the shrinking ring: drift to the centre.
  if (state.event && state.event.id === 'ring') {
    const toCentre = Math.atan2(360 - player.y, 640 - player.x);
    const centreDist = Math.hypot(player.x - 640, player.y - 360);
    if (centreDist > state.event.ringRadius * 0.55) {
      moveX += Math.cos(toCentre) * 1.5;
      moveY += Math.sin(toCentre) * 1.5;
    }
  }
  // Sidestep the helix beam: move perpendicular away from the core segment.
  const boss = state.boss;
  if (boss && boss.kind === 'helix' && boss.cores.every((core) => !core.dead)) {
    const [a, b] = boss.cores;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    let t = lengthSq > 0 ? ((player.x - a.x) * dx + (player.y - a.y) * dy) / lengthSq : 0;
    t = Math.max(0, Math.min(1, t));
    const nearX = a.x + dx * t;
    const nearY = a.y + dy * t;
    const beamDist = Math.hypot(player.x - nearX, player.y - nearY);
    if (beamDist < 110) {
      const away = Math.atan2(player.y - nearY, player.x - nearX);
      moveX += Math.cos(away) * 1.6;
      moveY += Math.sin(away) * 1.6;
      if (beamDist < 45 && player.dashCooldown <= 0) input.dashPressed = true;
    }
  }
  // Chase pickups hungrily — power-ups are score.
  if ((!nearest || nearestDist > 165) && state.pickups.length > 0) {
    const pickup = state.pickups[0];
    const angle = Math.atan2(pickup.y - player.y, pickup.x - player.x);
    moveX += Math.cos(angle) * 0.7;
    moveY += Math.sin(angle) * 0.7;
  }
  const length = Math.hypot(moveX, moveY) || 1;
  input.moveX = moveX / length;
  input.moveY = moveY / length;

  let closeFoes = 0;
  for (const enemy of state.enemies) {
    if (Math.hypot(enemy.x - player.x, enemy.y - player.y) < 175) closeFoes++;
  }
  if ((state.enemyBullets.length > 11 || closeFoes >= 3) && state.bombs > 0) input.bombPressed = true;
  return input;
}

function runBot(seed, seconds, mode) {
  const state = createWorld(seed);
  startRun(state, mode || 'endless');
  const steps = Math.floor(seconds * 60);
  let deaths = 0;
  let maxWave = 1;
  let scoreAt60 = 0;
  let powerupsCollected = 0;
  let aegisSaves = 0;
  let elitesKilled = 0;
  let kindsSeen = new Set();
  let eventsSeen = new Set();
  let powerKinds = new Set();
  let milestones = new Set();
  for (let i = 0; i < steps; i++) {
    stepWorld(state, botInput(state), STEP);
    for (const event of state.events) {
      if (event.type === 'playerHit') deaths++;
      if (event.type === 'powerup') powerupsCollected++;
      if (event.type === 'aegisSave') aegisSaves++;
      if (event.type === 'enemyDie' && event.elite) elitesKilled++;
      if (event.type === 'enemyDie') kindsSeen.add(event.kind);
      if (event.type === 'eventStart') eventsSeen.add(event.id);
      if (event.type === 'powerup') powerKinds.add(event.kind);
      if (event.type === 'chainMilestone') milestones.add(event.multiplier);
    }
    if (state.wave > maxWave) maxWave = state.wave;
    if (i === 60 * 60) scoreAt60 = state.score;
    if (state.screen === SCREEN_OVER) break;
  }
  return { state, deaths, maxWave, scoreAt60, powerupsCollected, aegisSaves, elitesKilled, kindsSeen, eventsSeen, powerKinds, milestones };
}

function check(name, condition, detail) {
  console.log((condition ? 'PASS' : 'FAIL') + '  ' + name + '  ' + detail);
  if (!condition) process.exitCode = 1;
}

// 1. A competent bot survives and scores for three minutes.
const main = runBot(42, 180);
check('bot scores', main.state.score > 0, 'score=' + main.state.score + ' (at 60s: ' + main.scoreAt60 + ')');
check('score rises over time', main.state.score > main.scoreAt60, main.scoreAt60 + ' -> ' + main.state.score);
check('waves advance', main.maxWave >= 3, 'maxWave=' + main.maxWave + ' finalWave=' + main.state.wave);
check('bot kills and grazes', main.state.kills > 20 && main.state.grazes > 0, 'kills=' + main.state.kills + ' grazes=' + main.state.grazes + ' maxChain=x' + main.state.maxMultiplier);
console.log('  bot run: lives=' + main.state.lives + ' deaths=' + main.deaths + ' screen=' + main.state.screen + ' hash=' + hashState(main.state));
check('boss falls', main.state.bossesDown >= 1, 'bossesDown=' + main.state.bossesDown);
check('power-ups collected', main.powerupsCollected >= 1, 'powerups=' + main.powerupsCollected + ' aegisSaves=' + main.aegisSaves);
check('feats earned', main.state.featsEarned.length >= 3, 'feats=' + main.state.featsEarned.length + ' [' + main.state.featsEarned.join(',') + ']');
check('elites killed', main.elitesKilled >= 1, 'elitesKilled=' + main.elitesKilled);
check('perfect swaps land', main.state.perfectSwaps >= 1, 'perfectSwaps=' + main.state.perfectSwaps);

// 2. A passive player dies into game over with a final score.
const passive = createWorld(42);
startRun(passive);
let passiveDeaths = 0;
for (let i = 0; i < 60 * 120 && passive.screen !== SCREEN_OVER; i++) {
  stepWorld(passive, idleInput(640, 100), STEP);
  for (const event of passive.events) if (event.type === 'playerHit') passiveDeaths++;
}
check('passive player reaches game over', passive.screen === SCREEN_OVER, 'deaths=' + passiveDeaths + ' finalScore=' + passive.finalScore + ' cause="' + passive.lastDeathCause + '"');

// 3. Restart after game over resets the run.
const restartInput = idleInput();
restartInput.restartPressed = true;
stepWorld(passive, restartInput, STEP);
check('restart resets', passive.screen === SCREEN_PLAYING && passive.score === 0 && passive.wave === 1 && passive.lives === 3, 'screen=' + passive.screen + ' score=' + passive.score + ' wave=' + passive.wave + ' lives=' + passive.lives);

// 4. Determinism: same seed, same bot, identical fingerprint.
const runA = runBot(1234, 60);
const runB = runBot(1234, 60);
const hashA = hashState(runA.state);
const hashB = hashState(runB.state);
check('deterministic replay', hashA === hashB && runA.state.score === runB.state.score, 'hash=' + hashA + ' score=' + runA.state.score + ' wave=' + runA.state.wave);

// 5. A different seed diverges (the seed actually matters).
const runC = runBot(777, 60);
check('seed changes the run', hashState(runC.state) !== hashA, 'hash=' + hashState(runC.state) + ' score=' + runC.state.score);

check('v4 score beats v3 bot', main.state.score > 599089, 'score=' + main.state.score + ' vs v3 599089');
check('v3 foes met', ['sniper', 'turret', 'mirror'].every((k) => main.kindsSeen.has(k)), 'kinds=' + [...main.kindsSeen].join(','));
check('v4 foes met', ['mine', 'carrier'].every((k) => main.kindsSeen.has(k)), 'kinds=' + [...main.kindsSeen].join(','));
check('arena events fired', main.eventsSeen.size >= 2, 'events=' + [...main.eventsSeen].join(','));
check('new power-ups used', ['overdrive', 'orbit', 'siphon', 'nova'].some((k) => main.powerKinds.has(k)), 'powers=' + [...main.powerKinds].join(','));
check('ultimate fired', main.state.ultimatesUsed >= 1, 'ultimates=' + main.state.ultimatesUsed + ' charge=' + main.state.ultCharge);
check('upgrades drafted', main.state.upgradePicks >= 5, 'picks=' + main.state.upgradePicks + ' levels=' + JSON.stringify(main.state.upgrades));
check('combo milestones hit', main.milestones.has(3) && main.milestones.has(5) && main.milestones.has(9), 'milestones=' + [...main.milestones].join(','));
check('40 feats defined', FEATS.length === 40, 'feats=' + FEATS.length);
check('12 power-ups defined', POWERUP_KINDS.length === 12, 'kinds=' + POWERUP_KINDS.join(','));
check('4 modes defined', MODES.length === 4, 'modes=' + MODES.map((m) => m.id).join(','));
check('6 events defined', EVENTS.length === 6, 'events=' + EVENTS.map((e) => e.id).join(','));
check('8 bosses defined', BOSS_ROSTER.length === 8, 'bosses=' + BOSS_ROSTER.map((b) => b.kind).join(','));
check('40 upgrade levels', UPGRADE_LEVELS === 40, 'levels=' + UPGRADE_LEVELS);
check('8 formations defined', FORMATIONS.length === 8, 'formations=' + FORMATIONS.join(','));

// 6. Boss Rush: wave 1 is already a boss, and the roster cycles eight deep.
const rush = runBot(99, 150, 'bossrush');
check('boss rush fields bosses', rush.state.bossesDown >= 1, 'bossesDown=' + rush.state.bossesDown + ' wave=' + rush.state.wave + ' score=' + rush.state.score);
const rosterKinds = [5, 10, 15, 20, 25, 30, 35, 40].map((w) => bossForWave(w, 'endless').kind);
check('eight-boss rotation', JSON.stringify(rosterKinds) === JSON.stringify(['crown', 'helix', 'maw', 'prism', 'eclipse', 'serpent', 'bastion', 'conductor']), rosterKinds.join(','));

// 6b. Ironman: one life, score ×1.5, shards pay score instead of lives.
const iron = runBot(31, 120, 'iron');
check('ironman runs one life', iron.state.mode === 'iron' && iron.state.lives <= 1, 'lives=' + iron.state.lives + ' deaths=' + iron.deaths + ' score=' + iron.state.score + ' screen=' + iron.state.screen);

// 7. Blitz: the clock ends the run with a final score.
const blitz = runBot(7, 90, 'blitz');
check('blitz ends on the clock', blitz.state.screen === SCREEN_OVER && blitz.state.finalScore > 0, 'score=' + blitz.state.finalScore + ' kills=' + blitz.state.kills + ' wave=' + blitz.state.wave);

// 8. Unit checks: each new foe and boss does its signature thing.
function stagedWorld() {
  const state = createWorld(5);
  startRun(state, 'endless');
  state.spawnQueue = [];
  state.enemies = [];
  state.player.invulnerableTimer = 999;
  return state;
}
function stepN(state, n, input) {
  for (let i = 0; i < n; i++) stepWorld(state, input || idleInput(state.player.x, state.player.y - 100), STEP);
}
{
  const w = stagedWorld();
  const sniper = spawnEnemyAt(w, 'sniper', 0, 300, 200);
  sniper.spawnTimer = 0;
  stepN(w, 60 * 6);
  check('sniper aims and fires', w.enemyBullets.some((b) => b.sourceKind === 'sniper'), 'bullets=' + w.enemyBullets.length);
}
{
  const w = stagedWorld();
  const turret = spawnEnemyAt(w, 'turret', 1, 900, 200);
  turret.spawnTimer = 0;
  stepN(w, 60 * 3);
  check('turret spirals', w.enemyBullets.filter((b) => b.sourceKind === 'turret').length >= 10, 'spiral=' + w.enemyBullets.length);
}
{
  const w = stagedWorld();
  const mirror = spawnEnemyAt(w, 'mirror', 0, 200, 200);
  mirror.spawnTimer = 0;
  mirror.blinkTimer = 0.1;
  const before = { x: mirror.x, y: mirror.y };
  stepN(w, 30);
  check('mirror blinks and fans', Math.hypot(mirror.x - before.x, mirror.y - before.y) > 100 && w.enemyBullets.some((b) => b.sourceKind === 'mirror'), 'at=' + Math.round(mirror.x) + ',' + Math.round(mirror.y));
}
{
  const w = stagedWorld();
  spawnBoss(w, bossForWave(20, 'endless'), 20);
  stepN(w, 60 * 4);
  check('prism cross fires', w.enemyBullets.filter((b) => b.sourceKind === 'prism').length >= 20 && bossHealth(w) !== null, 'cross=' + w.enemyBullets.length);
}
{
  const w = stagedWorld();
  spawnBoss(w, bossForWave(25, 'endless'), 25);
  stepN(w, 60 * 7);
  check('eclipse wall fires', w.enemyBullets.filter((b) => b.sourceKind === 'eclipse').length >= 15, 'wall=' + w.enemyBullets.length);
}
{
  const w = stagedWorld();
  const foe = spawnEnemyAt(w, 'dart', 0, 300, 300);
  foe.spawnTimer = 0;
  startEvent(w, 'storm');
  stepN(w, 60 * 2);
  check('storm flips foes', foe.polarity === 1, 'polarity=' + foe.polarity);
}
{
  const w = stagedWorld();
  startEvent(w, 'gold');
  const before = w.score;
  const foe = spawnEnemyAt(w, 'dart', w.player.polarity, w.player.x + 60, w.player.y);
  foe.spawnTimer = 0;
  const input = idleInput(foe.x, foe.y);
  input.firing = true;
  stepN(w, 30, input);
  check('gold rush doubles', w.score - before >= 200, 'gained=' + (w.score - before));
}
{
  const w = stagedWorld();
  startEvent(w, 'ring');
  w.player.x = 1200;
  w.player.y = 360;
  stepN(w, 60 * 3);
  const dist = Math.hypot(w.player.x - 640, w.player.y - 360);
  check('ring constrains player', dist <= w.event.ringRadius + 2, 'dist=' + Math.round(dist) + ' ring=' + Math.round(w.event.ringRadius));
}
{
  const w = stagedWorld();
  startEvent(w, 'rain');
  stepN(w, 60 * 3);
  check('rain falls', w.enemyBullets.some((b) => b.sourceKind === 'rain'), 'rain=' + w.enemyBullets.length);
}
{
  const w = stagedWorld();
  w.powerups.scatter = 5;
  const input = idleInput(640, 100);
  input.firing = true;
  stepN(w, 2, input);
  check('scatter fires three ways', w.playerBullets.length >= 3, 'bullets=' + w.playerBullets.length);
}
{
  const w = stagedWorld();
  w.powerups.arc = 5;
  const a = spawnEnemyAt(w, 'bulwark', 0, w.player.x + 90, w.player.y);
  const b = spawnEnemyAt(w, 'bulwark', 0, w.player.x + 170, w.player.y);
  a.spawnTimer = 0;
  b.spawnTimer = 0;
  const bHp = b.hp;
  const input = idleInput(a.x, a.y);
  input.firing = true;
  stepN(w, 25, input);
  check('arc chains to neighbour', b.hp < bHp, 'neighbourHp ' + bHp + ' -> ' + b.hp);
}
{
  const w = stagedWorld();
  w.powerups.phoenix = 1;
  w.player.invulnerableTimer = 0;
  const dart = spawnEnemyAt(w, 'dart', 0, w.player.x + 10, w.player.y);
  dart.spawnTimer = 0;
  stepN(w, 20);
  check('phoenix absorbs a fatal hit', w.player.alive && w.powerups.phoenix === 0 && w.lives === 3, 'alive=' + w.player.alive + ' phoenix=' + w.powerups.phoenix);
}
{
  const w = stagedWorld();
  w.powerups.chrono = 5;
  const dart = spawnEnemyAt(w, 'dart', 0, 200, 200);
  dart.spawnTimer = 0;
  const x0 = dart.x;
  stepN(w, 30);
  const moved = Math.abs(dart.x - x0);
  check('chrono slows foes', moved < 60, 'moved=' + Math.round(moved) + 'px in 0.5s');
}

// 9. v4 unit checks: three new foes, three new bosses, four new power-ups,
// the ultimate, the draft, two new events, Champions and Ironman rules.
{
  const w = stagedWorld();
  const mine = spawnEnemyAt(w, 'mine', 0, w.player.x + 70, w.player.y);
  mine.spawnTimer = 0;
  stepN(w, 60 * 2);
  check('mine fuses and bursts', w.enemyBullets.some((b) => b.sourceKind === 'mine') && w.minesDown >= 1, 'mineBullets=' + w.enemyBullets.filter((b) => b.sourceKind === 'mine').length + ' minesDown=' + w.minesDown);
}
{
  const w = stagedWorld();
  const carrier = spawnEnemyAt(w, 'carrier', 1, 900, 300);
  carrier.spawnTimer = 0;
  carrier.summonTimer = 0.1;
  stepN(w, 60 * 2);
  check('carrier launches darts', w.enemies.some((e) => e.kind === 'dart'), 'enemies=' + w.enemies.map((e) => e.kind).join(','));
}
{
  const w = stagedWorld();
  const spitter = spawnEnemyAt(w, 'spitter', 0, 950, 360);
  spitter.spawnTimer = 0;
  spitter.fireTimer = 0.1;
  stepN(w, 30);
  check('spitter volleys', w.enemyBullets.filter((b) => b.sourceKind === 'spitter').length >= 3, 'volley=' + w.enemyBullets.length);
}
{
  const w = stagedWorld();
  spawnBoss(w, bossForWave(30, 'endless'), 30);
  const before = w.boss.entity.polarity;
  stepN(w, 60 * 4);
  check('serpent spirals, fans, flips', w.enemyBullets.filter((b) => b.sourceKind === 'serpent').length >= 15 && w.boss.entity.polarity !== before, 'serpentBullets=' + w.enemyBullets.length + ' polarity ' + before + '->' + w.boss.entity.polarity);
}
{
  const w = stagedWorld();
  spawnBoss(w, bossForWave(35, 'endless'), 35);
  const bastion = w.boss.entity;
  const hp0 = bastion.hp;
  const wrong = idleInput(bastion.x, bastion.y);
  wrong.firing = true;
  w.player.polarity = 1 - bastion.polarity;
  stepN(w, 25, wrong);
  const blocked = bastion.hp === hp0;
  const right = idleInput(bastion.x, bastion.y);
  right.firing = true;
  w.player.polarity = bastion.polarity;
  stepN(w, 25, right);
  check('bastion shield blocks wrong colour', blocked && bastion.hp < hp0, 'hp ' + hp0 + ' -> ' + bastion.hp);
  stepN(w, 60 * 3);
  check('bastion rings fire', w.enemyBullets.some((b) => b.sourceKind === 'bastion'), 'ring=' + w.enemyBullets.length);
}
{
  const w = stagedWorld();
  spawnBoss(w, bossForWave(40, 'endless'), 40);
  const conductor = w.boss.entity;
  const before = { x: conductor.x, y: conductor.y };
  conductor.spawnTimer = 0;
  conductor.blinkTimer = 0.1;
  stepN(w, 30);
  check('conductor blinks and rings', Math.hypot(conductor.x - before.x, conductor.y - before.y) > 150 && w.enemyBullets.some((b) => b.sourceKind === 'conductor'), 'at=' + Math.round(conductor.x) + ',' + Math.round(conductor.y) + ' bullets=' + w.enemyBullets.length);
}
{
  const w = stagedWorld();
  w.powerups.overdrive = 5;
  const foe = spawnEnemyAt(w, 'bulwark', w.player.polarity, w.player.x + 90, w.player.y);
  foe.spawnTimer = 0;
  const hp0 = foe.hp;
  const input = idleInput(foe.x, foe.y);
  input.firing = true;
  stepN(w, 12, input);
  check('overdrive doubles damage', hp0 - foe.hp >= 2, 'hp ' + hp0 + ' -> ' + foe.hp);
}
{
  const w = stagedWorld();
  w.powerups.orbit = 5;
  const foe = spawnEnemyAt(w, 'bulwark', w.player.polarity, w.player.x + 48, w.player.y);
  foe.spawnTimer = 0;
  const hp0 = foe.hp;
  stepN(w, 40);
  check('orbit blades cut foes', foe.hp < hp0 || foe.dead, 'hp ' + hp0 + ' -> ' + foe.hp);
}
{
  const w = stagedWorld();
  w.powerups.siphon = 10;
  w.siphonKills = 9;
  const foe = spawnEnemyAt(w, 'dart', w.player.polarity, w.player.x + 70, w.player.y);
  foe.spawnTimer = 0;
  const input = idleInput(foe.x, foe.y);
  input.firing = true;
  stepN(w, 30, input);
  check('siphon pays a shard every 10 kills', w.siphonKills >= 10 && (w.pickups.some((p) => p.kind === 'shard') || w.shards >= 1 || w.lives > 3), 'siphonKills=' + w.siphonKills + ' shards=' + w.shards + ' pickups=' + w.pickups.map((p) => p.kind).join(','));
}
{
  const w = stagedWorld();
  w.powerups.nova = 5;
  const foe = spawnEnemyAt(w, 'bulwark', 1 - w.player.polarity, w.player.x + 80, w.player.y);
  foe.spawnTimer = 0;
  const hp0 = foe.hp;
  const input = idleInput(foe.x, foe.y);
  input.swapPressed = true; // swap onto the foe's colour: shockwave hits matching
  stepN(w, 3, input);
  check('nova swap shockwaves', foe.hp < hp0, 'hp ' + hp0 + ' -> ' + foe.hp);
}
{
  const w = stagedWorld();
  w.ultCharge = 40;
  const foe = spawnEnemyAt(w, 'dart', 1, w.player.x + 200, w.player.y);
  foe.spawnTimer = 0;
  spawnEnemyBulletAt(w, w.player.x + 100, w.player.y, 50, 0, 0, 'dart');
  spawnEnemyBulletAt(w, w.player.x - 100, w.player.y, -50, 0, 1, 'dart');
  const input = idleInput();
  input.ultimatePressed = true;
  stepN(w, 3, input);
  check('polarity nova clears fire and kills', w.enemyBullets.length === 0 && foe.dead && w.ultimatesUsed === 1 && w.ultCharge <= 1, 'bullets=' + w.enemyBullets.length + ' foeDead=' + foe.dead + ' ults=' + w.ultimatesUsed + ' charge=' + w.ultCharge + ' (1 banked back by the kill)');
}
{
  const w = stagedWorld();
  w.enemies = [];
  w.spawnQueue = [];
  stepN(w, 5);
  const drafted = w.draft !== null && w.draft.choices.length === 3;
  const pick = idleInput();
  pick.modePick = 0;
  const chosen = drafted ? w.draft.choices[0] : null;
  stepN(w, 3, pick);
  check('wave clear opens a 3-card draft', drafted && w.upgradePicks === 1 && w.upgrades[chosen] === 1, 'chosen=' + chosen + ' picks=' + w.upgradePicks);
  applyUpgrade(w, 'damage');
  const fire = idleInput(640, 100);
  fire.firing = true;
  stepN(w, 2, fire);
  check('damage upgrade raises bullet damage', w.playerBullets.length > 0 && w.playerBullets[0].dmg === 1.25, 'dmg=' + (w.playerBullets[0] && w.playerBullets[0].dmg));
}
{
  const w = stagedWorld();
  startEvent(w, 'gravity');
  w.player.x = 1150;
  w.player.y = 360;
  stepN(w, 60);
  check('gravity well pulls to centre', w.player.x < 1150 - 20, 'x=' + Math.round(w.player.x));
}
{
  const w = stagedWorld();
  startEvent(w, 'frenzy');
  const before = w.score;
  const foe = spawnEnemyAt(w, 'dart', w.player.polarity, w.player.x + 60, w.player.y);
  foe.spawnTimer = 0;
  const input = idleInput(foe.x, foe.y);
  input.firing = true;
  stepN(w, 30, input);
  check('frenzy pays ×1.5 score', w.score - before >= 150, 'gained=' + (w.score - before));
}
{
  const w = stagedWorld();
  const champ = spawnEnemyAt(w, 'dart', w.player.polarity, w.player.x + 70, w.player.y, 2);
  champ.spawnTimer = 0;
  const input = idleInput(champ.x, champ.y);
  input.firing = true;
  stepN(w, 60, input);
  check('champion drops two power-ups', w.championsDown === 1 && w.pickups.filter((p) => p.kind.startsWith('power:')).length + w.powerupsTaken >= 2, 'championsDown=' + w.championsDown + ' taken=' + w.powerupsTaken + ' pickups=' + w.pickups.map((p) => p.kind).join(','));
}
{
  const w = createWorld(3);
  startRun(w, 'iron');
  const oneLife = w.lives === 1;
  w.shards = 3;
  w.pickups.push({ id: 777, kind: 'shard', x: w.player.x, y: w.player.y, vx: 0, vy: 0, age: 0 });
  const before = w.score;
  stepN(w, 5);
  check('ironman shards pay score, not lives', oneLife && w.lives === 1 && w.score > before, 'lives=' + w.lives + ' scoreGain=' + (w.score - before));
}

{
  const w = createWorld(11);
  const pick = idleInput();
  pick.modeNextPressed = true;
  stepWorld(w, pick, STEP);
  const start = idleInput();
  start.startPressed = true;
  stepWorld(w, start, STEP);
  check('title mode select launches boss rush', w.mode === 'bossrush' && w.boss !== null, 'mode=' + w.mode + ' boss=' + (w.boss && w.boss.kind));
  const w2 = createWorld(11);
  const pick3 = idleInput();
  pick3.modePick = 2;
  stepWorld(w2, pick3, STEP);
  stepWorld(w2, start, STEP);
  check('digit-3 launches blitz', w2.mode === 'blitz' && w2.blitzTimer > 59, 'mode=' + w2.mode + ' timer=' + w2.blitzTimer.toFixed(1));
  const w3 = createWorld(11);
  const pick4 = idleInput();
  pick4.modePick = 3;
  stepWorld(w3, pick4, STEP);
  stepWorld(w3, start, STEP);
  check('digit-4 launches ironman', w3.mode === 'iron' && w3.lives === 1, 'mode=' + w3.mode + ' lives=' + w3.lives);
}

console.log('bot test done');
