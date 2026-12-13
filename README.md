# emberwater-fishing

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/bede328/emberwater-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/bede328/emberwater-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**EMBERWATER — One Golden Day** is a complete dawn-to-dusk fishing game on a
mountain lake, drawn entirely with canvas paths (no image or audio files).
Aim with the mouse, hold to charge the cast, watch the float, strike on the
**!**, then play the tension meter — hold to reel, ease off in the red or the
line snaps. Thirteen original species swim visibly under the surface, from the
Ember Minnow to the crowned Ember King. Every catch is counted, weighed and
logged in Today's Haul; coins buy better bait, rods, line and floats in the
tackle shop, and new spots (Pine Shadow, Kingsdeep) open as the creel fills.
Reach **8 fish or 150 coins** in one 3-minute day as the light slides from
dawn to dusk. Sounds are synthesized live with WebAudio.

Controls: mouse aim · hold CLICK/SPACE to cast · CLICK/SPACE to strike ·
hold to reel · 1–3 bait · B shop · L log · Q spot · P pause · M mute ·
R new day.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080 — or just open game/index.html in Chrome.
# Hand-in build (copies game/ + screenshots/ and writes dossier.json):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=tbzznm8v&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
