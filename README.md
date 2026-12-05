# Starlight Survey

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/AhmadTurki182/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/AhmadTurki182/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Pilot the survey skiff **Kestrel-9** through the Lumen sector and chart all six
sites — a verdant world, a swamp moon, a volcanic world, an ice field, a crystal
ring and a silent derelict beacon — before your fuel or your hull gives out.
Every discovery pays ore and credits and is written into the ship's log.

## Play

- **WASD / arrow keys** — thrust (the ship drifts; plan your burns)
- **E** (hold) — scan a site while inside its ring
- **Click** — set a course; the skiff steers itself there
- **P / Esc** — pause

Fuel drains while you burn and fuel caches drift in the dark for a refill.
Asteroids drift too, and each impact costs 12 hull. Chart all six sites to win;
run out of fuel or hull and the mission is lost. Your best credit total is kept
in the browser.

## Run it

Serve `game/` with any static server — for example:

```sh
node serve.ts
```

then open <http://localhost:8080> in a desktop browser. The game is plain
static files with no build step and no network request; its sounds are
synthesised live with WebAudio.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library.

## Layout

- `game/` — the game: `index.html` plus `src/` (config, random, input, audio,
  sector, render, shots, main), one clear job per file
- `screenshots/` — three real renders of the game's own code (cover first):
  `1-play.jpg` mid-survey, `2-start.jpg` the title screen, `3-end.jpg` the
  charted sector
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `main.ts` — the hand-in program (Node 22, standard library only)

## License

MIT — see [LICENSE](LICENSE).
