# aurora-sorties

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/xoman222-max/aurora-sorties/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/xoman222-max/aurora-sorties/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Aurora Sorties** — a complete coastal flight game in the browser. Fly ten
sorties over one archipelago at every hour of the day: thread glowing gates
under the aurora, drop mail on the harbour pier, winch survivors off a
sinking boat, douse ridge fires, photograph the lighthouse and the glacier,
escort the survey plane, and bring the night mail home by the runway lights.

- **10 sorties** with different goals (gates, drops, winch rescues, recon
  photos, escort, firefighting, night and storm flying), par times and pay
- **4 aircraft** — trainer, seaplane, gate racer, heavy freighter — each with
  its own performance, paint and cockpit
- **12 upgrades** (engine, wing, fuel, airframe, avionics, paint) bought with
  career credits and changing real flight numbers
- **3D world on a 2D canvas**: heightfield islands, a lit city, harbour,
  lighthouse, pine forests, glacier, aurora and stars — chase or cockpit view
- **8 live instruments** (airspeed, attitude, altimeter, compass, vertical
  speed, tachometer, fuel, hull) plus an ALT / SPD / HDG HUD
- **Weather that moves**: clear, broken cloud, crosswind, rain, sea fog and
  storm cells roll through mid-sortie, pushing the aircraft around
- **A career**: credits, XP, ranks from Cadet to Legend of the Archipelago,
  best times, achievements — saved in localStorage
- Synthesized engine/wind/chime audio, no files, no network, no build step

Controls: arrows/WASD fly (or drag the mouse), Shift/Ctrl throttle, G gear,
B brake, F action (drop / photograph), C camera, P pause, M mute.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` through any static file server. The entry program
`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory
and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
