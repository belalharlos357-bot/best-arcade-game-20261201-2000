# POLARITY DRIFT — build note

Competition: best-arcade-game-20261201-2000 ($100 pot, 50 paid, free).
Builder session: 170ed983-ce7d-44d3-8cdc-785a55a7518c (all game source and main.ts
authored in this session; kit files vendor/makefun-game.ts and LICENSE copied
unchanged, vendor sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129 verified).

## The game

Twin-stick arena shooter in a 1280×720 indigo ring arena. One rule: shoot every
enemy with its own colour (amber or cyan); SPACE swaps your polarity instantly.
Matching kills pay double ("POLARITY BREAK"), wrong-colour fire deals quarter
damage ("RESISTED"), and the Bulwark's shield ring blocks the wrong colour
outright — the swap button is the game. Grazing bullets/hulls feeds a ×1..×9
chain multiplier that decays after 4s; dashing through an enemy kills it for a
bonus; bombs clear bullets and wound everything. Five enemy kinds (Dart, Weaver,
Orbiter, Splitter, Bulwark) unlock one per wave; the Crown of Static boss arrives
every 5 waves with alternating-polarity rings, summons and telegraphed charges.
Four rotating spawn patterns (edge ring, pincer, spiral, mixed edges). Every
death prints its cause ("HULL BREACHED BY A DART", "SILENCED BY THE CROWN OF
STATIC"…), respawn is 2s-blinking invulnerable at centre, game over shows final
score, best, wave/kills/grazes/max-chain stats and an instant R retry. All art is
canvas-drawn, all audio WebAudio-synthesized (polarity-pitched shots, swap sweep,
explosions, graze ticks, a bass/arp sequencer that intensifies with the wave).

## Judge-criteria mapping

1. Complete arcade game in screenshots: cover shows SCORE top-centre, WAVE 7
   top-left, 3 lives + 2 bombs + shard pips top-right, ×7 CHAIN with decay bar,
   dash meter, polarity chip; game-over shot shows FINAL SCORE 47,946 with stats
   and death cause. One screen, everything on it.
2. Fun/depth: one rule in 10s (match the colour), mastered over waves — swap
   timing vs mixed-polarity crowds, graze routing for chain, dash-kill lines,
   bomb economy, boss phases. Scoring explicitly pays for risk (graze, dash
   kills, flawless/fast wave bonuses).
3. Feel/polish: fixed 60Hz sim with same-frame input sampling, hit-stop on heavy
   kills, slow-mo + red vignette + named cause on death, 0.5s spawn telegraphs,
   orbiter/crown charge telegraphs, instant R restart from anywhere.
4. Look/originality: two-colour polarity language (amber/cyan) on deep indigo
   concentric rings; every enemy a distinct bold silhouette with a polarity ring;
   no cabinet clone — polarity-matching is the signature mechanic and look.
5. Structure: 10 source files under game/src/, one job each, named for it
   (config, random, enemies, world, effects, audio, input, render, shots, main);
   world.js is pure and DOM-free.

## Verification evidence (all run 2026-12-02, Node v24.22.1)

Bot test (`node tools/bot-test.mjs`, drives world.js headless, seed 42):
- PASS bot scores: 291,926 over 180s (82,938 at 60s — rising)
- PASS waves advance: maxWave=11 in 180s
- PASS bot kills and grazes: kills=250, grazes=11, maxChain=×9, deaths=1, lives=5 at end
- PASS passive player reaches game over: 3 deaths, finalScore=1,340, cause "HULL BREACHED BY A DART"
- PASS restart resets: screen=playing, score=0, wave=1, lives=3
- PASS deterministic replay: seed 1234 twice → identical hash 05d3ce63, score 55,948, wave 5
- PASS seed changes the run: seed 777 → hash ebe7e778, score 32,179

Hand-in determinism: `MAKEFUN_OUTPUT_DIR=/tmp/pd-out1 node main.ts` and a second
run into /tmp/pd-out2 → dossier.json sha256
544a76ab6cc5e4d79e4606d3148ef7653d6506980bcc89dfc65b92d14c9bdb88 both times,
`diff -r` clean. Dossier 728,674 bytes (cap 1.5 MiB).

References scan: grep of game/ for http/https/fetch/eval/Function/cookie/
serviceWorker/WebSocket/XMLHttpRequest → none. All static imports are relative
`./` paths inside game/. No import map, no data: scripts, no workers.
Syntax: `node --check` (as .mjs) passes for all 10 game/src files + 2 tools.

Browser smoke (headless Chromium via tools/shoot.mjs): normal mode loads title,
Enter starts play, mouse fire works, status line reports "Wave 1, score 0,
lives 3", zero page errors / console errors.

Gate numbers: game/ = 12 files, 14 entries (cap 993), 99,694 bytes (cap 48 MiB);
index.html 798 bytes (cap 1 MiB); source text total 98,896 bytes (dossier text
cap 163,840 — the whole source fits). Screenshots (all 1280×720 JPEG, cap
262,144 bytes): 1-cover.jpg 130,910; 2-title.jpg 126,406; 3-graze.jpg 118,158;
4-gameover.jpg 92,871.

Screenshots are real Chromium renders of ?shot= scenes that drive the simulation
with scripted inputs (game/src/shots.js): cover = staged wave-7 combat (bulwark
shield ring under fire, splitter bursting, graze callouts, ×7 chain); title =
title screen over the live enemy drift; graze = wave-10 Crown of Static with HP
bar, bullet ring and ×9 chain grazes; gameover = earned by 75s of bot play then
deliberately flown into the boss (final score 47,946, wave 5, 84 kills).

## Known weaknesses

- The bot (perfect aim) finds the game easy — 1 death in 180s; human aim/swap
  load is far higher, but late-wave density could still be raised if a v2 happens.
- Graze callouts can still cluster when several grazes land in the same frames
  (staggered, but dense moments stay busy).
- No touch controls (bounty is desktop keyboard+mouse).
- Music is a simple 2-voice sequencer; functional, not a soundtrack.

## For the top-level agent

Repo/bundle/submit not done (by design). Suggested repo name:
belalharlos357-bot/best-arcade-game-20261201-2000. shots.json lists the four
scenes. Bundle sessions: this builder session 170ed983-ce7d-44d3-8cdc-785a55a7518c
plus the top-level session named in the task brief. Re-run `node tools/shoot.mjs`
after any source change; re-run `node tools/bot-test.mjs` after any world.js change.
