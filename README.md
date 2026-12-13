# makefun-turn-based-tactics-game-01

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ysqzcy/makefun-turn-based-tactics-game-01/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ysqzcy/makefun-turn-based-tactics-game-01/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Thornbanner Tactics** — raiders have seized the banner shrines of the
thornwood. Command five heroes (knight, archer, ember mage, cleric,
rogue) across three maps: Miller's Ford, the River Crossing, and
Warchief Brakka at the Thornbanner. Terrain is a weapon, every raider
telegraphs its intent, and no forecast ever lies.

Bounty: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

## How to play

- **A turn:** click a hero, then a blue tile to move (forest and hills
  cost 2). Red-outlined raiders can be attacked — the forecast panel
  shows hit %, damage, crit chance and the counterattack before you
  commit. `Q` fires the hero's ability, `W` waits, `U` undoes a move,
  `Space` ends the turn.
- **Five heroes, five jobs:** Ser Branna's Shield Slam stuns; Wren's
  Pinning Volley rains a 3×3; Casimir's Ember Nova blasts 3×3 (mind
  the friendly fire); Sister Odile mends; Fen shadowsteps and
  backstabs (+4 damage) any foe an ally stands beside.
- **Terrain decides:** thornwood gives +1 DEF and −20% to be hit; high
  ground extends bows (+1 range, +2 damage); the banner shrine gives
  +2 DEF and heals 3 HP a turn; river and boulders block the way.
- **Honest enemies:** a red `!` marks every raider that can strike
  next turn — hover it to see exactly who it intends to hit. Shamans
  mend their wounded; Brakka's war roar buffs his pack. The AI scores
  moves with the same forecast you see.
- **The campaign:** three maps, XP and levels, 40% mending between
  maps, fallen heroes carried back at half HP, and a choice of three
  relics after each victory (boots, whetstones, second wind…).

## Controls

| Input | Action |
| --- | --- |
| Click hero / blue tile / red raider | Select / move / attack |
| Q | Ability (then click a violet tile) |
| W / U | Wait / undo move |
| 1–5 or Tab | Select hero / next ready hero |
| Arrow keys + Enter | Keyboard cursor, confirm |
| Space | End turn |
| H | Help |
| Esc / P | Cancel ability / pause |
| M | Mute |
| R | Restart campaign |

## Run it

No build step, no dependencies, no network requests — plain static
files, all art drawn in code, all sound synthesised with WebAudio.

```sh
node serve.ts          # then open http://localhost:8080
```

or serve `game/` with any static HTTP server, or open
`game/index.html` directly in desktop Chrome. Add `?seed=N` for a set
campaign (same hit rolls, loot offers and enemy choices every replay).

Hand-in check (copies `game/` + `screenshots/` and writes
`dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the page; `game/src/` holds the game, one job
  per file: `random.js` (seeded RNG), `data.js` (terrain, classes,
  three maps, relics), `world.js` (movement, forecasts, abilities,
  enemy AI and intent, XP, loot), `art.js` (board, terrain and ten
  unit silhouettes drawn in code), `render.js` (HUD, forecast panel,
  turn order, overlays), `audio.js` (synthesised swords, bows, magic,
  war drums), `input.js` (mouse + keyboard orders), `shots.js`
  (staged screenshot scenes), `main.js` (canvas, loop, seed).
- `main.ts` — hands the game in via `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (a mid-battle
  forecast, Ember Nova targeting, the relic choice, the title).

---

<sub>Entered on [make.fun](https://make.fun/?ref=ypybss09&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
