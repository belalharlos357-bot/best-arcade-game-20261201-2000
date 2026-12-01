// Seeded randomness for POLARITY DRIFT. The simulation never touches Math.random:
// every roll flows through one of these generators, so a seed plus an input script
// always replays the identical run (the bot test and the screenshot scenes rely on it).

export function createRng(seed) {
  const rng = {
    state: (seed >>> 0) || 0x9e3779b9,
    next() {
      // mulberry32: tiny, fast, good enough spread for spawn rolls.
      rng.state = (rng.state + 0x6d2b79f5) >>> 0;
      let t = rng.state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + rng.next() * (max - min);
    },
    int(min, maxInclusive) {
      return min + Math.floor(rng.next() * (maxInclusive - min + 1));
    },
    chance(probability) {
      return rng.next() < probability;
    },
    pick(list) {
      return list[Math.floor(rng.next() * list.length) % list.length];
    },
    sign() {
      return rng.next() < 0.5 ? -1 : 1;
    },
  };
  return rng;
}

// Small helpers shared by the simulation and the renderer.
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function formatScore(value) {
  return Math.floor(value).toLocaleString('en-US');
}
