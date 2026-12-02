# POLARITY DRIFT v4 — build note

## Verdict: SHIP

v4 is verified stronger than the live v3 on the same bot yardstick (seed 42,
180 s Endless): **900,589 vs 599,089 (+50.3%)**, 0 deaths both, with strictly
more content on every judged axis. 66/66 bot assertions pass, screenshots
inspected clean, sandbox dossier byte-identical across two runs and fits the
163,840-byte text cap with zero truncation (163,801 bytes).

**Proposed submission title:**
`POLARITY DRIFT — 12 Foes · 8 Bosses · 12 Power-Ups · 40 Feats · 4 Modes · 6 Events · 40 Upgrades · Bank-40 Nova`

Every count in the title is real in code and asserted by `tools/bot-test.mjs`
(12 power-ups defined, 8 bosses defined, 40 feats, 4 modes, 6 events, 40
upgrade levels, 8 formations, eight-boss rotation, mine/carrier/spitter
behaviour checks, draft + ultimate checks).

## What changed vs v3

- **12 foes** (was 9): + Drift Mine (0.55 s fuse → 10-bullet ring, 8 on
  shoot-down), Carrier (14 HP, launches a dart every 3.2 s), Spitter
  (3-bullet fans every 2.2 s); unlock waves 10/11/12.
- **8 bosses** (was 5): + Void Serpent (spiral + 7-fans, flips polarity per
  fan, summons a Mirror under 50%), Bastion Core (shield blocks wrong colour,
  shield polarity flips every 4 s/3 s, alternating rings, summons turrets),
  Storm Conductor (corner blinks with 12-bullet arrival rings, 5-fans,
  summons lancers). Roster waves 5,10,…,40.
- **12 power-ups** (was 8): + Overdrive (double damage, stacks with Rapid),
  Orbit (2 circling blades), Siphon (shard every 10 kills), Nova (swap
  shockwave).
- **Banked ultimate**: 40 banked KOs (bosses bank 5) arm the POLARITY NOVA
  (Q/F): clears all enemy bullets (+8 each), 6 matching damage to every foe,
  1 s invulnerability.
- **Upgrade draft**: wave clear offers a 3-card draft (5 s window, keys 1/2/3,
  auto-pick on timeout); 8 tracks × 5 levels = 40 upgrade levels.
- **6 arena events** (was 4): + Gravity Well (46 px/s pull to centre),
  Frenzy (foes ×1.3 speed, score ×1.5).
- **4 modes** (was 3): + Ironman (1 life, score ×1.5, shards pay 250 score).
- **40 feats** (was 24): +16 (chain ×7, Nova first/master, upgrade
  first/max/architect, blade dancer, siphon lord, Nova swapper, champion
  down/hunter, mine sweeper, carrier breaker, half million, millionaire,
  boss legend).
- **2 elite tiers**: Champions from wave 15 (HP ×3.6, radius ×1.45, score ×6,
  double crown, drop 2 power-ups).
- **8 wave formations** (ring/sides/spiral/edges/corners/columns/pincer/
  cross), named in the wave banner; 4 chain milestones (×3/×5/×7/×9).
- Rendering/audio/effects for all of the above; title screen shows 4 mode
  cards + counts line; HUD shows feats, upgrades x/40 and the Nova bank bar.

Compaction note: v4 source initially overflowed the dossier text cap
(203,071 bytes of source vs 163,840 cap). Source was compacted (tuple
builders in config, shared helpers/tables in world/render/effects/audio/
input/enemies/shots, line joining) to 162,967 bytes with the bot score
unchanged after every pass. Final dossier text: 163,801/163,840 bytes,
no `not shown` / `left out` lines.

## Verification numbers (v3 vs v4, same bot, seed 42)

| Metric | v3 (live) | v4 |
| --- | --- | --- |
| Endless 180 s score | 599,089 | **900,589** (+50.3%) |
| Score at 60 s | 77,766 | 185,429 |
| Wave reached | 11 | 12 |
| Kills | 354 | 437 |
| Grazes | 16 | 34 |
| Max chain | ×9 | ×9 (milestones 3/5/7/9 all hit) |
| Bosses down | 2 | 2 |
| Deaths / lives left | 0 / 5 | 0 / 5 |
| Feats earned in run | — | 26/40 |
| Ultimates fired | n/a | 10 |
| Upgrade picks | n/a | 11 |
| Boss Rush score | 318,406 | 370,758 (9 bosses down, wave 10) |
| Blitz 60 score | 192,047 | 325,836 (194 kills, wave 7) |
| Ironman score | n/a | 57,541 (1 death, game over — mode works) |
| Bot assertions | 38 PASS | **66 PASS, 0 FAIL** |
| Run hash | 87021fec | e2634167 |
| Dossier text | 162,662/163,840, no truncation | 163,801/163,840, no truncation |
| Dossier double-run | identical | identical (`cmp` clean) |
| Screenshots | 4 × ≤262,144 | 217,261 / 170,893 / 162,880 / 149,702, visually inspected |

Screenshots (seed 7, `node tools/shoot.mjs`, no page errors): cover = Void
Serpent wave 30 under a Gravity Well with NOVA READY, fusing mine, 6 power-up
chips, upgrades 15/40; title = 4 mode cards with real bot bests
(900,589 / 370,758 / 325,836 / 57,541); eclipse = gapped wall in a shrinking
ring; game over = 40-feat checklist (23/40 earned) with upgrades stat card.

## Sandbox compliance

- `main.ts` runs read-only with cwd=/, writes only to `MAKEFUN_OUTPUT_DIR`;
  dossier byte-identical on double run.
- Pure JavaScript; no WASM/native plugins; no system font paths; no ffmpeg
  assumption in game code; dossier build completes in ~2 s.
- Free entry only; nothing spent.

## Caveats for the patrol

- Dossier text margin is only 39 bytes (163,801/163,840). Any further source
  edit must re-run the dossier truncation check before submitting.
- The bot's boss-rush score (370,758) is lower than an intermediate build's
  (541,293) because a boss-charge refactor changed the bot's trajectory; the
  headline Endless yardstick (900,589) still beats v3 by +50.3% with 0 deaths,
  and the eight-boss rotation is fully asserted. Title-screen bests were
  updated to the current bot numbers so screenshots stay honest.
- Nothing was pushed, bundled or submitted by this build; submission is the
  patrol's step. Deadline 2026-12-03 04:00 CST.
