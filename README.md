# POLARITY DRIFT

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/belalharlos357-bot/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/belalharlos357-bot/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Entry for the make.fun bounty [Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000?ref=wh5aaqez).

A twin-stick arena arcade game about swapping light polarity. Every enemy in the
ring is either **amber** or **cyan**, and so are you. Shoot each enemy with its
own colour for double damage — the wrong colour barely scratches it, and a
Bulwark's shield ring blocks the wrong colour entirely. Press **SPACE** to swap
your polarity in an instant, graze bullets and hulls to feed a ×9 score chain,
dash through foes to kill them, and face a boss every fifth wave — the
**Crown of Static**, the **Twin Helix**, then the **Violet Maw**, in rotation.

One rule, learned in ten seconds: *match the colour*. Escalating waves of
six enemy kinds and gold-crowned elites, four power-ups, twelve feats and
three bosses — spent mastering it. Kill within a heartbeat of swapping for a
**PERFECT SWAP** bonus; hold the ×9 chain at its peak and the arena rim glows.

## How to play

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Mouse | Aim |
| Hold left mouse / J | Fire |
| SPACE / right-click | Swap polarity (amber ⇄ cyan) |
| SHIFT | Dash — invulnerable, kills on contact |
| E / B | Polarity bomb — clears enemy bullets, wounds everything |
| P / Esc | Pause |
| M | Mute |
| R | Instant restart |

## Scoring that pays for risk

- Matching-polarity kills pay double (**POLARITY BREAK**); wrong-colour hits deal quarter damage and spark **RESISTED**. A matching kill within 0.35 s of a swap pays a **PERFECT SWAP** bonus on top.
- **Graze** enemy bullets, hulls and the Helix beam without touching them: +points and chain. The chain multiplier climbs to ×9 and decays after 4 quiet seconds.
- Dash-through kills pay a bonus. Flawless waves and fast clears pay bonuses.
- Pickups: **cores** (score), **life shards** (four make an extra life), **bombs**, and four **power-ups** — **RAPID** (faster fire), **TWIN** (twin barrels), **AEGIS** (absorbs one fatal hit), **MAGNET** (pulls pickups in). Elites and bosses always drop one.
- Twelve **feats** (first blood, chain ×9, graze master, boss down, six figures…) track in the HUD and on the game-over screen.
- Every death names its cause on screen — no mystery losses. Three lives, instant retry.

## Enemies

- **Dart** — fast chaser, 1 HP.
- **Weaver** — sine-wave approach, 2 HP.
- **Orbiter** — circles you, telegraphs, then dives, 2 HP.
- **Splitter** — slow hexagon that bursts into three darts, 3 HP.
- **Bulwark** — armoured square with a shield ring only matching fire breaks; fires aimed bursts, 8 HP.
- **Lancer** — stalks you, telegraphs with an aim line, then charges in a straight spear-dash (wave 6+).
- **Elites** — from wave 6, some foes wear a gold crown: tougher, slower, worth triple, and they always drop a power-up.
- **The Crown of Static** — boss on waves 5, 20, 35…: alternating-polarity bullet rings, dart summons, telegraphed charges, three phases.
- **The Twin Helix** — boss on waves 10, 25, 40…: two cores (one amber, one cyan) orbiting a shared centre, joined by a lethal beam you can graze; kill one and the other enrages.
- **The Violet Maw** — boss on waves 15, 30, 45…: a jawed ring that flips its own polarity every few seconds, fires telegraphed fans in its current colour, summons darts and lunges when wounded.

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

## Source layout

- `game/src/config.js` — palette, arena size, tunables, enemy stat table
- `game/src/random.js` — seeded RNG and small math helpers
- `game/src/enemies.js` — enemy roster unlocks and wave spawn patterns
- `game/src/world.js` — the pure simulation: movement, polarity damage, graze/chain scoring, perfect swaps, waves, elites, three bosses, power-ups, feats
- `game/src/effects.js` — particles, floating score text, rings, screen shake, hit-stop
- `game/src/audio.js` — WebAudio synth SFX and the wave-intensity music sequencer
- `game/src/input.js` — keyboard/mouse sampling with edge-triggered actions
- `game/src/render.js` — arena, sprites, HUD, title/pause/game-over screens
- `game/src/shots.js` — staged screenshot scenes driven through the real simulation
- `game/src/main.js` — boot, fixed-timestep loop, persistence, shot-mode hookup
- `tools/bot-test.mjs` — headless bot that plays the simulation and asserts the design's promises
- `tools/shoot.mjs` — screenshot capture in headless Chromium
