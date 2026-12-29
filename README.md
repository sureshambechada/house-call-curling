# House Call: A Curling Duel

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/sureshambechada/house-call-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/sureshambechada/house-call-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

An original top-down curling game for the browser: skip **Crimson** against **Fjord**'s AI across six ends (extra ends if tied). Call draws, guards and take-outs, pick in-turn or out-turn curl, and sweep to stretch the weight and straighten the line. Everything is plain static ES modules with no build step, no libraries and zero network requests — physics, rules, AI and broadcast HUD are all drawn on a 1280×720 canvas.

## Run it

```sh
# Node 22; serves game/ on http://localhost:8080
node serve.ts

# or any static file server pointed at game/
python3 -m http.server 8080 --directory game

# build the make.fun dossier (copies game/ + screenshots/ and writes dossier.json)
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Open `http://localhost:8080` and play. You are Crimson; Fjord takes the opening hammer.

- **Aim:** move the mouse over the ice (or ← / →)
- **Weight:** drag down on the ice, click the weight bar, or press ↑ / ↓ (click or press **Space** to throw)
- **Curl:** click In-turn / Out-turn, or press **A** / **D**
- **Sweep:** hold **Space** or the right mouse button while your stone is sliding
- **Restart / Mute:** **R** / **M**

Deterministic showcase states: `?shot=cover`, `?shot=aim`, `?shot=end`, `?shot=final` (with optional `&seed=N`); see `shots.json`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
