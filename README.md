# Emberfall — a lanternkeeper's descent

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/alamin975/best-roguelike-deckbuilder/rank.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/alamin975/best-roguelike-deckbuilder/reward.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder for the browser, entered in
[make.fun's best roguelike deckbuilder game bounty](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600).

You carry the last lit lantern down twelve floors of an ash tower: a branching
map of battles, elites, hearths, peddlers, omens and caches. Every fight is a
hand of cards against enemies whose **intents** are telegraphed — draft a card
after each victory, forge upgrades at hearths, collect relics and potions, and
face the First Keeper at the bottom.

- 22 cards with upgrades, statuses (Vulnerable, Weak, Burn, Thorns, Plated)
- 9 foes including two elites and a boss, all with readable intents
- Seeded runs (`?seed=1234` replays the same tower), keyboard + mouse
- No build step, no network: static files under `game/`, synthesized sound

## Play

Serve `game/` with any static server, or run `node serve.ts` and open
http://localhost:8080.

## Hand in

`node main.ts` copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the kit's vendored
`buildDossier`.
