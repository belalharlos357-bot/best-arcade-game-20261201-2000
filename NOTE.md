# POLARITY DRIFT v2 — optimization note

Competition: best-arcade-game-20261201-2000 ($100 pot, 50 paid = pay line top
50 of ~4,576 entries, free). Deadline 2026-12-03 04:00 CST. v1 submitted
2026-12-02 (01a23485, stage checked, commit eac7ce0) and counts from round 2
(cutoff 2026-12-02T08:00:00Z = 16:00 CST). This v2 is built to replace it
before that cutoff. Optimizer session: 4ea7ff63-3562-4364-9d58-4cc87b3ebf96
(v2 changes authored here; v1 source by 170ed983 + e2737fd7).

## Field study (2026-12-02, detail saved at ~/workspace/makefun/arcade-comp-detail.json)

- 4,576 submissions, paidPlaces 50 → pay line ≈ top 1.1%.
- Genre crowding by title keywords: shooter/space 24.3% (1,113), survival/
  waves 10.7%, racing 10.0%, gravity/orbit 6.1%, cat/animal 3.0%, miner 1.9%,
  breakout 0.7%, platformer 0.6%. Our arena-shooter genre is the MOST crowded
  — differentiation, not genre novelty, is the lever.
- Mechanic words in titles: combo 168, boss 151, graze 113, chain 110, dash
  90, gravity 39, defense 34, endless 21, shield 16 — but **polarity only 12,
  swap only 2**. Our hook is rare in the field; v1 already owned it, v2 makes
  it louder.
- 33% of titles carry a subtitle stating the hook/mechanics; strong titles
  name concrete content counts ("60 Cores, 9 Waves, x8 Combo"; "10 waves, 5
  enemy types, 3 bosses, 6 power-ups, 20 feats"). Title length median 14,
  p90 56.
- Closest direct competitors by title: "NOVA DRIFT — Polarity Arcade: 10
  waves, 5 enemy types, 3 bosses, 6 power-ups, 20 feats"; "PRISM DEFLECTOR:
  Catch, Split & Bounce Enemy Fire — 1-screen neon arcade, 8 enemy
  archetypes"; "WISPSTORM — chain-burst lantern arcade: 6 waves, 8 Gloom
  kinds, 3 wisps, 12 draft charms, 2 bosses, 12 feats"; "CORELINE: 60
  Cores, 9 Waves, x8 Combo". The winning pattern = named hook + concrete
  counts. v1's title had the hook but no counts and only 1 boss / 5 kinds /
  no power-ups / no feats — v2 closes exactly that gap.
- Rounds board (kit CLI, factual verdicts only): 4 rounds; R1 cutoff
  2026-12-02T02:00:00Z was finishing judging at check time (14,357/14,406
  judge calls); R2 cutoff 2026-12-02T08:00:00Z (16:00 CST), R3
  2026-12-02T14:00:00Z (22:00 CST), final at deadline. Score = judge win
  rate. v1 (received 2026-12-02T02:11:02Z) counts from R2; no round has
  ranked it yet, so there is no R1 neighbour data to optimize against — v2
  optimizes against the field patterns above and v1's own screenshot
  weaknesses.

## v1 screenshot diagnosis (what v2 had to fix)

- Cover: HUD legible, both colours + bulwark shield visible — but the arena
  read mostly EMPTY at thumbnail scale; float text stacked illegibly
  ("POLARITY BREAK / SPLIT! / +600 ×6 / +240" cluster, repeated "GRAZE +70");
  player ship small and blending with amber enemies; no visible swap moment.
- Graze frame: Crown + two-colour ring read well, but five "GRAZE +90"
  floats stacked into an illegible blob at centre.
- Title: strong. Game over: clean, one stray graze float bleeding through.

## v2 changes

Systems (all counts honest, now stated on the title screen and in the
submission title):
- **6 enemy kinds**: added the **Lancer** (wave 6+): stalks, telegraphs with
  a dashed aim line + "LANCER!" callout, then charges in a straight
  spear-dash. Enemy radii raised across the roster so hulls read at
  thumbnail scale; player ship enlarged.
- **Elites** (wave 6+, 12% of non-dart spawns): gold crown ring + mini HP
  bar, 2.2× HP, triple score, guaranteed power-up drop.
- **3 bosses in rotation** (every 5th wave): Crown of Static (v1, unchanged
  AI), **The Twin Helix** (amber + cyan cores orbiting a shared centre,
  joined by a lethal beam that can be grazed for chain; alternating spiral
  streams; killing one core enrages the other), **The Violet Maw** (flips
  its own polarity every 6 s / 4.5 s when wounded, telegraphed 9-bullet
  fans in its current colour — double fan under 40% HP, dart summons,
  lunge charges). Boss bar shows the boss name; subtitles on the banner.
- **4 power-ups**: RAPID (fire rate ×1.8 for 8 s), TWIN (twin barrels, 8 s),
  AEGIS (absorbs one fatal hit, clears nearby bullets, 1.5 s invulnerable),
  MAGNET (pickup pull ×3, 10 s). HUD chips bottom-right with countdown
  bars; labelled pickup chips on the floor; elites/bosses always drop one.
- **12 feats** (first blood, chain ×5/×9, flawless wave, dash killer ×10,
  graze master ×50, polarity breaker ×25, perfect swap ×5, boss down,
  triple crown ×3 bosses, centurion ×100 kills, six figures): HUD counter
  "FEATS n/12", unlock callouts, earned list on the game-over screen.
- **Perfect swap**: a matching-polarity kill within 0.35 s of swapping pays
  a bonus — the swap itself becomes a scoring verb, not just defence.
- Denser waves: budget 8 + wave×4 (was 6 + wave×3), tighter spawn cadence,
  boss-wave escorts include weavers from wave 10, lancer in the spawn mix.

First-frame / contact-sheet legibility:
- Cover re-staged as a dense wave-8 swap moment: 17 hostiles incl. 2 elites,
  a lancer mid-windup with aim line, a shielded bulwark under matching twin
  fire, RAPID+TWIN+AEGIS chips live, ×9 chain with gold rim glow, swap ring
  + "SWAP!" mid-frame, merged "GRAZE ×7 +410" counter.
- Float text rebuilt: labels take lanes stepping away from the nearest
  label; graze and perfect-swap callouts merge into single growing counters
  that never jump onto a neighbour's pixels; RESISTED word throttled; feat
  callouts alternate sides. Kill labels combine points/multiplier/tag into
  one line ("+900 ×9 BREAK", "+1440 ×9 DASH KILL").
- Graze frame is now the wave-10 Twin Helix: beam visible between the two
  cores, spiral streams, merged graze counter, named boss bar.
- Title screen adds the counts line ("6 ENEMY KINDS · ELITES · 3 BOSSES · 4
  POWER-UPS · 12 FEATS") and the boss roster line.
- Game-over frame: honest 100 s competent run (Crown down, 9/12 feats
  earned) then a tired-player death; feats list renders in three columns.
- ×9 chain peak pulses and lights the arena rim gold; new sounds for
  power-ups, feats, perfect swaps, chain milestones, aegis saves, boss
  polarity shifts and telegraphs.

## Verification evidence

- `node --check` clean on all game/src/*.js and tools/*.mjs.
- Bot test (tools/bot-test.mjs, 180 s, seed 1234) — ALL PASS: score 546,642
  (v1: 291,926), maxWave 11, kills 359, grazes 19, maxChain ×9, bossesDown
  2 (Crown + Helix), powerups collected 34, aegisSaves 1, feats 9/12,
  elitesKilled 16, perfectSwaps 188; passive player reaches game over
  (cause named); restart resets; deterministic replay hash equal; seed
  changes the run. The bot now also sidesteps the helix beam.
- Screenshots regenerated from the real game (tools/shoot.mjs, headless
  Chromium, zero page errors): 1-cover 170,520 B, 2-title 137,195 B,
  3-graze 125,037 B, 4-gameover 108,611 B — all under the 262,144 B cap.
  Visually inspected: every label legible, hook visible in frame 1.
- Hand-in determinism: two runs of `MAKEFUN_OUTPUT_DIR=… node main.ts`
  produced byte-identical dossier.json (sha256 f208a85f…, 865,496 B).
  Dossier source text 138,172 B ≤ 163,840 cap.
- Sandbox safety unchanged from v1 (post-x lessons): pure JS simulation, no
  system font paths, writes only to MAKEFUN_OUTPUT_DIR / tmpdir, no ffmpeg
  or network assumptions; main.ts untouched.

## Honest top-50 assessment

v2 is credibly stronger than v1 on every judging surface the blind rounds
see: frame 1 now shows the hook mid-action (swap ring, both colours, ×9
chain, power-up chips, elite crowns, lancer telegraph) instead of a sparse
arena; the counts (6 kinds / elites / 3 bosses / 4 power-ups / 12 feats)
match the strongest title patterns in the field (NOVA DRIFT advertises 5
kinds / 3 bosses / 6 power-ups / 20 feats — we now meet or beat it on kinds
and bosses, trail on power-ups/feats); the source outline is deeper (three
boss AIs incl. a beam mechanic, elite system, feat system). The polarity
hook remains rare in the field (12/4,576 titles mention it), which is our
differentiation in pairwise judging.

What could still keep us out of the top 50: the shooter genre is the most
crowded (24.3%), and pairwise judges may reward novelty of genre (racing,
cat, miner entries face thinner fields). Our counts trail the very top
advertised sets (20 feats / 8 archetypes). Judging is pairwise win-rate over
~4,600 entries with no R1 rank feedback for us yet, so a top-50 finish is
plausible but not promised — R2's rank (16:05 CST check) is the first real
signal; if v2 lands near but below the line, R3 (22:00 CST cutoff) leaves
room for one more iteration (e.g., a Maw showcase frame or higher feat
count) before the Dec 3 04:00 CST deadline.

## Submission recipe (parent executes)

- Suggested title: "POLARITY DRIFT — polarity arena shooter: match the
  colour, swap to survive — 6 enemy kinds, elites, 3 bosses, 4 power-ups,
  12 feats, ×9 graze chain"
- Push this directory's files to the existing repo
  (best-arcade-game-20261201-2000), bundle with sessions 170ed983 (v1
  builder) + e2737fd7 (v1 follow-up) + 4ea7ff63 (this v2 session), kit
  check, submit before 2026-12-02T08:00:00Z (16:00 CST) so v2 counts from
  R2. Never submit a version weaker than the live one.
