# Materials, color and light: the plan

Status on 2026-12-27: steps 1 (light) and 2 (glass) are merged; of step 3 the brick is done on crafted buildings (see "The new brick"); stone and concrete are done (see "Stone and concrete"); ordinary brick houses are laid by numbers too (`src/architecture/tintedBrick.ts`), accepted by the user on 2026-12-28. By day (`pnpm daylight` passes: 5.0 times brighter, 1.24 times warmer; the user has seen and accepted the day). The sunset is set as well: walls in the evening sun are 3.8 times as bright as without it, before 1.9. It stands close to two limits of `pnpm sky`, ground 0.40 of the sky (at most 0.4) and 29% nearly black (at most 30%): brighter breaks the one, darker the other. The user asked for materials, color and light that look real; shapes, windows and doors only have to be about right.

## What is wrong today

Compared with `pnpm beside`: 25 views of three buildings (`Chemistry Building`, `Lindquist Center`, `Art Building West`), each from the camera of its Street View picture. Four faults come back on all or most of them, so they are put right once for the campus, not building by building.

| Fault | In the photos | Ours |
|---|---|---|
| Light as on a cloudy day | A sunlit wall is about five times as bright as the same wall in shade; concrete is warm | About twice as bright: with the sun switched off the picture hardly changes. Shade is too bright and too blue, concrete a neutral gray |
| Glass is one flat dark blue | Every pane differs: trees, sky and the house opposite, a blind, a room | Nearly every pane is the same, and nothing nearby is mirrored |
| Brick is too busy | An even wall from afar, small differences and traces of water up close | Broad blotches on `Lindquist Center`, a grid that repeats on `Chemistry Building` |
| Leaves look like plastic | Light comes through them, yellow and green side by side | One dark green mass |

Measured on one stretch of concrete, South Madison Street, in three pairs of pictures (2024-06), in CIELAB:

| | Lightness | Yellow (b) |
|---|---|---|
| Photos | 79 to 81 | +7 to +10 |
| Ours | 71 | +1 to +2 |

Measured afterwards on nine pairs of sunlit and shaded patches of one material, each pair within one photo (eight views of five buildings and one stadium, 2015-10, 2024-06 and 2024-09):

| Sunlit beside shade | Photos, middle half | Ours, middle value |
|---|---|---|
| How many times brighter | 4.7 to 7.7 | 2.2 |
| How many times warmer (red to blue) | 0.9 to 1.3 | 1.5 |

The first draft of this plan said that shade is too dark. By measurement it is the other way round; only the trees are too dark, and that is the leaves (step 4), not the light.

**These numbers give a direction, not a target.** Street View sets its own exposure and color balance, and the hour and weather differ from ours. Do not tune one material until it matches one photo.

## Rules

1. **Light first.** It changes the look of every material; a brick tuned under the old light has to be tuned again
2. **Compare shares, not single values**: shade against sun on one wall, brick against concrete in one picture, over several photos. Only faces lit the same way are compared (`pnpm photo:surface`, and "Brick walls too dark overall" in [DETAIL_PLAYBOOK.md](DETAIL_PLAYBOOK.md))
3. **The check before the change** ([FEATURE.md](FEATURE.md)): it has to fail on the unchanged version, and is committed by itself
4. **Judge on real buildings.** Old and new are switched from one camera with `trial=materials` in the address and the key M. This switch belongs to the school and changes materials of walls only; for light, a switch on the same key is patched in on this computer only and never committed. The user looks at it on this computer before anything is merged
5. **Invent nothing.** Blinds, curtains and rooms behind glass follow Street View; without a photo they are `guessed`
6. **Everything starts from the sun** ([SKY.md](SKY.md)): no light without a source, in the mirror of the river either
7. **Time and memory stay in the account** ([RUNTIME.md](RUNTIME.md)): `pnpm frames` before and after, by turns; at most 16.7 ms. The ground already reads 15 of 16 pictures and gets no new one

## Steps

Each step is one branch and one pull request, and can be taken back alone.

| | Step | What to try | Done when |
|---|---|---|---|
| 1 | Light and color | Balance of sun, sky and light from the ground; the curve that turns light into screen color (now ACES). First by day, then at sunset | `pnpm daylight` passes; `pnpm sky`, `pnpm shadows`, `pnpm facades`, `pnpm floodlights` and `pnpm water` pass |
| 2 | Glass | Mirror what stands around the building, not only the sky; small differences from pane to pane | Panes of one front are no longer alike, and trees and houses opposite can be told in them; the glow at night is unchanged |
| 3 | Brick, stone and concrete | Take out the repeating grid and the blotches; fine differences and traces of water as the photos show them | No repeat can be measured from 50 m; the patchiness of `pnpm photo:surface` is near the photo |
| 4 | Leaves | Light through the leaf, spread of greens within one crown | Lightness and spread of color lie within the photos, in sun and in shade |

## Not getting in the way of the other work

Two other sessions are at work: one on buildings, one on the figure, flight and physics. [LANES.md](LANES.md) holds; in addition:

| Files | Who | Rule for this work |
|---|---|---|
| `schools/`, building parts in `src/architecture/`, `factory/` | Buildings | Not touched. A color that is wrong on one building is noted for that session, not changed here |
| `src/figure/`, `src/walk/`, `src/physics/` | Figure | Not touched |
| `src/atmosphere/sunShadows.ts`, `src/assets/grass/grassBlades.ts`, `src/app/controls.ts`, `src/app/keys.ts`, `src/world/water.ts`, `src/world/waterShading.ts`, `src/world/restOfCampus.ts`, `src/mapViewer.ts` | Changed on the figure branch | Not touched until that branch is merged |
| The rest of `src/atmosphere/`, `src/look/`, `src/renderer.ts` | This work, step 1 | Say so before starting; the figure is lit by the same light and has to be looked at again afterwards |
| `src/architecture/windowGlass.ts`, `windowRooms.ts`, `windowLights.ts` | This work, step 2 | Buildings lane: a small change of its own, merged soon |
| `src/architecture/facadeMaterials.ts`, `paintStone.ts`, `weathering.ts`, `wornSurface.ts` | This work, step 3 | The buildings session adds materials here all the time. New looks go in new files and replace the old ones in one short commit; names of materials stay as they are |
| `src/world/trees.ts`, `src/assets/trees/` | This work, step 4 | Not at the same time as work on trees or grass |

- One worktree of its own, `.claude/worktrees/materials`; the main checkout belongs to the buildings session
- `pnpm lanes` before starting and before every pull request, and `git fetch` with it: the other branches move every hour
- One step at a time. The next one starts from `main` after the last one is merged
- Commands that open the page wait for each other by themselves. Milliseconds are only believed when no other session uses the graphics card
- Putting the site online is done by one session and needs the user's yes

## Left open

- The stronger sun made `pnpm shadows` report 7 of 480 looks. Far shadows are drawn finer since (`src/atmosphere/sunShadows.ts`), it passes; `pnpm sky` keeps one fault of the drawn sunset that was there before
- `pnpm daylight` rests on nine pairs, one fewer than planned: a tenth lay in the broken shade of a tree. The hour of each photo is not known, so the angle of the sun on the wall differs from ours
- Which way of mirroring the surroundings is cheap enough for the glass is not known; see "Glass, measured"
- **The drawn look stays simple** (the user, 2026-12-28): it lives on flat areas of color, outlines and light. New materials are for the real look; in the drawn look the stone skin does nothing and the brick keeps a faint hint of its bricks. It is not measured beside photos
- The drawn look keeps its own light (`drawn.ownLight` in `src/atmosphere/weather.ts`) and is not part of this plan

## Light beside photos: `pnpm daylight <school> [folder]`

- `schools/<school>/golden/daylight.json` holds pairs of patches: the same material in the sun and in shade **within one photo**, because every photo has its own exposure and color balance. `sunBox` and `shadeBox` are left, top, right, bottom in percent of the photo; `ours` is a patch of that material in our picture on which the sun falls
- `factory/sunny_pairs.py <school> <folder with photos>` reads the colors from the photos and refuses patches that are burnt out. No patch in the broken shade of a tree, and none across two materials
- Our picture is taken twice from the camera of the photo, with and without the sun, so the two values come from the same spot
- It reports when our middle value leaves the middle half of the photos. At least eight pairs are needed
- **At sunset there is no photo to measure by**: a phone exposes for the sky and the walls turn black. So the limit is computed: how much light the sun and the clear sky throw on a wall that faces the sun, with the sun 3 to 5 degrees up (3.4 to 6.4 times the light without it). `eveningWalls` in the same file lists patches the evening sun falls on. The loss per air mass (0.21) was found in a published measurement; the other constants (127.5, 0.8, 15.5 thousand lux) are written from memory of the lighting handbook and not looked up. For the day the same formula gives 6.0 on the ground, photos of roads 5.3

## Glass, measured (2026-12-27)

The panes of our picture were used as a stencil on the photo taken from the same camera: 67 of 93 views with at least six windows, by day. Middle values:

| | Photos | Ours before |
|---|---|---|
| Light of a window | 0.085 | 0.039 |
| Differences within one window (spread / middle) | 0.66 | 0.08 |
| Differences from window to window (spread of the logarithm) | 0.64 | 0.39 |
| Upper windows beside lower ones | 1.8 times as bright | 1.0 |

- **Our glass is too dark, and flat**: every window mirrors one and the same sky, at half its brightness since the day light was set, and by day nothing is seen behind it
- **A first version of this table was wrong** and said the brightness was right. The panes had been marked by letting them glow; the glare spilled onto the walls and burned the panes out to white, so mostly walls were measured. Mark panes with bloom off, as the difference of two pictures, and look at the stencil before trusting a number
- The numbers stay rough: Street View sets its own exposure, some photos were taken under clouds, and trees and frames get into the panes

**What the glass does now** (`src/architecture/glassMirror.ts`, `src/world/mirroredSurroundings.ts`):

- The mirrored ray is followed over the 2 m skyline of ground, eaves and crowns that the water uses too; it is measured once for both. Where nothing is hit there is the sky at full strength. Nothing is drawn twice, and the drawn look keeps its old glass
- Sides of houses take the color of their walls, a neutral one where the map knows none, and are dimmed to 0.7 because their own windows are missing in the mirror (`guessed`). Without that, windows opposite a sunlit wall were as bright as their own wall and vanished in it (Sciences Library, side toward Biology Building)
- Behind the glass stands a room, mostly dark, now and then light. How light is `guessed` and set to the photos
- Cost on this Mac: at most 0.15 ms a picture in five views full of windows, 0.16 s once before the first view, 16 MB on the graphics card. No phone was measured
- Left as it is: houses are plain boxes in the mirror and crowns reach down to the ground. Within one window ours still varies less than photos (0.24 beside 0.65)

## Glass beside photos: `pnpm glass <school> [folder]`

- `schools/<school>/golden/glass.json` holds numbers for 22 views, read with `pnpm glass --photos <school> <folder with photos>`: every third view with a photo and at least six windows
- It reports when our middle value leaves the middle half of the photos: light of a window, differences from window to window, upper beside lower windows. The differences within one window are shown and not judged
- On the glass before this change it reported all three; now it passes: 0.057, 0.72 and 2.1 beside 0.084, 0.63 and 1.7

## Brick, measured (2026-12-27)

Walls in our picture beside the photo from the same camera. Three causes, on different buildings:

- **Our bricks are too big.** On `English-Philosophy Building` a course is about 7 pixels high and a brick 20 long in the photo, ours about 9.5 and 32. Ours are drawn 0.08 m by 0.27 to 0.32 m there, which makes the real ones about 0.06 m by 0.18 m; on `Lindquist Center` the same comparison gives 0.068 m for a course. The common American modular brick is 0.0677 m by 0.2032 m with its joints (from memory, not looked up) and has the same proportion, so that size is used for all; whether `English-Philosophy Building` has a smaller one is not settled. Six kinds of brick in the campus are drawn 0.1 m by 0.28 to 0.42 m
- **The joints cannot be seen.** In the photos the mortar is lighter than the brick, upright as well as level, and every course is shifted by half a brick. Ours has mortar nearly as dark as the brick, bricks of random length and joints at random places, so that bricks of one shade run together into long dashes
- **The pattern repeats** on `Chemistry Building`: its red brick is one picture of 1 m by 1 m (`mallBrick`), tinted per building, as on most red brick buildings. `Lindquist Center` has its own colors on a sheet of 8 m and does not repeat visibly

Color is not settled: in most of these photos the sun is on the wall and in our picture it is not. Stone and concrete are not measured yet.

## Brick beside photos: `pnpm brick <school> [folder]`

- `schools/<school>/golden/brick.json` holds ten stretches of wall without leaves, windows or gaps: `photoBox` and, where needed, `ourBox` are left, top, right, bottom in percent of the picture. `pnpm brick --photos <school> <folder with photos>` reads the photos again
- **Patchy**: spread of the light between 1.5 and 6 pixels, divided by the mean. At most 1.8 times the photo of the same wall, and not less than its 1.8th part
- **Repeats**: the wall is moved over itself; how much alike it is at the best place. Photos reach 0.40, a picture laid side by side 0.95 and more; at most 0.75
- **Upright joints**: steps in light across beside steps down. At least 0.7 times the photo
- The limits 1.8, 0.75 and 0.7 are chosen by us so that walls which look right pass and walls which look wrong do not. On the walls as they were it reports nine faults on `Lindquist Center` and `Chemistry Building`, and none on `Campus Recreation and Wellness Center`
- `close` in the same file holds places 3 m in front of a wall. There the face of a brick is compared with a real one, the scan the paving is laid with (`red_brick_03`, 1 m square): how uneven the light is in squares of 2 cm, the lowest quarter, so that joints do not count. Less than 1 / 1.8 or more than 1.8 times is a fault

- `besideStone` holds patches of brick next to stone in the same light of the same photo, so that the color of the light drops out: how red the darker half of the wall is beside the stone (at most 1.15 times off) and how much lighter the joints are than the bricks (at most 1.5 times off, only where the photo shows them). The two limits are chosen by us

## The new brick: `src/architecture/brickWork.ts`

- `BrickWork` is a material without pictures: the shade of every brick is picked by its place on the wall, out of up to six tones with their shares, so nothing repeats. A building may tint its own copy with `clone()` like any other material
- Every course is shifted by half a brick. Joints are averaged over the size of a pixel, so they fade out with distance and do not flicker. Tones are averaged over neighboring courses and run into their mean far away
- Tones and mortar of a building are in the school, `landmarks/brickLooks.ts`. They were set by eye beside the photos, with the mean color of the wall kept about as it was
- The user saw it on three buildings beside the old one and accepted it on 2026-12-27. In the school it replaces the shared red brick with all its tints, the buff and the taupe brick, and the brick of `Lindquist Center` and `English-Philosophy Building`. Colors were compared on 24 buildings before and after. Not changed yet: buildings with a brick of their own such as `Campus Recreation and Wellness Center`. Brick paving on the ground keeps its picture
- Before a new look is accepted, wire it behind `trial=materials` (key M); `pnpm brick <school> [folder] --trial` then measures the new one
- Nine faults became two, both on `Lindquist Center` and close to the limit: one wall in the sun a little too even (0.53, at least 0.56), one with upright joints a little too weak (0.68, at least 0.7). Making the first better makes its far walls too patchy. The limits were not changed
- Cost on this Mac at 1.5 times sharpness: 0.1 to 0.8 ms a picture less than the old brick in four views full of brick

## Stone and concrete (2026-12-28)

- **Too yellow.** Ten walls of five buildings, each beside the paving of the same photo (red to blue of the wall, divided by the same of the paving): photos 0.95 in the middle, 0.87 to 1.03 for half of them, ours 1.17. Never compare the color of a wall with a photo by itself: paving is 1.0 in the photos of 2015 and up to 1.7 in those of 2024. A first look at two photos of 2015 seemed to say that our light is yellow; it is not. `Pomerantz Family Pavilion` has one material on all sides, and only its shaded side showed the fault, because strong light washes color out
- **Too clean.** Poured concrete in the photos has pits, runs of water and clouds; ours was one flat color. Precast panels and dressed stone are nearly clean in the photos too
- **Joints break into dashes** from 30 m on: they are strips 3.5 cm wide built as geometry, thinner than a pixel. Not changed, belongs to the buildings session
- `src/architecture/stoneSkin.ts` puts a skin over the material a building already has: less yellow at the same lightness, stains by the place on the wall, more for poured concrete than for dressed stone. Color and pictures of the building stay below it. How strong the stains are was set by eye and by the check; where on a wall they are is `guessed`
- Accepted by the user on 2026-12-28 and on every building, by the name of the material, in the school's `landmarks/materialRenewal.ts`. Left out: materials that glow, that are transparent, or that have a weathering of their own, such as the limestone of the Pentacrest
- Four faults became two, both close to the limit of 0.56: the sunny south side of `Pomerantz Family Pavilion` (0.50 times the stains of the photo) and the column of `Blank Honors Center` (0.52). More stains made the shaded side of the first look dirty. The column had passed with square pits, which looked like confetti from close by: look at a wall from 2 m too, not only from the camera of the photo

## Stone and concrete beside photos: `pnpm stone <school> [folder] [--trial]`

- `schools/<school>/golden/stone.json` holds the walls and, for each, a patch of paving in the same picture, for the photo and for ours. `pnpm stone --photos <school> <folder with photos>` reads the photos again
- It reports when our middle wall is yellower or bluer beside the paving than the middle half of the photos, and when a wall marked `isStained` has less than 1 / 1.8 or more than 1.8 times the stains of its photo. Walls with leaves, shadows or joints that differ from the photo are not judged for stains

## Leaves (2026-12-28)

- **No light came through.** Crowns in the sun were half as light as in the photos (lightness 21.5, photos 34 to 46). `src/world/leafShading.ts` lets the sun through a leaf from behind, gives it sky light from both sides, and scatters light within the crown
- **Pale patches without color** were a fault of the glare: the normals of a crown point outward, so leaves turned away from the eye were taken for a mirror seen edge on. Leaves now have a dull sheen only
- **One green in a crown.** `src/assets/trees/livelySprays.ts` makes the tips yellower and lighter and the inside deeper and bluer. Strong tints turned the crown into a patchwork of acid yellow; the change has to run evenly from inside to outside
- **Blocks of plastic.** The user found the first version still false: every spray was a nearly full sheet, leaves grew with the tree, and the whole crown was equally light. Now a spray is a sprig with gaps between its leaves, there are more and smaller ones (`SPRIGS` in `src/world/trees.ts`), large trees get still smaller ones, and every clump is lit above and dark below. Repeating one full picture over a sheet was tried and dropped: it blurs into a board with holes
- Beyond 110 m a tree has fewer, larger sprigs, beyond 170 m the old far form. Measured by turns with the old trees, a picture takes 0 to 1 ms longer
- **Trunks were cylinders** with one picture of bark stretched over their height. `src/assets/trees/grownWood.ts` grows a trunk with roots, a slight bend and an uneven outline, five boughs with twigs, or whorls on conifers, and lays the bark at one size. The form is `guessed`, not measured tree by tree; the solid one bumps into is unchanged
- `pnpm crowns` still reports two things: crowns in the sun reach 33.6 in lightness, just below the 34.1 of the photos, and the greens within one crown: sunny photos span 20 to 27 degrees, overcast ones 8 to 11, ours about 10. The rest is blue haze and blue shade in the photos, and painting it onto the leaves would be wrong
- The drawn look keeps its old leaves. Shape, place and number of trees are unchanged

## Crowns beside photos: `pnpm crowns <school> [folder] [--trial]`

- `schools/<school>/golden/crowns.json` holds the crowns, one box in the photo and one in ours; it need not be the same tree. `pnpm crowns --photos <school> <folder with photos>` reads the photos again. `pnpm trees` judges shape and season, this judges light and color
- Only sunny crowns are judged, because ours is always a sunny day; those from overcast photos are shown. It reports when our middle crown leaves the middle half of the photos in lightness, in the span of greens within one crown, or in light and dark from leaf to leaf, and when more than 2% of a crown is pale without color (the old fault had 3%; walls and paving seen through the gaps give about 1%)
- The boxes are drawn by hand and the hour of the photos is unknown, so the numbers give a direction

## Ordinary brick houses (2026-12-28)

- They shared one picture of 1 m, so every wall showed the same waves from afar. `createTintedBrick` lays the new brick in shades whose mean, mortar included, is white, so each house keeps the tint it had
- No photo was measured for these houses; the shades are those of the crafted red brick, `guessed` for them

## `Chemistry Building` has two kinds of brick (2026-12-28)

- The old wings (front, south wing, courts) are laid in the English bond, a course of long bricks and a course of short ones in turn, dark red with light joints (Street View 2015-10, inside the south court). The northwest wing and the low block are plain and lighter (2021-11, 2024-09); they keep the shared red. Which of the two the roofs and the links between them have is `guessed`
- `bond: "english"` in a `BrickLook` lays the short courses. Look at the bond before the color: it did more for the likeness than any shade
- A photo by itself misleads here too: the one of 2015 looks purple, those of 2021 and 2024 orange. Beside their own stone both years say that ours was too red, by 1.13 to 1.35 times
- Five faults became one: a sunny patch in the court is still 1.29 times as red as the photo (at most 1.15). The photos of 2015 and 2024 disagree; less red there makes the south wing too gray beside the photo of 2024

## The faces of real bricks (2026-12-28)

- The user saw that the old picture was better from close by: it is a scan of a real wall, with chipped edges, dents and scorched bricks, and brick laid by numbers was as flat as paint (a third of the unevenness of real brick)
- `src/architecture/brickFaces.ts` takes the best of both. The scan (`red_brick_03`, already loaded for paving) holds 14 courses of 5 bricks of nearly our size. Every brick on a wall takes one of these 70 faces by its place, so nothing repeats; color and relief come from the scan, the joints stay ours with ragged edges
- It fades out between 6 mm and 4 cm of wall to a pixel, so from afar the brick is as it was
- `oddFaces` says how much of the color of the scanned bricks comes along: 1 for red brick, 0.2 for buildings whose tones were set beside photos. With all of it the buff brick of `Lindquist Center` turned green and red. `faceDepth` makes the faces shallower: 0.45 on `English-Philosophy Building`, which is patchy by itself
- Tried and dropped: a duller orange on `English-Philosophy Building` makes its far walls too even. The roughness of the scan differs by a tenth only and is left out
- Five faults of `pnpm brick` became one, the old one of the upright joints on `Lindquist Center` (0.68, at least 0.7). Cost: 0 to 1 ms a picture on this Mac in four views full of brick, on a busy computer
