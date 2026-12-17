# Audio

All sound in After the Flood is **synthesised at runtime** by [dist/audio.js](dist/audio.js) with the
Web Audio API. There are no audio files, samples, fonts of sound or third-party libraries, so there are
**no licences or attribution requirements** for audio, and nothing extra to host or cache.

## Structure
- `Sfx` (global, `audio.js`) owns the one `AudioContext`: buses → master → compressor → output.
  River ambience, effects and the musical cue have separate levels; foreground sounds duck the river briefly.
- `game.js` only calls named events (`fx('cut')`, `fx('dock', pan, last)`, `fx('step', surface, …)` …)
  where they happen. If `Sfx` is missing (tests, no Web Audio) every call is a no-op.
- The sound button calls `Sfx.enable()` from its click (autoplay rules) and `Sfx.disable()` (fade, suspend,
  stop timers). Sound starts off on every visit; the preference is not stored.
- `Sfx.reset()` runs on every board start/restart: it stops the restored-workshop activity and the cue.
  The river is one set of looping sources that is never re-created, and one-shot sounds disconnect
  themselves when they end, so nothing accumulates.

## Events (Workshop)
river ambience · rope load/strain · rope cut · rope release · raft motion (water wash, creaks, sloshes) ·
contact splash · dock (and a deeper final dock) · footsteps (wood on the bridge, stone on the quay, one per
foot plant of the walk cycle: frames 3 and 9 of 12) · door · lantern ignition · workshop reopening ·
warm restoration cue · distant hammering/sawing/planing that continues under the completion card.
The other boards keep their earlier tones (`Sfx.tone` / `Sfx.noise`) routed through the same master chain.

## Capturing a review video with audio
`node scripts/serve.cjs --port 8099`, then
`CHROME=<chrome-headless-shell> node scripts/capture-workshop-sound.cjs <playwright-dir> <ffmpeg-with-x264+aac> <out.mp4>`.
The capture ffmpeg is a development tool only (not part of the project, not shipped).
