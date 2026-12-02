# lanternfall-tide-gp

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/sharklin-max/lanternfall-tide-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/sharklin-max/lanternfall-tide-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Lanternfall Tide GP — **12 circuits, 10 cars, 6 weathers, 7 rivals, 25 upgrades, 18 medals, 6 contracts, 4 modes, ghost replay + lighthouse-beam boost**

## Run it

```sh
open game/index.html   # desktop Chrome, no build step, no network
```

A top-down circuit racer built around two mechanics no other racer has:

- **The lighthouse beam** sweeps every circuit. Drive inside it to charge
  your lantern, then fire a surge (E) when you need it most.
- **The tide** floods two corners every ~20 seconds. Flooded tarmac is
  slippery, but the current shoves you forward — ride it or respect it.

## Play

Open `game/index.html` in desktop Chrome. No build step, no network.

- Drive: WASD / arrow keys
- Drift: hold Space while steering
- Nitro: hold Shift
- Lantern surge: E (after charging in the beam)
- Pause P · Restart R · Mute M
- Menu: A/D circuit, W/S car, Q/E weather, F rival pace, 1-4 mode,
  G garage, H help, Enter race

## What's inside

- 12 hand-shaped circuits (harbour, salt flats, cliffs, fog marsh, ember
  docks, pine ridge, coral shallows, violet quarry, harvest loops, glacier,
  obsidian spiral, Lantern Crown final), each with its own lighthouse and
  tide corners
- 10 cars with distinct top speed / launch / grip / drift character
- 6 weathers that change grip and visibility (dawn, noon, dusk, lantern
  night, squall rain, fogbell murk)
- 7 named rivals per Grand Prix with individual skill and nerve
- 4 modes: Grand Prix, Time Trial with ghost replay, 6-round Championship
  with points table, Drift Trial scoring
- Garage: 5 upgrade lines × 5 tiers (engine, tires, nitro, lantern coil,
  hull plating), credits earned by racing
- 18 medals, 6 paid harbour contracts, slipstream drafting, a pit box by
  the finish line for hull repairs, local best laps per circuit, pickups
  (nitro, repair, lantern oil, harbour coins), sector timing with deltas,
  timing tower, synthesised engine / drift / bell audio with no audio files

## Structure

- `game/index.html` + `game/src/` — the game (`data.js` catalogue,
  `engine.js` track/physics/AI, `render.js` drawing, `audio.js` sound,
  `main.js` state and race direction)
- `main.ts` — entry program that copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders (`?shot=grid|drift|garage|finish`)

MIT licensed. Original idea, art, names and code.

---

<sub>Entered on [make.fun](https://make.fun/?ref=r5c7y61f&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
