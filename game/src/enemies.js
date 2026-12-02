// Enemy roster and wave composition: twelve kinds unlock one at a time, eight spawn formations rotate by wave, elites roll from wave 6 (Champions from wave 15), eight bosses every fifth wave.
import {
  ARENA_HEIGHT, ARENA_MARGIN, ARENA_WIDTH, BOSS_EVERY_WAVES, BOSS_ROSTER,
  ELITE_TUNING, POLARITY_AMBER, POLARITY_CYAN,
} from './config.js';
export function isBossWave(wave, mode) { if (mode === 'bossrush') return true; return wave % BOSS_EVERY_WAVES === 0; }
export function bossForWave(wave, mode) {
  const index = mode === 'bossrush' ? wave - 1 : Math.floor(wave / BOSS_EVERY_WAVES) - 1;
  return BOSS_ROSTER[((index % BOSS_ROSTER.length) + BOSS_ROSTER.length) % BOSS_ROSTER.length];
}
const UNLOCK_ORDER = ['dart', 'weaver', 'orbiter', 'splitter', 'bulwark', 'lancer', 'sniper', 'turret', 'mirror', 'mine', 'carrier', 'spitter'];
export function unlockedKinds(wave) { return UNLOCK_ORDER.slice(0, Math.min(UNLOCK_ORDER.length, Math.max(1, wave))); }
function pickKind(rng, wave) {
  const kinds = unlockedKinds(wave); const weights = { dart: 34, weaver: 18, orbiter: 13, splitter: 9, bulwark: 6, lancer: 9, sniper: 7, turret: 6, mirror: 7, mine: 7, carrier: 4, spitter: 7 }; let total = 0;
  for (const kind of kinds) total += weights[kind];
  let roll = rng.next() * total;
  for (const kind of kinds) {
    roll -= weights[kind]; if (roll <= 0) return kind;
  }
  return 'dart';
}
function edgePoint(rng, side) {
  const m = ARENA_MARGIN + 14; if (side === 0) return { x: rng.range(m, ARENA_WIDTH - m), y: m }; if (side === 1) return { x: ARENA_WIDTH - m, y: rng.range(m, ARENA_HEIGHT - m) };
  if (side === 2) return { x: rng.range(m, ARENA_WIDTH - m), y: ARENA_HEIGHT - m };
  return { x: m, y: rng.range(m, ARENA_HEIGHT - m) };
}
function ringPoint(index, count) {
  const angle = (index / Math.max(1, count)) * Math.PI * 2 - Math.PI / 2; const rx = ARENA_WIDTH / 2 - ARENA_MARGIN - 30; const ry = ARENA_HEIGHT / 2 - ARENA_MARGIN - 30;
  return { x: ARENA_WIDTH / 2 + Math.cos(angle) * rx, y: ARENA_HEIGHT / 2 + Math.sin(angle) * ry };
}
const CX = ARENA_WIDTH / 2; const CY = ARENA_HEIGHT / 2;
const FORMATION_POINTS = [ // [point, spawn delay] per formation index
  (rng, i, budget) => [ringPoint(i, budget), 0.24], // RING
  (rng, i) => [edgePoint(rng, i % 2 === 0 ? 3 : 1), rng.range(0.2, 0.45)], // SIDES
  (rng, i) => { const a = i * 0.62; return [{ x: CX + Math.cos(a) * (CX - ARENA_MARGIN - 24), y: CY + Math.sin(a) * (CY - ARENA_MARGIN - 24) }, 0.18]; }, // SPIRAL
  (rng) => [edgePoint(rng, rng.int(0, 3)), rng.range(0.22, 0.65)], // EDGES
  (rng, i, budget, m) => { const c = i % 4; return [{ x: c % 2 === 0 ? m : ARENA_WIDTH - m, y: c < 2 ? m : ARENA_HEIGHT - m }, 0.3]; }, // CORNERS
  (rng, i, budget, m) => [{ x: m + (Math.floor(i / 2) % 10) * ((ARENA_WIDTH - m * 2) / 9), y: i % 2 === 0 ? m : ARENA_HEIGHT - m }, 0.26], // COLUMNS
  (rng, i, budget, m) => [{ x: i % 2 === 0 ? m : ARENA_WIDTH - m, y: CY + rng.range(-160, 160) }, 0.16], // PINCER
  (rng, i, budget, m) => { const a = (i % 4) * Math.PI / 2 - Math.PI / 2; return [{ x: CX + Math.cos(a) * (CX - m), y: CY + Math.sin(a) * (CY - m) }, 0.22]; }, // CROSS
];
export function buildWaveQueue(wave, rng, mode) {
  const queue = [];
  if (isBossWave(wave, mode)) {
    const escorts = mode === 'bossrush' ? 3 + Math.min(6, wave) : 4 + Math.floor(wave / 5) * 2;
    for (let i = 0; i < escorts; i++) {
      const point = edgePoint(rng, rng.int(0, 3));
      queue.push({ kind: i % 3 === 2 && wave >= 3 ? 'weaver' : 'dart', polarity: rng.chance(0.5) ? POLARITY_AMBER : POLARITY_CYAN, x: point.x, y: point.y, delay: rng.range(1.0, 2.2), elite: false });
    }
    return queue;
  }
  const budget = (8 + wave * 4) + (mode === 'blitz' ? 8 : 0);
  const pattern = wave % 8; // FORMATIONS[pattern]: RING SIDES SPIRAL EDGES CORNERS COLUMNS PINCER CROSS
  const caps = { // per-wave caps for heavy kinds, with fallbacks
    bulwark: [wave >= 5 ? 1 + Math.floor(wave / 4) : 0, 'splitter'], turret: [wave >= 8 ? 1 + Math.floor(wave / 6) : 0, 'weaver'],
    carrier: [wave >= 11 ? 1 + Math.floor(wave / 6) : 0, 'splitter'], mine: [wave >= 10 ? 2 + Math.floor(wave / 5) : 0, 'dart'],
  };
  const m = ARENA_MARGIN + 40;
  for (let i = 0; i < budget; i++) {
    let kind = pickKind(rng, wave); const cap = caps[kind];
    if (cap) { if (cap[0] <= 0) kind = cap[1]; else cap[0]--; }
    const [point, delay0] = FORMATION_POINTS[pattern](rng, i, budget, m); let delay = delay0; if (mode === 'blitz') delay *= 0.55; const polarity = (i + (rng.chance(0.3) ? 1 : 0)) % 2 === 0 ? POLARITY_AMBER : POLARITY_CYAN; let elite = 0;
    if (wave >= ELITE_TUNING.fromWave && kind !== 'dart' && kind !== 'turret' && kind !== 'mine' && rng.chance(ELITE_TUNING.chance)) {
      elite = wave >= ELITE_TUNING.championFromWave && rng.chance(ELITE_TUNING.championChance) ? 2 : 1;
    }
    queue.push({ kind, polarity, x: point.x, y: point.y, delay, elite });
  }
  return queue;
}
export function bossHitPoints(wave, mode) { if (mode === 'bossrush') return 58 + wave * 11; return 64 + wave * 9; }
