// POLARITY DRIFT effects: particles, rings, shake, hit-stop and disciplined floating text (grazes merge into one counter, callouts take separate lanes).
import { POLARITY_STYLE, POWERUP_TUNING } from './config.js'; import { createRng } from './random.js'; const MAX_FLOATS = 14;
export function createEffects(seed) {
  return {
    rng: createRng(seed ^ 0x51ab), particles: [], floats: [], rings: [], shakeTime: 0, shakeMagnitude: 0,
    hitStopTimer: 0, bombFlash: 0, grazeFloat: null, perfectSwapFloat: null, featCount: 0, resistedCooldown: 0,
  };
}
function burst(fx, x, y, color, count, speed, size, life) {
  for (let i = 0; i < count; i++) {
    const angle = fx.rng.range(0, Math.PI * 2); const velocity = speed * fx.rng.range(0.25, 1);
    fx.particles.push({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, life: life * fx.rng.range(0.5, 1), maxLife: life, size: size * fx.rng.range(0.5, 1.4), color, drag: 2.6 });
  }
}
function addFloat(fx, x, y, text, color, size) {
  let placedY = y;
  for (let attempt = 0; attempt < 5; attempt++) {
    const blocker = fx.floats.find((other) => Math.abs(other.x - x) < 170 && Math.abs(other.y - placedY) < 32);
    if (!blocker) break; placedY += placedY <= blocker.y ? -34 : 34;
  }
  const float = { x: x + fx.rng.range(-14, 14), y: placedY, text, color, size: size || 20, life: 1.05, maxLife: 1.05 }; fx.floats.push(float); if (fx.floats.length > MAX_FLOATS) fx.floats.splice(0, fx.floats.length - MAX_FLOATS);
  return float;
}
function spotIsClear(fx, self, x, y) {
  for (const other of fx.floats) {
    if (other === self) continue; if (Math.abs(other.x - x) < 110 && Math.abs(other.y - y) < 34) return false;
  }
  return true;
}
function addMergedFloat(fx, slot, event, label, color, size, dy, countKey, pointsKey) {
  const live = fx[slot] && fx.floats.includes(fx[slot]) ? fx[slot] : null;
  if (live) {
    live[countKey]++; live[pointsKey] += event.points; live.text = label + ' ×' + live[countKey] + ' +' + live[pointsKey];
    if (Math.hypot(event.x - live.x, event.y + dy - live.y) > 60 && spotIsClear(fx, live, event.x, event.y + dy)) { live.x = event.x; live.y = event.y + dy; }
    live.life = live.maxLife;
    return;
  }
  const float = addFloat(fx, event.x, event.y + dy, label + ' +' + event.points, color, size); float[countKey] = 1; float[pointsKey] = event.points; fx[slot] = float;
}
function bigBlast(fx, event, rings, label, color, size, shakeAmt, hitStop) {
  fx.bombFlash = 1;
  for (const [ringColor, r0, r1, life, width] of rings) addRing(fx, event.x, event.y, ringColor, r0, r1, life, width);
  shake(fx, shakeAmt, 0.4); fx.hitStopTimer = Math.max(fx.hitStopTimer, hitStop); addFloat(fx, event.x, event.y - 40, label, color, size);
}
function blast(fx, event, color, label, size, shakeAmt) {
  addRing(fx, event.x, event.y, color, 12, 150, 0.45, 6); burst(fx, event.x, event.y, color, 28, 290, 3.3, 0.48);
  addFloat(fx, event.x, event.y - 40, label, color, size); shake(fx, shakeAmt, 0.3); fx.hitStopTimer = Math.max(fx.hitStopTimer, 0.05);
}
function addRing(fx, x, y, color, startRadius, endRadius, life, width) {
  fx.rings.push({ x, y, color, radius: startRadius, endRadius, life, maxLife: life, width: width || 3 });
}
export function shake(fx, magnitude, seconds) { fx.shakeMagnitude = Math.max(fx.shakeMagnitude, magnitude); fx.shakeTime = Math.max(fx.shakeTime, seconds); }
export function emitEngineTrail(fx, player) {
  if (!player.alive) return; const style = POLARITY_STYLE[player.polarity]; const backX = player.x - Math.cos(player.aimAngle) * 14; const backY = player.y - Math.sin(player.aimAngle) * 14;
  fx.particles.push({
    x: backX + fx.rng.range(-3, 3), y: backY + fx.rng.range(-3, 3),
    vx: -player.vx * 0.22 + fx.rng.range(-14, 14), vy: -player.vy * 0.22 + fx.rng.range(-14, 14),
    life: 0.32, maxLife: 0.32, size: player.dashTimer > 0 ? 5.5 : 3.4, color: style.main, drag: 1.4,
  });
}
const BIG_KINDS = new Set(['bulwark', 'crown', 'maw', 'prism', 'eclipse', 'serpent', 'bastion', 'conductor', 'turret', 'splitter', 'carrier', 'helixCore']);
const BOSS_KINDS = new Set(['crown', 'maw', 'prism', 'eclipse', 'serpent', 'bastion', 'conductor']);
const FLOAT_EVENTS = { // type: [dy, text, color, size] — color 'style' means the polarity bright
  split: [-30, 'SPLIT!', 'style', 17], bossChargeTelegraph: [-80, 'CHARGE INCOMING', '#ff3b57', 20],
  bossFanTelegraph: [-84, 'MAW OPENS!', '#ff8fa3', 19], lancerTelegraph: [-30, 'LANCER!', 'style', 15],
  sniperAim: [-28, 'SNIPER AIMING', 'style', 14], eventEnd: [-52, 'EVENT SURVIVED', '#52ffa8', 18],
  bossWallTelegraph: [-90, 'WALL — FIND THE GAP', '#ffd76a', 19], ultReady: [-62, 'NOVA READY — Q!', '#ffe9a8', 20],
  mineFuse: [-30, 'MINE!', '#ff3b57', 15],
};
const RING_EVENTS = { // type: [color, r0, r1, life, width] — color 'main' means the polarity main
  dash: ['main', 8, 40, 0.22, 3], bossRing: ['#ff3b57', 40, 90, 0.3, 3], bossWall: ['main', 30, 110, 0.35, 4],
  novaSwap: ['main', 12, 140, 0.32, 5], carrierSpawn: ['main', 20, 52, 0.3, 3],
};
const RING_FLOAT_EVENTS = { // type: [ringColor, r0, r1, life, width, dy, text(event, style), color, size]
  shieldFlare: ['main', 38, 50, 0.2, 5, -48, () => 'SHIELD — SWAP!', 'style', 16],
  chainMilestone: ['#ffd76a', 14, 84, 0.4, 4, -58, (e) => (e.multiplier >= 9 ? 'CHAIN ×9 MAX!' : 'CHAIN ×' + e.multiplier), '#ffd76a', 24],
  lifeUp: ['#52ffa8', 8, 70, 0.4, 4, -18, () => 'EXTRA LIFE', '#52ffa8', 24],
  bossShift: ['main', 30, 96, 0.4, 5, -84, (e, st) => 'MAW SHIFTS ' + st.name + '!', 'style', 19],
  stormFlip: ['#ffffff', 20, 260, 0.4, 4, -56, () => 'STORM FLIP!', '#ffffff', 20],
  upgrade: ['#a5ecff', 10, 90, 0.4, 4, -44, (e) => 'UPGRADE — ' + e.name + ' LV' + e.level, '#a5ecff', 19],
  respawn: ['main', 60, 14, 0.4, 4, 0, null, null, 0],
};
export function applyEvent(fx, event) {
  const style = event.polarity !== undefined ? POLARITY_STYLE[event.polarity] : null; const floatSpec = FLOAT_EVENTS[event.type];
  if (floatSpec) { addFloat(fx, event.x, event.y + floatSpec[0], floatSpec[1], floatSpec[2] === 'style' ? style.bright : floatSpec[2], floatSpec[3]); return; }
  const ringSpec = RING_EVENTS[event.type];
  if (ringSpec) { addRing(fx, event.x, event.y, ringSpec[0] === 'main' ? style.main : ringSpec[0], ringSpec[1], ringSpec[2], ringSpec[3], ringSpec[4]); return; }
  const comboSpec = RING_FLOAT_EVENTS[event.type];
  if (comboSpec) {
    addRing(fx, event.x, event.y, comboSpec[0] === 'main' ? style.main : comboSpec[0], comboSpec[1], comboSpec[2], comboSpec[3], comboSpec[4]);
    if (comboSpec[6]) addFloat(fx, event.x, event.y + comboSpec[5], comboSpec[6](event, style), comboSpec[7] === 'style' ? style.bright : comboSpec[7], comboSpec[8]);
    if (event.type === 'respawn') burst(fx, event.x, event.y, style.bright, 14, 160, 2.6, 0.35);
    return;
  }
  switch (event.type) {
    case 'shoot':
      burst(fx, event.x + Math.cos(event.angle) * 20, event.y + Math.sin(event.angle) * 20, style.bright, 2, 90, 2.2, 0.14); break;
    case 'swap':
      addRing(fx, event.x, event.y, style.main, 10, 62, 0.32, 4); burst(fx, event.x, event.y, style.bright, 12, 160, 2.6, 0.3);
      addFloat(fx, event.x, event.y - 34, 'SWAP!', style.bright, 17); break;
    case 'perfectSwap':
      addMergedFloat(fx, 'perfectSwapFloat', event, 'PERFECT SWAP', '#ffd76a', 18, -44, 'swapCount', 'swapPoints');
      addRing(fx, event.x, event.y, '#ffd76a', 8, 52, 0.3, 3); break;
    case 'enemyHit':
      burst(fx, event.x, event.y, style ? style.bright : '#ffffff', event.resisted ? 3 : 6, 170, 2.6, 0.26);
      if (event.resisted && fx.resistedCooldown <= 0) { addFloat(fx, event.x, event.y - 18, 'RESISTED', '#cfd6ff', 15); fx.resistedCooldown = 0.4; }
      break;
    case 'enemyDie': {
      const big = BIG_KINDS.has(event.kind) || event.elite; burst(fx, event.x, event.y, style.main, big ? 38 : 18, big ? 310 : 230, big ? 4.4 : 3.4, 0.55);
      burst(fx, event.x, event.y, '#ffffff', big ? 14 : 6, 180, 2.2, 0.3); if (event.elite) burst(fx, event.x, event.y, '#ffd76a', 16, 260, 3.4, 0.5); addRing(fx, event.x, event.y, style.main, 6, big ? 92 : 52, 0.34, 4); let label = '+' + event.points;
      if (event.multiplier > 1) label += ' ×' + event.multiplier;
      label += event.source === 'dash' ? ' DASH KILL' : event.matching ? ' BREAK' : ''; if (event.elite) label += ' ELITE';
      addFloat(fx, event.x, event.y - 16, label, event.matching ? style.bright : '#e8ecff', event.matching || event.elite ? 23 : 19);
      if (big) { const bossKind = BOSS_KINDS.has(event.kind); shake(fx, bossKind ? 12 : 6, 0.3); fx.hitStopTimer = Math.max(fx.hitStopTimer, bossKind ? 0.09 : 0.045); }
      break;
    }
    case 'graze':
      burst(fx, event.x, event.y, '#ffffff', 4, 120, 2.0, 0.22); addMergedFloat(fx, 'grazeFloat', event, 'GRAZE', '#ffffff', 17, -14, 'grazeCount', 'grazePoints'); break;
    case 'dashKill': shake(fx, 4, 0.18); break;
    case 'playerHit':
      burst(fx, event.x, event.y, '#ff3b57', 42, 340, 4.4, 0.7); burst(fx, event.x, event.y, style ? style.main : '#ffffff', 22, 240, 3.4, 0.55);
      addRing(fx, event.x, event.y, '#ff3b57', 10, 130, 0.45, 6); shake(fx, 14, 0.5); fx.hitStopTimer = Math.max(fx.hitStopTimer, 0.07); break;
    case 'aegisSave': blast(fx, event, '#ffffff', 'AEGIS SAVE!', 22, 8); break;
    case 'bomb': bigBlast(fx, event, [['#ffffff', 20, 720, 0.55, 8], ['#c792ff', 10, 520, 0.7, 5]], 'POLARITY BOMB', '#e6d4ff', 24, 10, 0.06); break;
    case 'pickup':
      burst(fx, event.x, event.y, '#ffffff', 8, 130, 2.4, 0.3); if (event.kind === 'core') addFloat(fx, event.x, event.y - 14, 'CORE +' + event.points, '#ffd76a', 17);
      if (event.kind === 'shard') addFloat(fx, event.x, event.y - 14, event.points ? 'SHARD +' + event.points : 'LIFE SHARD', '#52ffa8', 16);
      if (event.kind === 'bomb') addFloat(fx, event.x, event.y - 14, event.points ? 'BOMB +' + event.points : '+1 BOMB', '#c792ff', 16); break;
    case 'powerup': {
      const tuning = POWERUP_TUNING[event.kind]; burst(fx, event.x, event.y, tuning.color, 18, 200, 3.0, 0.4); addRing(fx, event.x, event.y, tuning.color, 8, 64, 0.35, 4);
      addFloat(fx, event.x, event.y - 20, event.points ? tuning.label + ' +' + event.points : tuning.label + '!', tuning.color, 21); break;
    }
    case 'feat': {
      fx.featCount++; const featX = 640 + (fx.featCount % 2 === 0 ? -150 : 150); addFloat(fx, featX, 234, 'FEAT — ' + event.name, '#ffd76a', 22); addRing(fx, event.x, event.y, '#ffd76a', 10, 90, 0.45, 4); break;
    }
    case 'waveClear': addFloat(fx, 640, 300, '+' + event.bonus, '#ffd76a', 30); break;
    case 'bossEnrage':
      addRing(fx, event.x, event.y, '#ff3b57', 20, 110, 0.45, 5); addFloat(fx, event.x, event.y - 52, 'CORE ENRAGED!', '#ff5b74', 21); shake(fx, 7, 0.3); break;
    case 'sniperFire': burst(fx, event.x, event.y, style.bright, 8, 220, 2.4, 0.2); break;
    case 'mirrorBlink':
      addRing(fx, event.fromX, event.fromY, style.main, 8, 44, 0.3, 3); addRing(fx, event.x, event.y, style.bright, 44, 10, 0.3, 3);
      burst(fx, event.x, event.y, style.bright, 12, 170, 2.6, 0.3); addFloat(fx, event.x, event.y - 28, 'BLINK!', style.bright, 15); break;
    case 'arcZap': {
      const steps = 7;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps; burst(fx, event.x + (event.x2 - event.x) * t, event.y + (event.y2 - event.y) * t, '#c792ff', 2, 60, 2.2, 0.18);
      }
      addFloat(fx, event.x2, event.y2 - 20, 'ARC', '#c792ff', 14); break;
    }
    case 'phoenixSave': blast(fx, event, '#ff8a5c', 'PHOENIX SAVE!', 22, 8); break;
    case 'eventStart':
      addRing(fx, event.x, event.y, '#ffd76a', 40, 520, 0.7, 6); shake(fx, 6, 0.3); break;
    case 'bossDie': shake(fx, 16, 0.6); fx.hitStopTimer = Math.max(fx.hitStopTimer, 0.12); break;
    case 'ultimate':
      bigBlast(fx, event, [['#ffa51f', 20, 760, 0.6, 9], ['#22c8ff', 10, 560, 0.75, 6], ['#ffffff', 30, 380, 0.5, 5]], 'POLARITY NOVA!', '#ffe9a8', 30, 13, 0.09);
      burst(fx, event.x, event.y, '#ffd76a', 40, 380, 3.6, 0.6); break;
    case 'mineBurst':
      addRing(fx, event.x, event.y, style.main, 8, 86, 0.3, 4); burst(fx, event.x, event.y, style.bright, 12, 220, 2.8, 0.3); break;
    case 'bladeHit': burst(fx, event.x, event.y, '#a5ecff', 5, 170, 2.4, 0.2); break;
    default:
      break;
  }
}
export function updateEffects(fx, dt) {
  fx.resistedCooldown = Math.max(0, fx.resistedCooldown - dt);
  for (const particle of fx.particles) {
    particle.life -= dt; particle.x += particle.vx * dt; particle.y += particle.vy * dt; const damp = Math.max(0, 1 - particle.drag * dt); particle.vx *= damp; particle.vy *= damp;
  }
  fx.particles = fx.particles.filter((particle) => particle.life > 0); if (fx.particles.length > 1100) fx.particles.splice(0, fx.particles.length - 1100);
  for (const float of fx.floats) { float.life -= dt; float.y -= 42 * dt; }
  fx.floats = fx.floats.filter((float) => float.life > 0);
  for (const slot of ['grazeFloat', 'perfectSwapFloat']) if (fx[slot] && !fx.floats.includes(fx[slot])) fx[slot] = null;
  for (const ring of fx.rings) {
    ring.life -= dt; const progress = 1 - ring.life / ring.maxLife; ring.radius += (ring.endRadius - ring.radius) * Math.min(1, progress * 0.35 + 0.12);
  }
  fx.rings = fx.rings.filter((ring) => ring.life > 0);
  if (fx.shakeTime > 0) { fx.shakeTime -= dt; if (fx.shakeTime <= 0) fx.shakeMagnitude = 0; }
  if (fx.bombFlash > 0) fx.bombFlash = Math.max(0, fx.bombFlash - dt * 2.4);
}
export function shakeOffset(fx) {
  if (fx.shakeTime <= 0 || fx.shakeMagnitude <= 0) return { x: 0, y: 0 }; const scale = fx.shakeMagnitude * Math.min(1, fx.shakeTime * 3);
  return { x: fx.rng.range(-scale, scale), y: fx.rng.range(-scale, scale) };
}
