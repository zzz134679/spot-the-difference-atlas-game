# Chrono Atlas 时光图鉴 — 12 Scenes × 120 Differences, Time-Repair Spot the Difference

[![make.fun bounty](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/zzz134679/spot-the-difference-atlas-game/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/zzz134679/spot-the-difference-atlas-game/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)

An original spot-the-difference game for the make.fun bounty
[Make the best spot the difference game](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400).

## The idea: repair time

Every place is painted twice — **THEN** on the left (sepia-worn) and **NOW**
on the right (vivid). Finding one of the differences fires a time-repair
ripple that restores the spot and stamps it into your collection atlas.

- **12 themed places** — Lantern Harbor, Bamboo Observatory, Desert Caravan,
  Coral Reef Market, Snowbound Station, Clockwork Greenhouse, Moonlit
  Vineyard, Volcano Forge, Floating Library, Aurora Iceport, Sunken Temple,
  Starfall Carnival
- **10 differences per place = 120 in all**: colour swaps, vanished or new
  objects, size changes, mirror images, multiplied counts, rewritten signs,
  stripes, lamplight, moved objects
- **3 modes**: Story Atlas (map, stars, unlocks), Lightning 90 (chain scenes
  against the clock, +2s per find), Master (no hints, 2 hearts, score ×2)
- **Collection atlas** of 120 stamps, 36 stars, **18 achievements**
- Combo scoring, countdown pressure, hints (H), magnifier lens (M), pause
  (P), mistake penalties, win/lose screens, progress saved locally
- Procedural canvas art and synthesized WebAudio sound — no assets, no
  library, **zero network requests**, plays offline from static files

## Play

Serve `game/` with any static server and open it in a desktop browser:

```sh
python3 -m http.server -d game 8124
# open http://localhost:8124/
```

## Layout

- `game/` — the playable game (`index.html` + ES modules in `game/src/`:
  `game.js` flow and HUD, `paint.js` procedural scenes and the difference
  engine, `themes.js` the twelve places, `state.js` save and achievements,
  `audio.js` synthesized sound, `ui.js` drawing helpers, `rng.js` seeded
  randomness)
- `screenshots/` — 4 real browser renders, cover first
- `main.ts` — Node 22 entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `LICENSE` — MIT
