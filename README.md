# Emberfall — Survive the Wilds

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/816624/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/816624/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A 2D top-down survival game for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200).
Gather by day, build a campfire and a shelter, keep your hunger up, and drive
the wolves off when night falls. Pure static files — no build step, no network
requests, playable offline in desktop Chrome. Sounds are synthesized with
WebAudio; there are no audio files.

## How to play

- **Move** — WASD / arrow keys, or click the ground to walk there.
- **Gather** — stand by a tree, rock or berry bush and press **Space** (or click
  it): wood, stone, berries.
- **Build** — stand by a build site and press **B**. Campfire: 3 wood + 2 stone.
  Shelter: 5 wood + 3 stone. Firelight keeps wolves away and heals you; the
  shelter heals faster and slows hunger.
- **Fight** — when a wolf closes in, press **Space** to swing. A hit wolf drops
  meat and runs for the treeline.
- **Eat** — **E** eats berries (+20 hunger), **Q** eats meat (+34 hunger, +6 HP).
- **R** restart · **P** pause · **M** sound on/off · **Enter** start.

One day lasts 120 seconds: dawn, day, dusk, night. Wolves hunt at night and
will not step into campfire light. Hunger falls all the time; at zero hunger
your health drains. Score = seconds survived + gathering + wolves driven off.
Your best score is kept in `localStorage`.

## Files

| File | What it does |
| --- | --- |
| `game/index.html` | The page: a canvas that fills the window, loads `src/main.js`. |
| `game/src/config.js` | Every tuning number and colour in one place. |
| `game/src/random.js` | Seeded random numbers, so `?seed=7` always grows the same world. |
| `game/src/world.js` | Map generation (trees, rocks, bushes) and the day/night clock. |
| `game/src/entities.js` | The player and the wolves: movement, gathering, fighting, eating, building. |
| `game/src/input.js` | Keyboard and mouse state. |
| `game/src/sound.js` | Programmatic WebAudio sound effects. |
| `game/src/render.js` | All canvas drawing: world, creatures, firelight, HUD, sidebar. |
| `game/src/shots.js` | The four staged screenshot poses (`?shot=day\|night\|build\|dawn`). |
| `game/src/main.js` | Game loop and rules. |
| `main.ts` | The hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`. |
| `serve.ts` | Local static server for playing the game. |
| `shots.json` | The four screenshots and the URL that stages each one. |
| `screenshots/` | Real renders of this game's own code, 1280×720. |

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node <kit>/cli/makefun.mjs check --kit <kit> --repo . --transcripts transcripts.tar.gz
```

## License

MIT — see [LICENSE](LICENSE).
