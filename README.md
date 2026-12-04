# Starlight Surveyor

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/caothiquynh26-source/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/caothiquynh26-source/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

make.fun bounty: https://make.fun/bounty/best-space-exploration-game-20261204-1200

A complete, original space exploration game for the make.fun bounty
**best-space-exploration-game-20261204-1200**. It runs offline in a desktop browser
from static files — no network requests, no build step.

## The game

Pilot the survey ship **SSV Starlight** across the procedurally generated **Halcyon
Sector**. Six worlds wait to be charted — the ice world Virelia, volcanic Cinderfall,
ocean world Thalassa, gas giant Aureline, desert Dustmere and jungle Sylvane — plus
three anomaly sites (the wreck of the Kestrel, the Monolith, Comet K-77) that pay
bonus survey data.

- **Fly** with `W A S D` / arrow keys (thrust, steer, retro burn), or click a planet
  and let the nav computer plot the course.
- **Scan** a world in range with `E`, the SCAN button, or by clicking it — the scan
  takes a few seconds and holds the ship still.
- **Resources:** fuel burns with thrust and refills only by docking at Halcyon
  Station; Helium-3 is scooped from the gas giant; survey data is banked per
  discovery. The HUD shows fuel, He-3, survey data, survey %, mission clock and best
  data at all times.
- **Discovery log:** every survey writes a dated entry to the log panel — what the
  world is and what was found there.
- **Goal:** survey all six worlds (100%) to complete the mission. Run out of fuel
  and drift to a stop and the ship is stranded.
- A sector minimap, synthesised WebAudio sounds (scan blips, discovery chime, win
  fanfare — no audio files), pause, and restart are all included.

## Layout

- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/` and
  `screenshots/` to `/output` and writes `/output/dossier.json`.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `game/index.html` — the page and HUD.
- `game/src/` — the game's own source, one job per file:
  `config.js` (tuning), `random.js` (seeded RNG), `sector.js` (sector layout),
  `ship.js` (state and world step), `pilot.js` (nav computer autopilot),
  `input.js` (keyboard and mouse), `audio.js` (synthesised sound),
  `render.js` (canvas painting and HUD), `shots.js` (deterministic screenshot
  scenes), `main.js` (boot and the game loop).
- `screenshots/` — four real renders of the game's own code, taken in headless
  Chrome from deterministic `?shot=…&seed=7` scenes.

## Play it

Open `game/index.html` in desktop Chrome, or serve `game/` with any static server.

## License

MIT — see `LICENSE`.
