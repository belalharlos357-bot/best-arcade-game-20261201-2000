// Enemy roster and wave composition: nine kinds unlock one at a time, four
// spawn patterns rotate by wave, elites roll from wave 6, and five bosses
// rotate every fifth wave (every wave in Boss Rush).

import {
  ARENA_HEIGHT, ARENA_MARGIN, ARENA_WIDTH, BOSS_EVERY_WAVES, BOSS_ROSTER,
  ELITE_TUNING, POLARITY_AMBER, POLARITY_CYAN,
} from './config.js';

export function isBossWave(wave, mode) {
  if (mode === 'bossrush') return true;
  return wave % BOSS_EVERY_WAVES === 0;
}

// Crown on 5, Helix on 10, Maw on 15, Prism on 20, Eclipse on 25, then the
// roster repeats harder. Boss Rush fields roster[wave-1] every wave.
export function bossForWave(wave, mode) {
  const index = mode === 'bossrush' ? wave - 1 : Math.floor(wave / BOSS_EVERY_WAVES) - 1;
  return BOSS_ROSTER[((index % BOSS_ROSTER.length) + BOSS_ROSTER.length) % BOSS_ROSTER.length];
}

export function unlockedKinds(wave) {
  const kinds = ['dart'];
  if (wave >= 2) kinds.push('weaver');
  if (wave >= 3) kinds.push('orbiter');
  if (wave >= 4) kinds.push('splitter');
  if (wave >= 5) kinds.push('bulwark');
  if (wave >= 6) kinds.push('lancer');
  if (wave >= 7) kinds.push('sniper');
  if (wave >= 8) kinds.push('turret');
  if (wave >= 9) kinds.push('mirror');
  return kinds;
}

function pickKind(rng, wave) {
  const kinds = unlockedKinds(wave);
  const weights = { dart: 36, weaver: 19, orbiter: 14, splitter: 9, bulwark: 6, lancer: 9, sniper: 7, turret: 6, mirror: 7 };
  let total = 0;
  for (const kind of kinds) total += weights[kind];
  let roll = rng.next() * total;
  for (const kind of kinds) {
    roll -= weights[kind];
    if (roll <= 0) return kind;
  }
  return 'dart';
}

function edgePoint(rng, side) {
  const m = ARENA_MARGIN + 14;
  if (side === 0) return { x: rng.range(m, ARENA_WIDTH - m), y: m };
  if (side === 1) return { x: ARENA_WIDTH - m, y: rng.range(m, ARENA_HEIGHT - m) };
  if (side === 2) return { x: rng.range(m, ARENA_WIDTH - m), y: ARENA_HEIGHT - m };
  return { x: m, y: rng.range(m, ARENA_HEIGHT - m) };
}

function ringPoint(index, count) {
  const angle = (index / Math.max(1, count)) * Math.PI * 2 - Math.PI / 2;
  const rx = ARENA_WIDTH / 2 - ARENA_MARGIN - 30;
  const ry = ARENA_HEIGHT / 2 - ARENA_MARGIN - 30;
  return { x: ARENA_WIDTH / 2 + Math.cos(angle) * rx, y: ARENA_HEIGHT / 2 + Math.sin(angle) * ry };
}

export function buildWaveQueue(wave, rng, mode) {
  const queue = [];
  if (isBossWave(wave, mode)) {
    const escorts = mode === 'bossrush' ? 3 + Math.min(6, wave) : 4 + Math.floor(wave / 5) * 2;
    for (let i = 0; i < escorts; i++) {
      const point = edgePoint(rng, rng.int(0, 3));
      queue.push({
        kind: i % 3 === 2 && wave >= 3 ? 'weaver' : 'dart',
        polarity: rng.chance(0.5) ? POLARITY_AMBER : POLARITY_CYAN,
        x: point.x, y: point.y, delay: rng.range(1.0, 2.2), elite: false,
      });
    }
    return queue;
  }
  // Blitz runs hotter: bigger budgets so the 60 s clock always has targets.
  const budget = (8 + wave * 4) + (mode === 'blitz' ? 8 : 0);
  const pattern = wave % 4;
  let bulwarksLeft = wave >= 5 ? 1 + Math.floor(wave / 4) : 0;
  let turretsLeft = wave >= 8 ? 1 + Math.floor(wave / 6) : 0;

  for (let i = 0; i < budget; i++) {
    let kind = pickKind(rng, wave);
    if (kind === 'bulwark') {
      if (bulwarksLeft <= 0) kind = 'splitter';
      else bulwarksLeft--;
    }
    if (kind === 'turret') {
      if (turretsLeft <= 0) kind = 'weaver';
      else turretsLeft--;
    }
    let point;
    let delay;
    if (pattern === 0) {
      point = ringPoint(i, budget);
      delay = 0.24;
    } else if (pattern === 1) {
      point = edgePoint(rng, i % 2 === 0 ? 3 : 1);
      delay = rng.range(0.2, 0.45);
    } else if (pattern === 2) {
      const angle = i * 0.62;
      const rx = ARENA_WIDTH / 2 - ARENA_MARGIN - 24;
      const ry = ARENA_HEIGHT / 2 - ARENA_MARGIN - 24;
      point = { x: ARENA_WIDTH / 2 + Math.cos(angle) * rx, y: ARENA_HEIGHT / 2 + Math.sin(angle) * ry };
      delay = 0.18;
    } else {
      point = edgePoint(rng, rng.int(0, 3));
      delay = rng.range(0.22, 0.65);
    }
    if (mode === 'blitz') delay *= 0.55;
    const polarity = (i + (rng.chance(0.3) ? 1 : 0)) % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN;
    const elite = wave >= ELITE_TUNING.fromWave && kind !== 'dart' && kind !== 'turret' && rng.chance(ELITE_TUNING.chance);
    queue.push({ kind, polarity, x: point.x, y: point.y, delay, elite });
  }
  return queue;
}

// Boss HP grows with each appearance; Boss Rush scales by rush depth instead.
export function bossHitPoints(wave, mode) {
  if (mode === 'bossrush') return 58 + wave * 11;
  return 64 + wave * 9;
}
