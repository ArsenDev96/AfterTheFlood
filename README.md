# After the Flood

A portrait, web-first puzzle game. Cut ropes with a swipe and let the river carry rafts into place to rebuild the
crossings of a flooded village at dusk. It is plain HTML, CSS and Canvas 2D with synthesised Web Audio: no build
step, no runtime dependencies and no network services.

**Status: Chapter I is complete.** It has five boards: the Workshop, the Bakery, the Mill, the Sluice and the Locks.
A new player starts on the Workshop, where a swipe demonstration shows the first cut. Each board ends with its own restoration scene, and the chapter ends with the finale on the
Locks. The design notes are in [DESIGN.md](DESIGN.md).

## Play locally

```sh
node scripts/serve.cjs            # http://localhost:8080/  (--port 8099, --open)
node scripts/serve.cjs --lan      # also on the local network, for a phone on the same Wi-Fi
```

`serve.cjs` is a dependency-free static server for `dist/`. Any static server works: the site is `dist/` as it is.
Node 18 or later is enough for every script here.

## Checks

```sh
for f in dist/*.js scripts/*.cjs; do node --check "$f"; done   # syntax
node scripts/check-assets.cjs     # every referenced file exists in dist/, and every file in dist/art/ is referenced
node scripts/check-puzzles.cjs    # the full regression suite (a minute or two)
```

`check-puzzles.cjs` runs `dist/river.js` and `dist/game.js` in a Node `vm` with a mock DOM and canvas. It plays:
- first-time onboarding (the swipe demonstration on the Workshop) and all five boards: wins, misses, the named loss causes and the retry lines;
- the restoration sequences and the cards;
- timed gate releases on the Sluice and the Locks;
- the Locks geometry sweep and the finale's order of events;
- saved progress across reloads, replays and old saves;
- reduced motion.

It prints one "Passed …" line, or stops at the first failing assertion.

## Layout

| Path | What it is |
|---|---|
| `dist/index.html`, `game.css` | The page: the HUD, the gate status row, the board with its result card laid over it, the guidance line, the Restart and Help bar, and the sheets (places, help, and the iPhone install steps). |
| `dist/game.js` | Puzzle data (`levels`), fixed-step simulation (`advance`), feedback, saved progress, and all canvas rendering (`draw`). |
| `dist/river.js` | `advectRiverPoint`, shared by the game and the tests. |
| `dist/audio.js` | `window.Sfx`: every sound, synthesised at run time ([AUDIO.md](AUDIO.md)). |
| `dist/ui.js`, `install.js` | Sheets and focus; the header's Install game button (the browser's own prompt, or the Add to Home Screen steps on iPhone and iPad; hidden in the installed app). |
| `dist/art/` | Runtime images only (see below). |
| `art/` | Approved source art for the painted boards. |
| `reference/approved-workshop.png` | The approved Workshop picture the dusk look was matched to. |
| `glints-layout.json` | The Workshop reflection-sprite rectangles, mirrored in `workshopGlintSprites` and pinned by the tests. |
| `scripts/` | The server, the checks, the capture tools and the sprite generator. |

The rendering helpers and how a board opts into them are described in [RENDERING.md](RENDERING.md).

## Asset conventions

- **Board space.** The board is 480 x 600 units, at most 2 device pixels per unit. Every painted board is one plate of 1122 x 1402 px
  (the board's own 4:5), drawn whole at (0,0). A plate is never cut, fitted or stretched; the puzzle geometry is measured from the art
  instead (`*Quay` profiles from its alpha). The Workshop is the one exception: `workshopFit` places its older two-half art.
- **Source and runtime.** The approved source goes in `art/<board>/`, usually as the generated PNG, and is never edited.
  The runtime copy is `dist/art/<board>/<board>-banks.webp`: lossless, the same size, with the alpha kept and the river transparent.
  The Bakery's plate is near-lossless. The Workshop's `.webp` files are byte-identical in both places.
- **Characters.** The walkers' sprite sheets come from `scripts/make-carpenter-sprites.py` (Pillow + NumPy, no outside art):
  `VARIANT=baker|miller|keeper python scripts/make-carpenter-sprites.py out.webp preview.png` builds one sheet. Each sheet has
  12 frames walking east and 12 walking away.
- **Fallbacks.** Until a board's own art has loaded, the canal art (`canal-water.png`, `canal-left-bank.png`, `canal-right-bank.png`,
  `wood-raft.webp`), or else `twilight-river.webp` and simple drawn shapes, stands in.
- **Nothing generated is required.** All bank lighting, windows, doors, gates, foam, ripples, mist and smoke are drawn at run time
  over the plates. Reduced motion shows every restoration finished.
- **Unused sources.** `art/workshop/amber-water-reflection-sprite-atlas.png` and its WebP `workshop-amber-glints.webp` are the superseded
  amber reflection atlas, kept as source only. `check-assets.cjs` fails if anything in `dist/art/` is not referenced by the game.
- **Not versioned.** Review captures (`*-review/`) and videos are ignored. Rejected drafts and retired notes go in `archive/`
  (ignored, described in its own README).

## Saved progress

The game stores three `localStorage` keys:
- `after-the-flood-first-cut`: `1` once the player has cut a rope. Until then the Workshop shows the swipe demonstration.
- `after-the-flood-tutorial`: written by older versions for the removed opening. It is ignored; such saves resume their furthest board.
- `after-the-flood-cleared`: the number of boards cleared, from 0 to 5. At 5 the game reopens on the finished chapter.
  A value outside that range is brought into it (9 counts as 5), and anything that is not a number counts as 0.

Replaying a board never lowers the saved count.

## Capture tools (development only)

The recorders drive a real browser and record the game's own audio. They need Playwright and an ffmpeg with x264 and AAC.
Neither is part of the project, so pass their locations as arguments. Start `node scripts/serve.cjs --port 8099` first.

```sh
node scripts/capture-workshop-sound.cjs <playwright-dir> <ffmpeg> out.mp4
SEQ='[[seconds,rope],...]' node scripts/capture-bakery.cjs <playwright-dir> <ffmpeg> out.mp4
node scripts/capture-sluice.cjs <playwright-dir> <ffmpeg> out.mp4 [review-dir]
node scripts/capture-locks.cjs  <playwright-dir> <ffmpeg> out.mp4 [review-dir]
```

Every rope in a recording is cut by a real mouse stroke. Nothing is docked or positioned by the script.
