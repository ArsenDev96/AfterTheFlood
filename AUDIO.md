# Audio

All sound in After the Flood is **synthesised at runtime** by [dist/audio.js](dist/audio.js) with the
Web Audio API. There are no audio files, samples, fonts of sound or third-party libraries, so there are
**no licences or attribution requirements** for audio, and nothing extra to host or cache.

## Structure
- `Sfx` (global, `audio.js`) owns the one `AudioContext`: buses → master → compressor → output.
  River ambience, effects and the musical cue have separate levels; foreground sounds duck the river briefly.
- `game.js` only calls named events (`fx('cut')`, `fx('dock', pan, last)`, `fx('step', surface, …)` …)
  where they happen. If `Sfx` is missing (tests, no Web Audio) every call is a no-op.
- Sound is on by default. Browsers only start audio inside a user gesture, so `game.js` calls `Sfx.enable()` on the first
  pointer-up, touch-end, click or key press (anywhere but the sound button) and the river starts; until then the speaker icon
  shows "on" and nothing is heard. If the browser refuses, the next gesture tries again. `enable()` does nothing once on, so
  simultaneous or repeated gestures never restart the river, double a loop or repeat the 2.4 s fade-in. The sound button
  toggles the player's preference (`after-the-flood-sound`: `off` or `on`, saved): a muted game never unlocks by itself, on
  this visit or the next, and `Sfx.disable()` fades, suspends and stops every timer. A mute that arrives while the browser is
  still deciding wins. iOS can interrupt a running context (a call, the lock screen); the next touch resumes it, as before.
  A phone's silent switch can still mute Web Audio on iOS; the game cannot detect that.
- `Sfx.reset()` runs on every board start/restart: it stops the restored-workshop activity and the cue.
  The river is one set of looping sources that is never re-created, and one-shot sounds disconnect
  themselves when they end, so nothing accumulates.

## Events
river ambience · rope load/strain · rope cut · rope release · raft motion (water wash, creaks, sloshes) ·
contact splash · dock (and a deeper final dock) · footsteps (wood on the bridge, stone on the quay, one per
foot plant of the walk cycle: frames 3 and 9 of 12) · door · lantern ignition · workshop reopening ·
warm restoration cue · distant hammering/sawing/planing that continues under the completion card.
The painted boards (Bakery, Mill, Sluice, Locks) reuse the same events for their ropes, rafts, docks, footsteps, doors,
lanterns and restoration cue; the Locks finale plays a footstep for each of its four walkers (followers quieter) and one door,
shutter and cue. Once the restored Mill is awake it adds its water and stone beds (`Sfx.mill`). The older single tone
(`Sfx.tone`, through the same master chain) remains for the low knock of a raft pushed against a gate.

## Capturing a review video with audio
`node scripts/serve.cjs --port 8099`, then one of the recorders in `scripts/` (Workshop, Bakery, Sluice, Locks; see README.md), e.g.
`CHROME=<chrome-headless-shell> node scripts/capture-workshop-sound.cjs <playwright-dir> <ffmpeg-with-x264+aac> <out.mp4>`.
The capture ffmpeg is a development tool only (not part of the project, not shipped).
