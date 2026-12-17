# Rendering components (Workshop visual development is frozen)

The Workshop (`level.dusk`) is the visual benchmark. Its drawing code in `dist/game.js` is split into
helpers that carry no Workshop-specific geometry, so another level can adopt them by supplying its own
art and flag. All of them are rendering-only: they never write a raft's position, rotation, ropes or
docking state, and puzzle calculations do not read their output.

| Helper | Purpose | Needs from a level |
|---|---|---|
| `raftSprite(span)` | Painted raft at 2x: dusk tint, wet rim, soft contact shadow, reflection layer | raft art + crop rectangle |
| `raftSway(raft,index)` | Buoyancy, drift roll, damped wobble after a rope is cut, near-still when docked (offset only) | `raft.vx/vy`, rope `cutAt` |
| `drawRaftWater()` | Bow swell, flank ripples, wake from actual velocity; draw under the banks so the shore masks it | raft velocity |
| `drawBridgeWater()` | Lap along the upstream edge and downstream streaks for docked rafts | `bridgeY`, `flowSpeed()` |
| `ropeStrand(sample,length,taut,alpha)` + `lineSample` / `curveSample` | Twisted-fibre rope on any path; taut = slim and light, slack = thick, dark, shadowed | a path sampler |
| `drawPost`, `drawEye`, `ropeEnd` | Iron-and-brass rope post and raft ring | positions |
| `brassMarker`, `gapOutline`, `drawWaitTag`, `markerTone` | Antique-brass number marker, bracketed docking outline, dependency pill | `level.markers` |
| `drawPierDusk`, `drawBridgeFinish` | Plank/iron platforms; joint plates and shadows once all rafts dock | `pierEdge()`, `bridgeY` |
| `blob()`, `blobAt()` | One soft pale sprite behind every ripple, lap and splash (no hard outlines) | - |
| `measureShore`, `drawShoreWater`, `buildIvy`, `drawIvy`, `drawMist`, `drawDepth`, `drawChimneySmoke` | V1 environment (shore ripples, foliage sway, mist, depth, smoke) | bank art |

Adopting a level: set a flag like `dusk`, give it a raft sprite crop, and branch to the helpers where the
Workshop does (`drawRaft`, `drawRope`, `badge`, `drawGapMarkers`, `drawPier`). Reduced motion removes
motion in every helper and keeps the still shading.

## Bakery (V3) - adopting the components
The Bakery opts in with `level.crafted` (`crafted()` is true for the Workshop's `dusk` too). It reuses: raft sprite
and pier (`level.tone:'dawn'` swaps the tint), ropes, posts, markers, gap outlines, bridge finish, raft/bridge water,
shore ripples (`bakeryReady()` builds the bank mask from the two canal PNGs), bridge lanterns and their reflections,
the carpenter (`level.route`, `level.quayPace`, `level.doorSpot`), `drawLitWindow()` (the Workshop window, now
parameterised) and `lightOnBanks()` (any level's bank layer). New, Bakery-only: `drawBakeryScene` (morning grade, warm
mist), `drawBakeryDoor`/`drawBakeryRoom` (oven-lit room, leaf folding back), `drawWallLantern`, `drawBakeryBread`.
`level.houseClip` tucks the pier's deck under a house standing on that bank.

V3.1: `VARIANT=baker python scripts/make-carpenter-sprites.py out.webp preview.png` builds the baker's sheet (same
architecture, own palette, no hammer, soft white cap). A level picks its walker with `level.walker`/`level.walkerScale`
(stride follows the scale). `buildIvy(banks,areas)` takes the level's own foliage areas (`bakeryIvyAreas`).
