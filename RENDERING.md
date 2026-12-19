# Rendering

All drawing is Canvas 2D in `dist/game.js`, in board units: 480 x 600, with the backing store at the device pixel ratio capped
at 2. Rendering is separate from the puzzle. No drawing helper writes a raft's position, rotation, ropes or docking state, and
the simulation (`advance`, fixed 1/120 s steps) reads nothing that drawing produces. Reduced motion removes the motion in every
helper and keeps the still shading. Restorations are then shown finished.

## Frame order

`draw()` runs once per animation frame:

1. `resetDrawingState()`. Every frame starts from the same canvas state (alpha, composite, filter, shadow, line caps and joins,
   dash), so no board inherits what the board before it left.
2. `drawWorld()`. The water (`drawWaterLayers`: the plate, the scroll, the shore shadow, the glints, the shore ripples and the
   contact water), the banks, then both landings (`drawPier`, the right one mirrored). Painted boards then add depth and mist.
3. `drawMoorings()` and `drawSluice()` (the gate leaves and mechanisms, on the Sluice and the Locks).
4. Rafts (`drawRaft`), the bridge finish once docked (`drawBridgeFinish`), ropes (`drawRope`), then cut and dock effects (`drawTopEffects`).
5. `drawPayoff()`. Each board's restoration draws only for its own `level.payoff` after a win. Then the walker: `drawParade` (Locks),
   `drawCarpenter` (any walker sprite), or `drawVillager` (the drawn stand-in shown only until a walker sprite loads).
6. Swipe particles and the swipe trail.

## Boards and their art

| Board | Flag | Art (`dist/art/…`) | Prepared layers |
|---|---|---|---|
| Opening | `tutorial` | `canal-water.png`, `canal-left-bank.png`, `canal-right-bank.png`, `wood-raft.webp` | none |
| Workshop | `dusk` | `workshop/workshop-*.webp` (water, banks, raft, doorway, glints, bridge lanterns, carpenter) | `workshopReady()` → `workshopLayers` |
| Bakery | `crafted` | `bakery/bakery-banks.webp`, `bakery/bakery-baker.webp` | `bakeryReady()` → `bakeryLayers` |
| Mill | `crafted`, `set:'mill'` | `mill/mill-banks.webp`, `mill/mill-miller.webp` | `millReady()` → `millLayers` |
| Sluice | `crafted`, `set:'sluice'` | `sluice/sluice-banks.webp`, `sluice/sluice-keeper.webp` | `sluiceReady()` → `sluiceLayers` |
| Locks | `crafted`, `set:'locks'` | `locks/locks-banks.webp` (all four walkers' sheets) | `locksReady()` → `locksLayers` |

`crafted()` is true for the Workshop and the four painted boards. `craftedReady()` and `craftedLayers()` pick the current board's layers.

Layers are prepared once, the first time a board is drawn after its images load:
- `duskGrade` cools and darkens the banks' shadows and mid-tones, with the highlights kept;
- `waterlineShade` lays a soft shadow where the banks meet the water;
- `measureShore` reads the banks' alpha for the shore ripples;
- `buildIvy` adds the foliage that sways;
- the glass, the shutter seams and the door details are read off the art.

Until a board's layers are ready, it draws the canal art instead, or `twilight-river.webp` with simple drawn banks.

The four painted boards draw their 1122 x 1402 plate whole at (0,0). The Workshop's older two-half art is placed by `workshopFit`.
Every sprite cut from the raft art (rafts, landings, gate leaves, the Locks span) is graded with `sceneTint`, so the wood matches
across boards.

## Shared helpers

| Helper | Purpose | Needs from a board |
|---|---|---|
| `raftSprite(span)` | Painted raft at 2x: dusk tint, wet rim, soft contact shadow, reflection layer | raft art |
| `raftSway(raft,index)` | Buoyancy, drift roll, damped wobble after a cut, near-still when docked (an offset only) | `raft.vx/vy`, rope `cutAt` |
| `drawRaftWater()` | Bow swell, flank ripples, wake from the actual velocity; drawn under the banks so the shore masks it | raft velocity |
| `drawBridgeWater()` | Lap along the upstream edge and downstream streaks for docked rafts | `bridgeY`, `flowSpeed()` |
| `ropeStrand` + `lineSample` / `curveSample` | Twisted-fibre rope on any path: taut is slim and light, slack is thick, dark and shadowed | a path sampler |
| `drawPost`, `drawEye`, `ropeEnd` | Iron-and-brass rope post and raft ring | positions |
| `brassMarker`, `gapOutline`, `drawWaitTag`, `markerTone` | Brass number or letter marker, bracketed docking outline, the "after 1" tag | `level.markers` |
| `drawPierDusk`, `drawBridgeFinish`, `bridgeJoint` | Plank landings cut from the raft art; joint plates and shadows once all rafts dock | `pier`, `pierRight`, `pierStart` |
| `blob()`, `blobAt()` | One soft pale sprite behind every ripple, lap and splash (no hard outlines) | none |
| `measureShore`, `drawShoreWater`, `buildIvy`, `drawIvy`, `drawMist`, `drawDepth`, `drawChimneySmoke` | Shore ripples, foliage sway, mist, depth, smoke | the bank art and the board's areas (`*IvyAreas`) |
| `drawGlintSprite`, `drawBankLanternGlow`, `lightOnBanks`, `drawBridgeLanterns` | Lamp reflections from the Workshop's glint sprites; lantern light on the banks; bridge lanterns that light as the walker passes | `bankLamp`, `lanterns` |
| `drawMillDoor`, `drawBakeryDoorSpill`, `drawBakeryWindow`, `bakeryGlass` | A painted door folding open on its hinge, the light spilling from it, and windows warming. Named after their first board, they take the door, glass and threshold as arguments and also serve the Mill, the Sluice and the Locks | `*DoorSpec`, `*Windows`, `*Threshold` |
| `drawCarpenter`, `carpenterLight`, `carpenterSteps` | A walker sprite on its route, with foot-planted frames, a leaning shadow, warm light and footsteps | `walker`, `walkerScale`, `route` |

## Gates (Sluice and Locks)

`leafGate()` is true on both boards.
- **Leaves.** `drawSluiceGate` draws the two timber leaves (`sluiceLeafSprite` and `drawSluiceLeaf`, cut from the raft art) at the
  collision width `gateArmHalfWidth(sluiceOpening())`.
- **Mechanisms.** These are the Sluice's `drawSluiceHead` and the Locks' `drawLocksHead`. Each carries a hand-wheel (`drawSluiceWheel`) and a
  signal lantern (`drawSluiceLantern`, coloured by `sluiceSignal`).
- **Gate water.** `gateContactState` follows the leaves as drawn and fades as they withdraw, so none is left once the gate is open or won.
- **Status.** Beside the progress, the words and a lamp dot (`.status-row.lamps`) give the gate's state. There is no timing graph.

## Restorations

`drawPayoff()` calls every board's drawer. Each returns at once unless the board was just won:
- `drawWorkshopPayoff`;
- `drawBakeryPayoff` (`drawBakeryCrafted`: door, front props, wall lantern, window, smoke);
- `drawMillPayoff`;
- `drawGatePayoff` (the Locks span and the bridge lanterns);
- `drawSluiceHouse`;
- `drawLocksHouse` (door, and the light through the shutter seams).

The Locks finale (`level.parade`, `advanceParade`, `drawParade`) walks four sprites along one route and sets the order of events:
lanterns, door, windows, then the card.

## Adding a board

1. Put the approved plate in `art/<board>/`, and a lossless WebP of the same size in `dist/art/<board>/`.
2. Give the level `crafted:true` and its own `set`.
3. Load the image beside `locksArt`, and add a `*Ready()` / `*Layers` pair modelled on `locksReady`. Then add the pair to
   `craftedReady` and `craftedLayers`.
4. Measure a `quay` profile from the art's alpha, so rafts stop at the painted walls.
5. Set the board's `pier`, `pierRight`, `pierStart`, `lanterns`, `bankLamp`, `channel` and its walker.
6. Keep the puzzle's numbers in the level data, so `check-puzzles.cjs` can pin them.
