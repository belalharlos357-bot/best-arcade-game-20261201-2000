// POLARITY DRIFT v4 tuning: 12 foes, 8 bosses, 12 power-ups, 40 feats, 4 modes, 6 arena events, 8 upgrade tracks (40 levels), 8 wave formations, 2 elite tiers and the bank-40 POLARITY NOVA ultimate. All modules read here.
export const ARENA_WIDTH = 1280, ARENA_HEIGHT = 720, ARENA_MARGIN = 26; export const POLARITY_AMBER = 0, POLARITY_CYAN = 1;
export const POLARITY_STYLE = [
  { name: 'AMBER', main: '#ffa51f', bright: '#ffd76a', deep: '#b35c00', glow: 'rgba(255,165,31,0.55)' },
  { name: 'CYAN', main: '#22c8ff', bright: '#a5ecff', deep: '#006f9e', glow: 'rgba(34,200,255,0.55)' },
];
export const ARENA_STYLE = { voidTop: '#0a0d2b', voidBottom: '#170f3d', ring: 'rgba(120,130,255,0.13)', ringBright: 'rgba(160,170,255,0.22)', border: '#4d5bd8', star: '#cdd6ff', hudText: '#f4f6ff', hudDim: '#9aa6d8', danger: '#ff3b57', gold: '#ffd76a', shard: '#52ffa8', bomb: '#c792ff', violet: '#b45cff' };
export const PLAYER_TUNING = { radius: 12, speed: 312, fireInterval: 0.125, bulletSpeed: 760, bulletLife: 1.1, dashTime: 0.16, dashSpeedScale: 3.3, dashCooldown: 1.35, respawnInvulnerable: 2.0, respawnDelay: 1.1, startLives: 3, maxLives: 5, startBombs: 2, maxBombs: 5, shardsPerLife: 4, grazeRadius: 50, chainWindow: 4.0, chainPerStep: 3, maxMultiplier: 9, magnetRadius: 125, pickupRadius: 25, perfectSwapWindow: 0.35, perfectSwapBonus: 30 };
const pw = (label, seconds, color, extra) => ({ label, seconds, color, ...extra });
export const POWERUP_TUNING = {
  rapid: pw('RAPID', 8, '#ffd76a', { fireScale: 0.55 }), twin: pw('TWIN', 8, '#7dffce'), aegis: pw('AEGIS', 0, '#ffffff'),
  magnet: pw('MAGNET', 10, '#ff9de2', { radiusScale: 3 }), scatter: pw('SCATTER', 9, '#ffb36b'), chrono: pw('CHRONO', 6, '#9be7ff', { slowScale: 0.45 }),
  arc: pw('ARC', 9, '#c792ff', { chainRange: 150 }), phoenix: pw('PHOENIX', 0, '#ff8a5c'), overdrive: pw('OVERDRIVE', 8, '#ff5b74', { fireScale: 0.4, damage: 2 }),
  orbit: pw('ORBIT', 10, '#a5ecff'), siphon: pw('SIPHON', 10, '#52ffa8'), nova: pw('NOVA', 9, '#ffe9a8'),
};
export const POWERUP_KINDS = Object.keys(POWERUP_TUNING);
export const TIMED_KINDS = POWERUP_KINDS.filter((k) => POWERUP_TUNING[k].seconds > 0); export const ULTIMATE_TUNING = { bank: 40, damage: 6, bulletPoints: 8, bossBank: 5 };
export const UPGRADES = [
  ['damage', 'DAMAGE', '+25% bullet damage'], ['rate', 'FIRE RATE', 'fire 7% faster'],
  ['speed', 'THRUSTERS', '+6% move speed'], ['dash', 'DASH CORE', 'dash 12% faster, +1 boss dash damage'],
  ['magnet', 'MAGNETISM', '+25% pickup pull'], ['chain', 'CHAIN LINK', '+0.6s chain window'],
  ['graze', 'GRAZE FIELD', '+6 graze radius, +2 graze points'], ['bomb', 'BOMB CORE', '+1 bomb damage'],
].map(([id, name, tag]) => ({ id, name, tag, max: 5 })); export const UPGRADE_LEVELS = UPGRADES.reduce((n, u) => n + u.max, 0); export const UPGRADE_PER = { damage: 0.25, rate: 0.07, speed: 0.06, dash: 0.12, magnet: 0.25, chain: 0.6, graze: 6, bomb: 1 };
export const FORMATIONS = ['RING', 'SIDES', 'SPIRAL', 'EDGES', 'CORNERS', 'COLUMNS', 'PINCER', 'CROSS']; const foe = (hp, radius, speed, score) => ({ hp, radius, speed, score });
export const ENEMY_STATS = {
  dart: foe(1, 15, 172, 50), weaver: foe(2, 17, 126, 80), orbiter: foe(2, 17, 152, 100), splitter: foe(3, 24, 74, 120),
  bulwark: foe(8, 34, 45, 300), lancer: foe(2, 17, 96, 130), sniper: foe(3, 16, 108, 180), turret: foe(5, 22, 34, 220),
  mirror: foe(3, 17, 150, 200), mine: foe(2, 16, 88, 150), carrier: foe(14, 30, 52, 420), spitter: foe(3, 17, 104, 170),
  crown: foe(70, 58, 60, 3000), helixCore: foe(40, 30, 0, 1500), maw: foe(85, 62, 52, 3500), prism: foe(95, 56, 46, 4000),
  eclipse: foe(110, 64, 40, 4500), serpent: foe(100, 54, 58, 4200), bastion: foe(120, 60, 26, 4800), conductor: foe(105, 52, 64, 4600),
};
export const DEATH_CAUSES = {
  dart: 'HULL BREACHED BY A DART', weaver: 'SHREDDED BY A WEAVER', orbiter: 'CAUGHT BY AN ORBITER DIVE', splitter: 'CRUSHED BY A SPLITTER',
  bulwark: 'CAUGHT IN BULWARK FIRE', lancer: 'RUN THROUGH BY A LANCER', sniper: 'PICKED OFF BY A SNIPER', turret: 'CAUGHT IN THE VORTEX SPIRAL',
  mirror: 'OUTFOXED BY YOUR MIRROR', mine: 'CAUGHT IN A MINE BURST', carrier: 'OVERRUN BY THE CARRIER SWARM', spitter: 'DROWNED IN SPITTER FIRE',
  crown: 'SILENCED BY THE CROWN OF STATIC', helixCore: 'UNRAVELLED BY THE TWIN HELIX', helixBeam: 'SLICED BY THE HELIX BEAM', maw: 'SWALLOWED BY THE VIOLET MAW',
  prism: 'SHATTERED BY THE PRISM WARDEN', eclipse: 'ECLIPSED BY THE ENGINE', serpent: 'CRUSHED BY THE VOID SERPENT', bastion: 'BROKEN ON THE BASTION',
  conductor: 'STRUCK DOWN BY THE CONDUCTOR', bullet: 'HULL BREACHED BY ENEMY FIRE',
};
export const BOSS_ROSTER = [
  ['crown', 'CROWN OF STATIC', 'MATCH ITS RINGS OR BE SILENCED'], ['helix', 'THE TWIN HELIX', 'TWO CORES, TWO COLOURS, ONE BEAM'],
  ['maw', 'VIOLET MAW', 'IT SHIFTS COLOUR — SWAP WITH IT'], ['prism', 'PRISM WARDEN', 'DODGE THE ROTATING CROSS'],
  ['eclipse', 'ECLIPSE ENGINE', 'THREAD THE GAP IN ITS WALLS'], ['serpent', 'VOID SERPENT', 'IT FANS, SPIRALS AND FLIPS COLOUR'],
  ['bastion', 'BASTION CORE', 'ITS SHIELD ONLY BREAKS TO MATCHING FIRE'], ['conductor', 'STORM CONDUCTOR', 'IT BLINKS CORNER TO CORNER — WATCH THE RINGS'],
].map(([kind, name, subtitle]) => ({ kind, name, subtitle }));
export const MODES = [
  ['endless', 'ENDLESS', 'SURVIVE THE WAVES'], ['bossrush', 'BOSS RUSH', 'EIGHT BOSSES BACK TO BACK'],
  ['blitz', 'BLITZ 60', '60 SECONDS — SCORE OR BUST'], ['iron', 'IRONMAN', 'ONE LIFE — SCORE ×1.5'],
].map(([id, name, tag]) => ({ id, name, tag })); export const BLITZ_SECONDS = 60;
export const EVENTS = [
  ['storm', 'POLARITY STORM', 'EVERY FOE FLIPS COLOUR'], ['ring', 'SHRINKING RING', 'STAY INSIDE THE CIRCLE'],
  ['rain', 'BULLET RAIN', 'FIRE FALLS FROM ABOVE'], ['gold', 'GOLD RUSH', 'DOUBLE SCORE — GO LOUD'],
  ['gravity', 'GRAVITY WELL', 'EVERYTHING DRIFTS TO THE CENTRE'], ['frenzy', 'FRENZY', 'FOES 30% FASTER — SCORE ×1.5'],
].map(([id, name, tag]) => ({ id, name, tag })); export const EVENT_SECONDS = 12;
export const ELITE_TUNING = { fromWave: 6, chance: 0.12, hpScale: 2.2, radiusScale: 1.28, speedScale: 0.9, scoreScale: 3, championFromWave: 15, championChance: 0.35, championHpScale: 3.6, championRadiusScale: 1.45, championSpeedScale: 0.82, championScoreScale: 6 };
export const FEATS = [
  ['firstBlood', 'FIRST BLOOD', 'kills', 1], ['chain5', 'CHAIN ×5', 'maxMultiplier', 5], ['chain9', 'CHAIN ×9', 'maxMultiplier', 9],
  ['flawless', 'FLAWLESS WAVE', 'flawlessWaves', 1], ['dashKiller', 'DASH KILLER', 'dashKills', 10], ['grazeMaster', 'GRAZE MASTER', 'grazes', 50],
  ['breaker', 'POLARITY BREAKER', 'polarityBreaks', 25], ['perfectSwap', 'PERFECT SWAP ×5', 'perfectSwaps', 5], ['bossDown', 'BOSS DOWN', 'bossesDown', 1],
  ['tripleCrown', 'TRIPLE CROWN', 'bossesDown', 3], ['centurion', 'CENTURION', 'kills', 100], ['sixFigures', 'SIX FIGURES', 'score', 100000],
  ['swapArtist', 'SWAP ARTIST', 'swaps', 25], ['swapMaster', 'SWAP MASTER', 'swaps', 75], ['bombSquad', 'BOMB SQUAD', 'bombsUsed', 3],
  ['powerHog', 'POWER HOG', 'powerupsTaken', 5], ['eliteHunter', 'ELITE HUNTER', 'elitesDown', 5], ['eventSurvivor', 'STORM SURVIVOR', 'eventsSurvived', 2],
  ['stormChaser', 'STORM CHASER', 'eventKills', 15], ['dashMaster', 'DASH MASTER', 'dashKills', 25], ['grazeGod', 'GRAZE GOD', 'grazes', 150],
  ['breakerElite', 'BREAKER ELITE', 'polarityBreaks', 100], ['bossSlayer', 'BOSS SLAYER', 'bossesDown', 5], ['quarterMillion', 'QUARTER MILLION', 'score', 250000],
  ['chain7', 'CHAIN ×7', 'maxMultiplier', 7], ['ultFirst', 'FIRST NOVA', 'ultimatesUsed', 1], ['ultMaster', 'NOVA MASTER', 'ultimatesUsed', 4],
  ['upFirst', 'FIRST UPGRADE', 'upgradePicks', 1], ['upMax', 'FULLY LOADED', 'upgradePicks', 8], ['upArchitect', 'ARCHITECT', 'upgradePicks', 15],
  ['bladeDancer', 'BLADE DANCER', 'bladeKills', 10], ['siphonLord', 'SIPHON LORD', 'siphonKills', 20], ['novaSwap', 'NOVA SWAPPER', 'novaKills', 10],
  ['championDown', 'CHAMPION DOWN', 'championsDown', 1], ['championHunter', 'CHAMPION HUNTER', 'championsDown', 3], ['mineSweeper', 'MINE SWEEPER', 'minesDown', 8],
  ['carrierBreaker', 'CARRIER BREAKER', 'carriersDown', 3], ['halfMillion', 'HALF MILLION', 'score', 500000], ['millionaire', 'MILLIONAIRE', 'score', 1000000],
  ['bossLegend', 'BOSS LEGEND', 'bossesDown', 8],
].map(([id, name, counter, need]) => ({ id, name, counter, need })); export const BOSS_EVERY_WAVES = 5, MAX_ACTIVE_ENEMIES = 30, SPAWN_TELEGRAPH_SECONDS = 0.5, INTERMISSION_SECONDS = 2.2, SIM_STEP = 1 / 60;
