// POLARITY DRIFT — shared tuning: arena size, the two polarity colours, player
// numbers and the enemy stat table every other module reads from.

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const ARENA_MARGIN = 26; // playfield inset from the canvas edge

export const POLARITY_AMBER = 0;
export const POLARITY_CYAN = 1;

// The whole game speaks two colours. Amber is warm gold-orange, cyan is electric
// blue; every sprite, bullet, ring and HUD chip uses exactly one of them.
export const POLARITY_STYLE = [
  { name: 'AMBER', main: '#ffa51f', bright: '#ffd76a', deep: '#b35c00', glow: 'rgba(255,165,31,0.55)' },
  { name: 'CYAN', main: '#22c8ff', bright: '#a5ecff', deep: '#006f9e', glow: 'rgba(34,200,255,0.55)' },
];

export const ARENA_STYLE = {
  voidTop: '#0a0d2b',
  voidBottom: '#170f3d',
  ring: 'rgba(120,130,255,0.13)',
  ringBright: 'rgba(160,170,255,0.22)',
  border: '#4d5bd8',
  star: '#cdd6ff',
  hudText: '#f4f6ff',
  hudDim: '#9aa6d8',
  danger: '#ff3b57',
  gold: '#ffd76a',
  shard: '#52ffa8',
  bomb: '#c792ff',
};

export const PLAYER_TUNING = {
  radius: 11,
  speed: 305,
  fireInterval: 0.125,
  bulletSpeed: 740,
  bulletLife: 1.1,
  dashTime: 0.16,
  dashSpeedScale: 3.3,
  dashCooldown: 1.35,
  respawnInvulnerable: 2.0,
  respawnDelay: 1.1,
  startLives: 3,
  maxLives: 5,
  startBombs: 2,
  maxBombs: 5,
  shardsPerLife: 4,
  grazeRadius: 48,
  chainWindow: 4.0,
  chainPerStep: 3, // chain points needed per multiplier step
  maxMultiplier: 9,
  magnetRadius: 120,
  pickupRadius: 24,
};

export const ENEMY_STATS = {
  dart: { hp: 1, radius: 13, speed: 168, score: 50, label: 'DART' },
  weaver: { hp: 2, radius: 15, speed: 122, score: 80, label: 'WEAVER' },
  orbiter: { hp: 2, radius: 15, speed: 150, score: 100, label: 'ORBITER' },
  splitter: { hp: 3, radius: 21, speed: 72, score: 120, label: 'SPLITTER' },
  bulwark: { hp: 8, radius: 31, speed: 44, score: 300, label: 'BULWARK' },
  crown: { hp: 70, radius: 54, speed: 60, score: 3000, label: 'CROWN OF STATIC' },
};

export const DEATH_CAUSES = {
  dart: 'HULL BREACHED BY A DART',
  weaver: 'SHREDDED BY A WEAVER',
  orbiter: 'CAUGHT BY AN ORBITER DIVE',
  splitter: 'CRUSHED BY A SPLITTER',
  bulwark: 'CAUGHT IN BULWARK FIRE',
  crown: 'SILENCED BY THE CROWN OF STATIC',
  bullet: 'HULL BREACHED BY ENEMY FIRE',
};

export const BOSS_EVERY_WAVES = 5;
export const MAX_ACTIVE_ENEMIES = 26;
export const SPAWN_TELEGRAPH_SECONDS = 0.5;
export const INTERMISSION_SECONDS = 2.2;
export const SIM_STEP = 1 / 60;
