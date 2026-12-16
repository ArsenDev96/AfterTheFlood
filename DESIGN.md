# After the Flood

## Game direction

A portrait, web-first puzzle game. Reconnect a miniature flooded village one location at a time. Begin with the workshop, bakery, watermill, and sluice. Use the name After the Flood as a working title while we develop the game.

The player's tool is a swipe that can snap several ropes at once. They choose the order and the path of each swipe. The rope that survives a cut can guide a raft into place. Give players time to inspect the rigging. Once they release a raft, it continues to move with the current.

The visual target is a handcrafted clay and painted-wood village at twilight, with amber windows, cool water, and readable rope endpoints. Use foam, wakes, rope recoil, and docking sounds to show why something moved. Each solved puzzle should have a small village payoff, such as the carpenter crossing to light the workshop or the watermill turning. Current illustrations are game art for validating the mechanics.

## Rules to preserve

- An untouched raft starts moored. Once any of its lines is cut, current and the remaining tether lengths determine its position and rotation. A taut rope pulls from its own attachment point. Slack lines never push.
- Cutting the last line releases the raft from its current position and momentum. A raft that misses its mooring can drift downstream. Restart is immediately available.
- A bridge can require supporting sections to dock before another section can seat. Any wait required by the puzzle comes from movement in the scene. In the sluice puzzle, the visible gate opens on a repeating cycle and retracts into the banks when fully open. Time the release for a clean pass. Contact with an arm can slow or deflect the raft while the current keeps pushing. A fully released raft blocked by the fully closed gate loses the round. A raft with a line attached stays in play and the gate continues cycling. Waiting at the mooring carries no penalty.
- Foam and wakes show the same current the rafts experience. Currents are fixed to the river and independent of docking targets and completion state. Only a raft that crosses within the marked mooring can dock. A late or off-center release must be able to miss, including when only one tether is left.
- Keep mouse and touch swipes, cut controls, optional sound, and saved progress. Keep the prototype private while developing it. The web build uses free tooling, with no services or dependencies required to play.

## Production sequence

1. Establish a shared physics model across the three prototype levels. Keep their roles distinct: guide and release at the workshop, guides on both banks at the bakery, and bridge assembly order at the mill.
2. Test the workshop on a physical phone. Refine swipe feedback and complete one scene at the clay village art target.
3. Add a small set of puzzles that each teach a new use of a surviving tether, a current bend, or a dock. Playtest the campaign before deciding its final length.
4. Confirm the release name and check mobile performance, loading, touch accuracy, and progress recovery before publishing publicly.

## Build and checks

The site is served directly from `dist/`. `game.js` contains the puzzle data, fixed-step movement, and canvas rendering. Use `node scripts/check-puzzles.cjs` from the checkout to verify the opening, the existing puzzles and rope behavior. Run `node scripts/serve.cjs --open` to play locally at http://localhost:8080/ (no dependencies).

## Opening

A fresh save starts with a short Workshop scene that sits outside the five-board list: one moored raft, one rope, and one marked gap between longer piers in a gentle current. The coach points at that rope; the first cut releases the raft, which always docks. Docking sends the carpenter across the bridge, then the workshop window and lantern light up before Replay and Continue appear (all at once under reduced motion). Continue opens the Workshop board, whose status line explains that cut order matters. Completion is saved as `after-the-flood-tutorial`; saves that already hold `after-the-flood-cleared` or `after-the-flood-first-cut` resume their furthest board instead, and "Replay the opening" under the cut controls is available to everyone. Tapping a board tab during the opening saves `after-the-flood-tutorial=skipped`, so the opening does not return on reload; finishing a later replay records `1`.

## Workshop (first puzzle)

Each raft and its gap share a number and colour (1 amber, 2 mint). Gap 2 stays dim and reads "after 1" until raft 1 has docked. While a raft is partly free, the ropes still pulling it glow. The status line names the raft, the rope left on it and the gap: swinging, hanging (and on which side of its gap), settling, docked, and "Gap 2 is open". A loss states the recorded cause (which side of its gap the raft passed, its lower rope gone, let go after hanging, or gap 2 not yet open), and the next attempt opens with "Try again. Last time, ...". These lines never state a cut order; the checks guard that. On a win the carpenter lights lanterns along the bridge and opens the workshop door, then the panel offers Continue to Bakery and the Bakery tab is highlighted until visited.

Workshop polish (this board only, `polished:true`). Each effect starts from its gameplay event:
- Cut: a flash ring where the swipe crossed the rope (the rope's midpoint for a Cut button), and both frayed pieces spring back, the post side to its stub and the raft side to its cleat. With sound on, the cut is a short crack plus a twang.
- Swing: the rope left on a raft twangs the moment it starts pulling (when it begins to glow), keeps a bright strained core while it pulls, and sheds a few drops. The wake runs as two lines from the raft's ends along the path it took.
- Docking: at first contact with the crossing, both gap edges flash and water splashes off the raft's ends, with a wooden knock and a splash if sound is on. Once seated, the raft bobs briefly and ripples spread from it.
- Restoration: each bridge lantern flares as the carpenter reaches it, a string of small lights between them fills in, and the lights reflect on the water. Once the door is lit, the scene holds for `payoffHold` (1.3 s) before the panel.

Under reduced motion only the fades remain (the cut-point dot and the contact seams), and the panel still appears with the win.

Workshop art (this board only, `dusk:true`). The board uses its own dusk set in `dist/art/workshop`, matched to `reference/approved-workshop.png`. The opening and the other four boards keep the canal art.
- Water: `workshop-water.webp` scrolls downstream like the canal water. The plate does not wrap, so at load its bottom 12 % is faded over its top and the tile is shortened by that band. The current and the wake are unchanged.
- Banks: `workshop-banks.webp` was painted for a narrower river than this level. `workshopFit` places it without moving any puzzle geometry. The left half moves 6 px out. The right half is remapped row by row: the river side moves about 16 px at the rope rows and about 40 px at the bridge, so the right pier (x 400) meets the quay. The workshop and bench move 3 px, so the door and window stay on the board. The quay between them is eased, which squeezes its cobbles beside the bench. After the fit the right shore is at x≈389 where the right raft starts and x≈412 at the bridge. The left shore is at x≈57 beside the left raft.
- Waterline shadow: a soft dark band where both banks meet the water (`waterlineShade`), for depth. It is the fitted banks' outline blurred by 12 px, drawn under the banks, so it only falls on the water, at most about 14 of 255 levels darker. It is still, so reduced motion is unaffected.
- Known mismatch: the level's right rope posts (x 430–434) fall on the workshop's roof and front wall. Putting them on the quay means shifting the right bank about 40 px, which pushes the door and window off the board. It needs a repainted right bank with a wider quay, or moved posts, which would be a physics change. For now fit A is kept and the posts are left as they are. If they still stand out in a phone recording, the plan is to retouch the art around the four mounts only.
- Rafts: the planks of `workshop-raft.webp` (source 55,133 2063×462) fill the usual raft bounds (±(halfWidth+1) × 56). The drawn cleats are left out because the art has its own straps.
- Before the win: the painted bank lantern is the only light. It adds a glow on the near bank and broken amber glints on the water. The workshop window and door are dark.
- On the win: the lanterns light along the bridge as the carpenter passes, each reflected below the bridge. Each lamp's glints come up with its own light. Warm light follows the carpenter along the deck. Then, with `restored`, the window warms and the painted door folds toward its left hinge in front of `workshop-doorway.webp`, which is mapped onto the slanted doorway. Light spills from the doorstep down the quay to the bridge. Under reduced motion all of this is shown finished, with still reflections.
- Reflections: six extracts cut from the approved reference (`workshop-reference-glints.webp`, 576×176; rectangles in `glints-layout.json`, mirrored in `workshopGlintSprites`). Each is drawn whole, with its own sharp alpha and no preparation, thickening or extra passes. They are screen-blended on the water after the shore shadow and under the banks, piers, rafts and gap markers, which hide what they cover. Boxes include each sprite's transparent padding.
  - Bank lamp: `bankUpper` 54×90 at alpha .9, centred at x 74 from y 376 (about 20 px above the lantern) down to the pier. Then `bankLower` 52×90 at alpha .9 from y 500, the first open water below the pier.
  - Bridge lamps, left to right: `bridge0`, `bridge1`, `bridge2`, a mirrored `bridge1` and `bridge3`. Each is 46–55 wide by 84–96 tall, at alpha .80–.93, from y 501 under the deck edge. Each is scaled by its own lamp's light, and under reduced motion all are lit at once.
  - For the first comparison the glints don't move; a ~1 px sway per light comes after the stills are approved. The earlier amber atlas (`workshop-amber-glints.webp`) stays in `art/workshop` until then, unused.
  - The door light stays on the doorstep and quay, with no separate doorway reflection.
  - Until the atlas loads, the older drawn streaks stand in.
- The water tile and fitted banks are prepared once, the first time the Workshop is drawn (about 80 ms on a desktop). Until the images load, the canal art is drawn. If the pixels cannot be read (opened from disk), the right half is placed without the per-row fit.

## Bakery (second puzzle)

Builds on Workshop's rope lesson: a rope left tied keeps steering its raft, and cutting a raft's last rope commits it to its path. Neither raft depends on the other, so the rafts and gaps carry matching colour dots instead of numbers. The ropes still pulling a partly freed raft glow, as in Workshop. The status line names the rope the player just cut and what is still holding the raft ("Only its bottom rope holds the right raft now…"), reports a raft hanging or stuck below the bridge, and says when a raft is loose. A miss states the recorded cause: which side of its gap the raft passed and whether its steering rope was gone or it was let go after hanging. The next attempt opens with "Try again. Last time, ...". On a win the carpenter crosses, the bakery windows light, the door opens on a bread tray with steam, then the panel offers Continue to Mill.

## Mill (third puzzle)

The outer rafts carry "1" badges and the middle section "2". The middle gap stays dim with "after both 1s", then "after 1 more", and clamps between the gaps show the outer rafts hold the middle section up. Releasing the middle section too early is explained as reaching its gap before both outer rafts had docked. Docking one support says the middle gap still needs the other; docking both says the middle gap is open. These lines never state a cut order. Once both supports have docked, a swipe that starts cutting the untouched middle section (`steadyInSwipe`) keeps it from swinging until the finger lifts, for at most 1.2 s (`swipeHoldTime`). One continuous stroke across all four middle ropes therefore releases it as a single cut would, whichever bank the stroke crosses first. A rope the stroke misses stays tied, and the section swings on it as soon as the finger lifts. Before the supports dock, and with the Cut buttons, nothing changes.

Keyboard players can't cut four ropes inside that window one button at a time, so the cut controls also have a "Cut the middle section's ropes together" group (`cutTogether`). It has a checkbox for each of the middle section's ropes, labelled with its bank, and a "Cut selected ropes" button. The group is enabled only once both supports have docked; until then its note names the rafts it is waiting for. A ticked rope is marked on the board with a blue dashed band and a check tag. "Cut selected ropes" cuts every ticked rope on the same simulation step, and unticked ropes stay tied. Keyboard focus then moves to the next available checkbox, or to Continue after a win. The selection clears on restart, on a board change, and when a ticked rope is cut another way (its own Cut button or a swipe). The individual Cut buttons still work. On a win the watermill wheel speeds up with spray and foam (reduced motion shows the finished scene without the spin), then the panel offers Continue to Sluice.

## Sluice (fourth puzzle)

A strip across the top of the board plots one gate cycle as how wide the gap is over time. It shows the state in words (CLOSED, OPENING, OPEN, CLOSING), hatches the closed stretches, labels the open plateau, and runs a pointer for now. While opening or closing, chevrons on the gate arms point the way the tips travel. Colour only repeats these cues. When the last rope goes, the status line gives the raft's time to the gate (about a second from the mooring), and a dashed tick marks that moment on the strip. A solid tick marks when the raft actually got there. After a loss, the retry shows the last attempt's tick hollow. Feedback separates:
- a loose raft reaching the closed gate (how long before it opened, or after it shut);
- a raft caught by the closing arms (how long the gate had been closing);
- a raft let go while resting on the closed gate;
- a raft still held by a rope against the gate (not a loss);
- a raft that got through but was pushed aside by a gate arm, or let go after hanging, and missed the dock.

On a win the gate swings fully open and stays open, its lamps glow warm, calm water runs through, and the bridge lanterns light as the keeper crosses. Then the panel offers Continue to Locks. Gate timings and physics are unchanged; `gateState()` now reads `gateStateAt(t)` with the same numbers.

## Locks (fifth puzzle) and the chapter screen

Each raft, its lock and its rope posts carry a letter and colour (A amber, B mint). The posts get a ring and a letter tag. The feedback names the left or right raft and lock A or B independently, for example "The left raft is in lock A. The right raft is still out." The gate strip ticks carry the raft's letter. On a win a walkway lowers between the two rafts and the carpenter, baker and miller cross the finished bridge. The panel then becomes the chapter screen: a ticked list of the five restored places, Replay Locks, and Replay from Workshop. A save with all five boards cleared (`after-the-flood-cleared` = 5, including saves from before this screen existed) reopens on the restored Locks scene and this panel. Replaying any board never lowers the saved count.

## Phone playtest setup

- Run on the computer: `node scripts/serve.cjs --lan`. It prints `http://<LAN address>:8080/` for each network adapter. Wi-Fi and Ethernet are listed first; WSL, Hyper-V and VM adapters are marked as virtual. Open that address on a phone on the same network. Without `--lan`, the server only accepts connections from this computer. Windows Firewall may ask once to allow Node.js on Private networks.
- Over plain `http://` on the LAN the game plays normally. A browser may not offer its own install prompt there, because that needs a secure origin.
- Gate state at a glance: the indicator above the board shows the state in large words, with an icon of the two arms (joined when closed, apart when open) and arrows while they move. The canvas strip shows only the timing curve, a pointer for now, and arrival marks: ◇ predicted, ● actual (with A/B on Locks), □ last attempt.
- Canvas text a player has to read is drawn at 15–17 canvas units, at least 10.4 CSS px on a 360 px-wide phone. That covers the badges, the Locks rope tags, the "after 1" / "after both 1s" tags (now under the bridge) and the strip letters.
- The chapter panel hangs from the top of the board, and only its text scrolls. Replay Locks and Replay from Workshop stay visible down to a 390×560 full-screen view. The list goes to two columns at 740 px tall or less.
- Mill middle baseline (unchanged physics) with the Cut buttons: the middle seats if the second bank's ropes go within 300 ms of the first bank's (250 ms when the right bank goes first). By swipe, after both supports dock, one stroke across all four seats it in either direction. In headless Chrome at 390×844 and 360×740, 0.3–1.2 s strokes gave 170–820 ms between the first and last cut. `check-puzzles.cjs` pins both, and the keyboard group, so real phone attempts can be compared.
- The board stays still under a swipe, on every board. A status line that gets shorter used to shorten the page, and on a page scrolled to the bottom the browser then scrolled up, sliding the board 13 px under the finger at 360×740. From the start of a swipe the page now keeps at least its current height (`steadyBoard` in `game.js`) until the board restarts or changes or the window resizes, so a shorter status leaves blank space below instead. A longer status only extends the page below the board. In the full-screen view the board is sized to the space the status leaves, so during a swipe its area also keeps its size. When the finger lifts, it fits the view again, about 6 px at 360×740, with the whole status in view.
