# POLARITY DRIFT v3 — optimization note

Competition: best-arcade-game-20261201-2000 ($100 pot, 50 paid places).
R2 result: v2 ranked 229th of 5,768 (649,778) — 0.25% behind 224th, so the
field is score-compressed and a real content jump should climb fast.
Deadline 2026-12-03 04:00 CST. This v3 replaces v2 (01a234a0, commit
5266a82) once verified stronger on every axis below.

## What v3 adds (all real, bot-verified)

- Enemies 6 → 9: Sniper (tracking aim line + fast bolt), Vortex Turret
  (two-arm spiral), Mirror (reflection hunting + blink fan).
- Bosses 3 → 5: Prism Warden (rotating amber/cyan cross, counter-cross and
  turret summons below half health), Eclipse Engine (gapped bullet walls
  telegraphed in gold, colour flip per wall, sniper summons).
- Power-ups 4 → 8: Scatter (3-way), Arc (chain lightning), Chrono (foe
  slow-mo), Phoenix (recharging fatal-hit save).
- Feats 12 → 24, with new counters (swaps, bombs, power-ups, elites, events).
- Arena events ×4: Polarity Storm, Shrinking Ring, Bullet Rain, Gold Rush.
- Modes ×3: Endless, Boss Rush, Blitz 60 — title-screen cards, per-mode
  bests, mode-specific game-over stats.
- Screenshots: gate caps at 4, so each carries more — Prism cover under a
  storm, mode-select title, Eclipse gapped wall in a shrinking ring,
  game-over with the full 24-feat checklist.

## Verification

- Bot (seed 42, 180 s Endless): 599,089 pts, wave 11, 2 bosses — beats the
  v2 bot's 546,642 / wave 11 / 2 bosses. 38 assertions pass, including unit
  checks for every new foe, boss, power-up, event and mode.
- Dossier: double-run byte-identical, full source inside the 160 KiB text
  cap (162,662 / 163,840 bytes, no truncation).
- Balance fix vs v2: dashing into a boss now wounds it (4 dmg) instead of
  deleting it; dash kills on regular foes unchanged.

Builder session for v3 changes: see submission bundle (v1: 170ed983 +
e2737fd7; v2: 4ea7ff63).
