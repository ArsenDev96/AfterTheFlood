# After the Flood

## Game direction

A portrait, web-first puzzle game. Reconnect a miniature flooded village one location at a time. Chapter I, the village, is complete: five locations (workshop, bakery, watermill, sluice and locks), starting on the workshop. After the Flood is still the working title.

The player's tool is a swipe that can snap several ropes at once. They choose the order and the path of each swipe. The rope that survives a cut can guide a raft into place. Give players time to inspect the rigging. Once they release a raft, it continues to move with the current.

The visual target is a handcrafted clay and painted-wood village at twilight, with amber windows, cool water, and readable rope endpoints. Use foam, wakes, rope recoil, and docking sounds to show why something moved. Each solved puzzle has a small village payoff, such as the carpenter crossing to light the workshop, and the chapter ends with everyone crossing the finished locks.

## Rules to preserve

- An untouched raft starts moored. Once any of its lines is cut, current and the remaining tether lengths determine its position and rotation. A taut rope pulls from its own attachment point. Slack lines never push.
- Cutting the last line releases the raft from its current position and momentum. A raft that misses its mooring can drift downstream. Restart is immediately available.
- A bridge can require supporting sections to dock before another section can seat. Any wait required by the puzzle comes from movement in the scene. In the sluice puzzle, the visible gate opens on a repeating cycle and retracts into the banks when fully open. Time the release for a clean pass. Contact with an arm can slow or deflect the raft while the current keeps pushing. A fully released raft blocked by the fully closed gate loses the round. A raft with a line attached stays in play and the gate continues cycling. Waiting at the mooring carries no penalty.
- Foam and wakes show the same current the rafts experience. Currents are fixed to the river and independent of docking targets and completion state. Only a raft that crosses within the marked mooring can dock. A late or off-center release must be able to miss, including when only one tether is left.
- Keep mouse and touch swipes, cut controls, optional sound, and saved progress. Keep the prototype private while developing it. The web build uses free tooling, with no services or dependencies required to play.

## Status

Chapter I is complete and approved. Each board teaches one idea: guide and release (Workshop), guides on both banks (Bakery), bridge assembly order (Mill), timing a moving gate (Sluice), and two independent timed docks (Locks). All five boards have their painted banks, restoration scenes and sound.

Still to do before a public release: test on physical phones (touch accuracy, performance, loading), confirm the release name, and playtest the chapter as a whole.

## Build and checks

The site is `dist/` as it is, with no build step. Local play, the checks and the asset conventions are in [README.md](README.md); the rendering helpers are in [RENDERING.md](RENDERING.md); sound is in [AUDIO.md](AUDIO.md).

## First play (M1)

A fresh save starts on the Workshop board. A player who has never cut a rope (no `after-the-flood-first-cut`) gets the swipe demonstration on the Workshop's first rope and the guidance line "Swipe a finger across a rope to cut it."; the first cut retires both for good. The separate opening scene ("The Crossing") and "Replay the opening" have been removed from the game, together with the plain feedback only it used: every board has the full cut, dock and restoration treatment, so the `polished` flag is gone too. There is no Settings sheet and no full-screen toggle: the page already fills the visible viewport, and the installed app runs standalone. The header's last icon is Install game: it opens the browser's own install prompt where there is one (`beforeinstallprompt`), opens the Add to Home Screen steps on iPhone and iPad, and is hidden everywhere else and in the installed app. Older saves resume their furthest board whatever `after-the-flood-tutorial` holds; a save from before the first-cut marker existed sees the demonstration once, on the board it resumes.

## Workshop (first puzzle)

Moorings: every rope post stands at ground level, never on a roof or wall: the left raft's two upper ropes on the cobbled walk, its lower rope on the quay coping just above the bank lantern, the right raft's three upper ropes on the coping under the eaves, and its bottom rope on the coping between the hanging sign and the barrel. No post is near the carpenter's way up the right quay. Both rafts start and stay wholly on the water: the board's `quay` profile (the painted water's edge every 10 rows) is a wall each raft stops against, so a raft hanging on a rope tied to a bank rests against that quay instead of riding up it. The right quay bulges into the river by the door, so a loose right raft cannot reach gap 2 without going over it; the right raft starts further left, and its bottom rope is a guide that swings it in. Solution: cut the left raft's two upper ropes (its lower rope swings it into gap 1), then the right raft's three upper ropes (its bottom rope swings it into gap 2), in any order. Cutting either lower rope loses, as does freeing the right raft before the left has docked. Both guides carry slack (`guide(...,{slack})`) and draw tight partway down; the right guide is tied just left of the raft's centre (`lever`), so once docked it runs up between the bridge lanterns.

Each raft and its gap share a number and colour (1 amber, 2 mint). Gap 2 stays dim and reads "after 1" until raft 1 has docked. While a raft is partly free, the ropes still pulling it glow. The status line names the raft, the rope left on it and the gap: swinging, hanging (and on which side of its gap), settling, docked, and "Gap 2 is open". A loss states the recorded cause (which side of its gap the raft passed, its lower rope gone, let go after hanging, or gap 2 not yet open), and the next attempt opens with "Try again. Last time, ...". These lines never state a cut order; the checks guard that. On a win the carpenter lights lanterns along the bridge and opens the workshop door, then the panel offers Continue to Bakery and the Bakery tab is highlighted until visited.

Workshop polish (first made for the Workshop, now on every board). Each effect starts from its gameplay event:
- Cut: a flash ring where the swipe crossed the rope (the rope's midpoint for a Cut button), and both frayed pieces spring back, the post side to its stub and the raft side to its cleat. With sound on, the cut is a short crack plus a twang.
- Swing: the rope left on a raft twangs the moment it starts pulling (when it begins to glow), keeps a bright strained core while it pulls, and sheds a few drops. The wake runs as two lines from the raft's ends along the path it took.
- Docking: at first contact with the crossing, both gap edges flash and water splashes off the raft's ends, with a wooden knock and a splash if sound is on. Once seated, the raft bobs briefly and ripples spread from it.
- Restoration: each bridge lantern flares as the carpenter reaches it, a string of small lights between them fills in, and the lights reflect on the water. Once the door is lit, the scene holds for `payoffHold` (1.2 s) before the panel.

Under reduced motion only the fades remain (the cut-point dot and the contact seams), and the panel still appears with the win.

Workshop art (this board only, `dusk:true`). The board uses its own dusk set in `dist/art/workshop`, matched to `reference/approved-workshop.png`. Until it loads, the canal art stands in, as it does for every board.
- Water: `workshop-water.webp` scrolls downstream like the canal water. The plate does not wrap, so at load its bottom 12 % is faded over its top and the tile is shortened by that band. The current and the wake are unchanged.
- Banks: `workshop-banks.webp` was painted for a narrower river than this level. `workshopFit` places it without moving any puzzle geometry. The left half moves 6 px out. The right half is remapped row by row: the river side moves about 16 px at the rope rows and about 40 px at the bridge, so the right pier (x 400) meets the quay. The workshop and bench move 3 px, so the door and window stay on the board. The quay between them is eased, which squeezes its cobbles beside the bench. After the fit the right shore is at x≈389 where the right raft starts and x≈412 at the bridge. The left shore is at x≈57 beside the left raft.
- Waterline shadow: a soft dark band where both banks meet the water (`waterlineShade`), for depth. It is the fitted banks' outline blurred by 12 px, drawn under the banks, so it only falls on the water, at most about 14 of 255 levels darker. It is still, so reduced motion is unaffected.
- Rafts: the planks of `workshop-raft.webp` (source 55,133 2063×462) fill the usual raft bounds (±(halfWidth+1) × 56). The drawn cleats are left out because the art has its own straps.
- Before the win: the painted bank lantern is the only light. It adds a glow on the near bank and broken amber glints on the water. The workshop window and door are dark.
- On the win: the lanterns light along the bridge as the carpenter passes, each reflected below the bridge. Each lamp's glints come up with its own light. Warm light follows the carpenter along the deck. Then, with `restored`, the window warms and the painted door folds toward its left hinge in front of `workshop-doorway.webp`, which is mapped onto the slanted doorway. Light spills from the doorstep down the quay to the bridge. Under reduced motion all of this is shown finished, with still reflections.
- Reflections: six extracts cut from the approved reference (`workshop-reference-glints.webp`, 576×176; rectangles in `glints-layout.json`, mirrored in `workshopGlintSprites`). Each is drawn whole, with its own sharp alpha and no preparation, thickening or extra passes. They are screen-blended on the water after the shore shadow and under the banks, piers, rafts and gap markers, which hide what they cover. Boxes include each sprite's transparent padding.
  - Bank lamp: `bankUpper` 54×90 at alpha .9, centred at x 74 from y 376 (about 20 px above the lantern) down to the pier. Then `bankLower` 52×90 at alpha .9 from y 500, the first open water below the pier.
  - Bridge lamps, left to right: `bridge0`, `bridge1`, `bridge2`, a mirrored `bridge1` and `bridge3`. Each is 46–55 wide by 84–96 tall, at alpha .80–.93, from y 501 under the deck edge. Each is scaled by its own lamp's light, and under reduced motion all are lit at once.
  - The glints do not sway; each flickers slightly with its own light. The earlier amber atlas (`art/workshop/amber-water-reflection-sprite-atlas.png` and its WebP `workshop-amber-glints.webp`) is kept as source only and is not loaded.
  - The door light stays on the doorstep and quay, with no separate doorway reflection.
  - Until the sprite sheet loads, no glints are drawn.
- The water tile and fitted banks are prepared once, the first time the Workshop is drawn (about 80 ms on a desktop). Until the images load, the canal art is drawn. If the pixels cannot be read (opened from disk), the right half is placed without the per-row fit.

## Bakery (second puzzle)

Builds on Workshop's rope lesson: a rope left tied keeps steering its raft, and cutting a raft's last rope commits it to its path. Each raft has three upper ropes and one guide rope; only cutting every upper rope while keeping both guides docks both rafts (the right raft's bottom rope can go or stay, but kept without its guide it swings the raft past the bridge). The right raft starts lower and goes first, drifting toward mid-river until its guide takes it into the right gap; the left raft then swings down on its own guide. Neither raft depends on the other, so the rafts and gaps carry matching colour dots instead of numbers. The ropes still pulling a partly freed raft glow, as in Workshop. The status line names the rope the player just cut and what is still holding the raft ("Only its bottom rope holds the right raft now…"), reports a raft hanging or stuck below the bridge, and says when a raft is loose. A miss states the recorded cause: which side of its gap the raft passed and whether its steering rope was gone or it was let go after hanging. The next attempt opens with "Try again. Last time, ...". On a win the baker crosses as the bridge lanterns light, the bakery door swings open as he reaches it, the wall lantern and window light, warm light falls on the cobbles and smoke rises from the chimney, then the panel offers Continue to Mill.

## Mill (third puzzle)

The outer rafts carry "1" badges and the middle section "2". The middle gap stays dim with "after both 1s", then "after 1 more", and clamps between the gaps show the outer rafts hold the middle section up. Releasing the middle section too early is explained as reaching its gap before both outer rafts had docked. Docking one support says the middle gap still needs the other; docking both says the middle gap is open. These lines never state a cut order. Once both supports have docked, a swipe that starts cutting the untouched middle section (`steadyInSwipe`) keeps it from swinging until the finger lifts, for at most 1.2 s (`swipeHoldTime`). One continuous stroke across all four middle ropes therefore releases it as a single cut would, whichever bank the stroke crosses first. A rope the stroke misses stays tied, and the section swings on it as soon as the finger lifts. Before the supports dock, and with the Cut buttons, nothing changes.

Keyboard players can't cut four ropes inside that window one button at a time, so the cut controls also have a "Cut the middle section's ropes together" group (`cutTogether`). It has a checkbox for each of the middle section's ropes, labelled with its bank, and a "Cut selected ropes" button. The group is enabled only once both supports have docked; until then its note names the rafts it is waiting for. A ticked rope is marked on the board with a blue dashed band and a check tag. "Cut selected ropes" cuts every ticked rope on the same simulation step, and unticked ropes stay tied. Keyboard focus then moves to the next available checkbox, or to Continue after a win. The selection clears on restart, on a board change, and when a ticked rope is cut another way (its own Cut button or a swipe). The individual Cut buttons still work. On a win the lanterns light as the miller crosses and he goes up to the mill door (reduced motion shows the finished scene), then the panel offers Continue to Sluice. The waterwheel is part of the painted banks and stays still.

### Mill art and geometry

The Mill uses its own painted banks, `dist/art/mill/mill-banks.webp` (1122x1402, lossless WebP of `art/mill/mill-banks-final.png`, the kept source, with a transparent river), placed whole at (0,0) with no cut, fit or stretch. It is drawn with the Bakery's components (`level.crafted`, `level.set:'mill'`): water plate, shore shadow, glints, ripples, banks, ivy, lamp, piers, depth, mist, rafts, ropes, brass fittings, bridge finish, lanterns and the walker. The Workshop and Bakery render pixel-identically (checked at rest and when won).

- River (measured from the art's alpha): left shore x 62-89, right shore x 339-341 below y 60, so about x 68-340 above the bridge and 60-341 at it, centred on x 203 (`current.center`, where the current bends the rafts). The right quay is one straight coping column at x 347-356; the left bank is a house wall above y 125, so no post stands there.
- Bridge: landings at x 68 (`pier`) and x 338 (`pierRight`, the right landing's own reach), three decks of halfWidth 45 at targets 113, 203 (middle) and 293. Lanterns at x 90, 146, 260, 316.
- Posts (all on stone, left x 52-63, right x 347-353): left raft upper (59,205), (59,262), guide (52,354) just above the bank lantern, slack 40; right raft upper (349,200), (350,255), guide (353,354), slack 20, tied left of centre (lever -16) so it does not cross its upper ropes; the middle section's left (63,150), (62,190) and right (347,80), (348,130). Rafts start at (130,290) rot -.3, (275,270) rot .3 and, for the middle section, (203,130) rot .1, all on the water (`millQuay`, measured every 10 rows, keeps every swing off the walls).
- Solution: cut each outer raft's two upper ropes (any order; its guide swings it into its gap), wait for both to dock, then free the middle section with one stroke across all four of its ropes (down across the two left ropes, across the river, up across the two right ropes), or the four Cut buttons ticked together. Cutting a guide, freeing the middle section early or letting one middle rope hold loses as before. With the Cut buttons one bank's ropes must follow the other's within 300 ms (left first) or 600 ms (right first).
- Way in: from the bridge's right landing along y 484 to x 394, then up the cobbles (398,452), (406,416), (424,390), (443,376) to the door (457,367), clear of the posts (more than 40 px) and the millstone and sacks (x 400-438, y 282-352, 8 px or more). The miller (`mill-miller.webp`) walks at `walkerScale` .92, about 75 % of the door's height (the door is 100 px tall).
- Waterwheel: painted into the banks, with its axle and chamber water, and static. Nothing separate is drawn, turned or sounded for it. `level.wheelPlan` (`millWheelPlan`) only records the space it occupies, `reserve` x 366-432, y 164-270, and the tests check that the posts, the rafts' water and the walk stay clear of it.
- Sound: once the mill is awake (with or without reduced motion) the restored scene adds the mill's water and stone beds (`Sfx.mill` at .4, with the occasional hopper knock), under the card too; a restart or another board stops them.

## Sluice (fourth puzzle)

The Sluice is read from the gate itself (V5.3: the timing strip, and the V5.2 timer that replaced it, are gone). Beside the progress the state is given in words (GATE CLOSED, OPENING, OPEN, CLOSING, CROSSED) with a lamp dot in the lanterns' colour and arrows while the gate moves. On the board both leaves visibly slide in and out, each hand-wheel turns as its leaf moves, and an enclosed lantern on each gate mechanism shows the state: red and steady when closed, amber while opening, green when open, orange and blinking while closing. Colour only repeats the words and the moving leaves. When the last rope goes, the status line gives the raft's time to the gate (about a second from the mooring). Measured with both ropes cut together, a release from 0.1 s to 2.9 s into the 7.2 s cycle gets through: the last second of red, all of amber and the first 1.1 s of green. So the hint says to let it go once the lanterns turn amber, or early in the green, and every Sluice loss ends with the same kind of advice (`sluiceAdvice`); the retry line recalls only the cause. Feedback separates:
- a loose raft reaching the closed gate (how long before it opened, or after it shut);
- a raft caught by the closing arms (how long the gate had been closing);
- a raft let go while resting on the closed gate;
- a raft still held by a rope against the gate (not a loss);
- a raft that got through but was pushed aside by a gate arm, or let go after hanging, and missed the dock.

On a win the gate winds fully open and stays open, its lanterns change from green to a warm candle glow, the river runs on through the open gate (no drawn arrows), and the bridge lanterns light as the keeper crosses. Then the panel offers Continue to Locks. Gate timings and physics are unchanged; `gateState()` now reads `gateStateAt(t)` with the same numbers.

## Locks (fifth puzzle) and the chapter screen

Each raft and its lock carry a letter and colour (A amber, B mint); since V6.1 the rope posts carry no tags (each raft's ropes run straight to its posts). The feedback names the left or right raft and lock A or B independently, for example "The left raft is in lock A. The right raft is still out." Since V6.1 the gate is read as on the Sluice (status words with a lamp dot, the moving leaves and their lanterns; no strip), and every Locks loss ends with the lantern advice. On a win a textured span lowers between the two rafts and the keeper, carpenter, baker and miller cross the finished bridge and go in at the lock-keeper's door (V6.2, see "Chapter I finale"). The panel then becomes the chapter screen: "The village is whole again.", a ticked list of the five restored places, Return to Chapter, Replay Locks, and Replay from Workshop. A save with all five boards cleared (`after-the-flood-cleared` = 5, including saves from before this screen existed) reopens on the restored Locks scene and this panel. Replaying any board never lowers the saved count.

## Phone playtest setup

- Run on the computer: `node scripts/serve.cjs --lan`. It prints `http://<LAN address>:8080/` for each network adapter. Wi-Fi and Ethernet are listed first; WSL, Hyper-V and VM adapters are marked as virtual. Open that address on a phone on the same network. Without `--lan`, the server only accepts connections from this computer. Windows Firewall may ask once to allow Node.js on Private networks.
- Over plain `http://` on the LAN the game plays normally. A browser may not offer its own install prompt there, because that needs a secure origin.
- Gate state at a glance: the Sluice and (since V6.1) the Locks show the state in words with a lamp dot (`.status-row.lamps`) and no timing curve; their gate leaves and lanterns carry the timing.
- Canvas text a player has to read is drawn at 15–17 canvas units, at least 10.4 CSS px on a 360 px-wide phone. That covers the badges and the "after 1" / "after both 1s" tags (now under the bridge).
- Layout (M1): one column filling the visible viewport (`100dvh`, with `100%` as fallback), padded by the safe-area insets (`--safe-*` from `env(safe-area-inset-*)`, `viewport-fit=cover`, `black-translucent` status bar in the installed app). Top to bottom: the HUD, the status row, the board, a fixed two-line guidance area, and the Restart/Help bar. The board takes the largest 4:5 size that fits what is left (`.play` is a size container), so a browser toolbar appearing or disappearing only rescales it, and the page never scrolls. Guidance text never sits on the board.
- Result cards (M1): every card, the finale included, is centred over the board on a dark translucent wash (`.board::before`), only after the restoration finishes (unchanged timing). Showing one never moves or resizes the board. A card is limited to the play area and scrolls inside itself if a very short screen ever needs it; in every size tested (down to 375x548 and 360x640) everything fits without scrolling.
- Mill middle baseline (unchanged physics) with the Cut buttons: the middle seats if the second bank's ropes go within 300 ms of the first bank's (250 ms when the right bank goes first). By swipe, after both supports dock, one stroke across all four seats it in either direction. In headless Chrome at 390×844 and 360×740, 0.3–1.2 s strokes gave 170–820 ms between the first and last cut. `check-puzzles.cjs` pins both, and the keyboard group, so real phone attempts can be compared.
- The board stays still under a swipe, on every board. A status line that gets shorter used to shorten the page, and on a page scrolled to the bottom the browser then scrolled up, sliding the board 13 px under the finger at 360×740. From the start of a swipe the page now keeps at least its current height (`steadyBoard` in `game.js`) until the board restarts or changes or the window resizes, so a shorter status leaves blank space below instead. A longer status only extends the page below the board.

### Final Mill art
`art/mill/mill-banks-final.png` -> `dist/art/mill/mill-banks.webp` (lossless). The waterwheel studies before it (V4.3 and V4.4: a separate turning wheel sprite, its pit water and paddle sounds) were dropped, and their code is gone. Shore vs `millQuay`: banks intrude at most 1.3 units on the left and 2.1 on the right (top row only, no rafts there); within the quay's 1-unit margin elsewhere.

### Sluice on its own banks (V5.1)
`art/sluice/sluice-banks-v1.png` (1122x1402 RGBA; the river is transparent, alpha <= 2 noise cleared) -> `dist/art/sluice/sluice-banks.webp` (lossless),
placed whole at (0,0) as the Mill's banks are (`level.set 'sluice'`, `sluiceReady`, `sluiceLayers`). The painted winch and gears are static.
- River: x about 62-342 at the gate, centre 203. `sluiceQuay` is measured from the art's alpha (as `millQuay`).
- Gate (`level.gate`): x 203, y 305, `reach` 140 (arm length when closed, default 202 for the canal boards), `shore` [70,339]. Period and
  opening times are unchanged. One raft, halfWidth 50, start (203,149), target 203; deck faces at 153 and 253 (`pier` 153, `pierRight` 227, `pierStart` 58).
- Ropes: posts (60,108) and (346,108) on the stone coping, 104 units long. Held by one rope the raft hangs clear of the gate; letting go then sends it
  into the arm. A raft that is off-centre when it goes misses the dock (no automatic docking).
- Keeper: `VARIANT=keeper make-carpenter-sprites.py` -> `sluice-keeper.webp`. Route along the deck, up the cobbles to the control house door at
  (452,334); door, two windows and sill light are read off the art (`sluiceDoorSpec`, `sluiceWindows`, `sluiceThreshold`) and drawn by the Mill's door code.

### Sluice gate polish (V5.2)
Drawing only: `level.gate` (its numbers, `reach` and `shore`), `gateArmHalfWidth`, `resolveGate`, the ropes and the raft are unchanged. `drawSluice` hands
the Sluice to `drawSluiceGate`; the Locks kept the plain arms, chevrons, strip and payoff arrows until V6.1.
- Leaves (`sluiceLeafSprite`, `drawSluiceLeaf`): each arm is a timber leaf `reach` (140) long cut from `workshop-raft.webp`, toned with `sceneTint` as the rafts and the
  bridge decks are: one plank as its lit top (y gate.y-8 to -2.5) and two shaded planks as its downstream face (to gate.y+8), an iron rack along the top, four
  riveted iron straps and an iron shoe on the leading edge (-9..9, as the old tip cap, so `tipCurls` still meets it). The leaf is drawn with its tip at the arm's tip
  and clipped at the post, so opening slides it into the quay wall; it covers exactly the collision band. A soft shade lies on the water below it.
- Mechanisms (`sluiceHead`, `sluiceHeadSprite`, `drawSluiceHead`): an oak headstock 20 x 37 (+6 face) on the coping at x 45.5-65.5 and 340.5-360.5, y 284-327,
  mirrored about the gate's x, clear of the river (raft edge at x 67-68 / 339-340 at the gate). It has iron bands, the slot the leaf runs through, a cast shadow,
  an iron hand-wheel (`drawSluiceWheel`, 2.6 half-turns from closed to open, the two in opposite directions) and a signal lantern standing on it
  (`drawSluiceLantern`: the bridge lanterns' unlit sprite, 13 x 25, glass lit in `sluiceSignal` colours with a 14-unit halo; Closing blinks at 1.6 Hz, steady
  under reduced motion). On a win the lanterns cross-fade to the lit sprite with `restored`.
- Timer: removed in V5.3 (no `#gate-timer` and no strip on the board). The status words keep a lamp dot (`.status-row.lamps`).
- Gate water (V5.3): `gateContactState` follows the leaves as drawn (`sluiceOpening`, the cycle's opening or, after a win, wound fully open), fades the face ripple
  and tip water by `ramp((span-10)/40)` as the leaves withdraw, and draws none once they are in. The tip water sits 4 units closer (`lead`), on the iron shoe,
  which ends at the tip itself. The Locks kept the cycle's opening, no fade and no lead until V6.1.
- Restoration: `drawGatePayoff` draws no chevrons on the Sluice; the river, contact water, keeper, door, windows and bridge lanterns are as before.

### Locks on its own banks (V6.1)
`art/locks/locks-banks-v1.png` (1122x1402 RGBA) -> `dist/art/locks/locks-banks.webp` (lossless, `exact`: every pixel and alpha value kept, including the
river's alpha 1-2 noise), placed whole at (0,0) (`level.set 'locks'`, `locksReady`, `locksLayers`, `locksGlints`, `locksIvyAreas`). Water, shade, glints,
mist and the bank lamp (`bankLamp`, the left wall lantern) are the crafted boards' renderer.
- Shore: river x about 60-420 below y 118. `locksQuay` is measured from the art's alpha; down to y 105 the timber platform's corner brackets are the
  walls. `channel` [61,417.5]. A sweep of 1,700 plays (each raft, every 0.2 s of the cycle, whole, partial and staggered cuts) found no raft outline
  point on opaque art and none above y 116; the release window (cycle 0-2.4 s for all three ropes) is unchanged.
- Ropes: all six posts on the platform's flat top (y 46-80): outer posts at y 70, centre posts at y 56 (each 16 / 14 units up from before), so the ropes
  are 62.5 and 70.0 long. Rafts, eyes, targets and the gate (x 240, y 305, reach 202, period 6.8) are unchanged.
- Gate: the Sluice's leaves, hand-wheels and lanterns (`leafGate()` covers both boards). The leaves run out of slots in the quay walls (`gate.shore`
  [60,420]); the 22 units inside each wall are clipped (`leafHidden`). Each mechanism (`locksHead`, `drawLocksHead`) is a jamb at the wall face plus a
  headstock 16 wide on the coping just upstream (x 44-60 / 420-436, y 245-281), clear of the painted winch, with the wheel and lantern on it. Gate water
  fades as the leaves withdraw and none is left once they are in or the board is won; no river arrows after the win.
- Bridge: the landings are cut from the raft art (`pier`/`pierRight` 116, `pierStart` 52), ending at each lock; on a win the span x 220-260
  (`locksSpanSprite`, the middle planks of the raft art, `drawLocksSpan`) lowers onto both rafts' ends and carries the two inner lashing plates
  (`bridgeJoint`). Three bridge lanterns (`lanterns` [84,240,396]); the middle one comes down with the span.
- Removed: the gate strip and its marks (`drawGateStrip`, `gateStrip`, `ghostArrivals`), the plain arms and chevrons, and the rope tags (`drawRopeTag`).
- Hold: since V6.2 the Locks' finale has its own order of events (`advanceParade`); the other boards keep their original hold.
- Tests: `check-puzzles.cjs` "Locks geometry" pins the posts, rope lengths, deck, landings, and plays A-then-B and B-then-A wins, late and closed-gate
  losses, ten partial-cut plans and hang-then-release, all kept on the water.

### Chapter I finale (V6.2)
On a Locks win the span comes down and the chapter's four people cross in their own sprites (`level.parade`, `drawParade`): the keeper
leads, then the carpenter, the baker and the miller, at gaps of 46, 89 and 135 units along one route (in from beyond the left quay at
x -40, along the deck at y 484, up onto the right quay and in at the lock-keeper's door at (461,462)), each in its own lane across the
deck (closing as they leave it), at scale .9-.94 with a matching stride, pace 76 units/s. Feet plant as on the other boards (frame from
distance walked), each casts a leaning shadow and takes the warm light of the lanterns and the doorway (`carpenterLight`), and each step
sounds on wood or stone (`paradeFootsteps`; followers quieter). No procedural villagers are drawn on the Locks (`drawVillager` is left
only as the one-figure stand-in other boards show until their walker sprite loads).
- Order (`advanceParade`): the gate's lanterns turn to candlelight as before; the bridge lanterns come up as the keeper passes each, over
  60 units of his walk (`level.lanternRamp`); the door (`locksDoorSpec`, hinged left, swing .37) opens over his last 40 units with its
  sound and stays open, its light falls on the step and the end of the bridge, and each walker fades into the lit doorway. Once he is
  in, the house wakes (`awake`, 2.6 s): the shutter latches, the restored cue, and the four shuttered windows warm one after another.
  The painted windows all have closed shutters, so the light shows only through their seams and edge gaps (`shutterSeams`, read
  from the art before the grade, with a soft glow) plus a little warmth on the wall (`drawShutterLight`). The card waits for the last
  walker in and the lit windows, then `payoffHold` (1.4 s): about 11 s from the last dock.
- Card: "The village is whole again." / "Five crossings restored. One village reunited.", the five places in two columns, then
  Return to Chapter (opens the chapter's list of places, `ui.js`), Replay Locks and Replay from Workshop. Since M1 it is laid over the board like every
  other card (`#app[data-finale]` only widens it a little, `showFinaleCard`): nothing clips at 360x740, 390x844 or 430x932. The swipe line is hidden under it. Reduced motion and a reopened finished save show the scene finished.
- Drawing state: every frame starts from the same canvas state (`resetDrawingState`: alpha, composite, filter, shadow, round line
  caps, joins, dash). A board that never set a property used to draw with whatever the board before it had left; the reset uses the
  values the Workshop, Bakery and Mill end their frames with, so their frames are unchanged and the Sluice always looks as
  it does after the Mill.
- Recording: `scripts/capture-locks.cjs` (genuine mouse strokes for both rafts, the whole finale and card, with audio).
