// POLARITY DRIFT effects layer: particles, floating score text, expanding rings,
// screen shake and hit-stop. The simulation stays clean; this module turns its
// events into the juice that makes kills, grazes and swaps feel instant.
// Floating text is disciplined: grazes merge into one running counter, kill
// labels combine into a single line, and simultaneous callouts take separate
// lanes so a busy frame never prints as an illegible stack.

import { POLARITY_STYLE, POWERUP_TUNING } from './config.js';
import { createRng } from './random.js';

const MAX_FLOATS = 14;

export function createEffects(seed) {
  return {
    rng: createRng(seed ^ 0x51ab),
    particles: [],
    floats: [],
    rings: [],
    shakeTime: 0,
    shakeMagnitude: 0,
    hitStopTimer: 0,
    bombFlash: 0,
    grazeFloat: null,
    perfectSwapFloat: null,
    featCount: 0,
    resistedCooldown: 0,
  };
}

function burst(fx, x, y, color, count, speed, size, life) {
  for (let i = 0; i < count; i++) {
    const angle = fx.rng.range(0, Math.PI * 2);
    const velocity = speed * fx.rng.range(0.25, 1);
    fx.particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: life * fx.rng.range(0.5, 1),
      maxLife: life,
      size: size * fx.rng.range(0.5, 1.4),
      color,
      drag: 2.6,
    });
  }
}

// Floats take lanes: a new callout steps away from the nearest live label
// until its spot is clear, so two labels never print on the same pixels.
function addFloat(fx, x, y, text, color, size) {
  let placedY = y;
  for (let attempt = 0; attempt < 5; attempt++) {
    let blocker = null;
    for (const other of fx.floats) {
      if (Math.abs(other.x - x) < 170 && Math.abs(other.y - placedY) < 32) {
        blocker = other;
        break;
      }
    }
    if (!blocker) break;
    placedY += placedY <= blocker.y ? -34 : 34;
  }
  const float = {
    x: x + fx.rng.range(-14, 14),
    y: placedY,
    text,
    color,
    size: size || 20,
    life: 1.05,
    maxLife: 1.05,
  };
  fx.floats.push(float);
  if (fx.floats.length > MAX_FLOATS) fx.floats.splice(0, fx.floats.length - MAX_FLOATS);
  return float;
}

// A merged counter follows its action only when the new spot is clear of
// other labels; otherwise it holds its lane.
function spotIsClear(fx, self, x, y) {
  for (const other of fx.floats) {
    if (other === self) continue;
    if (Math.abs(other.x - x) < 110 && Math.abs(other.y - y) < 34) return false;
  }
  return true;
}

// Perfect swaps merge the same way grazes do: a swap-happy streak reads as one
// growing counter instead of a column of identical labels.
function addPerfectSwapFloat(fx, event) {
  const live = fx.perfectSwapFloat && fx.floats.includes(fx.perfectSwapFloat) ? fx.perfectSwapFloat : null;
  if (live) {
    live.swapCount++;
    live.swapPoints += event.points;
    live.text = 'PERFECT SWAP ×' + live.swapCount + ' +' + live.swapPoints;
    if (Math.hypot(event.x - live.x, event.y - 46 - live.y) > 60 && spotIsClear(fx, live, event.x, event.y - 46)) {
      live.x = event.x;
      live.y = event.y - 46;
    }
    live.life = live.maxLife;
    return;
  }
  const float = addFloat(fx, event.x, event.y - 44, 'PERFECT SWAP +' + event.points, '#ffd76a', 18);
  float.swapCount = 1;
  float.swapPoints = event.points;
  fx.perfectSwapFloat = float;
}

// Grazes merge: a burst of near-misses reads as one growing counter instead of
// five identical labels stacked on the hull.
function addGrazeFloat(fx, event) {
  const live = fx.grazeFloat && fx.floats.includes(fx.grazeFloat) ? fx.grazeFloat : null;
  if (live) {
    live.grazeCount++;
    live.grazePoints += event.points;
    live.text = 'GRAZE ×' + live.grazeCount + ' +' + live.grazePoints;
    // Follow the hull, but never jump onto a neighbour label's pixels.
    if (Math.hypot(event.x - live.x, event.y - 26 - live.y) > 60 && spotIsClear(fx, live, event.x, event.y - 26)) {
      live.x = event.x;
      live.y = event.y - 26;
    }
    live.life = live.maxLife;
    return;
  }
  const float = addFloat(fx, event.x, event.y - 14, 'GRAZE +' + event.points, '#ffffff', 17);
  float.grazeCount = 1;
  float.grazePoints = event.points;
  fx.grazeFloat = float;
}

function addRing(fx, x, y, color, startRadius, endRadius, life, width) {
  fx.rings.push({ x, y, color, radius: startRadius, endRadius, life, maxLife: life, width: width || 3 });
}

export function shake(fx, magnitude, seconds) {
  fx.shakeMagnitude = Math.max(fx.shakeMagnitude, magnitude);
  fx.shakeTime = Math.max(fx.shakeTime, seconds);
}

export function emitEngineTrail(fx, player) {
  if (!player.alive) return;
  const style = POLARITY_STYLE[player.polarity];
  const backX = player.x - Math.cos(player.aimAngle) * 14;
  const backY = player.y - Math.sin(player.aimAngle) * 14;
  fx.particles.push({
    x: backX + fx.rng.range(-3, 3),
    y: backY + fx.rng.range(-3, 3),
    vx: -player.vx * 0.22 + fx.rng.range(-14, 14),
    vy: -player.vy * 0.22 + fx.rng.range(-14, 14),
    life: 0.32,
    maxLife: 0.32,
    size: player.dashTimer > 0 ? 5.5 : 3.4,
    color: style.main,
    drag: 1.4,
  });
}

export function applyEvent(fx, event) {
  const style = event.polarity !== undefined ? POLARITY_STYLE[event.polarity] : null;
  switch (event.type) {
    case 'shoot':
      burst(fx, event.x + Math.cos(event.angle) * 20, event.y + Math.sin(event.angle) * 20, style.bright, 2, 90, 2.2, 0.14);
      break;
    case 'swap':
      addRing(fx, event.x, event.y, style.main, 10, 62, 0.32, 4);
      burst(fx, event.x, event.y, style.bright, 12, 160, 2.6, 0.3);
      addFloat(fx, event.x, event.y - 34, 'SWAP!', style.bright, 17);
      break;
    case 'perfectSwap':
      addPerfectSwapFloat(fx, event);
      addRing(fx, event.x, event.y, '#ffd76a', 8, 52, 0.3, 3);
      break;
    case 'chainMilestone':
      addFloat(fx, event.x, event.y - 58, event.multiplier >= 9 ? 'CHAIN ×9 MAX!' : 'CHAIN ×' + event.multiplier, '#ffd76a', 24);
      addRing(fx, event.x, event.y, '#ffd76a', 14, 84, 0.4, 4);
      break;
    case 'dash':
      addRing(fx, event.x, event.y, style.main, 8, 40, 0.22, 3);
      break;
    case 'enemyHit':
      burst(fx, event.x, event.y, style ? style.bright : '#ffffff', event.resisted ? 3 : 6, 170, 2.6, 0.26);
      // The flare ring fires every resisted hit; the word only every so often.
      if (event.resisted && fx.resistedCooldown <= 0) {
        addFloat(fx, event.x, event.y - 18, 'RESISTED', '#cfd6ff', 15);
        fx.resistedCooldown = 0.4;
      }
      break;
    case 'shieldFlare':
      addRing(fx, event.x, event.y, style.main, 38, 50, 0.2, 5);
      addFloat(fx, event.x, event.y - 48, 'SHIELD — SWAP!', style.bright, 16);
      break;
    case 'enemyDie': {
      const big = event.kind === 'bulwark' || event.kind === 'crown' || event.kind === 'maw' || event.kind === 'splitter' || event.kind === 'helixCore' || event.elite;
      burst(fx, event.x, event.y, style.main, big ? 38 : 18, big ? 310 : 230, big ? 4.4 : 3.4, 0.55);
      burst(fx, event.x, event.y, '#ffffff', big ? 14 : 6, 180, 2.2, 0.3);
      if (event.elite) burst(fx, event.x, event.y, '#ffd76a', 16, 260, 3.4, 0.5);
      addRing(fx, event.x, event.y, style.main, 6, big ? 92 : 52, 0.34, 4);
      // One combined label per kill: points, multiplier, and the reason.
      let label = '+' + event.points;
      if (event.multiplier > 1) label += ' ×' + event.multiplier;
      if (event.source === 'dash') label += ' DASH KILL';
      else if (event.matching) label += ' BREAK';
      if (event.elite) label += ' ELITE';
      addFloat(fx, event.x, event.y - 16, label, event.matching ? style.bright : '#e8ecff', event.matching || event.elite ? 23 : 19);
      if (big) {
        shake(fx, event.kind === 'crown' || event.kind === 'maw' ? 12 : 6, 0.3);
        fx.hitStopTimer = Math.max(fx.hitStopTimer, event.kind === 'crown' || event.kind === 'maw' ? 0.09 : 0.045);
      }
      break;
    }
    case 'split':
      addFloat(fx, event.x, event.y - 30, 'SPLIT!', style.bright, 17);
      break;
    case 'graze':
      burst(fx, event.x, event.y, '#ffffff', 4, 120, 2.0, 0.22);
      addGrazeFloat(fx, event);
      break;
    case 'dashKill':
      shake(fx, 4, 0.18);
      break;
    case 'playerHit':
      burst(fx, event.x, event.y, '#ff3b57', 42, 340, 4.4, 0.7);
      burst(fx, event.x, event.y, style ? style.main : '#ffffff', 22, 240, 3.4, 0.55);
      addRing(fx, event.x, event.y, '#ff3b57', 10, 130, 0.45, 6);
      shake(fx, 14, 0.5);
      fx.hitStopTimer = Math.max(fx.hitStopTimer, 0.07);
      break;
    case 'aegisSave':
      addRing(fx, event.x, event.y, '#ffffff', 12, 150, 0.45, 6);
      burst(fx, event.x, event.y, '#ffffff', 26, 280, 3.2, 0.45);
      addFloat(fx, event.x, event.y - 40, 'AEGIS SAVE!', '#ffffff', 22);
      shake(fx, 8, 0.3);
      fx.hitStopTimer = Math.max(fx.hitStopTimer, 0.05);
      break;
    case 'respawn':
      addRing(fx, event.x, event.y, style.main, 60, 14, 0.4, 4);
      burst(fx, event.x, event.y, style.bright, 14, 160, 2.6, 0.35);
      break;
    case 'bomb':
      fx.bombFlash = 1;
      addRing(fx, event.x, event.y, '#ffffff', 20, 720, 0.55, 8);
      addRing(fx, event.x, event.y, '#c792ff', 10, 520, 0.7, 5);
      shake(fx, 10, 0.4);
      fx.hitStopTimer = Math.max(fx.hitStopTimer, 0.06);
      addFloat(fx, event.x, event.y - 40, 'POLARITY BOMB', '#e6d4ff', 24);
      break;
    case 'pickup':
      burst(fx, event.x, event.y, '#ffffff', 8, 130, 2.4, 0.3);
      if (event.kind === 'core') addFloat(fx, event.x, event.y - 14, 'CORE +' + event.points, '#ffd76a', 17);
      if (event.kind === 'shard') addFloat(fx, event.x, event.y - 14, event.points ? 'SHARD +' + event.points : 'LIFE SHARD', '#52ffa8', 16);
      if (event.kind === 'bomb') addFloat(fx, event.x, event.y - 14, event.points ? 'BOMB +' + event.points : '+1 BOMB', '#c792ff', 16);
      break;
    case 'powerup': {
      const tuning = POWERUP_TUNING[event.kind];
      burst(fx, event.x, event.y, tuning.color, 18, 200, 3.0, 0.4);
      addRing(fx, event.x, event.y, tuning.color, 8, 64, 0.35, 4);
      addFloat(fx, event.x, event.y - 20, event.points ? tuning.label + ' +' + event.points : tuning.label + '!', tuning.color, 21);
      break;
    }
    case 'feat': {
      fx.featCount++;
      const featX = 640 + (fx.featCount % 2 === 0 ? -150 : 150);
      addFloat(fx, featX, 196, 'FEAT — ' + event.name, '#ffd76a', 22);
      addRing(fx, event.x, event.y, '#ffd76a', 10, 90, 0.45, 4);
      break;
    }
    case 'lifeUp':
      addFloat(fx, event.x, event.y - 18, 'EXTRA LIFE', '#52ffa8', 24);
      addRing(fx, event.x, event.y, '#52ffa8', 8, 70, 0.4, 4);
      break;
    case 'waveClear':
      addFloat(fx, 640, 300, '+' + event.bonus, '#ffd76a', 30);
      break;
    case 'bossRing':
      addRing(fx, event.x, event.y, '#ff3b57', 40, 90, 0.3, 3);
      break;
    case 'bossChargeTelegraph':
      addFloat(fx, event.x, event.y - 80, 'CHARGE INCOMING', '#ff3b57', 20);
      break;
    case 'bossFanTelegraph':
      addFloat(fx, event.x, event.y - 84, 'MAW OPENS!', '#ff8fa3', 19);
      break;
    case 'bossShift':
      addRing(fx, event.x, event.y, style.main, 30, 96, 0.4, 5);
      addFloat(fx, event.x, event.y - 84, 'MAW SHIFTS ' + style.name + '!', style.bright, 19);
      break;
    case 'bossEnrage':
      addRing(fx, event.x, event.y, '#ff3b57', 20, 110, 0.45, 5);
      addFloat(fx, event.x, event.y - 52, 'CORE ENRAGED!', '#ff5b74', 21);
      shake(fx, 7, 0.3);
      break;
    case 'lancerTelegraph':
      addFloat(fx, event.x, event.y - 30, 'LANCER!', style.bright, 15);
      break;
    case 'bossDie':
      shake(fx, 16, 0.6);
      fx.hitStopTimer = Math.max(fx.hitStopTimer, 0.12);
      break;
    default:
      break;
  }
}

export function updateEffects(fx, dt) {
  fx.resistedCooldown = Math.max(0, fx.resistedCooldown - dt);
  for (const particle of fx.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    const damp = Math.max(0, 1 - particle.drag * dt);
    particle.vx *= damp;
    particle.vy *= damp;
  }
  fx.particles = fx.particles.filter((particle) => particle.life > 0);
  if (fx.particles.length > 1100) fx.particles.splice(0, fx.particles.length - 1100);

  for (const float of fx.floats) {
    float.life -= dt;
    float.y -= 42 * dt;
  }
  fx.floats = fx.floats.filter((float) => float.life > 0);
  if (fx.grazeFloat && !fx.floats.includes(fx.grazeFloat)) fx.grazeFloat = null;
  if (fx.perfectSwapFloat && !fx.floats.includes(fx.perfectSwapFloat)) fx.perfectSwapFloat = null;

  for (const ring of fx.rings) {
    ring.life -= dt;
    const progress = 1 - ring.life / ring.maxLife;
    ring.radius = ring.radius + (ring.endRadius - ring.radius) * Math.min(1, progress * 0.35 + 0.12);
  }
  fx.rings = fx.rings.filter((ring) => ring.life > 0);

  if (fx.shakeTime > 0) {
    fx.shakeTime -= dt;
    if (fx.shakeTime <= 0) fx.shakeMagnitude = 0;
  }
  if (fx.bombFlash > 0) fx.bombFlash = Math.max(0, fx.bombFlash - dt * 2.4);
}

export function shakeOffset(fx) {
  if (fx.shakeTime <= 0 || fx.shakeMagnitude <= 0) return { x: 0, y: 0 };
  const scale = fx.shakeMagnitude * Math.min(1, fx.shakeTime * 3);
  return {
    x: fx.rng.range(-scale, scale),
    y: fx.rng.range(-scale, scale),
  };
}
