// POLARITY DRIFT rendering: the indigo ring arena, bold polarity sprites
// (including elites, the lancer and three bosses), the HUD (score at the top,
// wave and lives in the corners, chain multiplier, dash meter, power-up chips,
// boss bar) and the title, pause and game-over screens with the feats list.
// Everything is canvas-drawn; no images, no webfonts, so the screenshots are
// the game exactly as it plays.

import {
  ARENA_HEIGHT,
  ARENA_MARGIN,
  ARENA_STYLE,
  ARENA_WIDTH,
  FEATS,
  PLAYER_TUNING,
  POLARITY_STYLE,
  POWERUP_TUNING,
} from './config.js';
import { createRng, formatScore } from './random.js';
import { SCREEN_OVER, SCREEN_PLAYING, SCREEN_TITLE, bossHealth, currentMultiplier } from './world.js';
import { shakeOffset } from './effects.js';

const STARS = (() => {
  const rng = createRng(20261201);
  const stars = [];
  for (let i = 0; i < 150; i++) {
    stars.push({ x: rng.range(0, ARENA_WIDTH), y: rng.range(0, ARENA_HEIGHT), r: rng.range(0.7, 2.1), phase: rng.range(0, 6.28) });
  }
  return stars;
})();

function heavyFont(size) {
  return '900 ' + size + 'px "Arial Black", Arial, sans-serif';
}

function boldFont(size) {
  return '700 ' + size + 'px Arial, sans-serif';
}

function drawText(ctx, text, x, y, font, color, align) {
  ctx.font = font;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

export function drawFrame(ctx, state, fx, view) {
  const offset = shakeOffset(fx);
  ctx.save();
  ctx.translate(offset.x, offset.y);
  drawArena(ctx, view.clock);
  drawPickups(ctx, state, view.clock);
  drawHelixBeam(ctx, state, view.clock);
  drawEnemyBullets(ctx, state);
  drawEnemies(ctx, state, view.clock);
  drawPlayerBullets(ctx, state);
  drawPlayer(ctx, state, view.clock);
  drawEffects(ctx, fx);
  ctx.restore();

  if (fx.bombFlash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,' + (fx.bombFlash * 0.55).toFixed(3) + ')';
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  }
  if (state.hurtFlash > 0) drawHurtVignette(ctx, state.hurtFlash);
  if (state.screen === SCREEN_PLAYING && currentMultiplier(state) >= 9) drawChainGlow(ctx, view.clock);

  if (state.screen === SCREEN_PLAYING) {
    drawHud(ctx, state, view);
    drawBanner(ctx, state);
    if (state.paused) drawPause(ctx);
    drawCrosshair(ctx, state, view);
  } else if (state.screen === SCREEN_TITLE) {
    drawTitle(ctx, state, view);
  } else if (state.screen === SCREEN_OVER) {
    drawGameOver(ctx, state, view);
  }
}

function drawChainGlow(ctx, clock) {
  const pulse = 0.1 + 0.05 * Math.sin(clock * 7);
  const gradient = ctx.createRadialGradient(640, 360, 300, 640, 360, 760);
  gradient.addColorStop(0, 'rgba(255,215,106,0)');
  gradient.addColorStop(1, 'rgba(255,215,106,' + pulse.toFixed(3) + ')');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
}

function drawArena(ctx, clock) {
  const gradient = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
  gradient.addColorStop(0, ARENA_STYLE.voidTop);
  gradient.addColorStop(1, ARENA_STYLE.voidBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(-20, -20, ARENA_WIDTH + 40, ARENA_HEIGHT + 40);

  for (const star of STARS) {
    const twinkle = 0.45 + 0.4 * Math.sin(clock * 1.7 + star.phase);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = ARENA_STYLE.star;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const cx = ARENA_WIDTH / 2;
  const cy = ARENA_HEIGHT / 2;
  for (let radius = 90; radius <= 580; radius += 70) {
    ctx.strokeStyle = radius % 210 === 90 ? ARENA_STYLE.ringBright : ARENA_STYLE.ring;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,130,255,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * 60, cy + Math.sin(angle) * 60);
    ctx.lineTo(cx + Math.cos(angle) * 580, cy + Math.sin(angle) * 580);
    ctx.stroke();
  }

  ctx.strokeStyle = ARENA_STYLE.border;
  ctx.lineWidth = 3;
  ctx.shadowColor = ARENA_STYLE.border;
  ctx.shadowBlur = 10;
  roundedRect(ctx, ARENA_MARGIN, ARENA_MARGIN, ARENA_WIDTH - ARENA_MARGIN * 2, ARENA_HEIGHT - ARENA_MARGIN * 2, 18);
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function polygon(ctx, x, y, radius, sides, rotation) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = rotation + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawHelixBeam(ctx, state, clock) {
  const boss = state.boss;
  if (!boss || boss.kind !== 'helix') return;
  const alive = boss.cores.filter((core) => !core.dead);
  if (alive.length < 2) return;
  const [a, b] = boss.cores;
  const flicker = 0.65 + 0.35 * Math.sin(clock * 24);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,59,87,' + (0.5 * flicker).toFixed(3) + ')';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

function drawEnemies(ctx, state, clock) {
  for (const enemy of state.enemies) {
    const style = POLARITY_STYLE[enemy.polarity];
    const telegraphing = enemy.spawnTimer > 0;
    const scale = enemy.radius / 15; // sprites scale with the tuned radius
    ctx.save();
    if (telegraphing) {
      const progress = 1 - enemy.spawnTimer / 0.5;
      ctx.globalAlpha = 0.3 + progress * 0.5;
      ctx.strokeStyle = style.main;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.radius + 16 - progress * 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const flash = enemy.hitFlash > 0;
    const body = flash ? '#ffffff' : style.main;
    ctx.shadowColor = style.glow;
    ctx.shadowBlur = 14;

    if (enemy.kind === 'dart') {
      const heading = Math.atan2(enemy.vy, enemy.vx) || 0;
      ctx.translate(enemy.x, enemy.y);
      ctx.rotate(heading);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(19 * scale, 0);
      ctx.lineTo(-13 * scale, 12 * scale);
      ctx.lineTo(-7 * scale, 0);
      ctx.lineTo(-13 * scale, -12 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(1, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.kind === 'weaver') {
      ctx.translate(enemy.x, enemy.y);
      ctx.rotate(enemy.rotation);
      ctx.fillStyle = body;
      polygon(ctx, 0, 0, 19 * scale, 4, 0);
      ctx.fill();
      ctx.fillStyle = style.bright;
      polygon(ctx, 0, 0, 10 * scale, 4, Math.PI / 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.kind === 'orbiter') {
      ctx.translate(enemy.x, enemy.y);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(0, 0, 17 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = style.bright;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 10 * scale, enemy.rotation, enemy.rotation + Math.PI * 1.4);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
      if (enemy.mode === 'telegraph') {
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = Math.sin(clock * 30) > 0 ? '#ff3b57' : style.bright;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 7]);
        ctx.beginPath();
        ctx.moveTo(enemy.x, enemy.y);
        ctx.lineTo(enemy.x + enemy.diveDirectionX * 190, enemy.y + enemy.diveDirectionY * 190);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (enemy.kind === 'splitter') {
      ctx.translate(enemy.x, enemy.y);
      ctx.rotate(enemy.rotation * 0.6);
      ctx.fillStyle = body;
      polygon(ctx, 0, 0, 26 * scale, 6, 0);
      ctx.fill();
      ctx.fillStyle = style.deep;
      polygon(ctx, 0, 0, 15 * scale, 3, Math.PI / 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.kind === 'lancer') {
      drawLancer(ctx, enemy, style, body, clock, scale);
    } else if (enemy.kind === 'bulwark') {
      ctx.translate(enemy.x, enemy.y);
      ctx.rotate(enemy.rotation * 0.35);
      ctx.fillStyle = body;
      polygon(ctx, 0, 0, 34 * scale, 4, Math.PI / 4);
      ctx.fill();
      ctx.fillStyle = style.deep;
      polygon(ctx, 0, 0, 21 * scale, 4, Math.PI / 4);
      ctx.fill();
      ctx.fillStyle = style.bright;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      // The shield ring is the bulwark's whole lesson: only matching fire gets through.
      const flare = enemy.shieldFlare > 0 ? 1.35 : 1;
      ctx.strokeStyle = style.bright;
      ctx.lineWidth = 4 * flare;
      ctx.shadowColor = style.glow;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, 47, enemy.rotation, enemy.rotation + Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, 54, -enemy.rotation, -enemy.rotation + Math.PI * 1.2);
      ctx.stroke();
      drawMiniHealthBar(ctx, enemy);
    } else if (enemy.kind === 'crown') {
      drawCrown(ctx, enemy, style, body, clock);
    } else if (enemy.kind === 'helixCore') {
      drawHelixCore(ctx, enemy, style, body, clock);
    } else if (enemy.kind === 'maw') {
      drawMaw(ctx, enemy, style, body, clock);
    }
    ctx.restore();

    // Polarity ring: one glance tells the player which colour to be. Elites get
    // a thicker ring and a gold crown tick so they read as priority targets.
    if (!telegraphing && enemy.kind !== 'bulwark' && enemy.kind !== 'crown' && enemy.kind !== 'helixCore' && enemy.kind !== 'maw') {
      ctx.strokeStyle = enemy.elite ? '#ffd76a' : style.bright;
      ctx.lineWidth = enemy.elite ? 3.5 : 2;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.radius + 7, enemy.rotation, enemy.rotation + Math.PI * 1.5);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (enemy.elite) {
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath();
        ctx.moveTo(enemy.x - 7, enemy.y - enemy.radius - 16);
        ctx.lineTo(enemy.x, enemy.y - enemy.radius - 26);
        ctx.lineTo(enemy.x + 7, enemy.y - enemy.radius - 16);
        ctx.closePath();
        ctx.fill();
        drawMiniHealthBar(ctx, enemy);
      }
    }
  }
}

function drawLancer(ctx, enemy, style, body, clock, scale) {
  const heading = enemy.mode === 'windup' || enemy.mode === 'charge'
    ? Math.atan2(enemy.diveDirectionY, enemy.diveDirectionX)
    : Math.atan2(enemy.vy, enemy.vx) || 0;
  const shake = enemy.mode === 'windup' ? Math.sin(clock * 60) * 2.2 : 0;
  ctx.translate(enemy.x + shake, enemy.y);
  ctx.rotate(heading);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(26 * scale, 0);
  ctx.lineTo(-6 * scale, 8 * scale);
  ctx.lineTo(-18 * scale, 13 * scale);
  ctx.lineTo(-12 * scale, 0);
  ctx.lineTo(-18 * scale, -13 * scale);
  ctx.lineTo(-6 * scale, -8 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = style.bright;
  ctx.beginPath();
  ctx.moveTo(26 * scale, 0);
  ctx.lineTo(2 * scale, 3.4 * scale);
  ctx.lineTo(2 * scale, -3.4 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-4 * scale, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  if (enemy.mode === 'windup') {
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = Math.sin(clock * 30) > 0 ? '#ff3b57' : style.bright;
    ctx.lineWidth = 2;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.moveTo(enemy.x, enemy.y);
    ctx.lineTo(enemy.x + enemy.diveDirectionX * 280, enemy.y + enemy.diveDirectionY * 280);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawCrown(ctx, enemy, style, body, clock) {
  ctx.translate(enemy.x, enemy.y);
  ctx.rotate(enemy.rotation);
  ctx.fillStyle = body;
  ctx.beginPath();
  const spikes = 8;
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (i / (spikes * 2)) * Math.PI * 2;
    const radius = i % 2 === 0 ? 62 : 36;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = style.deep;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff3b57';
  ctx.beginPath();
  ctx.arc(0, 0, 12 + Math.sin(clock * 6) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = style.bright;
  ctx.lineWidth = 3;
  ctx.shadowColor = style.glow;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(enemy.x, enemy.y, 70, -enemy.rotation * 1.4, -enemy.rotation * 1.4 + Math.PI * 1.3);
  ctx.stroke();
  if (enemy.chargeState === 'telegraph') {
    ctx.strokeStyle = Math.sin(clock * 26) > 0 ? '#ff3b57' : '#ffffff';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawHelixCore(ctx, enemy, style, body, clock) {
  ctx.translate(enemy.x, enemy.y);
  ctx.rotate(enemy.rotation);
  ctx.fillStyle = body;
  polygon(ctx, 0, 0, 31, 5, 0);
  ctx.fill();
  ctx.fillStyle = style.deep;
  polygon(ctx, 0, 0, 19, 5, Math.PI / 5);
  ctx.fill();
  ctx.fillStyle = style.bright;
  ctx.beginPath();
  ctx.arc(0, 0, 9 + Math.sin(clock * 5) * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = style.bright;
  ctx.lineWidth = 3;
  ctx.shadowColor = style.glow;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(enemy.x, enemy.y, 40, -enemy.rotation * 1.6, -enemy.rotation * 1.6 + Math.PI * 1.4);
  ctx.stroke();
  drawMiniHealthBar(ctx, enemy);
}

// The Maw is drawn violet with a polarity ring in its current colour: the ring
// is the instruction — be this colour, and watch it flip.
function drawMaw(ctx, enemy, style, body, clock) {
  const playerAngle = Math.atan2(enemy.vy, enemy.vx) || 0;
  ctx.translate(enemy.x, enemy.y);
  ctx.rotate(playerAngle);
  const opening = enemy.fanState === 'telegraph' ? 0.62 : 0.34 + Math.sin(clock * 3.2) * 0.06;
  ctx.fillStyle = enemy.hitFlash > 0 ? '#ffffff' : ARENA_STYLE.violet;
  ctx.shadowColor = 'rgba(180,92,255,0.6)';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(0, 0, 58, opening, Math.PI * 2 - opening);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a0a4a';
  ctx.beginPath();
  ctx.arc(6, 0, 34, opening + 0.15, Math.PI * 2 - opening - 0.15);
  ctx.lineTo(6, 0);
  ctx.closePath();
  ctx.fill();
  // Teeth along the jaw.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    const a = -opening + (i / 4) * opening * 0.9;
    const tx = Math.cos(a) * 50;
    const ty = Math.sin(a) * 50;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - 12, ty + (ty >= 0 ? -6 : 6));
    ctx.lineTo(tx - 4, ty + (ty >= 0 ? 4 : -4));
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = style.main;
  ctx.beginPath();
  ctx.arc(-16, -26, 7, 0, Math.PI * 2);
  ctx.arc(-16, 26, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = style.bright;
  ctx.lineWidth = 3.5;
  ctx.shadowColor = style.glow;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(enemy.x, enemy.y, 68, enemy.rotation, enemy.rotation + Math.PI * 1.5);
  ctx.stroke();
  if (enemy.chargeState === 'telegraph') {
    ctx.strokeStyle = Math.sin(clock * 26) > 0 ? '#ff3b57' : '#ffffff';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  void body;
}

function drawMiniHealthBar(ctx, enemy) {
  const width = 58;
  const fraction = Math.max(0, enemy.hp / enemy.maxHp);
  const y = enemy.y - enemy.radius - 32;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(enemy.x - width / 2, y, width, 8);
  ctx.fillStyle = POLARITY_STYLE[enemy.polarity].bright;
  ctx.fillRect(enemy.x - width / 2, y, width * fraction, 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(enemy.x - width / 2, y, width, 8);
}

function drawPlayer(ctx, state, clock) {
  const player = state.player;
  if (!player.alive) return;
  const style = POLARITY_STYLE[player.polarity];
  const blink = player.invulnerableTimer > 0 && Math.sin(clock * 22) > 0.2;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.35;

  if (player.dashTimer > 0) {
    for (let i = 1; i <= 3; i++) {
      ctx.save();
      ctx.globalAlpha = 0.3 - i * 0.07;
      ctx.translate(player.x - player.dashDirectionX * i * 16, player.y - player.dashDirectionY * i * 16);
      ctx.rotate(player.aimAngle);
      ctx.fillStyle = style.main;
      shipPath(ctx, 1.08);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.translate(player.x - Math.cos(player.aimAngle) * player.recoil * 3, player.y - Math.sin(player.aimAngle) * player.recoil * 3);
  ctx.rotate(player.aimAngle);

  // Engine flame.
  const flame = 13 + Math.sin(clock * 31) * 3 + (player.dashTimer > 0 ? 12 : 0);
  ctx.fillStyle = style.bright;
  ctx.beginPath();
  ctx.moveTo(-13, 5);
  ctx.lineTo(-13 - flame, 0);
  ctx.lineTo(-13, -5);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = style.glow;
  ctx.shadowBlur = 16;
  ctx.fillStyle = style.main;
  shipPath(ctx, 1.08);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = style.bright;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-9, 6.5);
  ctx.lineTo(-4.5, 0);
  ctx.lineTo(-9, -6.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(2, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();

  if (player.muzzleFlash > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(33, 4);
    ctx.lineTo(28, 0);
    ctx.lineTo(33, -4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Polarity ring around the ship, mirroring the enemies' rings.
  ctx.strokeStyle = style.bright;
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = blink ? 0.3 : 0.85;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 22, clock * 2.4, clock * 2.4 + Math.PI * 1.6);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // AEGIS shield: a full white ring that says "one free hit".
  if (state.powerups.aegis) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(255,255,255,0.7)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 29, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

function shipPath(ctx, scale) {
  ctx.beginPath();
  ctx.moveTo(19 * scale, 0);
  ctx.lineTo(-13 * scale, 12 * scale);
  ctx.lineTo(-7 * scale, 0);
  ctx.lineTo(-13 * scale, -12 * scale);
  ctx.closePath();
}

function drawPlayerBullets(ctx, state) {
  for (const bullet of state.playerBullets) {
    const style = POLARITY_STYLE[bullet.polarity];
    ctx.strokeStyle = style.main;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.shadowColor = style.glow;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(bullet.x - bullet.vx * 0.016, bullet.y - bullet.vy * 0.016);
    ctx.lineTo(bullet.x, bullet.y);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bullet.x - bullet.vx * 0.01, bullet.y - bullet.vy * 0.01);
    ctx.lineTo(bullet.x, bullet.y);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

function drawEnemyBullets(ctx, state) {
  for (const bullet of state.enemyBullets) {
    const style = POLARITY_STYLE[bullet.polarity];
    ctx.fillStyle = style.main;
    ctx.shadowColor = style.glow;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPickups(ctx, state, clock) {
  for (const pickup of state.pickups) {
    const bob = Math.sin(clock * 4 + pickup.id) * 3;
    const x = pickup.x;
    const y = pickup.y + bob;
    ctx.save();
    ctx.translate(x, y);
    if (pickup.kind === 'core') {
      ctx.rotate(clock * 2.4);
      ctx.fillStyle = ARENA_STYLE.gold;
      ctx.shadowColor = 'rgba(255,215,106,0.7)';
      ctx.shadowBlur = 12;
      polygon(ctx, 0, 0, 10, 4, 0);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      polygon(ctx, 0, 0, 4.5, 4, 0);
      ctx.fill();
    } else if (pickup.kind === 'shard') {
      ctx.fillStyle = ARENA_STYLE.shard;
      ctx.shadowColor = 'rgba(82,255,168,0.7)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(9, 8);
      ctx.lineTo(-9, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#06351d';
      ctx.beginPath();
      ctx.arc(0, 1, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (pickup.kind.startsWith('power:')) {
      const kind = pickup.kind.slice(6);
      const tuning = POWERUP_TUNING[kind];
      ctx.shadowColor = tuning.color;
      ctx.shadowBlur = 14;
      ctx.fillStyle = 'rgba(10,13,43,0.85)';
      roundedRect(ctx, -17, -17, 34, 34, 8);
      ctx.fill();
      ctx.strokeStyle = tuning.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = tuning.color;
      if (kind === 'rapid') {
        ctx.beginPath();
        ctx.moveTo(2, -11);
        ctx.lineTo(-6, 2);
        ctx.lineTo(-1, 2);
        ctx.lineTo(-3, 11);
        ctx.lineTo(6, -3);
        ctx.lineTo(1, -3);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'twin') {
        ctx.fillRect(-8, -9, 4.5, 18);
        ctx.fillRect(3.5, -9, 4.5, 18);
      } else if (kind === 'aegis') {
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 9, Math.PI * 0.15, Math.PI * 1.85);
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillRect(-10, -3, 4, 8);
        ctx.fillRect(6, -3, 4, 8);
      }
    } else {
      ctx.fillStyle = ARENA_STYLE.bomb;
      ctx.shadowColor = 'rgba(199,146,255,0.7)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawEffects(ctx, fx) {
  for (const particle of fx.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const ring of fx.rings) {
    ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife) * 0.9;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.width;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const float of fx.floats) {
    ctx.globalAlpha = Math.min(1, float.life / float.maxLife + 0.25);
    drawText(ctx, float.text, float.x, float.y, heavyFont(float.size), float.color);
  }
  ctx.globalAlpha = 1;
}

function drawHurtVignette(ctx, strength) {
  const gradient = ctx.createRadialGradient(640, 360, 240, 640, 360, 720);
  gradient.addColorStop(0, 'rgba(255,30,60,0)');
  gradient.addColorStop(1, 'rgba(255,30,60,' + (strength * 0.5).toFixed(3) + ')');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
}

function drawHud(ctx, state, view) {
  const player = state.player;
  // Score, top centre, big enough to read in a thumbnail.
  drawText(ctx, 'SCORE', 640, 30, boldFont(16), ARENA_STYLE.hudDim);
  drawText(ctx, formatScore(state.score), 640, 64, heavyFont(46), '#ffffff');

  // Chain multiplier directly under the score, with its decay bar.
  const multiplier = currentMultiplier(state);
  if (state.chainCount > 0) {
    const pulse = multiplier >= 9 ? 1 + 0.06 * Math.sin(view.clock * 9) : 1;
    drawText(ctx, '×' + multiplier + ' CHAIN', 640, 102, heavyFont(Math.round(27 * pulse)), ARENA_STYLE.gold);
    const width = 180;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(640 - width / 2, 118, width, 6);
    ctx.fillStyle = ARENA_STYLE.gold;
    ctx.fillRect(640 - width / 2, 118, width * Math.max(0, state.chainTimer / PLAYER_TUNING.chainWindow), 6);
  }

  // Wave, top-left corner.
  drawText(ctx, 'WAVE ' + state.wave, 44, 44, heavyFont(34), '#ffffff', 'left');
  drawText(ctx, state.spawnQueue.length + state.enemies.length + ' HOSTILES', 44, 74, boldFont(15), ARENA_STYLE.hudDim, 'left');
  drawText(ctx, 'FEATS ' + state.featsEarned.length + '/' + FEATS.length, 44, 98, boldFont(15), ARENA_STYLE.gold, 'left');

  // Lives and bombs, top-right corner, as icons a thumbnail can count.
  drawText(ctx, 'LIVES', 1236, 30, boldFont(14), ARENA_STYLE.hudDim, 'right');
  for (let i = 0; i < state.lives; i++) {
    const x = 1218 - i * 30;
    ctx.save();
    ctx.translate(x, 56);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = POLARITY_STYLE[player.polarity].main;
    shipPath(ctx, 0.72);
    ctx.fill();
    ctx.restore();
  }
  drawText(ctx, 'BOMBS', 1236, 92, boldFont(14), ARENA_STYLE.hudDim, 'right');
  for (let i = 0; i < state.bombs; i++) {
    const x = 1218 - i * 26;
    ctx.fillStyle = ARENA_STYLE.bomb;
    ctx.beginPath();
    ctx.arc(x, 114, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, 114, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Life shards progress, four diamonds under the bombs.
  for (let i = 0; i < PLAYER_TUNING.shardsPerLife; i++) {
    const x = 1218 - i * 22;
    ctx.fillStyle = i < state.shards ? ARENA_STYLE.shard : 'rgba(255,255,255,0.18)';
    polygon(ctx, x, 140, 6, 4, 0);
    ctx.fill();
  }

  // Boss health bar under the score block.
  const boss = bossHealth(state);
  if (boss) {
    const width = 620;
    drawText(ctx, boss.name, 640, 140, heavyFont(19), '#ff8fa3');
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(640 - width / 2 - 2, 150, width + 4, 16);
    ctx.fillStyle = '#ff3b57';
    ctx.fillRect(640 - width / 2, 152, width * boss.fraction, 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(640 - width / 2, 152, width, 12);
  }

  // Polarity chip and dash meter, bottom-left.
  const style = POLARITY_STYLE[player.polarity];
  ctx.fillStyle = style.main;
  roundedRect(ctx, 40, 648, 150, 34, 8);
  ctx.fill();
  drawText(ctx, style.name, 115, 666, heavyFont(19), '#10122e');
  drawText(ctx, 'SPACE SWAP', 202, 666, boldFont(15), ARENA_STYLE.hudDim, 'left');
  const dashReady = player.dashCooldown <= 0;
  const dashFraction = dashReady ? 1 : 1 - player.dashCooldown / PLAYER_TUNING.dashCooldown;
  drawText(ctx, 'DASH', 40, 622, boldFont(14), ARENA_STYLE.hudDim, 'left');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(92, 616, 110, 10);
  ctx.fillStyle = dashReady ? '#ffffff' : style.bright;
  ctx.fillRect(92, 616, 110 * dashFraction, 10);

  // Active power-up chips, bottom-right, each with its countdown bar.
  const active = [];
  for (const kind of ['rapid', 'twin', 'magnet']) {
    if (state.powerups[kind] > 0) active.push({ kind, fraction: state.powerups[kind] / POWERUP_TUNING[kind].seconds });
  }
  if (state.powerups.aegis) active.push({ kind: 'aegis', fraction: 1 });
  active.forEach((entry, i) => {
    const tuning = POWERUP_TUNING[entry.kind];
    const x = 1240 - (active.length - i) * 118;
    ctx.fillStyle = 'rgba(10,13,43,0.8)';
    roundedRect(ctx, x, 640, 108, 42, 8);
    ctx.fill();
    ctx.strokeStyle = tuning.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    drawText(ctx, tuning.label, x + 54, 654, heavyFont(15), tuning.color);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 8, 668, 92, 6);
    ctx.fillStyle = tuning.color;
    ctx.fillRect(x + 8, 668, 92 * Math.max(0, Math.min(1, entry.fraction)), 6);
  });

  drawText(
    ctx,
    'WASD MOVE · MOUSE AIM · CLICK FIRE · SPACE SWAP · SHIFT DASH · E BOMB · P PAUSE' + (view.muted ? ' · MUTED (M)' : ''),
    640, 698, boldFont(14), 'rgba(200,208,255,0.62)',
  );

  if (!player.alive && state.lastDeathCause) {
    drawText(ctx, state.lastDeathCause, 640, 566, heavyFont(26), '#ff5b74');
    drawText(ctx, 'REDEPLOYING…', 640, 596, boldFont(16), ARENA_STYLE.hudDim);
  } else if (state.hurtFlash > 0.25 && state.lastDeathCause) {
    drawText(ctx, state.lastDeathCause, 640, 566, heavyFont(24), '#ff5b74');
  }
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const banner = state.banner;
  const alpha = Math.min(1, banner.timer / 0.5, (banner.total - banner.timer) / 0.25 + 0.2);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  drawText(ctx, banner.title, 640, 300, heavyFont(banner.boss ? 56 : 66), banner.boss ? '#ff5b74' : '#ffffff');
  if (banner.subtitle) drawText(ctx, banner.subtitle, 640, 348, boldFont(21), ARENA_STYLE.gold);
  ctx.globalAlpha = 1;
}

function drawCrosshair(ctx, state, view) {
  if (!state.player.alive) return;
  const style = POLARITY_STYLE[state.player.polarity];
  ctx.strokeStyle = style.bright;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(view.aimX, view.aimY, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(view.aimX - 17, view.aimY);
  ctx.lineTo(view.aimX - 5, view.aimY);
  ctx.moveTo(view.aimX + 5, view.aimY);
  ctx.lineTo(view.aimX + 17, view.aimY);
  ctx.moveTo(view.aimX, view.aimY - 17);
  ctx.lineTo(view.aimX, view.aimY - 5);
  ctx.moveTo(view.aimX, view.aimY + 5);
  ctx.lineTo(view.aimX, view.aimY + 17);
  ctx.stroke();
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,7,24,0.66)';
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  drawText(ctx, 'PAUSED', 640, 330, heavyFont(64), '#ffffff');
  drawText(ctx, 'PRESS P TO RESUME · R TO RESTART', 640, 386, boldFont(20), ARENA_STYLE.hudDim);
}

function drawTitle(ctx, state, view) {
  ctx.fillStyle = 'rgba(6,7,24,0.52)';
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  const gradient = ctx.createLinearGradient(240, 0, 1040, 0);
  gradient.addColorStop(0, POLARITY_STYLE[0].main);
  gradient.addColorStop(0.5, '#ffffff');
  gradient.addColorStop(1, POLARITY_STYLE[1].main);
  ctx.font = heavyFont(88);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = gradient;
  ctx.fillText('POLARITY DRIFT', 640, 118);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  drawText(ctx, 'SHOOT EVERY ENEMY WITH ITS OWN COLOUR', 640, 172, heavyFont(24), '#ffffff');
  drawText(ctx, 'SPACE SWAPS YOUR POLARITY — GRAZE DANGER TO FEED THE CHAIN', 640, 202, boldFont(17), ARENA_STYLE.hudDim);

  // Polarity legend with live glyphs.
  drawLegendGlyph(ctx, 470, 258, 0, 'dart');
  drawText(ctx, 'AMBER FOE', 470, 292, boldFont(15), POLARITY_STYLE[0].bright);
  drawLegendGlyph(ctx, 810, 258, 1, 'weaver');
  drawText(ctx, 'CYAN FOE', 810, 292, boldFont(15), POLARITY_STYLE[1].bright);
  drawText(ctx, 'MATCHING FIRE DEALS DOUBLE — BULWARK SHIELDS BLOCK THE WRONG COLOUR', 640, 324, boldFont(15), '#e8ecff');

  const leftControls = ['WASD / ARROWS — MOVE', 'MOUSE — AIM', 'HOLD CLICK / J — FIRE', 'SPACE / RIGHT-CLICK — SWAP'];
  const rightControls = ['SHIFT — DASH (KILLS ON CONTACT)', 'E / B — POLARITY BOMB', 'P — PAUSE · M — MUTE', 'R — INSTANT RESTART'];
  leftControls.forEach((line, i) => drawText(ctx, line, 430, 372 + i * 28, boldFont(16), '#dfe6ff'));
  rightControls.forEach((line, i) => drawText(ctx, line, 870, 372 + i * 28, boldFont(16), '#dfe6ff'));

  drawText(ctx, '6 ENEMY KINDS · ELITES · 3 BOSSES · 4 POWER-UPS · 12 FEATS', 640, 500, heavyFont(18), ARENA_STYLE.gold);
  if (state.best > 0) drawText(ctx, 'BEST ' + formatScore(state.best), 640, 532, heavyFont(21), ARENA_STYLE.gold);
  if (Math.sin(view.clock * 3.4) > -0.25) {
    drawText(ctx, 'CLICK OR PRESS ENTER TO PLAY', 640, 580, heavyFont(28), '#ffffff');
  }
  drawText(ctx, 'EVERY 5TH WAVE A BOSS: THE CROWN · THE TWIN HELIX · THE VIOLET MAW', 640, 628, boldFont(15), ARENA_STYLE.hudDim);
}

function drawLegendGlyph(ctx, x, y, polarity, kind) {
  const style = POLARITY_STYLE[polarity];
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = style.main;
  ctx.shadowColor = style.glow;
  ctx.shadowBlur = 12;
  if (kind === 'dart') {
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-14, 13);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-14, -13);
    ctx.closePath();
    ctx.fill();
  } else {
    polygon(ctx, 0, 0, 19, 4, Math.PI / 4);
    ctx.fill();
    ctx.fillStyle = style.bright;
    polygon(ctx, 0, 0, 10, 4, 0);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = style.bright;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 27, 0, Math.PI * 2);
  ctx.stroke();
}

function drawGameOver(ctx, state, view) {
  ctx.fillStyle = 'rgba(8,4,20,0.78)';
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  drawText(ctx, 'GAME OVER', 640, 96, heavyFont(76), '#ff5b74');
  drawText(ctx, 'FINAL SCORE', 640, 164, boldFont(19), ARENA_STYLE.hudDim);
  drawText(ctx, formatScore(state.finalScore), 640, 216, heavyFont(70), ARENA_STYLE.gold);
  if (state.finalScore >= state.best && state.finalScore > 0) {
    drawText(ctx, 'NEW BEST!', 640, 264, heavyFont(21), '#52ffa8');
  } else {
    drawText(ctx, 'BEST ' + formatScore(state.best), 640, 264, boldFont(18), ARENA_STYLE.hudDim);
  }

  const stats = [
    ['WAVE REACHED', String(state.wave)],
    ['KILLS', String(state.kills)],
    ['GRAZES', String(state.grazes)],
    ['MAX CHAIN', '×' + state.maxMultiplier],
  ];
  stats.forEach((pair, i) => {
    const x = 340 + i * 200;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundedRect(ctx, x - 86, 296, 172, 88, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,170,255,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    drawText(ctx, pair[1], x, 328, heavyFont(33), '#ffffff');
    drawText(ctx, pair[0], x, 360, boldFont(13), ARENA_STYLE.hudDim);
  });

  // Feats earned this run: the checklist that turns one more run into a goal.
  drawText(ctx, 'FEATS ' + state.featsEarned.length + '/' + FEATS.length, 640, 412, heavyFont(20), ARENA_STYLE.gold);
  const earned = FEATS.filter((feat) => state.featsEarned.includes(feat.id));
  if (earned.length === 0) {
    drawText(ctx, 'NO FEATS YET — FIRST BLOOD IS ONE KILL AWAY', 640, 442, boldFont(14), ARENA_STYLE.hudDim);
  } else {
    const perColumn = Math.ceil(earned.length / 3);
    earned.forEach((feat, i) => {
      const column = Math.floor(i / perColumn);
      const row = i % perColumn;
      const x = 360 + column * 280;
      const y = 442 + row * 24;
      drawText(ctx, '★ ' + feat.name, x, y, boldFont(14), '#ffe9a8');
    });
  }

  if (state.lastDeathCause) {
    drawText(ctx, 'LAST HULL LOSS — ' + state.lastDeathCause, 640, 566, heavyFont(20), '#ff8fa3');
  }
  if (Math.sin(view.clock * 3.4) > -0.25) {
    drawText(ctx, 'PRESS R TO RETRY', 640, 606, heavyFont(28), '#ffffff');
  }
  drawText(ctx, 'MATCH THE COLOUR · GRAZE FOR THE CHAIN · DASH THROUGH TO KILL', 640, 646, boldFont(14), ARENA_STYLE.hudDim);
}
