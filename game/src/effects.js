// POLARITY DRIFT effects layer: particles, floating score text, expanding rings,
// screen shake and hit-stop. The simulation stays clean; this module turns its
// events into the juice that makes kills, grazes and swaps feel instant.

import { POLARITY_STYLE } from './config.js';
import { createRng } from './random.js';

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

function addFloat(fx, x, y, text, color, size) {
  // Stagger simultaneous callouts so a kill burst never prints as one illegible stack.
  const stagger = (fx.floats.length % 4) * 23;
  fx.floats.push({
    x: x + fx.rng.range(-30, 30),
    y: y - stagger,
    text,
    color,
    size: size || 20,
    life: 1.05,
    maxLife: 1.05,
  });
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
      addRing(fx, event.x, event.y, style.main, 10, 58, 0.3, 4);
      burst(fx, event.x, event.y, style.bright, 10, 150, 2.6, 0.3);
      break;
    case 'dash':
      addRing(fx, event.x, event.y, style.main, 8, 40, 0.22, 3);
      break;
    case 'enemyHit':
      burst(fx, event.x, event.y, style ? style.bright : '#ffffff', event.resisted ? 3 : 6, 170, 2.6, 0.26);
      if (event.resisted) addFloat(fx, event.x, event.y - 18, 'RESISTED', '#cfd6ff', 15);
      break;
    case 'shieldFlare':
      addRing(fx, event.x, event.y, style.main, 34, 44, 0.2, 5);
      addFloat(fx, event.x, event.y - 44, 'SHIELD — SWAP!', style.bright, 16);
      break;
    case 'enemyDie': {
      const big = event.kind === 'bulwark' || event.kind === 'crown' || event.kind === 'splitter';
      burst(fx, event.x, event.y, style.main, big ? 34 : 16, big ? 300 : 220, big ? 4.2 : 3.2, 0.55);
      burst(fx, event.x, event.y, '#ffffff', big ? 12 : 5, 180, 2.2, 0.3);
      addRing(fx, event.x, event.y, style.main, 6, big ? 84 : 48, 0.34, 4);
      const label = '+' + event.points + (event.multiplier > 1 ? ' ×' + event.multiplier : '');
      addFloat(fx, event.x, event.y - 16, label, event.matching ? style.bright : '#e8ecff', event.matching ? 24 : 19);
      if (event.matching) addFloat(fx, event.x, event.y - 40, 'POLARITY BREAK', style.main, 15);
      if (event.source === 'dash') addFloat(fx, event.x, event.y + 14, 'DASH KILL', '#ffffff', 16);
      if (big) {
        shake(fx, event.kind === 'crown' ? 12 : 6, 0.3);
        fx.hitStopTimer = Math.max(fx.hitStopTimer, event.kind === 'crown' ? 0.09 : 0.045);
      }
      break;
    }
    case 'split':
      addFloat(fx, event.x, event.y - 30, 'SPLIT!', style.bright, 17);
      break;
    case 'graze':
      burst(fx, event.x, event.y, '#ffffff', 4, 120, 2.0, 0.22);
      addFloat(fx, event.x, event.y - 14, 'GRAZE +' + event.points, '#ffffff', 16);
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
    case 'bossDie':
      shake(fx, 16, 0.6);
      fx.hitStopTimer = Math.max(fx.hitStopTimer, 0.12);
      break;
    default:
      break;
  }
}

export function updateEffects(fx, dt) {
  for (const particle of fx.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    const damp = Math.max(0, 1 - particle.drag * dt);
    particle.vx *= damp;
    particle.vy *= damp;
  }
  fx.particles = fx.particles.filter((particle) => particle.life > 0);
  if (fx.particles.length > 900) fx.particles.splice(0, fx.particles.length - 900);

  for (const float of fx.floats) {
    float.life -= dt;
    float.y -= 42 * dt;
  }
  fx.floats = fx.floats.filter((float) => float.life > 0);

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
