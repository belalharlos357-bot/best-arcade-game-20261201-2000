// Enemy roster and wave composition for POLARITY DRIFT: which shapes join at which
// wave, how a wave's spawn budget is spent, the four readable spawn patterns
// (edge ring, pincer streams, spiral stream, mixed edges), elite rolls, and the
// rotating boss roster that escalates the fight.

import {
  ARENA_HEIGHT,
  ARENA_MARGIN,
  ARENA_WIDTH,
  BOSS_EVERY_WAVES,
  BOSS_ROSTER,
  ELITE_TUNING,
  POLARITY_AMBER,
  POLARITY_CYAN,
} from './config.js';

export function isBossWave(wave) {
  return wave % BOSS_EVERY_WAVES === 0;
}

// Which boss a boss wave fields: Crown on 5, Helix on 10, Maw on 15, then the
// roster repeats with growing hit points.
export function bossForWave(wave) {
  const index = Math.floor(wave / BOSS_EVERY_WAVES) - 1;
  return BOSS_ROSTER[index % BOSS_ROSTER.length];
}

// Which enemy kinds a wave may field. New shapes arrive one at a time so the player
// learns each silhouette before the mix gets dense.
export function unlockedKinds(wave) {
  const kinds = ['dart'];
  if (wave >= 2) kinds.push('weaver');
  if (wave >= 3) kinds.push('orbiter');
  if (wave >= 4) kinds.push('splitter');
  if (wave >= 5) kinds.push('bulwark');
  if (wave >= 6) kinds.push('lancer');
  return kinds;
}

// Weighted pick so darts stay the backbone while heavies stay special.
function pickKind(rng, wave) {
  const kinds = unlockedKinds(wave);
  const weights = { dart: 42, weaver: 21, orbiter: 15, splitter: 10, bulwark: 6, lancer: 10 };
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

// Builds one wave's spawn queue: a list of { kind, polarity, x, y, delay, elite }
// the world drains over time. Patterns rotate by wave so each wave reads
// differently at a glance. From wave 6 a slice of the heavier kinds spawn as
// elites — bigger, tougher, worth triple, and carrying a power-up.
export function buildWaveQueue(wave, rng) {
  const queue = [];
  if (isBossWave(wave)) {
    // Boss waves trickle a light escort; the boss itself is spawned by the world.
    const escorts = 4 + Math.floor(wave / 5) * 2;
    for (let i = 0; i < escorts; i++) {
      const point = edgePoint(rng, rng.int(0, 3));
      queue.push({
        kind: i % 3 === 2 && wave >= 10 ? 'weaver' : 'dart',
        polarity: rng.chance(0.5) ? POLARITY_AMBER : POLARITY_CYAN,
        x: point.x,
        y: point.y,
        delay: rng.range(1.0, 2.2),
        elite: false,
      });
    }
    return queue;
  }

  const budget = 8 + wave * 4;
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
      delay = 0.24;
    } else if (pattern === 1) {
      point = edgePoint(rng, i % 2 === 0 ? 3 : 1);
      delay = rng.range(0.2, 0.45);
    } else if (pattern === 2) {
      const angle = i * 0.62;
      const rx = ARENA_WIDTH / 2 - ARENA_MARGIN - 24;
      const ry = ARENA_HEIGHT / 2 - ARENA_MARGIN - 24;
      point = {
        x: ARENA_WIDTH / 2 + Math.cos(angle) * rx,
        y: ARENA_HEIGHT / 2 + Math.sin(angle) * ry,
      };
      delay = 0.18;
    } else {
      point = edgePoint(rng, rng.int(0, 3));
      delay = rng.range(0.22, 0.65);
    }
    // Polarity alternates with a jitter so both colours are always on screen and the
    // swap button stays in the player's hand.
    const polarity = (i + (rng.chance(0.3) ? 1 : 0)) % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN;
    const elite = wave >= ELITE_TUNING.fromWave && kind !== 'dart' && rng.chance(ELITE_TUNING.chance);
    queue.push({ kind, polarity, x: point.x, y: point.y, delay, elite });
  }
  return queue;
}

// Boss hit points grow with each appearance so later boss waves stay tense.
export function bossHitPoints(wave) {
  return 64 + wave * 9;
}
