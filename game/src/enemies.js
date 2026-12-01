// Enemy roster and wave composition for POLARITY DRIFT: which shapes join at which
// wave, how a wave's spawn budget is spent, and the four readable spawn patterns
// (edge ring, pincer streams, spiral stream, mixed edges) that escalate the fight.

import {
  ARENA_HEIGHT,
  ARENA_MARGIN,
  ARENA_WIDTH,
  BOSS_EVERY_WAVES,
  POLARITY_AMBER,
  POLARITY_CYAN,
} from './config.js';

export function isBossWave(wave) {
  return wave % BOSS_EVERY_WAVES === 0;
}

// Which enemy kinds a wave may field. New shapes arrive one at a time so the player
// learns each silhouette before the mix gets dense.
export function unlockedKinds(wave) {
  const kinds = ['dart'];
  if (wave >= 2) kinds.push('weaver');
  if (wave >= 3) kinds.push('orbiter');
  if (wave >= 4) kinds.push('splitter');
  if (wave >= 5) kinds.push('bulwark');
  return kinds;
}

// Weighted pick so darts stay the backbone while heavies stay special.
function pickKind(rng, wave) {
  const kinds = unlockedKinds(wave);
  const weights = { dart: 46, weaver: 22, orbiter: 16, splitter: 10, bulwark: 6 };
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
  return {
    x: ARENA_WIDTH / 2 + Math.cos(angle) * rx,
    y: ARENA_HEIGHT / 2 + Math.sin(angle) * ry,
  };
}

// Builds one wave's spawn queue: a list of { kind, polarity, x, y, delay } the world
// drains over time. Patterns rotate by wave so each wave reads differently at a glance.
export function buildWaveQueue(wave, rng) {
  const queue = [];
  if (isBossWave(wave)) {
    // Boss waves trickle a light dart escort; the crown itself is spawned by the world.
    const escorts = 4 + Math.floor(wave / 5) * 2;
    for (let i = 0; i < escorts; i++) {
      const point = edgePoint(rng, rng.int(0, 3));
      queue.push({
        kind: 'dart',
        polarity: rng.chance(0.5) ? POLARITY_AMBER : POLARITY_CYAN,
        x: point.x,
        y: point.y,
        delay: rng.range(1.2, 2.4),
      });
    }
    return queue;
  }

  const budget = 6 + wave * 3;
  const pattern = wave % 4;
  let bulwarksLeft = wave >= 5 ? 1 + Math.floor(wave / 4) : 0;

  for (let i = 0; i < budget; i++) {
    let kind = pickKind(rng, wave);
    if (kind === 'bulwark') {
      if (bulwarksLeft <= 0) kind = 'splitter';
      else bulwarksLeft--;
    }
    let point;
    let delay;
    if (pattern === 0) {
      point = ringPoint(i, budget);
      delay = 0.3;
    } else if (pattern === 1) {
      point = edgePoint(rng, i % 2 === 0 ? 3 : 1);
      delay = rng.range(0.25, 0.55);
    } else if (pattern === 2) {
      const angle = i * 0.62;
      const rx = ARENA_WIDTH / 2 - ARENA_MARGIN - 24;
      const ry = ARENA_HEIGHT / 2 - ARENA_MARGIN - 24;
      point = {
        x: ARENA_WIDTH / 2 + Math.cos(angle) * rx,
        y: ARENA_HEIGHT / 2 + Math.sin(angle) * ry,
      };
      delay = 0.22;
    } else {
      point = edgePoint(rng, rng.int(0, 3));
      delay = rng.range(0.3, 0.8);
    }
    // Polarity alternates with a jitter so both colours are always on screen and the
    // swap button stays in the player's hand.
    const polarity = (i + (rng.chance(0.3) ? 1 : 0)) % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN;
    queue.push({ kind, polarity, x: point.x, y: point.y, delay });
  }
  return queue;
}

// The crown's hit points grow with each appearance so later boss waves stay tense.
export function bossHitPoints(wave) {
  return 64 + wave * 9;
}
