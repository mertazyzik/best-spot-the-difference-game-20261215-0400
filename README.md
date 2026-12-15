# Twin Scene Sleuth — 240 Procedural Picture Pairs, 12 Difference Kinds, 4 Modes

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/mertazyzik/best-spot-the-difference-game-20261215-0400/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/mertazyzik/best-spot-the-difference-game-20261215-0400/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**Twin Scene Sleuth** is an original spot-the-difference game built for the
[make.fun bounty](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400).
Two near-identical pictures sit side by side; click a difference in either
one and both are ringed in green, with a big counter of how many remain.
Every pair is generated procedurally from a seed — no two campaign levels
are the same picture.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` in a desktop browser. No build step, no
network requests, no libraries — plain static files.

| Input | Action |
|---|---|
| Click either picture | Mark a difference (both pictures get the ring) |
| Arrow keys + Enter, Tab | Move the keyboard cursor, guess, switch picture |
| H | Hint — an amber ring pulses on a hiding difference (3 per pair) |
| P / Esc | Pause / resume |
| R | Restart the pair |
| N / Enter on the win card | Next level |
| M | Mute |

## The game

- **240 procedural picture pairs** — 24 scene themes (Sunrise Garden,
  Harbor Dawn, Coral Reef, Night Market, Space Port, Lantern Garden…)
  × 10 seeded variants each, all real and playable in the campaign.
  Difficulty climbs from 3 to 10 differences per pair.
- **12 difference kinds** — colour changed, object vanished, object
  appeared, size changed, turned around, pattern changed, writing
  changed, moved sideways, shadow toggled, one became two, mirrored,
  and detail toggled. Found kinds are named and listed as you play.
- **4 modes** — Campaign (240 levels, stars, unlocks, level select),
  Daily Pair (seeded by the date), Timed Blitz (60 seconds, clear a
  pair for +5s), and Zen (no timer).
- **Score with teeth** — combos pay more, wrong clicks cost 50 points
  and time, hints cost 30, leftover time converts to bonus points.
  Progress, stars, bests and sleuth stats persist in localStorage.
- **Rich procedural scenes** — gradient skies, hills, skylines, shelves,
  reefs and forests behind ~26 hand-drawn canvas objects per picture:
  boats, cats, lanterns, clocks, signs with writing, butterflies…
- **Sound** — synthesised WebAudio only (found chime rising with your
  combo, wrong buzz, hint bell, win arpeggio); no audio files. `M` mutes.
- **Staging** — `?shot=cover|title|play|win&seed=1` poses the real
  game for screenshots.

## Layout

- `game/` — the static game: `index.html` plus one-job modules in
  `src/` (`themes`, `scene`, `game`, `render`, `shots`, `audio`,
  `random`, `main`).
- `main.ts` — the make.fun entrypoint (Node 22, stdlib only): copies
  `game/` + `screenshots/` to `/output` and writes `/output/dossier.json`.
  It clears only the contents of the output directory, never the
  directory itself (the grader mounts `/output`).
- `screenshots/` — four real renders of the game in a browser.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=dbwh3rf9&utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>
