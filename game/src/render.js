// POLARITY DRIFT v4 rendering: 12 foe and 8 boss sprites, HUD chips for chain/power-ups/events/upgrades/ultimate, draft cards, 4-mode title, 40-feat game-over checklist.
import {
  ARENA_HEIGHT, ARENA_MARGIN, ARENA_STYLE, ARENA_WIDTH, EVENT_SECONDS, FEATS,
  MODES, PLAYER_TUNING, POLARITY_STYLE, POWERUP_TUNING, TIMED_KINDS, ULTIMATE_TUNING,
  UPGRADES, UPGRADE_LEVELS,
} from './config.js';
import { createRng, formatScore } from './random.js'; import { SCREEN_OVER, SCREEN_PLAYING, SCREEN_TITLE, bossHealth, chainWindowOf, currentMultiplier, totalUpgradeLevels } from './world.js'; import { shakeOffset } from './effects.js';
const TAU = Math.PI * 2; const CX = ARENA_WIDTH / 2; const CY = ARENA_HEIGHT / 2;
const STARS = (() => {
  const rng = createRng(20261201); const stars = [];
  for (let i = 0; i < 150; i++) {
    stars.push({ x: rng.range(0, ARENA_WIDTH), y: rng.range(0, ARENA_HEIGHT), r: rng.range(0.7, 2.1), phase: rng.range(0, 6.28) });
  }
  return stars;
})();
function hf(size) { // heavy display font
  return '900 ' + size + 'px "Arial Black", Arial, sans-serif';
}
function bf(size) { // bold UI font
  return '700 ' + size + 'px Arial, sans-serif';
}
function dot(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function path(ctx, pts, s) { const k = s || 1; ctx.beginPath(); ctx.moveTo(pts[0] * k, pts[1] * k); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i] * k, pts[i + 1] * k); ctx.closePath(); }
function spikeStar(ctx, points, rOuter, rInner) {
  ctx.beginPath();
  for (let i = 0; i < points; i++) {
    const a = (i / points) * TAU; const r = i % 2 === 0 ? rOuter : rInner; if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}
function bossArc(ctx, enemy, style, r, from, sweep, width) {
  ctx.restore(); ctx.save(); ctx.strokeStyle = style.bright; ctx.lineWidth = width || 3; ctx.shadowColor = style.glow; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(enemy.x, enemy.y, r, from, from + sweep); ctx.stroke();
}
function dashLine(ctx, enemy, dx, dy, len, clock, width) {
  ctx.restore(); ctx.save(); ctx.strokeStyle = Math.sin(clock * 30) > 0 ? '#ff3b57' : '#ffffff'; ctx.lineWidth = width || 2; ctx.setLineDash([9, 7]);
  ctx.beginPath(); ctx.moveTo(enemy.x, enemy.y); ctx.lineTo(enemy.x + dx * len, enemy.y + dy * len); ctx.stroke(); ctx.setLineDash([]);
}
function seg(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255,255,255,0.16)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = color; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}
function centerText(ctx, text, y, font, color) { drawText(ctx, text, 640, y, font, color); }
function drawText(ctx, text, x, y, font, color, align) {
  ctx.font = font; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
  ctx.fillStyle = color; ctx.fillText(text, x, y); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}
export function drawFrame(ctx, state, fx, view) {
  const offset = shakeOffset(fx); ctx.save(); ctx.translate(offset.x, offset.y); drawArena(ctx, view.clock); drawEventFx(ctx, state, view.clock);
  drawPickups(ctx, state, view.clock); drawHelixBeam(ctx, state, view.clock); drawEnemyBullets(ctx, state); drawEnemies(ctx, state, view.clock); drawPlayerBullets(ctx, state); drawPlayer(ctx, state, view.clock); drawEffects(ctx, fx); ctx.restore();
  if (fx.bombFlash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (fx.bombFlash * 0.55).toFixed(3) + ')'; ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT); }
  if (state.hurtFlash > 0) drawHurtVignette(ctx, state.hurtFlash); if (state.screen === SCREEN_PLAYING && currentMultiplier(state) >= 9) drawChainGlow(ctx, view.clock);
  if (state.screen === SCREEN_PLAYING && state.event && state.event.id === 'gold') {
    const g = ctx.createRadialGradient(640, 360, 260, 640, 360, 780); g.addColorStop(0, 'rgba(255,215,106,0)'); g.addColorStop(1, 'rgba(255,215,106,0.16)'); ctx.fillStyle = g; ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  }
  if (state.screen === SCREEN_PLAYING) {
    drawHud(ctx, state, view); drawBanner(ctx, state); if (state.draft) drawDraft(ctx, state, view.clock); if (state.paused) drawPause(ctx); drawCrosshair(ctx, state, view);
  } else if (state.screen === SCREEN_TITLE) {
    drawTitle(ctx, state, view);
  } else if (state.screen === SCREEN_OVER) { drawGameOver(ctx, state, view); }
}
function drawEventFx(ctx, state, clock) {
  const event = state.event; if (!event || state.screen !== SCREEN_PLAYING) return;
  if (event.id === 'storm') {
    ctx.fillStyle = 'rgba(120,90,255,' + (0.05 + 0.03 * Math.sin(clock * 9)).toFixed(3) + ')'; ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  } else if (event.id === 'ring') {
    ctx.save(); ctx.strokeStyle = Math.sin(clock * 10) > 0 ? '#ff3b57' : '#ffd76a'; ctx.lineWidth = 4; ctx.shadowColor = 'rgba(255,59,87,0.7)'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(CX, CY, event.ringRadius, 0, TAU); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,59,87,0.07)'; ctx.beginPath(); ctx.rect(0, 0, ARENA_WIDTH, ARENA_HEIGHT); ctx.arc(CX, CY, event.ringRadius, 0, TAU, true); ctx.fill(); ctx.restore();
  } else if (event.id === 'rain') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 14; i++) {
      const x = ((i * 173 + Math.floor(clock * 3) * 61) % 1200) + 40; ctx.fillRect(x, ARENA_MARGIN + 2, 3, 10);
    }
  } else if (event.id === 'gravity') {
    ctx.save(); ctx.strokeStyle = 'rgba(155,231,255,0.5)'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const r = 300 - ((clock * 90 + i * 100) % 300); ctx.globalAlpha = Math.max(0, r / 300) * 0.7; ringStroke(ctx, 640, 360, Math.max(24, r), ctx.strokeStyle, 3);
    }
    ctx.globalAlpha = 1; dot(ctx, 640, 360, 7 + Math.sin(clock * 6) * 2, '#9be7ff'); ctx.restore();
  } else if (event.id === 'frenzy') {
    const pulse = 0.08 + 0.05 * Math.sin(clock * 11); const g = ctx.createRadialGradient(640, 360, 240, 640, 360, 780); g.addColorStop(0, 'rgba(255,59,87,0)');
    g.addColorStop(1, 'rgba(255,59,87,' + pulse.toFixed(3) + ')'); ctx.fillStyle = g; ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  }
}
function drawChainGlow(ctx, clock) {
  const pulse = 0.1 + 0.05 * Math.sin(clock * 7); const gradient = ctx.createRadialGradient(640, 360, 300, 640, 360, 760);
  gradient.addColorStop(0, 'rgba(255,215,106,0)'); gradient.addColorStop(1, 'rgba(255,215,106,' + pulse.toFixed(3) + ')'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
}
function drawArena(ctx, clock) {
  const gradient = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT); gradient.addColorStop(0, ARENA_STYLE.voidTop); gradient.addColorStop(1, ARENA_STYLE.voidBottom);
  ctx.fillStyle = gradient; ctx.fillRect(-20, -20, ARENA_WIDTH + 40, ARENA_HEIGHT + 40);
  for (const star of STARS) {
    ctx.globalAlpha = 0.45 + 0.4 * Math.sin(clock * 1.7 + star.phase); dot(ctx, star.x, star.y, star.r, ARENA_STYLE.star);
  }
  ctx.globalAlpha = 1; const cx = CX; const cy = CY;
  for (let radius = 90; radius <= 580; radius += 70) {
    ringStroke(ctx, cx, cy, radius, radius % 210 === 90 ? ARENA_STYLE.ringBright : ARENA_STYLE.ring, 2);
  }
  ctx.strokeStyle = 'rgba(120,130,255,0.08)'; ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * TAU; seg(ctx, cx + Math.cos(angle) * 60, cy + Math.sin(angle) * 60, cx + Math.cos(angle) * 580, cy + Math.sin(angle) * 580);
  }
  ctx.strokeStyle = ARENA_STYLE.border; ctx.lineWidth = 3; ctx.shadowColor = ARENA_STYLE.border; ctx.shadowBlur = 10;
  roundedRect(ctx, ARENA_MARGIN, ARENA_MARGIN, ARENA_WIDTH - ARENA_MARGIN * 2, ARENA_HEIGHT - ARENA_MARGIN * 2, 18); ctx.stroke(); ctx.shadowBlur = 0;
}
function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath(); ctx.moveTo(x + radius, y); ctx.lineTo(x + width - radius, y); ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius); ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius); ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius); ctx.lineTo(x, y + radius); ctx.arcTo(x, y, x + radius, y, radius); ctx.closePath();
}
function layered(ctx, enemy, rotation, layers) {
  ctx.translate(enemy.x, enemy.y); ctx.rotate(rotation);
  for (const [r, sides, rot, fill] of layers) { ctx.fillStyle = fill; polygon(ctx, 0, 0, r, sides, rot); ctx.fill(); }
}
function polygon(ctx, x, y, radius, sides, rotation) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = rotation + (i / sides) * TAU; const px = x + Math.cos(angle) * radius; const py = y + Math.sin(angle) * radius; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
function drawHelixBeam(ctx, state, clock) {
  const boss = state.boss; if (!boss || boss.kind !== 'helix') return; const alive = boss.cores.filter((core) => !core.dead); if (alive.length < 2) return;
  const [a, b] = boss.cores; const flicker = 0.65 + 0.35 * Math.sin(clock * 24); ctx.save(); ctx.strokeStyle = 'rgba(255,59,87,' + (0.5 * flicker).toFixed(3) + ')';
  ctx.lineWidth = 11; ctx.lineCap = 'round'; seg(ctx, a.x, a.y, b.x, b.y); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; seg(ctx, a.x, a.y, b.x, b.y); ctx.restore();
}
function drawEnemies(ctx, state, clock) {
  for (const enemy of state.enemies) {
    const style = POLARITY_STYLE[enemy.polarity]; const telegraphing = enemy.spawnTimer > 0;
    const scale = enemy.radius / 15; // sprites scale with the tuned radius
    ctx.save();
    if (telegraphing) { const progress = 1 - enemy.spawnTimer / 0.5; ctx.globalAlpha = 0.3 + progress * 0.5; ringStroke(ctx, enemy.x, enemy.y, enemy.radius + 16 - progress * 10, style.main, 2, 0, TAU, [6, 6]); }
    const flash = enemy.hitFlash > 0; const body = flash ? '#ffffff' : style.main; ctx.shadowColor = style.glow; ctx.shadowBlur = 14; SPRITE_DRAWERS[enemy.kind](ctx, enemy, style, body, clock, scale); ctx.restore();
    const isBossSprite = BOSS_SPRITES.has(enemy.kind);
    if (!telegraphing && !isBossSprite) {
      ctx.globalAlpha = 0.85; ringStroke(ctx, enemy.x, enemy.y, enemy.radius + 7, enemy.elite ? '#ffd76a' : style.bright, enemy.elite ? 3.5 : 2, enemy.rotation, Math.PI * 1.5); ctx.globalAlpha = 1;
      if (enemy.elite) {
        const top = enemy.y - enemy.radius; ctx.fillStyle = '#ffd76a'; path(ctx, [enemy.x - 7, top - 16, enemy.x, top - 26, enemy.x + 7, top - 16]); ctx.fill();
        if (enemy.elite === 2) { // Champion: twin side spikes
          path(ctx, [enemy.x - 13, top - 13, enemy.x - 8, top - 22, enemy.x - 3, top - 13]); ctx.fill(); path(ctx, [enemy.x + 3, top - 13, enemy.x + 8, top - 22, enemy.x + 13, top - 13]); ctx.fill();
        }
        drawMiniHealthBar(ctx, enemy);
      }
    }
  }
}
const BOSS_SPRITES = new Set(['bulwark', 'crown', 'helixCore', 'maw', 'prism', 'eclipse', 'serpent', 'bastion', 'conductor', 'carrier']);
const SPRITE_DRAWERS = {
  dart: drawDart, weaver: drawWeaver, orbiter: drawOrbiter, splitter: drawSplitter, lancer: drawLancer,
  sniper: drawSniper, turret: drawTurret, mirror: drawMirror, mine: drawMine, carrier: drawCarrier,
  spitter: drawSpitter, bulwark: drawBulwark, crown: drawCrown, helixCore: drawHelixCore, maw: drawMaw,
  prism: drawPrism, eclipse: drawEclipse, serpent: drawSerpent, bastion: drawBastion, conductor: drawConductor,
};
function drawDart(ctx, enemy, style, body, clock, scale) {
  ctx.translate(enemy.x, enemy.y); ctx.rotate(Math.atan2(enemy.vy, enemy.vx) || 0); ctx.fillStyle = body; path(ctx, [19, 0, -13, 12, -7, 0, -13, -12], scale); ctx.fill();
  dot(ctx, 1, 0, 3.6, '#ffffff'); void style; void clock;
}
function drawWeaver(ctx, enemy, style, body, clock, scale) {
  layered(ctx, enemy, enemy.rotation, [[19 * scale, 4, 0, body], [10 * scale, 4, Math.PI / 4, style.bright]]); dot(ctx, 0, 0, 3.2, '#ffffff'); void clock;
}
function drawOrbiter(ctx, enemy, style, body, clock, scale) {
  ctx.translate(enemy.x, enemy.y); ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, 17 * scale, 0, TAU); ctx.fill(); ctx.strokeStyle = style.bright;
  ringStroke(ctx, 0, 0, 10 * scale, style.bright, 3, enemy.rotation, Math.PI * 1.4); dot(ctx, 0, 0, 3.8, '#ffffff');
  if (enemy.mode === 'telegraph') dashLine(ctx, enemy, enemy.diveDirectionX, enemy.diveDirectionY, 190, clock);
}
function drawSplitter(ctx, enemy, style, body, clock, scale) {
  layered(ctx, enemy, enemy.rotation * 0.6, [[26 * scale, 6, 0, body], [15 * scale, 3, Math.PI / 6, style.deep]]); dot(ctx, 0, 0, 3.8, '#ffffff'); void clock;
}
function drawBulwark(ctx, enemy, style, body, clock, scale) {
  layered(ctx, enemy, enemy.rotation * 0.35, [[34 * scale, 4, Math.PI / 4, body], [21 * scale, 4, Math.PI / 4, style.deep]]); dot(ctx, 0, 0, 6.5, style.bright);
  bossArc(ctx, enemy, style, 47, enemy.rotation, TAU, enemy.shieldFlare > 0 ? 5.4 : 4);
  ringStroke(ctx, enemy.x, enemy.y, 54, style.bright, 2, -enemy.rotation, Math.PI * 1.2); drawMiniHealthBar(ctx, enemy); void clock;
}
function drawLancer(ctx, enemy, style, body, clock, scale) {
  const heading = enemy.mode === 'windup' || enemy.mode === 'charge'
    ? Math.atan2(enemy.diveDirectionY, enemy.diveDirectionX)
    : Math.atan2(enemy.vy, enemy.vx) || 0;
  const shake = enemy.mode === 'windup' ? Math.sin(clock * 60) * 2.2 : 0; ctx.translate(enemy.x + shake, enemy.y); ctx.rotate(heading); ctx.fillStyle = body;
  path(ctx, [26, 0, -6, 8, -18, 13, -12, 0, -18, -13, -6, -8], scale); ctx.fill(); ctx.fillStyle = style.bright; path(ctx, [26, 0, 2, 3.4, 2, -3.4], scale); ctx.fill(); dot(ctx, -4 * scale, 0, 3.2, '#ffffff');
  if (enemy.mode === 'windup') dashLine(ctx, enemy, enemy.diveDirectionX, enemy.diveDirectionY, 280, clock);
}
function drawSniper(ctx, enemy, style, body, clock, scale) {
  const heading = enemy.mode === 'aim' ? enemy.aimAngle : Math.atan2(enemy.vy, enemy.vx) || 0; ctx.translate(enemy.x, enemy.y); ctx.rotate(heading);
  ctx.fillStyle = body; path(ctx, [24, 0, -8, 6, -16, 11, -12, 0, -16, -11, -8, -6], scale); ctx.fill(); ctx.strokeStyle = style.bright;
  ringStroke(ctx, 2 * scale, 0, 6 * scale, style.bright, 2); dot(ctx, 2 * scale, 0, 2.6, '#ffffff');
  if (enemy.mode === 'aim') {
    const charge = 1 - Math.max(0, enemy.modeTimer) / 1.05; ctx.restore(); ctx.save(); ctx.strokeStyle = Math.sin(clock * 34) > 0 ? '#ff3b57' : style.bright;
    ctx.lineWidth = 1.5 + charge * 2; ctx.globalAlpha = 0.35 + charge * 0.6; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(enemy.x, enemy.y);
    ctx.lineTo(enemy.x + Math.cos(enemy.aimAngle) * 620, enemy.y + Math.sin(enemy.aimAngle) * 620); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    ringStroke(ctx, enemy.x + Math.cos(enemy.aimAngle) * 30, enemy.y + Math.sin(enemy.aimAngle) * 30, 4 + charge * 7, '#ff3b57', 2);
  }
}
function drawTurret(ctx, enemy, style, body, clock, scale) {
  layered(ctx, enemy, enemy.spiralAngle * 0.5, [[24 * scale, 6, 0, body], [15 * scale, 6, Math.PI / 6, style.deep]]); ctx.strokeStyle = style.bright; ctx.lineWidth = 3;
  for (const arm of [0, Math.PI]) {
    const a = enemy.spiralAngle + arm; seg(ctx, Math.cos(a) * 8, Math.sin(a) * 8, Math.cos(a) * 30 * scale, Math.sin(a) * 30 * scale);
  }
  dot(ctx, 0, 0, 4, '#ffffff'); drawMiniHealthBar(ctx, enemy); void clock;
}
function drawMirror(ctx, enemy, style, body, clock, scale) {
  ctx.translate(enemy.x, enemy.y); ctx.rotate(enemy.rotation * 0.8); ctx.globalAlpha = 0.35; ctx.fillStyle = style.bright;
  polygon(ctx, 7, 7, 19 * scale, 4, Math.PI / 4); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = body; polygon(ctx, 0, 0, 19 * scale, 4, Math.PI / 4); ctx.fill();
  ctx.fillStyle = style.deep; polygon(ctx, 0, 0, 10 * scale, 4, 0); ctx.fill(); dot(ctx, 0, 0, 3.4, '#ffffff');
  if (enemy.blinkTimer < 0.45) ringStroke(ctx, 0, 0, 26 * scale, Math.sin(clock * 30) > 0 ? '#ffffff' : style.bright, 2);
}
function drawMine(ctx, enemy, style, body, clock, scale) {
  const fusing = enemy.mode === 'fuse'; ctx.translate(enemy.x, enemy.y); ctx.rotate(enemy.rotation * 0.7); ctx.fillStyle = body;
  spikeStar(ctx, 16, 21 * scale, 12 * scale); ctx.fill(); ctx.fillStyle = style.deep; ctx.beginPath(); ctx.arc(0, 0, 8 * scale, 0, TAU); ctx.fill();
  const blink = fusing ? Math.sin(clock * 40) > 0 : Math.sin(clock * 5 + enemy.phase) > 0.4; dot(ctx, 0, 0, 3.6, blink ? '#ff3b57' : '#ffffff'); ctx.restore(); ctx.save();
  if (fusing) {
    ringStroke(ctx, enemy.x, enemy.y, 82, Math.sin(clock * 30) > 0 ? '#ff3b57' : '#ffd76a', 2.5, 0, TAU, [8, 6]); drawText(ctx, 'MINE!', enemy.x, enemy.y - 34, bf(14), '#ff3b57');
  }
}
function drawCarrier(ctx, enemy, style, body, clock, scale) {
  layered(ctx, enemy, Math.sin(clock * 1.4 + enemy.phase) * 0.12, [[32 * scale, 6, Math.PI / 6, body], [21 * scale, 6, Math.PI / 6, style.deep]]); ctx.fillStyle = '#0a0d2b';
  ctx.fillRect(-13 * scale, 8 * scale, 26 * scale, 7 * scale); // hangar slit
  ctx.fillStyle = style.bright;
  for (const dx of [-12, 0, 12]) dot(ctx, dx * scale, -8 * scale, 3, style.bright);
  dot(ctx, 0, -2 * scale, 4, '#ffffff'); bossArc(ctx, enemy, style, enemy.radius + 9, -enemy.rotation, Math.PI * 1.4, 2.5); drawMiniHealthBar(ctx, enemy);
}
function drawSpitter(ctx, enemy, style, body, clock, scale) {
  ctx.translate(enemy.x, enemy.y); ctx.rotate(enemy.aimAngle || 0); ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(16 * scale, 0);
  ctx.quadraticCurveTo(2 * scale, 14 * scale, -13 * scale, 9 * scale); ctx.quadraticCurveTo(-19 * scale, 0, -13 * scale, -9 * scale); ctx.quadraticCurveTo(2 * scale, -14 * scale, 16 * scale, 0); ctx.fill(); ctx.fillStyle = style.deep;
  ctx.fillRect(8 * scale, -3.4 * scale, 13 * scale, 6.8 * scale); // barrel
  const charging = enemy.fireTimer < 0.45; dot(ctx, 20 * scale, 0, charging ? 4.6 + Math.sin(clock * 30) * 1.2 : 2.8, charging ? '#ff3b57' : style.bright);
  dot(ctx, -4 * scale, 0, 3.2, '#ffffff'); ctx.fillStyle = style.bright; dot(ctx, -8 * scale, -7 * scale, 2.4, style.bright); dot(ctx, -8 * scale, 7 * scale, 2.4, style.bright);
}
function drawSerpent(ctx, enemy, style, body, clock) {
  ctx.translate(enemy.x, enemy.y);
  for (let i = 5; i >= 1; i--) { // trailing segments
    const sx = -i * 26 + Math.sin(clock * 4 - i) * 7; const sy = Math.sin(clock * 3.2 - i * 0.9) * 16; ctx.fillStyle = i % 2 === 0 ? style.deep : body; ctx.beginPath(); ctx.arc(sx, sy, 30 - i * 3.4, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = body; path(ctx, [56, 0, 10, 26, -22, 12, -22, -12, 10, -26]); ctx.fill(); dot(ctx, 22, -9, 4.6, style.bright); dot(ctx, 22, 9, 4.6, style.bright); dot(ctx, 22, -9, 2, '#ffffff'); dot(ctx, 22, 9, 2, '#ffffff');
  ctx.strokeStyle = '#ff3b57'; ctx.lineWidth = 2.5; seg(ctx, 56, 0, 70, Math.sin(clock * 9) * 5); bossArc(ctx, enemy, style, 66, enemy.rotation, Math.PI * 1.4);
}
function drawBastion(ctx, enemy, style, body, clock) {
  layered(ctx, enemy, enemy.rotation * 0.4, [[58, 8, Math.PI / 8, body], [40, 8, Math.PI / 8, style.deep]]); dot(ctx, 0, 0, 15 + Math.sin(clock * 4) * 2, style.bright); dot(ctx, 0, 0, 5, '#ffffff');
  bossArc(ctx, enemy, style, 72, enemy.rotation, TAU, enemy.shieldFlare > 0 ? 7 : 5);
  ringStroke(ctx, enemy.x, enemy.y, 81, style.bright, 2, -enemy.rotation, Math.PI * 1.2); drawText(ctx, style.name + ' SHIELD', enemy.x, enemy.y - 96, bf(14), style.bright);
}
function drawConductor(ctx, enemy, style, body, clock) {
  layered(ctx, enemy, enemy.rotation * 0.6, [[52, 3, -Math.PI / 2, body], [32, 3, -Math.PI / 2, style.deep]]);
  for (let i = 0; i < 3; i++) {
    const a = clock * 2.6 + (i / 3) * TAU; dot(ctx, Math.cos(a) * 40, Math.sin(a) * 40, 6, style.bright);
  }
  dot(ctx, 0, 0, 9 + Math.sin(clock * 6) * 1.6, '#ffffff'); bossArc(ctx, enemy, style, 64, -enemy.rotation, Math.PI * 1.4);
  if (enemy.blinkTimer < 0.5) ringStroke(ctx, enemy.x, enemy.y, 78, Math.sin(clock * 30) > 0 ? '#ffffff' : style.bright, 2.5);
}
function drawPrism(ctx, enemy, style, body, clock) {
  const hpFraction = enemy.hp / enemy.maxHp; ctx.translate(enemy.x, enemy.y); ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 10;
  for (let arm = 0; arm < 4; arm++) {
    const a = enemy.crossAngle + (arm * Math.PI) / 2; seg(ctx, 0, 0, Math.cos(a) * 130, Math.sin(a) * 130);
  }
  ctx.restore(); ctx.rotate(enemy.crossAngle); ctx.fillStyle = body; path(ctx, [0, -60, 38, 0, 0, 60, -38, 0]); ctx.fill();
  ctx.fillStyle = style.deep; path(ctx, [0, -36, 22, 0, 0, 36, -22, 0]); ctx.fill(); dot(ctx, 0, 0, 11 + Math.sin(clock * 6) * 2, hpFraction < 0.5 ? '#ff3b57' : style.bright);
  dot(ctx, 0, 0, 4.5, '#ffffff'); bossArc(ctx, enemy, style, 70, -enemy.crossAngle, Math.PI * 1.3);
}
function drawEclipse(ctx, enemy, style, body, clock) {
  ctx.translate(enemy.x, enemy.y); ctx.rotate(enemy.rotation * 0.5); ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, 58, 0, TAU); ctx.fill(); ctx.fillStyle = '#0a0d2b'; ctx.beginPath(); ctx.arc(10, -6, 46, 0, TAU); ctx.fill();
  dot(ctx, -22, 14, 8 + Math.sin(clock * 5) * 1.5, style.bright); dot(ctx, -22, 14, 3.4, '#ffffff'); bossArc(ctx, enemy, style, 68, enemy.rotation, Math.PI * 1.5, 3.5);
  if (enemy.wallState === 'telegraph') {
    ringStroke(ctx, enemy.x, enemy.y, 92, 'rgba(255,215,106,0.85)', 3, enemy.gapAngle + 0.42, TAU - 0.84, [8, 7]);
    ringStroke(ctx, enemy.x, enemy.y, 92, '#52ffa8', 5, enemy.gapAngle - 0.42, 0.84);
    drawText(ctx, 'GAP', enemy.x + Math.cos(enemy.gapAngle) * 118, enemy.y + Math.sin(enemy.gapAngle) * 118, bf(14), '#52ffa8');
  }
}
function drawCrown(ctx, enemy, style, body, clock) {
  ctx.translate(enemy.x, enemy.y); ctx.rotate(enemy.rotation); ctx.fillStyle = body; spikeStar(ctx, 16, 62, 36); ctx.fill(); dot(ctx, 0, 0, 28, style.deep); dot(ctx, 0, 0, 12 + Math.sin(clock * 6) * 2, '#ff3b57'); dot(ctx, 0, 0, 4.8, '#ffffff');
  bossArc(ctx, enemy, style, 70, -enemy.rotation * 1.4, Math.PI * 1.3);
  if (enemy.chargeState === 'telegraph') {
    ringStroke(ctx, enemy.x, enemy.y, 82, Math.sin(clock * 26) > 0 ? '#ff3b57' : '#ffffff', 3, 0, TAU, [10, 8]);
  }
}
function drawHelixCore(ctx, enemy, style, body, clock) {
  layered(ctx, enemy, enemy.rotation, [[31, 5, 0, body], [19, 5, Math.PI / 5, style.deep]]); dot(ctx, 0, 0, 9 + Math.sin(clock * 5) * 1.5, style.bright); dot(ctx, 0, 0, 4, '#ffffff');
  bossArc(ctx, enemy, style, 40, -enemy.rotation * 1.6, Math.PI * 1.4); drawMiniHealthBar(ctx, enemy);
}
function drawMaw(ctx, enemy, style, body, clock) {
  const playerAngle = Math.atan2(enemy.vy, enemy.vx) || 0; ctx.translate(enemy.x, enemy.y); ctx.rotate(playerAngle);
  const opening = enemy.fanState === 'telegraph' ? 0.62 : 0.34 + Math.sin(clock * 3.2) * 0.06; ctx.fillStyle = enemy.hitFlash > 0 ? '#ffffff' : ARENA_STYLE.violet;
  ctx.shadowColor = 'rgba(180,92,255,0.6)'; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(0, 0, 58, opening, TAU - opening); ctx.lineTo(0, 0);
  ctx.closePath(); ctx.fill(); ctx.fillStyle = '#2a0a4a'; ctx.beginPath(); ctx.arc(6, 0, 34, opening + 0.15, TAU - opening - 0.15); ctx.lineTo(6, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    const a = -opening + (i / 4) * opening * 0.9; const tx = Math.cos(a) * 50; const ty = Math.sin(a) * 50; ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.lineTo(tx - 12, ty + (ty >= 0 ? -6 : 6)); ctx.lineTo(tx - 4, ty + (ty >= 0 ? 4 : -4)); ctx.closePath(); ctx.fill();
  }
  dot(ctx, -16, -26, 7, style.main); dot(ctx, -16, 26, 7, style.main); bossArc(ctx, enemy, style, 68, enemy.rotation, Math.PI * 1.5, 3.5);
  if (enemy.chargeState === 'telegraph') {
    ringStroke(ctx, enemy.x, enemy.y, 80, Math.sin(clock * 26) > 0 ? '#ff3b57' : '#ffffff', 3, 0, TAU, [10, 8]);
  }
  void body;
}
function drawMiniHealthBar(ctx, enemy) {
  const y = enemy.y - enemy.radius - 32; bar(ctx, enemy.x - 29, y, 58, 8, enemy.hp / enemy.maxHp, POLARITY_STYLE[enemy.polarity].bright, 'rgba(0,0,0,0.6)');
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1; ctx.strokeRect(enemy.x - 29, y, 58, 8);
}
function drawPlayer(ctx, state, clock) {
  const player = state.player; if (!player.alive) return; const style = POLARITY_STYLE[player.polarity]; const blink = player.invulnerableTimer > 0 && Math.sin(clock * 22) > 0.2; ctx.save(); if (blink) ctx.globalAlpha = 0.35;
  if (player.dashTimer > 0) {
    for (let i = 1; i <= 3; i++) {
      ctx.save(); ctx.globalAlpha = 0.3 - i * 0.07; ctx.translate(player.x - player.dashDirectionX * i * 16, player.y - player.dashDirectionY * i * 16);
      ctx.rotate(player.aimAngle); ctx.fillStyle = style.main; shipPath(ctx, 1.08); ctx.fill(); ctx.restore();
    }
  }
  ctx.translate(player.x - Math.cos(player.aimAngle) * player.recoil * 3, player.y - Math.sin(player.aimAngle) * player.recoil * 3);
  ctx.rotate(player.aimAngle); const flame = 13 + Math.sin(clock * 31) * 3 + (player.dashTimer > 0 ? 12 : 0); ctx.fillStyle = style.bright; path(ctx, [-13, 5, -13 - flame, 0, -13, -5]); ctx.fill(); ctx.shadowColor = style.glow; ctx.shadowBlur = 16;
  ctx.fillStyle = style.main; shipPath(ctx, 1.08); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = style.bright; path(ctx, [9, 0, -9, 6.5, -4.5, 0, -9, -6.5]); ctx.fill(); dot(ctx, 2, 0, 3.6, '#ffffff');
  if (player.muzzleFlash > 0) { ctx.fillStyle = '#ffffff'; path(ctx, [22, 0, 33, 4, 28, 0, 33, -4]); ctx.fill(); }
  ctx.restore(); ctx.globalAlpha = blink ? 0.3 : 0.85; ringStroke(ctx, player.x, player.y, 22, style.bright, 2.5, clock * 2.4, Math.PI * 1.6); ctx.globalAlpha = 1;
  const auras = [ // [active, radius, color, width, dash, spin]
    [state.powerups.phoenix > 0, 34, '#ff8a5c', 2.5, [7, 5], clock * 3],
    [state.powerups.chrono > 0, 44 + Math.sin(clock * 4) * 3, 'rgba(155,231,255,0.55)', 2, null, 0],
    [state.powerups.aegis, 29, 'rgba(255,255,255,0.9)', 2, null, 0],
    [state.powerups.nova > 0, 52 + Math.sin(clock * 5) * 4, 'rgba(255,233,168,0.75)', 2, [5, 7], clock * 2],
  ];
  for (const [active, radius, color, width, dash, spin] of auras) {
    if (!active) continue; ctx.shadowColor = color; ctx.shadowBlur = 8; ringStroke(ctx, player.x, player.y, radius, color, width, spin, TAU, dash); ctx.shadowBlur = 0;
  }
  if (state.powerups.phoenix > 0) drawText(ctx, 'PHOENIX ×' + state.powerups.phoenix, player.x, player.y + 58, bf(12), '#ff8a5c');
  if (state.powerups.orbit > 0) {
    const bladeAngle = state.time * 3.4;
    for (const side of [0, Math.PI]) {
      const bx = player.x + Math.cos(bladeAngle + side) * 48; const by = player.y + Math.sin(bladeAngle + side) * 48; ctx.save(); ctx.translate(bx, by);
      ctx.rotate(bladeAngle + side + Math.PI / 2); ctx.fillStyle = '#a5ecff'; ctx.shadowColor = 'rgba(165,236,255,0.8)'; ctx.shadowBlur = 10;
      path(ctx, [0, -13, 5, 8, -5, 8]); ctx.fill(); ctx.restore();
    }
  }
  if (state.powerups.overdrive > 0) { drawText(ctx, 'OVERDRIVE', player.x, player.y + 40, bf(12), '#ff5b74'); }
}
function shipPath(ctx, scale) { path(ctx, [19, 0, -13, 12, -7, 0, -13, -12], scale); }
function drawPlayerBullets(ctx, state) {
  ctx.lineCap = 'round'; ctx.shadowBlur = 8;
  for (const bullet of state.playerBullets) {
    const style = POLARITY_STYLE[bullet.polarity]; ctx.strokeStyle = style.main; ctx.lineWidth = 5; ctx.shadowColor = style.glow;
    seg(ctx, bullet.x - bullet.vx * 0.016, bullet.y - bullet.vy * 0.016, bullet.x, bullet.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; seg(ctx, bullet.x - bullet.vx * 0.01, bullet.y - bullet.vy * 0.01, bullet.x, bullet.y);
  }
  ctx.shadowBlur = 0;
}
function drawEnemyBullets(ctx, state) {
  for (const bullet of state.enemyBullets) {
    const style = POLARITY_STYLE[bullet.polarity]; ctx.shadowColor = style.glow; ctx.shadowBlur = 10; dot(ctx, bullet.x, bullet.y, 7, style.main); ctx.shadowBlur = 0; dot(ctx, bullet.x, bullet.y, 2.8, '#ffffff');
  }
}
function drawPickups(ctx, state, clock) {
  for (const pickup of state.pickups) {
    const bob = Math.sin(clock * 4 + pickup.id) * 3; const x = pickup.x; const y = pickup.y + bob; ctx.save(); ctx.translate(x, y);
    if (pickup.kind === 'core') {
      ctx.rotate(clock * 2.4); ctx.fillStyle = ARENA_STYLE.gold; ctx.shadowColor = 'rgba(255,215,106,0.7)'; ctx.shadowBlur = 12; polygon(ctx, 0, 0, 10, 4, 0); ctx.fill(); ctx.fillStyle = '#ffffff'; polygon(ctx, 0, 0, 4.5, 4, 0); ctx.fill();
    } else if (pickup.kind === 'shard') {
      ctx.fillStyle = ARENA_STYLE.shard; ctx.shadowColor = 'rgba(82,255,168,0.7)'; ctx.shadowBlur = 12; path(ctx, [0, -11, 9, 8, -9, 8]); ctx.fill(); dot(ctx, 0, 1, 3, '#06351d');
    } else if (pickup.kind.startsWith('power:')) {
      const kind = pickup.kind.slice(6); const tuning = POWERUP_TUNING[kind]; ctx.shadowColor = tuning.color; ctx.shadowBlur = 14;
      ctx.fillStyle = 'rgba(10,13,43,0.85)'; roundedRect(ctx, -17, -17, 34, 34, 8); ctx.fill(); ctx.strokeStyle = tuning.color; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = tuning.color; ctx.strokeStyle = tuning.color; drawPickupIcon(ctx, kind, tuning.color);
    } else {
      ctx.fillStyle = ARENA_STYLE.bomb; ctx.shadowColor = 'rgba(199,146,255,0.7)'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill(); dot(ctx, 0, 0, 4, '#ffffff');
    }
    ctx.restore();
  }
}
const PICKUP_ICONS = {
  rapid: (ctx) => { path(ctx, [2, -11, -6, 2, -1, 2, -3, 11, 6, -3, 1, -3]); ctx.fill(); },
  twin: (ctx) => { ctx.fillRect(-8, -9, 4.5, 18); ctx.fillRect(3.5, -9, 4.5, 18); },
  aegis: (ctx) => { ringStroke(ctx, 0, 0, 9, ctx.fillStyle, 2.5); dot(ctx, 0, 0, 3.4, ctx.fillStyle); },
  scatter: (ctx) => { for (const a of [-0.5, 0, 0.5]) dot(ctx, Math.sin(a) * 9, -Math.cos(a) * 8, 3, ctx.fillStyle); dot(ctx, 0, 7, 3, ctx.fillStyle); },
  chrono: (ctx) => { ringStroke(ctx, 0, 0, 9, ctx.fillStyle, 2.5); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -6); ctx.moveTo(0, 0); ctx.lineTo(4, 2); ctx.stroke(); },
  arc: (ctx) => { path(ctx, [3, -11, -5, 0, 0, 0, -3, 11, 6, -2, 1, -2]); ctx.fill(); },
  phoenix: (ctx) => { path(ctx, [0, -11, 6, 3, 3, 3, 5, 10, 0, 6, -5, 10, -3, 3, -6, 3]); ctx.fill(); },
  overdrive: (ctx) => { path(ctx, [-8, -9, 0, -2, 8, -9, 8, -3, 0, 4, -8, -3]); ctx.fill(); path(ctx, [-8, 1, 0, 8, 8, 1, 8, 7, 0, 13, -8, 7]); ctx.fill(); },
  orbit: (ctx, color) => { ringStroke(ctx, 0, 0, 9, color, 2); dot(ctx, -9, 0, 3.4, color); dot(ctx, 9, 0, 3.4, color); dot(ctx, 0, 0, 2.6, '#ffffff'); },
  siphon: (ctx) => { ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(8, 0, 6, 5); ctx.quadraticCurveTo(4, 11, 0, 11); ctx.quadraticCurveTo(-4, 11, -6, 5); ctx.quadraticCurveTo(-8, 0, 0, -11); ctx.fill(); },
  nova: (ctx) => { spikeStar(ctx, 16, 11, 5); ctx.fill(); },
  magnet: (ctx) => { ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI * 0.15, Math.PI * 1.85); ctx.lineWidth = 4; ctx.stroke(); ctx.fillRect(-10, -3, 4, 8); ctx.fillRect(6, -3, 4, 8); },
};
function drawPickupIcon(ctx, kind, color) { const draw = PICKUP_ICONS[kind]; if (draw) draw(ctx, color); }
function drawEffects(ctx, fx) {
  for (const particle of fx.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife); ctx.fillStyle = particle.color; ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.size, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const ring of fx.rings) {
    ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife) * 0.9; ringStroke(ctx, ring.x, ring.y, ring.radius, ring.color, ring.width);
  }
  ctx.globalAlpha = 1;
  for (const float of fx.floats) {
    ctx.globalAlpha = Math.min(1, float.life / float.maxLife + 0.25); drawText(ctx, float.text, float.x, float.y, hf(float.size), float.color);
  }
  ctx.globalAlpha = 1;
}
function drawHurtVignette(ctx, strength) {
  const gradient = ctx.createRadialGradient(640, 360, 240, 640, 360, 720); gradient.addColorStop(0, 'rgba(255,30,60,0)');
  gradient.addColorStop(1, 'rgba(255,30,60,' + (strength * 0.5).toFixed(3) + ')'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
}
function drawHud(ctx, state, view) {
  const player = state.player; centerText(ctx, 'SCORE', 30, bf(16), ARENA_STYLE.hudDim); centerText(ctx, formatScore(state.score), 64, hf(46), '#ffffff'); const multiplier = currentMultiplier(state);
  if (state.chainCount > 0) {
    const pulse = multiplier >= 9 ? 1 + 0.06 * Math.sin(view.clock * 9) : 1; centerText(ctx, '×' + multiplier + ' CHAIN', 102, hf(Math.round(27 * pulse)), ARENA_STYLE.gold);
    bar(ctx, 550, 118, 180, 6, state.chainTimer / chainWindowOf(state), ARENA_STYLE.gold);
  }
  const modeDef = MODES.find((m) => m.id === state.mode) || MODES[0]; drawText(ctx, state.mode === 'bossrush' ? 'BOSS #' + state.wave : 'WAVE ' + state.wave, 44, 44, hf(34), '#ffffff', 'left');
  const hudRows = [[modeDef.name + ' · ' + (state.spawnQueue.length + state.enemies.length) + ' HOSTILES', ARENA_STYLE.hudDim], ['FEATS ' + state.featsEarned.length + '/' + FEATS.length, ARENA_STYLE.gold], ['UPGRADES ' + totalUpgradeLevels(state) + '/' + UPGRADE_LEVELS, '#a5ecff']];
  hudRows.forEach((row, i) => drawText(ctx, row[0], 44, 74 + i * 24, bf(15), row[1], 'left'));
  if (state.mode === 'blitz') { const secs = Math.max(0, Math.ceil(state.blitzTimer)); drawText(ctx, '⏱ ' + secs + 's', 44, 158, hf(32), secs <= 10 ? '#ff3b57' : '#ffffff', 'left'); }
  drawText(ctx, state.mode === 'blitz' ? 'DEATH = −3s' : 'LIVES', 1236, 30, bf(14), ARENA_STYLE.hudDim, 'right');
  for (let i = 0; i < (state.mode === 'blitz' ? 0 : state.lives); i++) {
    ctx.save(); ctx.translate(1218 - i * 30, 56); ctx.rotate(-Math.PI / 2); ctx.fillStyle = POLARITY_STYLE[player.polarity].main; shipPath(ctx, 0.72); ctx.fill(); ctx.restore();
  }
  drawText(ctx, 'BOMBS', 1236, 92, bf(14), ARENA_STYLE.hudDim, 'right');
  for (let i = 0; i < state.bombs; i++) { dot(ctx, 1218 - i * 26, 114, 8, ARENA_STYLE.bomb); dot(ctx, 1218 - i * 26, 114, 3.2, '#ffffff'); }
  for (let i = 0; i < PLAYER_TUNING.shardsPerLife; i++) { ctx.fillStyle = i < state.shards ? ARENA_STYLE.shard : 'rgba(255,255,255,0.18)'; polygon(ctx, 1218 - i * 22, 140, 6, 4, 0); ctx.fill(); }
  if (state.event) {
    const color = state.event.id === 'gold' ? ARENA_STYLE.gold : '#c9b8ff';
    centerText(ctx, state.event.name + '  ' + Math.ceil(state.event.timer) + 's', 136, hf(18), color); bar(ctx, 540, 148, 200, 5, state.event.timer / EVENT_SECONDS, color);
  }
  const boss = bossHealth(state);
  if (boss) {
    const by = state.event ? 176 : 140; drawText(ctx, boss.name, 640, by, hf(19), '#ff8fa3');
    bar(ctx, 330, by + 16, 620, 12, boss.fraction, '#ff3b57', 'rgba(0,0,0,0.6)'); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(330, by + 16, 620, 12);
  }
  const style = POLARITY_STYLE[player.polarity]; ctx.fillStyle = style.main; roundedRect(ctx, 40, 648, 150, 34, 8); ctx.fill();
  drawText(ctx, style.name, 115, 666, hf(19), '#10122e'); drawText(ctx, 'SPACE SWAP', 202, 666, bf(15), ARENA_STYLE.hudDim, 'left');
  const dashReady = player.dashCooldown <= 0; const dashFraction = dashReady ? 1 : 1 - player.dashCooldown / PLAYER_TUNING.dashCooldown;
  drawText(ctx, 'DASH', 40, 622, bf(14), ARENA_STYLE.hudDim, 'left'); bar(ctx, 92, 616, 110, 10, dashFraction, dashReady ? '#ffffff' : style.bright); const active = [];
  for (const kind of TIMED_KINDS) {
    if (state.powerups[kind] > 0) active.push({ kind, fraction: state.powerups[kind] / POWERUP_TUNING[kind].seconds });
  }
  if (state.powerups.aegis) active.push({ kind: 'aegis', fraction: 1 }); if (state.powerups.phoenix > 0) active.push({ kind: 'phoenix', fraction: state.powerups.phoenix / 2 }); const shownActive = active.slice(-6);
  shownActive.forEach((entry, i) => {
    const tuning = POWERUP_TUNING[entry.kind]; const x = 1240 - (shownActive.length - i) * 118; ctx.fillStyle = 'rgba(10,13,43,0.8)'; roundedRect(ctx, x, 640, 108, 42, 8); ctx.fill(); ctx.strokeStyle = tuning.color; ctx.lineWidth = 2; ctx.stroke();
    drawText(ctx, tuning.label, x + 54, 654, hf(15), tuning.color); bar(ctx, x + 8, 668, 92, 6, entry.fraction, tuning.color);
  });
  const ultReady = state.ultCharge >= ULTIMATE_TUNING.bank; const ultPulse = ultReady ? 1 + 0.08 * Math.sin(view.clock * 10) : 1;
  centerText(ctx, ultReady ? 'Q — POLARITY NOVA READY!' : 'POLARITY NOVA ' + state.ultCharge + '/' + ULTIMATE_TUNING.bank, 612, hf(Math.round(16 * ultPulse)), ultReady ? '#ffe9a8' : 'rgba(200,208,255,0.75)');
  bar(ctx, 490, 624, 300, 10, state.ultCharge / ULTIMATE_TUNING.bank, ultReady ? '#ffd76a' : '#c792ff', 'rgba(255,255,255,0.14)'); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(490, 624, 300, 10);
  drawText(
    ctx,
    'WASD MOVE · MOUSE AIM · CLICK FIRE · SPACE SWAP · SHIFT DASH · E BOMB · Q NOVA · P PAUSE' + (view.muted ? ' · MUTED (M)' : ''),
    640, 698, bf(14), 'rgba(200,208,255,0.62)',
  );
  if (!player.alive && state.lastDeathCause) {
    centerText(ctx, state.lastDeathCause, 566, hf(26), '#ff5b74'); centerText(ctx, 'REDEPLOYING…', 596, bf(16), ARENA_STYLE.hudDim);
  } else if (state.hurtFlash > 0.25 && state.lastDeathCause) { centerText(ctx, state.lastDeathCause, 566, hf(24), '#ff5b74'); }
}
function drawDraft(ctx, state, clock) {
  const draft = state.draft; centerText(ctx, 'CHOOSE AN UPGRADE — PRESS 1 / 2 / 3', 408, hf(22), '#a5ecff');
  draft.choices.forEach((id, i) => {
    const def = UPGRADES.find((u) => u.id === id); const level = state.upgrades[id]; const x = 640 + (i - (draft.choices.length - 1) / 2) * 320;
    const pulse = 0.5 + 0.5 * Math.sin(clock * 5 + i); ctx.fillStyle = 'rgba(10,13,43,0.88)'; roundedRect(ctx, x - 148, 428, 296, 104, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(165,236,255,' + (0.55 + pulse * 0.45).toFixed(3) + ')'; ctx.lineWidth = 2.5; ctx.stroke();
    drawText(ctx, (i + 1) + ' · ' + def.name, x, 454, hf(20), '#ffffff'); drawText(ctx, def.tag, x, 480, bf(13), ARENA_STYLE.hudDim);
    for (let p = 0; p < def.max; p++) { ctx.fillStyle = p < level ? '#a5ecff' : p === level ? '#ffd76a' : 'rgba(255,255,255,0.18)'; ctx.fillRect(x - 52 + p * 22, 498, 16, 9); }
    drawText(ctx, 'LV ' + level + ' → ' + (level + 1), x, 520, bf(12), '#ffd76a');
  });
  bar(ctx, 490, 544, 300, 5, draft.timer / 5, '#a5ecff');
}
function drawBanner(ctx, state) {
  if (!state.banner) return; const banner = state.banner; const alpha = Math.min(1, banner.timer / 0.5, (banner.total - banner.timer) / 0.25 + 0.2); ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  centerText(ctx, banner.title, 300, hf(banner.boss ? 56 : 66), banner.boss ? '#ff5b74' : banner.event ? '#ffd76a' : '#ffffff'); if (banner.subtitle) centerText(ctx, banner.subtitle, 348, bf(21), ARENA_STYLE.gold); ctx.globalAlpha = 1;
}
function drawCrosshair(ctx, state, view) {
  if (!state.player.alive) return; const style = POLARITY_STYLE[state.player.polarity]; ringStroke(ctx, view.aimX, view.aimY, 11, style.bright, 2);
  seg(ctx, view.aimX - 17, view.aimY, view.aimX - 5, view.aimY); seg(ctx, view.aimX + 5, view.aimY, view.aimX + 17, view.aimY); seg(ctx, view.aimX, view.aimY - 17, view.aimX, view.aimY - 5); seg(ctx, view.aimX, view.aimY + 5, view.aimX, view.aimY + 17);
}
function ringStroke(ctx, x, y, r, color, width, from, sweep, dash) {
  ctx.strokeStyle = color; ctx.lineWidth = width; if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.arc(x, y, r, from || 0, (from || 0) + (sweep === undefined ? TAU : sweep)); ctx.stroke(); if (dash) ctx.setLineDash([]);
}
function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,7,24,0.66)'; ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT); centerText(ctx, 'PAUSED', 330, hf(64), '#ffffff'); centerText(ctx, 'PRESS P TO RESUME · R TO RESTART', 386, bf(20), ARENA_STYLE.hudDim);
}
function drawTitle(ctx, state, view) {
  ctx.fillStyle = 'rgba(6,7,24,0.52)'; ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT); const gradient = ctx.createLinearGradient(240, 0, 1040, 0);
  gradient.addColorStop(0, POLARITY_STYLE[0].main); gradient.addColorStop(0.5, '#ffffff'); gradient.addColorStop(1, POLARITY_STYLE[1].main);
  ctx.font = hf(84); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.fillStyle = gradient; ctx.fillText('POLARITY DRIFT', 640, 104); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; centerText(ctx, 'SHOOT EVERY ENEMY WITH ITS OWN COLOUR', 156, hf(23), '#ffffff');
  centerText(ctx, 'SPACE SWAPS — GRAZE FOR THE ×9 CHAIN — BANK 40 KOS FOR THE POLARITY NOVA', 184, bf(16), ARENA_STYLE.hudDim);
  drawLegendGlyph(ctx, 470, 232, 0, 'dart'); drawText(ctx, 'AMBER FOE', 470, 264, bf(14), POLARITY_STYLE[0].bright); drawLegendGlyph(ctx, 810, 232, 1, 'weaver'); drawText(ctx, 'CYAN FOE', 810, 264, bf(14), POLARITY_STYLE[1].bright);
  centerText(ctx, 'MATCHING FIRE DEALS DOUBLE — BULWARK SHIELDS BLOCK THE WRONG COLOUR', 294, bf(14), '#e8ecff');
  MODES.forEach((mode, i) => {
    const x = 640 + (i - 1.5) * 300; const selected = state.selectedMode === i; ctx.fillStyle = selected ? 'rgba(255,215,106,0.16)' : 'rgba(10,13,43,0.75)';
    roundedRect(ctx, x - 140, 318, 280, 92, 12); ctx.fill(); ctx.strokeStyle = selected ? '#ffd76a' : 'rgba(160,170,255,0.4)'; ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke(); drawText(ctx, (i + 1) + ' · ' + mode.name, x, 344, hf(21), selected ? '#ffd76a' : '#ffffff'); drawText(ctx, mode.tag, x, 372, bf(12), ARENA_STYLE.hudDim); const best = state.modeBests[mode.id] || 0;
    drawText(ctx, best > 0 ? 'BEST ' + formatScore(best) : 'NO BEST YET', x, 394, bf(12), selected ? '#ffe9a8' : 'rgba(200,208,255,0.55)');
  });
  const leftControls = ['WASD / ARROWS — MOVE', 'MOUSE — AIM · CLICK — FIRE', 'SPACE / RIGHT-CLICK — SWAP'];
  const rightControls = ['SHIFT — DASH (KILLS ON CONTACT)', 'E / B — BOMB · Q / F — POLARITY NOVA', '1/2/3 — PICK UPGRADE · P — PAUSE · R — RESTART'];
  leftControls.forEach((line, i) => drawText(ctx, line, 430, 440 + i * 26, bf(15), '#dfe6ff')); rightControls.forEach((line, i) => drawText(ctx, line, 870, 440 + i * 26, bf(15), '#dfe6ff'));
  centerText(ctx, '12 ENEMY KINDS · 8 BOSSES · 12 POWER-UPS · 40 FEATS · 6 EVENTS · 40 UPGRADES · 4 MODES', 532, hf(18), ARENA_STYLE.gold);
  if (Math.sin(view.clock * 3.4) > -0.25) { centerText(ctx, '◀ ▶ PICK MODE · CLICK OR PRESS ENTER TO PLAY', 574, hf(26), '#ffffff'); }
  centerText(ctx, 'BOSSES: CROWN · HELIX · MAW · PRISM · ECLIPSE · SERPENT · BASTION · CONDUCTOR', 622, bf(14), ARENA_STYLE.hudDim);
}
function drawLegendGlyph(ctx, x, y, polarity, kind) {
  const style = POLARITY_STYLE[polarity]; ctx.save(); ctx.translate(x, y); ctx.fillStyle = style.main; ctx.shadowColor = style.glow; ctx.shadowBlur = 12;
  if (kind === 'dart') {
    shipPath(ctx, 1.05); ctx.fill();
  } else {
    polygon(ctx, 0, 0, 19, 4, Math.PI / 4); ctx.fill(); ctx.fillStyle = style.bright; polygon(ctx, 0, 0, 10, 4, 0); ctx.fill();
  }
  ctx.restore(); ringStroke(ctx, x, y, 27, style.bright, 2);
}
function drawGameOver(ctx, state, view) {
  ctx.fillStyle = 'rgba(8,4,20,0.8)'; ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT); const modeDef = MODES.find((m) => m.id === state.mode) || MODES[0];
  centerText(ctx, state.mode === 'blitz' ? "TIME'S UP" : 'GAME OVER', 62, hf(64), '#ff5b74'); centerText(ctx, modeDef.name + ' — FINAL SCORE', 112, bf(17), ARENA_STYLE.hudDim);
  centerText(ctx, formatScore(state.finalScore), 152, hf(62), ARENA_STYLE.gold);
  centerText(ctx, state.finalScore >= state.best && state.finalScore > 0 ? 'NEW ' + modeDef.name + ' BEST!' : modeDef.name + ' BEST ' + formatScore(state.best), 192, hf(18), state.finalScore >= state.best && state.finalScore > 0 ? '#52ffa8' : ARENA_STYLE.hudDim);
  const stats = [
    state.mode === 'bossrush' ? ['BOSSES DOWN', String(state.bossesDown)] : state.mode === 'blitz' ? ['KILLS / 60s', String(state.kills)] : ['WAVE REACHED', String(state.wave)],
    state.mode === 'blitz' ? ['GRAZES', String(state.grazes)] : ['KILLS', String(state.kills)],
    ['MAX CHAIN', '×' + state.maxMultiplier],
    state.mode === 'endless' || state.mode === 'iron' ? ['UPGRADES', totalUpgradeLevels(state) + '/' + UPGRADE_LEVELS] : ['NOVAS FIRED', String(state.ultimatesUsed)],
  ];
  stats.forEach((pair, i) => {
    const x = 340 + i * 200; ctx.fillStyle = 'rgba(255,255,255,0.07)'; roundedRect(ctx, x - 86, 214, 172, 76, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(160,170,255,0.35)'; ctx.lineWidth = 1; ctx.stroke(); drawText(ctx, pair[1], x, 242, hf(30), '#ffffff'); drawText(ctx, pair[0], x, 270, bf(12), ARENA_STYLE.hudDim);
  });
  centerText(ctx, 'FEATS ' + state.featsEarned.length + '/' + FEATS.length, 316, hf(19), ARENA_STYLE.gold);
  FEATS.forEach((feat, i) => {
    const earned = state.featsEarned.includes(feat.id); const column = Math.floor(i / 10); const row = i % 10; const x = 150 + column * 265;
    const y = 342 + row * 20; drawText(ctx, (earned ? '★ ' : '☆ ') + feat.name, x, y, bf(13), earned ? '#ffe9a8' : 'rgba(200,208,255,0.45)', 'left');
  });
  if (state.lastDeathCause) { centerText(ctx, 'LAST HULL LOSS — ' + state.lastDeathCause, 548, hf(18), '#ff8fa3'); }
  if (Math.sin(view.clock * 3.4) > -0.25) { centerText(ctx, 'PRESS R TO RETRY ' + modeDef.name, 586, hf(26), '#ffffff'); }
  centerText(ctx, 'ESC — MODE SELECT · MATCH THE COLOUR · GRAZE FOR THE CHAIN · DASH THROUGH TO KILL', 622, bf(13), ARENA_STYLE.hudDim); void view;
}
