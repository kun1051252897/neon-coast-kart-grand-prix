# neon-coast-kart-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/kun1051252897/neon-coast-kart-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/kun1051252897/neon-coast-kart-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Neon Coast Kart Grand Prix**

A pseudo-3D kart racer set on the Sunset Bay coast at dusk. Eight
racers, three laps, one sinking sun: drift through palm-lined bends,
grab item boxes, burn nitro and outsmart seven AI rivals to take the
chequered flag.

Everything is drawn and synthesized in code - canvas vector artwork
for the karts, track and sunset, WebAudio for the engine, music and
effects. There are no image files, no fonts to load and no network
requests; the whole game is a static page.

## How to play

Open `game/index.html` in a browser, or serve the folder with any
static file server (for example `python3 -m http.server` inside
`game/`) and visit the page it prints.

| Key | Action |
| --- | --- |
| Up / W | Accelerate (hold during the countdown to rev) |
| Down / S | Brake |
| Left / Right or A / D | Steer (or hold the pointer on the canvas) |
| Shift + steer | Drift - release for a mini-turbo |
| Space | Use item |
| E | Burn 25 nitro meter for a boost |
| P / Esc | Pause |
| R | Restart race |
| M | Mute |

Release the throttle exactly on GO for a rocket start. Drifting and
slipstreaming rivals charge the nitro meter; grass, sand and sea
spray slow you down, so keep it on the asphalt.

## Items

Item boxes float in rows of three around the circuit:

- **Nitro tank** - instant boost with blue exhaust flames.
- **Shield** - a bubble that shrugs off bumps and banana peels.
- **Banana peel** - drop a trap behind you; rivals spin out on it.
- **Magnet** - a short boost that vacuums up nearby item boxes.

Cyan chevron pads on the road give a free boost if you clip them.

## Features

- Segment-projection pseudo-3D road with bends, crests, dips,
  red-and-white rumble strips and sunset fog.
- Layered parallax backdrop: striped retro sun, mountains, a lit
  city skyline, sea glitter, palms, neon billboards and flags.
- Eight distinct karts with named AI drivers, rubber-band pacing,
  lane changes, banana avoidance and occasional item use.
- Full race flow: menu, grid countdown with start lights, live
  standings tower, lap timing, final-lap banner, finish confetti
  and a results table.
- HUD with position, lap, race clock, minimap with live racer dots,
  arc speedometer, item slot and nitro meter.
- Synthesized soundtrack and effects: speed-tracking engine note,
  synthwave bass/arp loop, pickups, boosts, bumps and fanfares.
- Deterministic screenshot scenes via `?shot=grid`, `?shot=race`,
  `?shot=drift` and `?shot=finish` (optional `&seed=` parameter).

## Project layout

- `game/index.html` - page shell, loads the scripts below.
- `game/styles.css` - canvas scaling and page backdrop.
- `game/src/util.js` - constants, math helpers, seeded RNG.
- `game/src/audio.js` - WebAudio engine, music and effects.
- `game/src/track.js` - circuit segments, scenery, minimap outline.
- `game/src/sprites.js` - canvas-drawn karts, palms, signs, items.
- `game/src/input.js` - keyboard and pointer input.
- `game/src/hud.js` - HUD, menu, countdown and results overlays.
- `game/src/game.js` - race simulation: physics, AI, items, laps.
- `game/src/render.js` - sky, road projection and scene painting.
- `game/src/main.js` - bootstrap, frame loop, screenshot scenes.
- `screenshots/` - cover, grid, drift and finish captures.

## License

MIT - see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
