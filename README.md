# tidewater-gp

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/isnoop4/tidewater-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/isnoop4/tidewater-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Tidewater GP is a six-car circuit racer that runs in a desktop browser from plain static files: no library, no asset files, no network. You pick one of four cars (a low wedge coupe, a tall hot hatch, an open-wheel single seater and a heavy muscle car, each with its own shape, top speed, grip, brakes and appetite for sliding) and one of three coastal circuits (Fishhook Quay, Sharkfin Dunes, Lantern Rock), then race three laps from fourth on the grid. The start is five red lights and a launch you time by holding the revs in the green. Corners have brake boards at 150, 100 and 50 and have to be braked for: arrive too fast and the tyres let go and the car runs wide to the wall. A clean apex or a long handbrake drift pays an exit boost, a rival's tow gives a slipstream, and the five rivals each drive their own car to its limits and stay close to the flag. The display keeps to the corners: place and lap counter, timing tower with gaps, track map, speed, gear and revs. Everything is drawn in perspective on a 2D canvas by the code in `game/src/`, and the sounds are synthesised.

Controls: `W`/`Up` throttle, `S`/`Down` brake and reverse, `A` `D`/`Left` `Right` steer, `Space` handbrake, `R` back on the road, `P` pause, `Esc` garage.

![Mid-race on Fishhook Quay](screenshots/1-race-drift-through-the-hook.jpg)

## Run it

```sh
node serve.ts                          # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts    # what the grader runs: copies game/ and screenshots/, writes dossier.json
node tools/capture-screenshots.mjs     # retakes screenshots/ from the game's own ?shot= scenes (needs a local Chromium)
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=zr9ef9xb&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
