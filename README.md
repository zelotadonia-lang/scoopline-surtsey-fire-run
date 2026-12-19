# scoopline-surtsey-fire-run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/zelotadonia-lang/scoopline-surtsey-fire-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/zelotadonia-lang/scoopline-surtsey-fire-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

SCOOPLINE — Surtsey Fire Run, 1978. A water-bomber flight game over Heimaey, Iceland. Three fire fronts are closing on the harbour and you fly TF-EMB "Ember", a twin-pontoon bomber: thread two survey rings over the island, skim the North Atlantic to scoop a tank of seawater, drop on each fire, then land on runway 09 in a north-west crosswind. A full tank is heavy, skimming too fast tears at the pontoons, and the fuel gauge burns down the whole sortie. Chase view over flat-shaded terrain — Eldfell cone, lava fields, harbour town, lighthouse — with a lit instrument panel and altitude, speed and heading on the HUD. Keyboard and mouse, procedural WebAudio engines, no libraries and no network requests: every pixel is drawn in code.

Controls: arrow keys or A/D bank, Up/Down climb and descend, W/S throttle, hold Space over the sea to scoop and press Space over a fire to drop, mouse steers and clicks to drop, P pauses, M mutes, R restarts.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand the entry in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged deterministically with `?shot=cover|scoop|drop|landing`, and `?auto=1` lets the autopilot fly the whole sortie.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yk7ez00m&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
