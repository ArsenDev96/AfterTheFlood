# After the Flood

A portrait, web-first puzzle game. Cut ropes with a swipe and let the river carry rafts into place to rebuild the
crossings of a flooded village at dusk. It is plain HTML, CSS and Canvas 2D with synthesised Web Audio: no build
step, no runtime dependencies and no network services, except optional Google Analytics on the production site
once a player allows it (see [Analytics](#analytics)).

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
node scripts/check-sound-browser.cjs <playwright-dir> [webkit-exe]  # default-on sound, unlock, mute and persistence in a real browser
node scripts/check-analytics.cjs  # every analytics event, consent and the production-only rule, with a mocked collector
```

`check-puzzles.cjs` runs `dist/river.js` and `dist/game.js` in a Node `vm` with a mock DOM and canvas. It plays:
- first-time onboarding (the swipe demonstration on the Workshop) and all five boards: wins, misses, the named loss causes and the retry lines;
- the restoration sequences and the cards;
- timed gate releases on the Sluice and the Locks;
- the Locks geometry sweep and the finale's order of events;
- saved progress across reloads, replays and old saves;
- reduced motion.

It prints one "Passed …" line, or stops at the first failing assertion. `check-analytics.cjs` works the same way (see [Analytics](#analytics)).

## Layout

| Path | What it is |
|---|---|
| `dist/index.html`, `game.css` | The page: the HUD, the gate status row, the board with its result card laid over it, the guidance line, the Restart and Help bar, and the sheets (places, help, privacy, the analytics question, and the iPhone install steps). |
| `dist/game.js` | Puzzle data (`levels`), fixed-step simulation (`advance`), feedback, saved progress, and all canvas rendering (`draw`). |
| `dist/analytics.js` | `window.GameAnalytics`: consent, the GA4 events and gtag.js loading. The game works the same without it. |
| `dist/river.js` | `advectRiverPoint`, shared by the game and the tests. |
| `dist/audio.js` | `window.Sfx`: every sound, synthesised at run time ([AUDIO.md](AUDIO.md)). |
| `dist/ui.js`, `install.js` | Sheets and focus (`window.GameSheets`); the header's Install game button (the browser's own prompt, or the Add to Home Screen steps on iPhone and iPad; hidden in the installed app). |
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

The game stores these `localStorage` keys:
- `after-the-flood-first-cut`: `1` once the player has cut a rope. Until then the Workshop shows the swipe demonstration.
- `after-the-flood-tutorial`: written by older versions for the removed opening. It is ignored; such saves resume their furthest board.
- `after-the-flood-cleared`: the number of boards cleared, from 0 to 5. At 5 the game reopens on the finished chapter.
  A value outside that range is brought into it (9 counts as 5), and anything that is not a number counts as 0.

Replaying a board never lowers the saved count.

`after-the-flood-sound` holds the sound preference: `off` once the player mutes, `on` once they unmute, absent for a player who
has never touched it (sound is on by default). See [AUDIO.md](AUDIO.md).

`analytics.js` keeps one more key, `after-the-flood-analytics-consent` (`granted` or `denied`, absent until the player
chooses). It never reads or changes the three above.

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

## Analytics

Phase A1: Google Analytics 4 through `gtag.js` (no Tag Manager, no backend, no dependencies), all in `dist/analytics.js`.

### Configuration

The constants at the top of `dist/analytics.js`:

| Constant | Value | Meaning |
|---|---|---|
| `MEASUREMENT_ID` | `G-LPJT7RSZWC` | The GA4 web stream. |
| `PRODUCTION_HOST` | `aftertheflood.onrender.com` | Analytics runs only on `https://` + this exact host. Anywhere else (localhost, the LAN, previews, another domain) it never asks, loads or sends anything. A custom domain needs this changed. |
| `UTM_KEYS` | `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, `utm_id` | The only query parameters kept in `page_location`, for campaign attribution. Every other parameter, and the fragment, is dropped. A value is kept only if it is a plain label: 1 to 64 characters of letters, digits, `.` `_` `~` `-`, starting with a letter or digit, and without a run of 10 or more digits. Emails, spaces, markup and phone-like numbers are dropped, and only the first occurrence of a key is read. |
| `FAILURE_REASONS` | see below | The only values `failure_reason` can take. |

Add `?analytics_debug=1` to the production address to send with `debug_mode`, so events appear in GA4 **Admin > DebugView**.

### Consent and privacy

- Basic consent mode: before the player chooses, `gtag.js` is not loaded and nothing is sent. The first visit on the production
  site asks with equal **Decline** and **Allow** buttons (the sheet can also be dismissed with Escape or a tap outside; it is
  asked again next time). **Help > Privacy & analytics** shows the notice and the current choice, and changes it.
- Nothing is queued before consent. Gameplay that happens before the player allows analytics is not recorded at all, so a
  first-time player's board start, `tutorial_begin` and first touch are lost if they Allow later. On Allow the visit's
  `game_launch` is recorded, and every event from then on.
- On Allow: `consent default` with `analytics_storage: granted` and `ad_storage`, `ad_user_data`, `ad_personalization`
  denied; `allow_google_signals` and `allow_ad_personalization_signals` false; `gtag.js` loads asynchronously; `config`
  sends the visit's single `page_view`. `page_location` is origin + path + the approved UTM parameters; `page_referrer` is
  only the referring site's origin, and only for an ordinary public host (empty for the game's own address, IP addresses,
  `localhost` and non-web referrers).
- Automatic GA4 events (`session_start`, `first_visit`, `user_engagement`) are sent by gtag.js itself, so the clean values are
  also set for every hit (`gtag('set', ...)`), and before gtag.js loads the address bar is replaced with the clean address
  (`history.replaceState`; the game has no routes), so nothing in the page address can reach a hit. Enhanced measurement
  events are chosen in the GA4 stream, not by the page: keep them off (see GA4 setup). The one link in the game, the Google
  policy link in Privacy, would send an outbound `click` event with that policy address only if Enhanced measurement's
  outbound clicks were on.
- On Decline after Allow: `consent update` to denied, `ga-disable-G-LPJT7RSZWC`, and the `_ga` cookies are removed.
- No user ID, names, emails, free text or URLs are sent. Every parameter is a number, a boolean or a fixed short string.
- Play never depends on analytics: `game.js` and `install.js` report through a guard that swallows every error, and every
  entry point in `analytics.js` is wrapped the same way. Blocked, declined, missing or offline analytics changes nothing.
- There is no service worker, so nothing from Google is cached. If one is added, it must not cache or intercept
  `www.googletagmanager.com` or `*.google-analytics.com`.

### Events

"Once per load" events are sent at most once per page load. "Board" is `level_name` (Workshop, Bakery, Mill, Sluice, Locks)
and `level_number` (1 to 5).

| Event | When | Parameters |
|---|---|---|
| `page_view` | Once per load, after consent (sent by `config`). | `page_location` (UTM only), `page_referrer` (origin), `page_title` |
| `game_launch` | Once per load. | `launch_mode`: `browser` or `standalone` |
| `game_start` | Once per load: the first touch on the board or a Cut control. | board |
| `tutorial_begin` | Once per load: the swipe demonstration appears for a player who has never cut a rope. | board |
| `tutorial_complete` | The player's first rope cut ever (once per save). | board |
| `level_start` | Every start of a board: on load, Restart, Try again, Replay, Continue, or a pick from the list. Not when a finished save reopens on its chapter screen. | board, `chapter_number`, `attempt_number`, `is_replay` |
| `level_retry` | A start of the same board as the attempt before it (Restart, Try again, Replay). Sent before its `level_start`. | board, `attempt_number` |
| `level_end` | Once per attempt, when the board is won (all rafts docked) or lost. Not for the restoration that follows, and not for abandoned attempts. | board, `success`, `attempt_number`, `duration_seconds`, `ropes_cut`, `is_replay`, `failure_reason` (losses only) |
| `hint_used` | Help is opened, once per attempt. | board |
| `chapter_complete` | The first time the save reaches all five boards. Never for a replay or a reopened save. | `chapter_number`, `levels_completed` |
| `pwa_install_requested` | The Install game button, once per load per method. | `installation_method`: `browser_prompt` or `ios_instructions` |
| `pwa_installed` | The browser's `appinstalled` event (Chromium browsers only), once per load. | `installation_method`: `browser_prompt`, or `browser_menu` if the button was not used |

- `attempt_number`: 1 for the first start of that board in this page load, counting every start.
- `is_replay`: the board had already been cleared on this save when the attempt began. `success: true` with
  `is_replay: false` is a first completion.
- `duration_seconds`: play time on the board to the result, one decimal. It is the game's own clock, which stops while the tab is hidden.
- `ropes_cut`: ropes cut on that attempt.
- `failure_reason`: `missed_gap` (a raft crossed the bridge outside its gap), `out_of_order` (a raft arrived before the raft
  it rests on had docked), `guide_rope_lost` (its guide rope was cut before it reached the gap), `gate_closed` (the
  Sluice or Locks gate stopped it), `raft_lost` (any other raft lost downstream).

### Limitations

- **iOS installation can't be detected.** Safari has no install prompt and no `appinstalled` event, so iPhone and iPad only send
  `pwa_install_requested` (`ios_instructions`). A Home Screen web app usually keeps its own storage, apart from Safari, so it
  may ask for consent again and count as a new GA4 user. Its `game_launch` has `launch_mode: standalone`: use that (on iOS) as the
  closest measure of installs.
- `pwa_installed` exists only where the browser fires `appinstalled` (Chrome, Edge, Samsung Internet), including installs
  from the browser's own menu.
- Only players who choose Allow are counted, and only from the moment they choose. Ad blockers and offline play also lose
  events: gtag does not queue them for later.
- The cleaning of automatic events is verified against the commands the page sends and the address bar, not against Google's
  servers. After the first deploy, check one hit in DebugView or the browser's Network tab (`dl` and `dr` should be clean).
- `attempt_number` restarts at 1 on every page load. It is not stored, so no analytics data is kept on the device.
- An attempt that is restarted, switched away from, or closed before it is won or lost has a `level_start` and no `level_end`.
- `hint_used` counts opening Help, including to reach Privacy or the Cut controls.
- GA4 turns booleans into the strings `true` and `false`. Standard reports take 24 to 48 hours; Realtime and DebugView are immediate.

### GA4 setup

1. **Data stream** (Admin > Data streams > the web stream): under Enhanced measurement keep **Page views** and turn the rest
   off (scrolls, outbound clicks, site search, video, file downloads, form interactions). None apply to this game, and the
   game sends its own events. Leave "Page changes based on browser history events" off.
2. **Google signals** (Admin > Data collection): leave off. The game already disables it and ad personalisation on every hit.
   Optionally set data retention (Admin > Data retention) to 14 months for longer explorations.
3. **Custom dimensions** (Admin > Custom definitions > Create custom dimension, scope **Event**, the event parameter name
   as the dimension name): `level_name`, `level_number`, `chapter_number`, `attempt_number`, `success`, `is_replay`,
   `failure_reason`, `installation_method`, `launch_mode`.
4. **Custom metrics** (same page, Custom metrics, scope Event): `duration_seconds` (unit: Seconds), `ropes_cut`
   (Standard), `levels_completed` (Standard).
5. **Key events** (Admin > Events, after the events have arrived once): mark `tutorial_complete`, `chapter_complete` and
   `pwa_installed`.
6. **Funnels** (Explore > Funnel exploration). Use a closed funnel, and add parameter filters to a step with "Add parameter":
   - Onboarding: `game_launch` → `tutorial_begin` → `game_start` → `tutorial_complete` → `level_end` (level_name = Workshop, success = true).
   - Chapter I progression: `level_start` (level_number = 1) → `level_end` (level_number = 1, success = true, is_replay = false)
     → the same for 2, 3, 4 and 5 → `chapter_complete`. Turn on "Show elapsed time".
   - Difficulty per board: a free-form exploration of `level_end` by `level_name` × `success` × `failure_reason`, with the
     average of `duration_seconds` and `attempt_number`.
   - Install: `pwa_install_requested` → `pwa_installed`, broken down by `installation_method` (Chromium only).
7. **Check it**: open `https://aftertheflood.onrender.com/?analytics_debug=1`, choose Allow, play the Workshop, and watch
   Admin > DebugView. Campaign links keep their attribution, for example
   `https://aftertheflood.onrender.com/?utm_source=newsletter&utm_medium=email&utm_campaign=chapter1`.

### Tests

- `node scripts/check-analytics.cjs` runs `analytics.js`, `river.js`, `game.js` and `install.js` together in a Node vm,
  with `window.dataLayer` as the mocked collector. It covers:
  - every event and parameter, and the production-only rule;
  - nothing loaded, sent or queued before Allow or after Decline, and one `page_view` per load;
  - sanitised addresses, referrers and campaign values on every command, and a fixed list of commands and events;
  - de-duplication;
  - new, returning and finished saves, retries and replays, and failure reasons;
  - withdrawing consent, installation, and contained failures (blocked storage, a collector that throws, no analytics at all).
- `node scripts/check-analytics-browser.cjs <playwright-dir> [baseline-dist] [screenshot-dir]` runs the real page in a
  phone-sized Chromium, served at the production address by request interception, with `gtag.js` stubbed and every Google
  request counted, so nothing reaches Google. It checks:
  - the consent sheet and its equal answers;
  - zero requests before a choice and after Decline, and one `gtag.js` load after Allow;
  - other hostnames, a blocked `gtag.js`, and offline play;
  - with a baseline (`git archive <commit> dist | tar -x -C <dir>`), that all five boards and the page draw the same pixels as before.
