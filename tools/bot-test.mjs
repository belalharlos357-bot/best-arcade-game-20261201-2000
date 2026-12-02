// POLARITY DRIFT headless bot test. Drives the pure simulation in game/src/world.js
// with a simple pilot (aim at the nearest foe, swap to its polarity, kite and strafe,
// dash away from close bullets, sidestep the helix beam, bomb when swarmed) and
// checks the promises the design makes: score rises, waves advance, bosses fall,
// power-ups and feats get earned, a passive player dies into game over, restart
// resets, and the same seed replays bit-for-bit.

import { SCREEN_OVER, SCREEN_PLAYING, createWorld, hashState, startRun, stepWorld } from '../game/src/world.js';
import { idleInput } from '../game/src/input.js';

const STEP = 1 / 60;

function botInput(state) {
  const player = state.player;
  const input = idleInput(player.x, player.y - 200);
  if (!player.alive) return input;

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
  if (threat && threatDist < 130) {
    const away = Math.atan2(player.y - threat.y, player.x - threat.x);
    moveX += Math.cos(away) * 1.4;
    moveY += Math.sin(away) * 1.4;
    if (threatDist < 62 && player.dashCooldown <= 0) input.dashPressed = true;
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
  // Drift toward the nearest pickup when nothing is pressing.
  if ((!nearest || nearestDist > 240) && state.pickups.length > 0) {
    const pickup = state.pickups[0];
    const angle = Math.atan2(pickup.y - player.y, pickup.x - player.x);
    moveX += Math.cos(angle) * 0.7;
    moveY += Math.sin(angle) * 0.7;
  }
  const length = Math.hypot(moveX, moveY) || 1;
  input.moveX = moveX / length;
  input.moveY = moveY / length;

  if (state.enemyBullets.length > 16 && state.bombs > 0) input.bombPressed = true;
  return input;
}

function runBot(seed, seconds) {
  const state = createWorld(seed);
  startRun(state);
  const steps = Math.floor(seconds * 60);
  let deaths = 0;
  let maxWave = 1;
  let scoreAt60 = 0;
  let powerupsCollected = 0;
  let aegisSaves = 0;
  let elitesKilled = 0;
  for (let i = 0; i < steps; i++) {
    stepWorld(state, botInput(state), STEP);
    for (const event of state.events) {
      if (event.type === 'playerHit') deaths++;
      if (event.type === 'powerup') powerupsCollected++;
      if (event.type === 'aegisSave') aegisSaves++;
      if (event.type === 'enemyDie' && event.elite) elitesKilled++;
    }
    if (state.wave > maxWave) maxWave = state.wave;
    if (i === 60 * 60) scoreAt60 = state.score;
    if (state.screen === SCREEN_OVER) break;
  }
  return { state, deaths, maxWave, scoreAt60, powerupsCollected, aegisSaves, elitesKilled };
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

console.log('bot test done');
