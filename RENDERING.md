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

## Mill (V4.2) - the Bakery's pipeline on its own banks
`level.set:'mill'` selects `art/mill/mill-banks-v2.png` (source, kept) as `dist/art/mill/mill-banks.webp` (lossless, same size). `craftedReady()`/`craftedLayers()` pick the Bakery's or the Mill's prepared layers (`millReady()`: dusk grade, `waterlineShade`, `measureShore`, `buildIvy` over `millIvyAreas`); `drawBakeryBanks`, `drawDepth` and the lamp take the board's `bankLamp`. `pierEdge(flip)` lets the right landing reach differently (`pierRight`), `level.pierShore` places the pier contact water, `level.lanterns` the bridge lanterns, `current.center` the current's middle. The glints are the Workshop's street-lamp sprites. No waterwheel is drawn (`wheelPlan` reserves its space).

## Bakery (V3.5) - painted banks on the Workshop's components
The Bakery opts in with `level.crafted` (`crafted()` is true for the Workshop's `dusk` too) and now draws its own painted
banks, `art/bakery/bakery-banks.webp` (1122x1402, near-lossless WebP of `art/bakery/bakery-banks-v3.png`; earlier versions are kept locally, not versioned), placed whole at
(0,0) with no fit or stretch. It reuses the Workshop's water plate and scroll, `waterlineShade`, `measureShore`/`drawShoreWater`,
the glint sprites (street lamp and bridge lamps), `drawBridgeWater`, `drawRaftWater`, `buildIvy`/`drawIvy` (`bakeryIvyAreas`),
`drawBankLanternGlow`, `drawDepth`, `drawMist`, `drawChimneySmoke`, `lightOnBanks`, the bridge lanterns, raft sprite, piers,
ropes, posts, markers, bridge finish, the walker and the audio events. The last four helpers now take the lamp, smoke mouth
or board as an argument; their defaults are the Workshop's, so its drawing is unchanged (pixel-identical in a
reduced-motion comparison).
- Order: the Workshop's. Water, shore shadow, glints, ripples, `drawBakeryBanks` (banks, ivy, street lamp), piers, depth,
  mist, then rafts and ropes, so both rafts and both bridge landings are always fully visible. V3.7 fitted the puzzle
  to the painted river instead of the other way round: rafts of half-width 63, landings to x 114 and from x 366
  (`pier:114`, so the right landing reaches about 6-15 px past the right quay into the water), every rope post on the
  quay coping, and `channel:[74,364]` as the quay walls a swinging raft stops against. The intended solution keeps
  both rafts fully on the water (checked against the art's alpha in a scratch simulation).
- `duskGrade` cools and darkens the banks' shadows and mid-tones once at load (highlights kept) to match the Workshop's dusk.
- `overhang` bridges the measured shore under the hanging sign so ripples follow the wall, not the sign.
- Restoration (`drawBakeryCrafted`): bridge lanterns as the baker passes; the painted door leaf folds toward its right hinge
  (`bakeryHinge`) over his last steps (`bakeryDoorOpen`) and stops ajar on warm light; `drawBakeryDoorSpill` lights the step
  and cobbles; the wall lantern and the window (`bakeryGlass`: the painted glass isolated by colour, so the mullions stay in
  front) light with `awake`; smoke from `bakerySmoke`. `drawBakeryFront` redraws the sack, barrel and table (`bakeryFront`) over
  the opening door, and over the baker while his feet are behind one of them (`drawBakerBehindProps`). Nothing is drawn until the win: the door, window, wall lantern and chimney are dark as painted.
- Baker: `level.walker='baker'`, `walkerScale` .92 (about 79% of the doorway's height at the threshold), route off the right pier and up the lane
  between the quay's coping stones and the table (`level.route`). No rope post stands in the lane: the right guide and
  bottom ropes are tied on the coping at (384,368) and (390,425).
V3.1: `VARIANT=baker python scripts/make-carpenter-sprites.py out.webp preview.png` builds the baker's sheet (same
architecture, own palette, no hammer, soft white cap). A level picks its walker with `level.walker`/`level.walkerScale`
(stride follows the scale). `buildIvy(banks,areas)` takes the level's own foliage areas (`bakeryIvyAreas`).


## Mill wheel (V4.3)
`drawMillWheel` is called from `drawWorld` before depth and mist. It renders into small scratch canvases (3 px per board unit)
masked by `buildMillPit` polygons, so nothing is drawn outside the arch. Order: wall shadow, bearing, axle, wheel (rotation applied
in circle space, then the ellipse), ambient shade, mask; then the race and the drops with their own masks. `drawBakeryWindow`,
`drawBakeryDoorSpill` and `bakeryGlass` take optional glass/quad/spot arguments (defaults are the Bakery's), reused for the Mill.
