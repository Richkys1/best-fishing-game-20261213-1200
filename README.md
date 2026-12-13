# The Tide Ledger

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Richkys1/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Richkys1/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

Five days to buy back the family dock. Cast at dawn, sell by dusk, and write
every fish in the ledger: 1,500 coins before the bank's deadline, or the old
boards change hands.

A complete dawn-to-dusk lake fishing game in plain HTML/CSS/JavaScript —
every pixel painted in code on one canvas, every sound synthesised with
WebAudio, no assets and no network. Entered in the make.fun
[best fishing game bounty](https://make.fun/bounty/best-fishing-game-20261213-1200)
($100 in USDC across 50 paid places). Referral code: `xmc7n7gx`.

## How to play

Serve the `game/` folder with any static server and open `index.html`
(desktop Chrome, keyboard + mouse):

```sh
npx serve game        # or: python3 -m http.server -d game
```

- **Aim** with the mouse, **hold SPACE / mouse** to charge a cast, release
  to throw. Farther casts reach deeper, rarer fish.
- **W/S** sink or raise the lure, **A/D** wiggle it — watch the cut-away
  depths: a shadow circles, nibbles twice, then truly bites.
- **SPACE the instant “BITE!” flashes** to hook. Too eager spooks it;
  too slow and it spits the lure.
- **The fight:** hold to reel, release when it surges. Tension in the red
  snaps the line; a slack line lets the fish shake free. Clean fights build
  a value streak.
- **Each day** the dockside buyer posts an order (three perch, 8 kg of fish,
  a rare catch…) with a coin bonus. Weather changes the bite rate.
- **At dusk** the ledger totals the day and the tackle shop opens: rod,
  line, lures (match a species' taste), creel, lantern for deeper dusk,
  boots for longer casts. Keys 1–6 buy, N starts the next day.
- **L** opens the logbook (10 species, records, lifetime totals),
  **H** help, **P** pause, **M** mute, **R** restart the day.
- Earn 1,500 coins over five days to keep the dock — then keep fishing,
  endless. Somewhere on the lake bed, something glints…

## What's inside

- 10 species from Silver Minnow to the legendary Moonlit Eel, each with its
  own depth, temperament, lure taste, weight range and painted pattern
- A painted lake that runs dawn → noon → dusk → night: layered ridges, pine
  shore, the buyer's hut, birds, fireflies, rain, a cut-away underwater
  world with weeds, rocks, a sunken rowboat and a treasure chest
- Real mechanics: cast power/angle, depth control, nibble telegraphs, a
  timed hook window, tension/surge/stamina fights, streaks, daily orders,
  weather, a six-track tackle shop and a species logbook

## Layout

```
main.ts            hands the entry in (copies game/ + screenshots/, writes dossier.json)
vendor/            makefun-game.ts from the competition kit, unchanged
game/index.html    the page
game/src/          main, scene (painting), fight (mechanics), hud,
                   species (data), state, audio (synth), rng, shots (staging)
screenshots/       four real renders: dawn cast, the fight, the counted
                   catch, the day ledger + tackle shop
```

`node main.ts` writes `game/`, `screenshots/` and `dossier.json` to
`/output` (or `$MAKEFUN_OUTPUT_DIR`), byte-identical on every run.

## Screenshots

Deterministic staging lives in `game/src/shots.js`: open
`index.html?shot=dawn|fight|catch|shop&seed=7` to reproduce each hand-in
screenshot exactly. They are honest moments of the real game — same
painters, same HUD a player sees — frozen so the render never drifts.

## License

MIT — see [LICENSE](LICENSE).
