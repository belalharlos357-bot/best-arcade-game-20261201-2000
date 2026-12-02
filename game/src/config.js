// POLARITY DRIFT — shared tuning: arena size, the two polarity colours, player
// numbers, the enemy stat table, power-ups, feats and the boss roster every
// other module reads from.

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
  violet: '#b45cff',
};

export const PLAYER_TUNING = {
  radius: 12,
  speed: 312,
  fireInterval: 0.125,
  bulletSpeed: 760,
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
  grazeRadius: 50,
  chainWindow: 4.0,
  chainPerStep: 3, // chain points needed per multiplier step
  maxMultiplier: 9,
  magnetRadius: 125,
  pickupRadius: 25,
  perfectSwapWindow: 0.35, // swap then matching kill inside this pays a bonus
  perfectSwapBonus: 30,
};

// Timed power-ups. RAPID and TWIN change the gun, MAGNET widens pickup pull,
// AEGIS is a one-hit shield that persists until it saves the hull.
export const POWERUP_TUNING = {
  rapid: { label: 'RAPID', seconds: 8, fireScale: 0.55, color: '#ffd76a' },
  twin: { label: 'TWIN', seconds: 8, color: '#7dffce' },
  aegis: { label: 'AEGIS', seconds: 0, color: '#ffffff' },
  magnet: { label: 'MAGNET', seconds: 10, radiusScale: 3, color: '#ff9de2' },
};
export const POWERUP_KINDS = ['rapid', 'twin', 'aegis', 'magnet'];

export const ENEMY_STATS = {
  dart: { hp: 1, radius: 15, speed: 172, score: 50, label: 'DART' },
  weaver: { hp: 2, radius: 17, speed: 126, score: 80, label: 'WEAVER' },
  orbiter: { hp: 2, radius: 17, speed: 152, score: 100, label: 'ORBITER' },
  splitter: { hp: 3, radius: 24, speed: 74, score: 120, label: 'SPLITTER' },
  bulwark: { hp: 8, radius: 34, speed: 45, score: 300, label: 'BULWARK' },
  lancer: { hp: 2, radius: 17, speed: 96, score: 130, label: 'LANCER' },
  crown: { hp: 70, radius: 58, speed: 60, score: 3000, label: 'CROWN OF STATIC' },
  helixCore: { hp: 40, radius: 30, speed: 0, score: 1500, label: 'TWIN HELIX' },
  maw: { hp: 85, radius: 62, speed: 52, score: 3500, label: 'VIOLET MAW' },
};

export const DEATH_CAUSES = {
  dart: 'HULL BREACHED BY A DART',
  weaver: 'SHREDDED BY A WEAVER',
  orbiter: 'CAUGHT BY AN ORBITER DIVE',
  splitter: 'CRUSHED BY A SPLITTER',
  bulwark: 'CAUGHT IN BULWARK FIRE',
  lancer: 'RUN THROUGH BY A LANCER',
  crown: 'SILENCED BY THE CROWN OF STATIC',
  helixCore: 'UNRAVELLED BY THE TWIN HELIX',
  helixBeam: 'SLICED BY THE HELIX BEAM',
  maw: 'SWALLOWED BY THE VIOLET MAW',
  bullet: 'HULL BREACHED BY ENEMY FIRE',
};

// Bosses rotate every fifth wave: Crown, Helix, Maw, then again harder.
export const BOSS_ROSTER = [
  { kind: 'crown', name: 'CROWN OF STATIC', subtitle: 'MATCH ITS RINGS OR BE SILENCED' },
  { kind: 'helix', name: 'THE TWIN HELIX', subtitle: 'TWO CORES, TWO COLOURS, ONE BEAM' },
  { kind: 'maw', name: 'VIOLET MAW', subtitle: 'IT SHIFTS COLOUR — SWAP WITH IT' },
];

export const ELITE_TUNING = {
  fromWave: 6,
  chance: 0.12,
  hpScale: 2.2,
  radiusScale: 1.28,
  speedScale: 0.9,
  scoreScale: 3,
};

// Twelve feats: small named goals that reward the risky play the scoring pays
// for. `need` reads a counter off the run state (see world.js featProgress).
export const FEATS = [
  { id: 'firstBlood', name: 'FIRST BLOOD', hint: 'Score your first kill', counter: 'kills', need: 1 },
  { id: 'chain5', name: 'CHAIN ×5', hint: 'Reach a ×5 chain', counter: 'maxMultiplier', need: 5 },
  { id: 'chain9', name: 'CHAIN ×9', hint: 'Max the chain at ×9', counter: 'maxMultiplier', need: 9 },
  { id: 'flawless', name: 'FLAWLESS WAVE', hint: 'Clear a wave untouched', counter: 'flawlessWaves', need: 1 },
  { id: 'dashKiller', name: 'DASH KILLER', hint: '10 dash kills', counter: 'dashKills', need: 10 },
  { id: 'grazeMaster', name: 'GRAZE MASTER', hint: 'Graze danger 50 times', counter: 'grazes', need: 50 },
  { id: 'breaker', name: 'POLARITY BREAKER', hint: '25 matching-colour kills', counter: 'polarityBreaks', need: 25 },
  { id: 'perfectSwap', name: 'PERFECT SWAP ×5', hint: 'Swap-kill within a blink, 5 times', counter: 'perfectSwaps', need: 5 },
  { id: 'bossDown', name: 'BOSS DOWN', hint: 'Destroy a boss', counter: 'bossesDown', need: 1 },
  { id: 'tripleCrown', name: 'TRIPLE CROWN', hint: 'Destroy 3 bosses', counter: 'bossesDown', need: 3 },
  { id: 'centurion', name: 'CENTURION', hint: '100 kills in one run', counter: 'kills', need: 100 },
  { id: 'sixFigures', name: 'SIX FIGURES', hint: 'Score 100,000', counter: 'score', need: 100000 },
];

export const BOSS_EVERY_WAVES = 5;
export const MAX_ACTIVE_ENEMIES = 30;
export const SPAWN_TELEGRAPH_SECONDS = 0.5;
export const INTERMISSION_SECONDS = 2.2;
export const SIM_STEP = 1 / 60;
