# POLARITY DRIFT — 9 Foes · 5 Bosses · 8 Power-Ups · 24 Feats · 3 Modes · 4 Arena Events · ×9 Chain

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/belalharlos357-bot/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/belalharlos357-bot/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Entry for the make.fun bounty [Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000?ref=wh5aaqez).

A twin-stick arena arcade game about swapping light polarity. Every enemy in the
ring is either **amber** or **cyan**, and so are you. Shoot each enemy with its
own colour for double damage — the wrong colour barely scratches it, and a
Bulwark's shield ring blocks the wrong colour entirely. Press **SPACE** to swap
your polarity in an instant, graze bullets and hulls to feed a ×9 score chain,
dash through foes to kill them, and face a boss every fifth wave.

One rule, learned in ten seconds: *match the colour*. Nine enemy kinds and
gold-crowned elites, five bosses, eight power-ups, 24 feats, four arena events
and three modes — spent mastering it. Kill within a heartbeat of swapping for a
**PERFECT SWAP** bonus; hold the ×9 chain at its peak and the arena rim glows.

## Modes (◀ ▶ or 1/2/3 on the title screen)

- **ENDLESS** — survive escalating waves; a boss every fifth wave; an arena
  event every third wave from wave 4. Three lives, instant retry.
- **BOSS RUSH** — the five bosses back to back with light escorts, each round
  harder and worth more. How deep can you go?
- **BLITZ 60** — 60 seconds on the clock, waves stacking on a timer. Deaths
  cost 3 seconds instead of a life. Score or bust.

Each mode keeps its own best score, shown on its title card and game-over screen.

## How to play

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move (◀ ▶ also pick the mode on the title screen) |
| Mouse | Aim |
| Hold left mouse / J | Fire |
| SPACE / right-click | Swap polarity (amber ⇄ cyan) |
| SHIFT | Dash — invulnerable, kills on contact |
| E / B | Polarity bomb — clears enemy bullets, wounds everything |
| 1 / 2 / 3 | Pick Endless / Boss Rush / Blitz 60 on the title screen |
| P / Esc | Pause (Esc on game over returns to mode select) |
| M | Mute |
| R | Instant restart |

## Scoring that pays for risk

- Matching-polarity kills pay double (**POLARITY BREAK**); wrong-colour hits deal quarter damage and spark **RESISTED**. A matching kill within 0.35 s of a swap pays a **PERFECT SWAP** bonus on top.
- **Graze** enemy bullets, hulls and the Helix beam without touching them: +points and chain. The chain multiplier climbs to ×9 and decays after 4 quiet seconds.
- Dash-through kills pay a bonus. Flawless waves and fast clears pay bonuses.
- Pickups: **cores** (score), **life shards** (four make an extra life), **bombs**, and eight **power-ups** — **RAPID** (faster fire), **TWIN** (twin barrels), **SCATTER** (three-way spread), **ARC** (hits chain lightning to a neighbour), **CHRONO** (foes and their bullets crawl), **AEGIS** (absorbs one fatal hit), **PHOENIX** (absorbs a fatal hit, recharges for a second save), **MAGNET** (pulls pickups in). Elites and bosses always drop one.
- 24 **feats** (first blood, chain ×9, graze god, boss slayer, storm chaser, quarter million…) track in the HUD and as a full checklist on the game-over screen.
- Every death names its cause on screen — no mystery losses.

## Arena events

From wave 4, every third wave rolls in a 12-second arena event with a banner
and a HUD countdown:

- **POLARITY STORM** — every foe flips colour every 2.4 s. Swap or scratch.
- **SHRINKING RING** — a burning circle squeezes the arena; stay inside it.
- **BULLET RAIN** — volleys of both colours fall from above.
- **GOLD RUSH** — double score. Go loud.

## Enemies (9 kinds + elites)

- **Dart** — fast chaser, 1 HP.
- **Weaver** — sine-wave approach, 2 HP.
- **Orbiter** — circles you, telegraphs, then dives, 2 HP.
- **Splitter** — slow hexagon that bursts into three darts, 3 HP.
- **Bulwark** — armoured square with a shield ring only matching fire breaks; fires aimed bursts, 8 HP.
- **Lancer** — stalks you, telegraphs with an aim line, then charges in a straight spear-dash (wave 6+).
- **Sniper** — holds long range, paints a tracking aim line through a readable charge, then fires one fast bolt and sidesteps (wave 7+).
- **Vortex Turret** — barely moves and pours a two-arm spiral in its own colour (wave 8+).
- **Mirror** — hunts your reflection across the arena centre, then blinks to the mirrored point and fans three bolts (wave 9+).
- **Elites** — from wave 6, some foes wear a gold crown: tougher, slower, worth triple, and they always drop a power-up.

## Bosses (5, rotating every fifth wave)

- **The Crown of Static** — waves 5, 30…: alternating-polarity bullet rings, dart summons, telegraphed charges, three phases.
- **The Twin Helix** — waves 10, 35…: two cores (one amber, one cyan) orbiting a shared centre, joined by a lethal beam you can graze; kill one and the other enrages.
- **The Violet Maw** — waves 15, 40…: a jawed ring that flips its own polarity every few seconds, fires telegraphed fans in its current colour, summons darts and lunges when wounded.
- **The Prism Warden** — waves 20, 45…: orbits the centre pouring a rotating four-arm cross (amber arms against cyan arms); below half health a counter-rotating cross joins and vortex turrets deploy.
- **The Eclipse Engine** — waves 25, 50…: drops expanding bullet walls — full rings with one honest gap, telegraphed in gold — flips colour with every wall, and calls snipers when wounded.

## Run it

Serve the `game/` folder with any static file server and open `index.html` in a
desktop browser — no build step, no network, no assets. Everything is canvas-drawn
and every sound is synthesized with WebAudio.

```sh
node serve.ts          # http://localhost:8080
```

Hand the entry in (writes `dossier.json` with the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Verify it headlessly (bot plays all three modes; unit checks cover every foe,
boss, power-up and event):

```sh
node tools/bot-test.mjs
node tools/shoot.mjs   # retakes the four screenshots
```

## Source layout

- `game/src/config.js` — palette, tunables, 9-foe stat table, 5-boss roster, 8 power-ups, 24 feats, 3 modes, 4 events
- `game/src/random.js` — seeded RNG and small math helpers
- `game/src/enemies.js` — roster unlocks, wave spawn patterns, boss rotation
- `game/src/world.js` — the pure simulation: polarity damage, graze/chain scoring, perfect swaps, nine foes, elites, five bosses, power-ups, arena events, three modes, feats
- `game/src/effects.js` — particles, floating score text, rings, screen shake, hit-stop
- `game/src/audio.js` — WebAudio synth SFX and the wave-intensity music sequencer
- `game/src/input.js` — keyboard/mouse sampling with edge-triggered actions and mode picking
- `game/src/render.js` — arena, sprites, HUD, title/mode-select/pause/game-over screens
- `game/src/shots.js` — staged screenshot scenes driven through the real simulation
- `game/src/main.js` — boot, fixed-timestep loop, per-mode best persistence, shot-mode hookup
- `tools/bot-test.mjs` — headless bot that plays all modes and asserts the design's promises
- `tools/shoot.mjs` — screenshot capture in headless Chromium
