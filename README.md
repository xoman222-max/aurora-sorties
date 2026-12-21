# aurora-sorties

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/xoman222-max/aurora-sorties/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/xoman222-max/aurora-sorties/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Aurora Sorties** — a complete coastal flight career in the browser:
**252 procedural sorties, 14 mission kinds, 8 aircraft, 48 part swaps,
24 faults & weather events**, dynamic weather and a saved career.

- **252 seeded sorties**: 14 mission kinds (aurora gate runs, harbour mail
  drops, winch rescues, ridge firefighting, recon photography, survey
  escort, island cargo, night mail, storm survey, glacier survey,
  lighthouse inspection, medical delivery, banner tow, search grid) × 18
  generated variants each — route, time of day, weather, wind, par time,
  pay and fault risk all come from the sortie's seed, shown in its briefing
- **8 aircraft** — trainer, seaplane, gate racer, heavy freighter,
  interceptor, amphibian, long-wing surveyor, night-mail plane — each with
  its own performance, paint and price
- **48 part swaps**: 6 slots (engine, wing, fuel system, airframe,
  avionics, landing gear) × 8 options, bought with career credits and
  changing real flight numbers — thrust, drag, turn, fuel, hull, gauge
  accuracy and fault resistance
- **24 events that change how she flies**: 16 faults (magneto drop, fuel
  leak, flap jam, aileron trim runaway, pitot ice, gear stuck up…) and 8
  weather events (crosswind gusts, rain squall, sea fog bank, storm cell,
  icing layer, thermal lift, headwind shear, aurora whiteout), triggered
  mid-sortie and flown around until you land
- **3D-feel world on a 2D canvas**: heightfield islands, a lit harbour
  city, lighthouse with a sweeping beam, glacier, aurora and stars —
  chase or cockpit view, objective rings and a lit home runway
- **8 live instruments** (airspeed, attitude, altimeter, compass, vertical
  speed, tachometer, fuel, hull) plus an ALT / SPD / HDG HUD; faults and
  cheap avionics make the needles lie, good avionics straighten them
- **A career**: credits, XP, 10 ranks from Cadet to Legend of the
  Archipelago, best times per sortie, 12 achievements — saved in
  localStorage
- Synthesized engine/wind/chime audio, no files, no network, no build step

Controls: arrows/WASD fly (or drag the mouse), Shift/Ctrl throttle, F
action (drop / photograph / deliver), G gear, B brake, C camera, P pause,
M mute. Enter opens the sortie board, H the hangar.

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
