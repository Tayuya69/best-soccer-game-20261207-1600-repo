# Ember City vs Tide United — Arcade Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Tayuya69/best-soccer-game-20261207-1600-repo/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Tayuya69/best-soccer-game-20261207-1600-repo/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Bounty: https://make.fun/bounty/best-soccer-game-20261207-1600

A fast 7-a-side arcade soccer match in the browser: Ember City (orange) against
Tide United (blue) under floodlights, with a striped pitch, crowd, score bug,
match clock, live stats and a full-time result screen. Original teams, kits,
art and synthesized sounds — no network requests, static files only.

## Play

```sh
node serve.ts        # serves game/ at http://localhost:8137/
```

- **WASD / arrows** — move the highlighted player
- **Shift** — sprint (drains stamina)
- **J or click** — pass (click aims the pass at a teammate)
- **Hold K or mouse** — charge a shot, release to shoot
- **Space / L** — tackle when defending, switch player otherwise
- **P** pause · **R** restart · **M** mute · **1/2/3** difficulty on the title screen

Opponents press in pairs, mark goal-side and counter-attack; teammates make
channel runs; keepers track the ball and dive at shots. Throw-ins, corners and
goal kicks restart play, goals trigger a celebration and kickoff, and the
3-minute match ends on a full-time stats screen.

## Layout

- `game/` — the static game (`index.html` + `src/` modules: config, match AI,
  render, audio, input/boot with deterministic `?shot=` scenes)
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — tiny local static server for play-testing
- `screenshots/` — real renders of the `?shot=` states
