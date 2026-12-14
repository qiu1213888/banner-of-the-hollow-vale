[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/qiu1213888/banner-of-the-hollow-vale/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/qiu1213888/banner-of-the-hollow-vale/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# Banner of the Hollow Vale

A complete turn-based tactics game in the browser: lead five defenders —
Sella the banneret, Perrin the longbow, Odile the embermage, Wren the
mender and Tam the outrider — through three battles against the ashen
company: the toll-bridge, the emberwood ambush and the hollow gate, where
Warlord Vess makes her stand.

![Mid-battle in the emberwood: blue move tiles, red strike range, turn order and unit card](screenshots/1-cover.jpg)

## How to play

- **Click a blue unit.** Blue tiles show where it can move, red tiles where
  it can strike, and red-ringed foes can be attacked right now. Hover a foe
  for the damage forecast (damage / hit% / crit% / counter).
- **Click a blue tile to move, then click a foe to attack** — or attack
  first and hold position. Each unit moves and acts once per round; when
  everyone has acted, press **End Turn (E)** and the enemy AI moves.
- **Abilities (Q):** Shield Slam stuns an adjacent foe · Piercing Volley
  shoots through a target into the one behind · Ember Nova blasts a 3×3
  patch · Mend heals an ally for 14 · Second Wind lets Tam move and act
  again after acting.
- **Use the ground.** Forest (+2 def), ruins (+3) and villages (+2) give
  cover and dodge; high ground adds defence and +1 range for bows and
  spells; rivers cannot be crossed except by the bridge.
- **Keys:** Q ability · W wait · E end turn · Tab next unit · arrow keys +
  Enter also play · M sound · H help · R restart battle.
- Survivors are field-dressed (+8 HP) between battles. Rout the enemy on
  all three maps to free the vale; lose all five defenders and the banner
  falls. `?seed=N` replays the same hit rolls.

## What's inside

- Grid tactics with terrain movement costs, attack ranges with minimum
  range for bows, counter-attacks, criticals, stuns, healing and AoE.
- An enemy AI that scores every reachable destination: it finishes wounded
  units, hunts your mender, respects counters and takes cover.
- Three hand-made maps, a turn-order strip, unit cards, a battle log and
  damage forecasts — all drawn in code on one canvas, with synthesized
  WebAudio effects. Zero external assets, zero network requests.

## Run it

```sh
node serve.ts --port 8902   # then open http://127.0.0.1:8902/
```

Hand-in check (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. An original game: its own names, maps, art and sounds.
