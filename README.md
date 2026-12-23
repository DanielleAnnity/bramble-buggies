# bramble-buggies

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/DanielleAnnity/bramble-buggies/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/DanielleAnnity/bramble-buggies/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Bramble Buggies is a 3D kart racer for the desktop browser: eight bugs race hollowed-out fruit through a giant garden, with three courses, six items, charged drifts that fill a nitro tank, boost pads, obstacles that stop you dead, hidden shortcuts and a three-race cup. Every model, texture, tune and sound is made in code, and it runs offline from static files.

![Drifting for the lead on Dewdrop Lane](screenshots/1-race.jpg)

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

## Drive it

| Key | Does |
| --- | --- |
| `W A S D` / arrows | drive and steer |
| `Space` / right mouse button | hop, then hold to drift; let go to boost |
| `Shift` / `F` / middle mouse button | hold to burn nitro |
| `E` / `Enter` / left mouse button | use the item in your slot |
| `C` | look back |
| `M` | steer with the mouse |
| `P` / `Esc` | pause |
| `N` | sound on or off |

Worth knowing:

- A drift charges through three spark colours: dew, amber, blossom. The longer the charge, the longer the boost.
- Drifting also fills the nitro tank, faster at each spark colour. Slipstreams, air hops and boost pads top it up. Hold `Shift` to burn it, for as long as you like or until it runs dry.
- Short boost pads kick you forward the instant you touch them. Some sit in the gap between two obstacles.
- Flower pots, crystal stumps and doughnut stacks stand in the road, and stones line the verge. Hit one squarely and you stop dead. Graze it and you only scrape past. An acorn cap takes the blow for you.
- Press the throttle in the last second of the countdown for a flying start. Hold it from the beginning and you flood it.
- Tap drift again in the air off a ramp to land with a boost.
- Sit close behind a rival for a moment and the slipstream slings you past.
- Each course has a shortcut that leaves the road through the verge. It is narrow, and the dirt is slower than the paving.
- The further back you are, the stronger the items get. A hit spins you once, and then nothing can hit you for a moment.

## How it is put together

| Folder | Job |
| --- | --- |
| `game/src/track` | courses, the centre-line maths, road and ground meshes |
| `game/src/karts` | racers, driving physics, rival drivers, kart models |
| `game/src/items` | item odds, item rules, item models |
| `game/src/race` | the race itself, the cup, and the stage that draws it |
| `game/src/scenery` | flowers, food, sky, planting |
| `game/src/fx` | camera, particles, finishing passes |
| `game/src/ui`, `game/src/audio`, `game/src/core` | HUD and menus, synthesised sound, input and helpers |

The race rules never touch the renderer, so a whole race can be simulated in Node.

The screenshots are the game's own photo mode: `?shot=race`, `?shot=grid`, `?shot=night` and `?shot=finish` play a seeded race forward on autopilot and hold the frame.

`game/vendor` holds [three.js](https://threejs.org) (MIT) and the Lilita One and Fredoka fonts (SIL OFL 1.1), each with its licence.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6cscgbtr&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
