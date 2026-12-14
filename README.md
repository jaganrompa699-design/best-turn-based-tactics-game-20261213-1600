# Emberfall Banner

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jaganrompa699-design/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jaganrompa699-design/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard)

A complete turn-based tactics game in the browser. Five heroes — Knight,
Archer, Mage, Cleric, Scout — carry one banner across three battlefields
against Captain Vargh's raiders. Original code, art and sound; no libraries,
no network requests, standard library only.

## How to play

- **Turn order:** units act one at a time by speed (bar at the top). The gold
  ring marks who is acting now.
- **Move:** click a blue tile. Roads are cheap, forest and hills dear, rivers
  block everyone but the Scout, who swims. Bodies block passage. Esc undoes
  a move before you act.
- **Attack:** click a foe in red strike range. Hover first — the forecast
  shows hit %, damage band, crit chance, counter-attack, and *why* (cover is
  named, never hidden). A miss explains itself in the battle log.
- **Terrain:** forest +2 DEF and −15% to be hit, ruins +3 DEF and −10%, hills
  +1 DEF and +1 range for ranged units, roads and bridges fast but exposed.
- **Flanking:** the Scout deals +4 damage and crits 30% from behind or with
  an ally pinning the target.
- **Abilities (★, cooldowns in rounds):** Shield Wall (Knight), Volley
  (Archer), Fireball with friendly fire (Mage), Mend (Cleric), Shadowstep
  (Scout). They are built to combine: pin with the Knight, volley the cluster,
  mend the Knight, flank with the Scout.
- **Campaign:** win all 3 maps before each round limit. Heroes keep their
  levels between maps and recover 45% HP; kills grant EXP.
- **Keys:** Space wait · arrows + Enter aim and confirm · A ability ·
  Esc cancel/undo · Tab inspect ·
  H help · M mute. Click or Space hurries the enemy phase.
- **Deterministic:** `?seed=1234` replays the same battle, roll for roll.

The raider AI scores every reachable tile against every target — expected
damage, kills, cover, exposure, keeping ranged distance — using the same
forecast maths the player sees. Healers mend, hexers burn clusters, and the
Captain simply comes for you.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Any static file server pointed at `game/` works too; `game/index.html` is
the entry and loads nothing from the network.

Hand-in check (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html`, `game/style.css` — page shell, one 1280×720 canvas.
- `game/src/main.js` — turn state machine, animation, screens, shot staging.
- `game/src/state.js` — rules: initiative, forecast maths, abilities, score.
- `game/src/ai.js` — raider decision-making.
- `game/src/maps.js`, `game/src/units.js` — terrain, three maps, classes.
- `game/src/pathfind.js` — movement flood and strike-range geometry.
- `game/src/render-board.js`, `game/src/render-units.js`, `game/src/ui.js` —
  procedural terrain, unit figures, panels/forecast/log.
- `game/src/rng.js` — seeded deterministic rolls. `game/src/audio.js` —
  synthesised WebAudio sound. `game/src/input.js` — mouse and keyboard.
- `main.ts` — hand-in program. `serve.ts` — local static server.
- `screenshots/` — real renders (`?shot=cover|move|preview|victory`).

MIT licensed. See `LICENSE`.
