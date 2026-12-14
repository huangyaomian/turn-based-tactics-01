[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/huangyaomian/turn-based-tactics-01/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/huangyaomian/turn-based-tactics-01/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# Emberfall Banner — a turn-based tactics campaign

Five heroes, one banner, three battles: hold the ford, break the pinewood
ambush, and storm the Ash Warlord's fort. A complete grid tactics game —
initiative turn order, move and attack ranges you can read at a glance,
damage forecasts before you commit, and terrain that changes the plan.

## How to play

Open `game/index.html` in a desktop browser. No build step, no network,
no libraries: the battlefield is hand-drawn canvas art and every sound —
swords, bowstrings, ember bursts, war-drums — is synthesized WebAudio.

- **Turn order:** fastest unit acts first; the bar at top-right shows the
  whole round, HP included. Your rogue opens almost every round.
- **Move:** blue tiles are reachable (terrain costs movement), the red
  fringe is your weapon range from there. Click a tile, or use
  arrows/WASD + Enter.
- **Strike:** red-ringed foes are in range. First click opens the
  **damage forecast** — damage, hit %, crit %, counterattack — second
  click commits. **Space** waits, **Esc** reconsiders.
- **Abilities (key 1):** Knight's Shield Bash stuns, Archer's Long Shot
  reaches +2 with no counter, Mage's Ember Nova splashes a cross,
  Cleric's Mend heals 14, Rogue's Backstab teleports behind a foe and
  crits.
- **Terrain:** forest +2 defence and 20% avoid, hills extend ranged
  weapons by 1, forts give +3 defence and mend their holder each round,
  rivers block all but the bridge.
- **Campaign:** win a battle, draft one of three banner upgrades
  (vigor / whetstones / marching boots / aegis charms), march on.
  Survivors rest and recover 8 HP between battles.
- **M** mutes. **Tab** inspects units.

## The squad

| Hero | Class | Role |
| --- | --- | --- |
| Ser Brann | Knight | Armoured wall; Shield Bash stuns |
| Wren | Archer | Range 2–3, 4 from a hill; Long Shot |
| Odile | Mage | Pierces half of armour; Ember Nova |
| Brother Fen | Cleric | Mend keeps the banner standing |
| Sable | Rogue | Fastest alive; Backstab crits |

## Structure

- `game/src/data.js` — terrain, classes, abilities, the three maps, upgrades
- `game/src/rules.js` — pure tactics logic: movement flood-fill, ranges,
  forecast, initiative, enemy AI (unit-tested in Node)
- `game/src/state.js` — campaign/battle state, turn advancement, draft
- `game/src/render.js` — all canvas drawing: grid, figures, overlays,
  turn-order bar, forecast panel, screens
- `game/src/main.js` — game flow, input, combat resolution, enemy turns
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — deterministic scenes for the entry screenshots
- `tools/test.mjs` — 40 logic tests (`node tools/test.mjs`)
- `tools/shot.sh` — retake the four screenshots via headless Chrome

MIT licensed.
