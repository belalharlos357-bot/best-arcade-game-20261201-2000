// POLARITY DRIFT — shared tuning: arena, the two polarity colours, player
// numbers, nine enemy kinds, five bosses, eight power-ups, 24 feats, three
// modes and four arena events. Every other module reads from here.

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const ARENA_MARGIN = 26;

export const POLARITY_AMBER = 0;
export const POLARITY_CYAN = 1;

export const POLARITY_STYLE = [
  { name: 'AMBER', main: '#ffa51f', bright: '#ffd76a', deep: '#b35c00', glow: 'rgba(255,165,31,0.55)' },
  { name: 'CYAN', main: '#22c8ff', bright: '#a5ecff', deep: '#006f9e', glow: 'rgba(34,200,255,0.55)' },
];

export const ARENA_STYLE = {
  voidTop: '#0a0d2b', voidBottom: '#170f3d',
  ring: 'rgba(120,130,255,0.13)', ringBright: 'rgba(160,170,255,0.22)',
  border: '#4d5bd8', star: '#cdd6ff', hudText: '#f4f6ff', hudDim: '#9aa6d8',
  danger: '#ff3b57', gold: '#ffd76a', shard: '#52ffa8', bomb: '#c792ff', violet: '#b45cff',
};

export const PLAYER_TUNING = {
  radius: 12, speed: 312, fireInterval: 0.125, bulletSpeed: 760, bulletLife: 1.1,
  dashTime: 0.16, dashSpeedScale: 3.3, dashCooldown: 1.35,
  respawnInvulnerable: 2.0, respawnDelay: 1.1,
  startLives: 3, maxLives: 5, startBombs: 2, maxBombs: 5, shardsPerLife: 4,
  grazeRadius: 50, chainWindow: 4.0, chainPerStep: 3, maxMultiplier: 9,
  magnetRadius: 125, pickupRadius: 25,
  perfectSwapWindow: 0.35, perfectSwapBonus: 30,
};

// Eight power-ups. RAPID/TWIN/SCATTER shape the gun, CHRONO slows every foe
// and bullet, ARC chains hits to a neighbour, AEGIS and PHOENIX absorb fatal
// hits (PHOENIX recharges for a second save), MAGNET widens pickup pull.
export const POWERUP_TUNING = {
  rapid: { label: 'RAPID', seconds: 8, fireScale: 0.55, color: '#ffd76a' },
  twin: { label: 'TWIN', seconds: 8, color: '#7dffce' },
  aegis: { label: 'AEGIS', seconds: 0, color: '#ffffff' },
  magnet: { label: 'MAGNET', seconds: 10, radiusScale: 3, color: '#ff9de2' },
  scatter: { label: 'SCATTER', seconds: 9, color: '#ffb36b' },
  chrono: { label: 'CHRONO', seconds: 6, slowScale: 0.45, color: '#9be7ff' },
  arc: { label: 'ARC', seconds: 9, chainRange: 150, color: '#c792ff' },
  phoenix: { label: 'PHOENIX', seconds: 0, color: '#ff8a5c' },
};
export const POWERUP_KINDS = ['rapid', 'twin', 'aegis', 'magnet', 'scatter', 'chrono', 'arc', 'phoenix'];

export const ENEMY_STATS = {
  dart: { hp: 1, radius: 15, speed: 172, score: 50, label: 'DART' },
  weaver: { hp: 2, radius: 17, speed: 126, score: 80, label: 'WEAVER' },
  orbiter: { hp: 2, radius: 17, speed: 152, score: 100, label: 'ORBITER' },
  splitter: { hp: 3, radius: 24, speed: 74, score: 120, label: 'SPLITTER' },
  bulwark: { hp: 8, radius: 34, speed: 45, score: 300, label: 'BULWARK' },
  lancer: { hp: 2, radius: 17, speed: 96, score: 130, label: 'LANCER' },
  sniper: { hp: 3, radius: 16, speed: 108, score: 180, label: 'SNIPER' },
  turret: { hp: 5, radius: 22, speed: 34, score: 220, label: 'VORTEX TURRET' },
  mirror: { hp: 3, radius: 17, speed: 150, score: 200, label: 'MIRROR' },
  crown: { hp: 70, radius: 58, speed: 60, score: 3000, label: 'CROWN OF STATIC' },
  helixCore: { hp: 40, radius: 30, speed: 0, score: 1500, label: 'TWIN HELIX' },
  maw: { hp: 85, radius: 62, speed: 52, score: 3500, label: 'VIOLET MAW' },
  prism: { hp: 95, radius: 56, speed: 46, score: 4000, label: 'PRISM WARDEN' },
  eclipse: { hp: 110, radius: 64, speed: 40, score: 4500, label: 'ECLIPSE ENGINE' },
};

export const DEATH_CAUSES = {
  dart: 'HULL BREACHED BY A DART', weaver: 'SHREDDED BY A WEAVER',
  orbiter: 'CAUGHT BY AN ORBITER DIVE', splitter: 'CRUSHED BY A SPLITTER',
  bulwark: 'CAUGHT IN BULWARK FIRE', lancer: 'RUN THROUGH BY A LANCER',
  sniper: 'PICKED OFF BY A SNIPER', turret: 'CAUGHT IN THE VORTEX SPIRAL',
  mirror: 'OUTFOXED BY YOUR MIRROR',
  crown: 'SILENCED BY THE CROWN OF STATIC', helixCore: 'UNRAVELLED BY THE TWIN HELIX',
  helixBeam: 'SLICED BY THE HELIX BEAM', maw: 'SWALLOWED BY THE VIOLET MAW',
  prism: 'SHATTERED BY THE PRISM WARDEN', eclipse: 'ECLIPSED BY THE ENGINE',
  bullet: 'HULL BREACHED BY ENEMY FIRE',
};

// Five bosses rotate: Crown, Helix, Maw, Prism, Eclipse, then again harder.
export const BOSS_ROSTER = [
  { kind: 'crown', name: 'CROWN OF STATIC', subtitle: 'MATCH ITS RINGS OR BE SILENCED' },
  { kind: 'helix', name: 'THE TWIN HELIX', subtitle: 'TWO CORES, TWO COLOURS, ONE BEAM' },
  { kind: 'maw', name: 'VIOLET MAW', subtitle: 'IT SHIFTS COLOUR — SWAP WITH IT' },
  { kind: 'prism', name: 'PRISM WARDEN', subtitle: 'DODGE THE ROTATING CROSS' },
  { kind: 'eclipse', name: 'ECLIPSE ENGINE', subtitle: 'THREAD THE GAP IN ITS WALLS' },
];

// Three modes, picked on the title screen with 1/2/3 or ◀ ▶.
export const MODES = [
  { id: 'endless', name: 'ENDLESS', tag: 'SURVIVE THE WAVES' },
  { id: 'bossrush', name: 'BOSS RUSH', tag: 'FIVE BOSSES BACK TO BACK' },
  { id: 'blitz', name: 'BLITZ 60', tag: '60 SECONDS — SCORE OR BUST' },
];
export const BLITZ_SECONDS = 60;

// Four arena events. From wave 4 every third wave rolls one in for ~12 s.
export const EVENTS = [
  { id: 'storm', name: 'POLARITY STORM', tag: 'EVERY FOE FLIPS COLOUR' },
  { id: 'ring', name: 'SHRINKING RING', tag: 'STAY INSIDE THE CIRCLE' },
  { id: 'rain', name: 'BULLET RAIN', tag: 'FIRE FALLS FROM ABOVE' },
  { id: 'gold', name: 'GOLD RUSH', tag: 'DOUBLE SCORE — GO LOUD' },
];
export const EVENT_SECONDS = 12;

export const ELITE_TUNING = { fromWave: 6, chance: 0.12, hpScale: 2.2, radiusScale: 1.28, speedScale: 0.9, scoreScale: 3 };

// 24 feats: named goals that reward the risky play the scoring pays for.
export const FEATS = [
  { id: 'firstBlood', name: 'FIRST BLOOD', hint: 'Score your first kill', counter: 'kills', need: 1 },
  { id: 'chain5', name: 'CHAIN ×5', hint: 'Reach a ×5 chain', counter: 'maxMultiplier', need: 5 },
  { id: 'chain9', name: 'CHAIN ×9', hint: 'Max the chain at ×9', counter: 'maxMultiplier', need: 9 },
  { id: 'flawless', name: 'FLAWLESS WAVE', hint: 'Clear a wave untouched', counter: 'flawlessWaves', need: 1 },
  { id: 'dashKiller', name: 'DASH KILLER', hint: '10 dash kills', counter: 'dashKills', need: 10 },
  { id: 'grazeMaster', name: 'GRAZE MASTER', hint: '50 grazes', counter: 'grazes', need: 50 },
  { id: 'breaker', name: 'POLARITY BREAKER', hint: '25 colour-matched kills', counter: 'polarityBreaks', need: 25 },
  { id: 'perfectSwap', name: 'PERFECT SWAP ×5', hint: '5 blink swap-kills', counter: 'perfectSwaps', need: 5 },
  { id: 'bossDown', name: 'BOSS DOWN', hint: 'Destroy a boss', counter: 'bossesDown', need: 1 },
  { id: 'tripleCrown', name: 'TRIPLE CROWN', hint: 'Destroy 3 bosses', counter: 'bossesDown', need: 3 },
  { id: 'centurion', name: 'CENTURION', hint: '100 kills in one run', counter: 'kills', need: 100 },
  { id: 'sixFigures', name: 'SIX FIGURES', hint: 'Score 100,000', counter: 'score', need: 100000 },
  { id: 'swapArtist', name: 'SWAP ARTIST', hint: '25 swaps', counter: 'swaps', need: 25 },
  { id: 'swapMaster', name: 'SWAP MASTER', hint: '75 swaps', counter: 'swaps', need: 75 },
  { id: 'bombSquad', name: 'BOMB SQUAD', hint: '3 bombs detonated', counter: 'bombsUsed', need: 3 },
  { id: 'powerHog', name: 'POWER HOG', hint: 'Collect 5 power-ups', counter: 'powerupsTaken', need: 5 },
  { id: 'eliteHunter', name: 'ELITE HUNTER', hint: 'Destroy 5 elites', counter: 'elitesDown', need: 5 },
  { id: 'eventSurvivor', name: 'STORM SURVIVOR', hint: 'Outlast 2 arena events', counter: 'eventsSurvived', need: 2 },
  { id: 'stormChaser', name: 'STORM CHASER', hint: '15 event kills', counter: 'eventKills', need: 15 },
  { id: 'dashMaster', name: 'DASH MASTER', hint: '25 dash kills', counter: 'dashKills', need: 25 },
  { id: 'grazeGod', name: 'GRAZE GOD', hint: '150 grazes', counter: 'grazes', need: 150 },
  { id: 'breakerElite', name: 'BREAKER ELITE', hint: '100 colour-matched kills', counter: 'polarityBreaks', need: 100 },
  { id: 'bossSlayer', name: 'BOSS SLAYER', hint: 'Destroy 5 bosses', counter: 'bossesDown', need: 5 },
  { id: 'quarterMillion', name: 'QUARTER MILLION', hint: 'Score 250,000', counter: 'score', need: 250000 },
];

export const BOSS_EVERY_WAVES = 5;
export const MAX_ACTIVE_ENEMIES = 30;
export const SPAWN_TELEGRAPH_SECONDS = 0.5;
export const INTERMISSION_SECONDS = 2.2;
export const SIM_STEP = 1 / 60;
