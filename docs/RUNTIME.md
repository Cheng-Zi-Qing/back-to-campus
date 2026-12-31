# How the campus is loaded, drawn and kept running

Confirmed by the user on 2026-12-25. This carries out section 5 of [DESIGN.md](DESIGN.md): square tiles, and crafted buildings made into files when the site is built.

## What is wrong today

- **Every part decides for itself.** Trees, plain buildings, roofs, terrain, streets and solids are cut into tiles of six different sizes (32 to 400 m), each with its own distances for near, far and hidden
- **The campus is built again on every visit.** Walls, roofs and crafted buildings are computed in the visitor's browser and stay in memory until the page is closed. The finer the buildings, the slower
- **Nobody keeps the account.** A part that takes too much is noticed only when the whole becomes slow

## One grid, one planner, one account

| Part | Rule |
|---|---|
| Grid | The campus is cut once, into equal squares. A tile holds its ground, buildings, trees, streets and solids |
| Planner | One place decides from the distance what a tile is: fetched, near, far or taken away. A part only says how it looks near and how it looks far |
| Files | Crafted buildings are written as model files when the site is built; the browser fetches and shows them. Models from Blender take the same way. How a building is written in code does not change |
| Account | Milliseconds, objects, triangles, megabytes and memory, a share for every part, in one file read by the checks |
| Gate | Types, tests and the bundle run on every pull request. Pictures, `pnpm frames`, `pnpm opening` and `pnpm physics` run on the maintainer's computer before going live, since they need a graphics card. Every release keeps its version, so that one command goes back |

## Order

Each step can go live and be taken back alone, and the pictures stay the same.

1. **Account** (tool done): `pnpm frames <school>` measures the heaviest views and says what each part adds
2. **Grid and planner:** terrain and trees first, then streets and plain buildings, then solids. Mirrors and shadows ask the planner too
3. **Files:** one crafted building as a trial, comparing picture, size and speed; then the others
4. **Gate:** beside the other steps

Tile size and shares are set from measurements, not chosen beforehand.

## First account (`ui`, 2026-12-25)

1440 by 810 at 1.5 pixels per point. The heaviest view is from `Mayflower Residence Hall` to the south across the whole campus: 6123 objects, 17.9 million triangles, 87 to 119 ms. The limit is 16.7.

| Part | Objects | Million triangles |
|---|---|---|
| Water, which draws the campus a second time for its reflection | 2818 | 8.4 |
| Crafted buildings | 1753 | 5.9 |
| Grass | 4 | 3.4 |
| Small things (lamps, signs, rocks, walls) | 620 | 3.3 |
| Trees | 1643 | 1.6 |
| Plain buildings | 1430 | 1.5 |
| Terrain | 470 | 1.1 |
| Roofs | 98 | 0.9 |
| Shadows | 167 | 0.5 |
| Streets | 76 | 0.1 |

A line is what disappears when that part is hidden, in the picture and in the reflection, so the lines overlap and add up to more than the whole.

- Judge a change by objects and triangles: they are the same on every run. Milliseconds were taken while other programs kept the computer busy and moved by a third
- The six tile sizes were not the largest cost; the reflection was. Without the account the work would have started in the wrong place

## After the first two rules of the planner (2026-12-25)

| | Objects | Million triangles |
|---|---|---|
| Middle one of all views, before | 2552 | 9.3 |
| Middle one of all views, after the mirror (and a looser rule for thin parts, since tightened) | 1395 | 5.1 |
| Heaviest view, before | 6123 | 17.9 |
| Heaviest view, after both | 5251 | 11.5 |

- **The mirror is drawn only when water was seen in the picture before** (`src/world/mirror.ts`). The water is one plane under the whole campus, so it was in view nearly always, hidden under the ground. The graphics card is asked whether any of it showed; the answer comes one or two pictures late. **Nothing is ever left out of the mirror to save time**: what stands on the bank stands in the water. Leaving out grass, streets, lamps and signs was tried and refused by the user, since it breaks physics
- **Parts too thin to be seen are left out** (`src/world/thickFirst.ts`). The parts of a crafted building are merged thickest first, so that a shorter piece of the same geometry is the building without its thinnest parts. No second model, nothing to write for a building
- 0.7 of a pixel was too coarse as the limit: single bars vanish unseen, a row of them is a fence one does see. At 0.3 pictures with and without differ in at most 0.02% of the pixels
- Whatever measures the campus from another place must call `showWhole` first, or thin parts are missing where nobody stands
- Do not change source files while a check has the page open: the dev server reloads it and the check breaks off

Next, as seen then: the mirror where water is seen (it needs its own, coarser choice), lamps, signs, rocks and walls that look the same at any distance, and thousands of separate objects. Views with few triangles are slow too (`MacLean Hall`, 50 ms), so part of the time goes into pixels, which this account does not show yet.

## Pixels and effects are in the account too (2026-12-25)

`pnpm frames <school>` now says what every effect costs, for the heaviest view and for the one in the middle. The same view is drawn by turns with and without the effect, and the middle one of the differences counts, so a busy computer hardly moves it. `pnpm frames <school> "<place>"` measures one place only.

- **Corner shading took 15 to 25 ms of a picture and takes under 1 now.** `transparencyAware: false` was set, but the N8AO package switches it on again when the first see-through thing arrives later, and then draws twice more. `src/look/cornerShading.ts` switches off that search as well; a test watches it. Only grass at one's feet looks slightly different, a little darker between the blades
- The answer whether water is seen comes 2 to 6 pictures late, not one or two. After a jump the mirror is drawn at once and the late answer about the old place is thrown away. A tool must let 14 pictures pass after moving the camera
- Glow, sun shafts and edge smoothing together cost a few milliseconds: not worth work now

| | Objects | Million triangles | Milliseconds |
|---|---|---|---|
| Heaviest view (`Mayflower Residence Hall`) | 5789 | 12.5 | 60 to 89 |
| Middle view (`Pappajohn Biomedical Discovery Building`) | 1324 | 4.7 | 33 to 49 |

With a sixteenth of the pixels the middle view still takes about 25 of 35 ms. That was read as triangles and objects, which the next step did not confirm (see below): grass 1.7 million and small things 1.35 million of 4.7 come next, then the mirror where water is seen (5.1 of 12.5).

## Grass and shore rocks (2026-12-25)

- **"Small things" were not lamps and signs but rocks**: 17047 along the river, 80 faces each, 1.2 of 1.36 million triangles. They now have 80, 20 or 8 faces by how large they look (`src/world/shoreRocks.ts`). When a share is large, list what is in it before planning the work
- **Grass is cut into tiles, and a tile out of sight is not drawn** (`src/assets/grass/grassTiles.ts`). The picture is the same to the last pixel
- Middle one of all views: 1005 objects, 3.4 million triangles (4.7 before). Heaviest: 5823 objects, 9.8 million (12.5 before)
- Run at most two browsers beside the tests: with three, tests ran into their 5 second limit without a fault in the code

Next: the mirror where water is seen (4.2 of 9.8 million triangles, half of all objects), then thousands of separate objects in trees and buildings.

**Fewer triangles saved little time.** Drawn by turns, the planner's choice was only 1 to 2 ms quicker than everything whole at three ordinary places, and the numbers at Mayflower were useless. Another program was using the graphics card during these runs, so this has to be measured again on a quiet computer. What the disturbed runs point to, `guessed` until then: full-screen effects together about 15 ms, the shading of the ground about 12, the browser's own work 7. Measure these before the mirror. Check with `ps` that nothing else is busy before trusting milliseconds.

## Where the time really goes (2026-12-25, measured again)

Many pictures were drawn in a row and the quickest round counted: with one picture at a time the graphics card slows down in the pauses and the parts do not add up.

- **Ordinary views wait for pixels**: about 28 ms, 17 to 23 less with a sixteenth of the pixels. The shading of the ground takes 6 to 17, all full-screen effects together 8
- **Wide views over the river wait for the browser's own work**: 28 of 32 ms, 16 of them for the mirror. There the number of objects counts
- Sun shafts took 48 samples a pixel even with the sun behind the viewer; now they are left out then
- The ground computed the relief of lawn, slabs and tar for every pixel and threw two away; now only what is there, and no grain that has faded out. 2 to 6 ms less, no color differs by more than 1 of 255 by day (4 at two values at sunset)
- **Ground hidden under and behind buildings costs almost nothing in shading on this Mac**: drawing the ground after everything else saved 1 ms at most, and changed some pixels, so it was not kept. Other graphics cards were not measured. It still costs download, memory and triangles

## Alike things drawn in one go (2026-12-25)

- Once the campus has grown, unmoved meshes of one material are joined into one object (`src/world/gathered.ts`, `src/world/joinedMesh.ts`): 2070 became 94. Parts of the campus are written as before; a joined piece follows the visibility and length planned for the mesh it came from
- `BatchedMesh` of three.js was not enough alone: it sends a texture to the card at every draw and still draws piece by piece. `JoinedMesh` lists the pieces in sight itself and draws neighbours as one stretch
- The browser's own work at Mayflower: 20 to 13 ms, elsewhere about a quarter less. The whole picture takes as long as before on this Mac (22 ms), where the card is now the slower side. Trees are not joined yet: 1500 of the 2600 objects left
- On a quiet computer ordinary views take 10 to 13 ms and pass; earlier numbers of 30 and more were mostly another program using the card. `pnpm frames` now draws 12 pictures in a row and takes the quickest of 5 rounds
- Compile for the picture's own render target, and wait for the new programs themselves: a material still in use elsewhere looks ready before it is (`compileAhead`)
- A material's `onBeforeCompile` runs again for every kind of object. Whatever is random or large must be made once (`madeOnce` in `src/world/ground.ts`)

**Everything against everything** was the cause of both long pauses: every tree against every bridge (1.6 s, twice) and every railing against every bridge (1.3 s). Compare bounds first. After merging `main`, run `pnpm opening` again: the second came in that way and nobody measured. The page opens in 5.5 s on 20 Mbit/s, the longest pause 0.3 s.

**Shadows in two layers** (2026-12-26): the far layer covers 800 m around the viewer and is drawn again only after 200 m of walking, at another time of day or when the campus has grown, so it costs next to nothing per picture. The two layers are two lights to three.js, the far one black, and the shader mixes their shadows before the one sunlight is added. The `SunLight` that comes with three.js draws both layers in every picture and chooses the layer by the depth in the viewer's own picture, which is wrong in a mirror.

## Pictures a material may read (2026-12-26)

The ground reads 15 pictures in its fragment shader, 16 is the most a graphics card has to offer: one more and it is not drawn on many computers. The browser console says "Trying to use 17 texture units"; that is a false alarm, since three.js also counts the two pictures `JoinedMesh` reads in the vertex shader, which have their own limit. Baking the ground ahead must bring the number down before anything new is added to it.

## Why the ground is not baked (2026-12-26)

Baking the ground into pictures ahead was the next step planned. Measured first, it is not worth doing:

| Milliseconds of one picture, 1.5 pixels per point | Before | Only what is there | One flat color |
|---|---|---|---|
| Lawn at one's feet | 11.3 | 10.8 | 8.8 |
| `The Pentacrest`, standing | 8.9 | 8.5 | 7.5 |
| Street | 14.5 | 13.8 | 11.9 |
| From 60 m up | 16.1 | 15.4 | 12.3 |
| `Mayflower Residence Hall` | 13.7 | 13.2 | 10.9 |

- All shading of the ground is worth 1.4 to 3.8 ms, a flat color being the least it can cost. At 5 cm a pixel the campus is 3168 million pixels; anything coarser is blurred at one's feet
- The shader worked out lawn, slabs, tar, brick and yards for every pixel and mixed them by shares that were mostly zero. Now it works out only what is there. Pictures are still read outside the branches: inside, the card chooses another sharpness
- About 200 single pixels of 920000 differ, along slab joints and lawn edges, where rounding puts a pixel on the other side of the joint
- The versions were drawn by turns in one browser, pages that wait held still. A run of `pnpm frames` beside another program using the card gave 23 ms where this gave 13: compare by turns, never with a number from another day

## Shadows stay on the ground and are drawn seldom (2026-12-26)

The sharp shadows around the viewer were drawn again in every picture, about 200 objects by day and 340 at sunset, although nothing that casts a shadow moves in the wind: leaves sway, their shadows never did.

| Milliseconds of one picture | Day, before | Day, at rest | Sunset, before | Sunset, at rest |
|---|---|---|---|---|
| Lawn at one's feet | 10.7 | 9.5 | 11.9 | 9.5 |
| `The Pentacrest`, standing | 8.7 | 7.2 | 10.0 | 7.6 |
| Street | 13.9 | 13.1 | 15.2 | 13.5 |
| From 60 m up | 15.6 | 14.5 | 17.1 | 14.9 |
| `Mayflower Residence Hall` | 13.4 | 12.9 | 14.3 | 13.3 |
| `Old Capitol Museum` | 11.0 | 10.0 | 14.1 | 11.3 |

- They are drawn again after 4 m of walking, for 60 pictures after a jump or a change of time or look, and otherwise once in 60 pictures, so that a forgotten cause stays wrong for a second at most (`src/atmosphere/sunShadows.ts`). Walking 240 pictures draws them 4 times
- **The map of shadows lies on a grid fixed to the ground**: its frame is shifted by less than a pixel, so that a shadow falls on the same pixels wherever the viewer stands. Before, it slid along with every step and all edges crawled: with camera and wind held still and only the viewer moving, 2000 to 4800 of 920000 pixels changed in every picture by day, now none between two drawings and at most 400 in the picture that draws anew
- First, drawing them only when nothing moves was tried with an exact comparison. It never rested outside of `pnpm same`, which holds time still, because a standing body trembles by a fifth of a millimeter: **count the redraws with time running too**
- Anything new that moves and casts a shadow must call `drawShadowsAgain`, or it will jerk once a second. This includes shadows of leaves in the wind, if they are ever made to sway
- Inspectors hide things and measure, so shadows are drawn afresh for every picture they take (`src/inspect/freshShadows.ts`). `pnpm frames` therefore still counts them in every picture
- The far layer moves its middle only after 200 m; drawing it again at another place changes single pixels far away. When comparing pictures, do not have it drawn again in between

## The mirror was empty (2026-12-26)

From the day the depth buffer was reversed, the river mirrored the sky and nothing else, on the live site too. The `Water` of three.js clips its mirror at the surface with a formula for the ordinary depth buffer; in a reversed one it cuts away all that stands above the water. `src/world/mirrorDepth.ts` clips by the right formula.

- **No check saw it**: `pnpm water` compared the water with the sky only, and 71 objects in the mirror looked like a saving. When a part suddenly costs much less, look at its picture before being glad. `pnpm water` now looks for the far bank
- Milliseconds of views over the river measured between the reversing and this day leave out the mirror and are too low, those in the shadow table for `Mayflower Residence Hall` included
- Anything from three.js that builds its own projection (mirrors, portals, clipping) has to be tried again when the kind of depth buffer changes
- **Drawing only the strip of the mirror where water shows is not worth it.** Tried at `Mayflower Residence Hall`, where the water fills a tenth of the height: 2654 instead of 2655 objects, no time saved, because all that is far away lies in that very strip. The whole mirror costs about 5 ms there (21.8 against 16.5) and half a millisecond on the bank

## A connection that breaks

Data files come through `src/assets/fetchSteadily.ts`, parts of the program loaded later through `src/assets/importSteadily.ts`; both ask again. Never write a bare `await import(...)` for something every visitor needs: on 2026-12-28 one lost file of 3 KB stopped the whole page with "The connection stopped", after everything else had arrived. To try it, let playwright abort the first requests for that file (`page.route`)

## The ground before the sharp picture (2026-12-29)

- The first view uses pictures a quarter as wide (`*-small.webp`), and the sharp ones follow. On a slow line that lasts for seconds, so the small ones must be right, only softer
- `ground.png` is no photo: each channel holds the distance to the edge of a walk, a road or a track, and 128 is the edge. As a lossy picture its colors are stored at half size, and the walk to Old Capitol, 143 in the middle, came back as 120: lawn. 6.9% of the walks and 25.7% of the rails were lost
- The small one is now lossless and holds only what is drawn from it: distances up to 2 m, in steps of 25 cm (`near_edges` in `factory/pack_pictures.py`). 2.0% of the walks and 1.0% of the rails are lost, and it is smaller than before (425 KB, 462 KB before)
- `factory/lost_ways.py` compares it with the whole picture, and `pnpm site` stops when more than 4% of the walks, roads or rails turn to lawn

## The heights before the first view (2026-12-30)

- The heights of the ground and the roofs are a third of the first download. They are stored as steps from their neighbours, in four groups by how rough the ground beside them is (`src/world/packedHeights.ts`): ground 2.63 to 2.43 MB, roofs 1.12 to 1.05 MB, and the ground comes back byte for byte. Unpacking the ground takes about 40 ms instead of 20
- On the site they are named `terrain.heights` and `roofs.heights` and sent as `application/json`. A visitor's download manager took them for downloads, first as `.gz`, then under a content type of their own. Tried one by one in a browser with Neat Download Manager: it goes by the type and not by the name, takes `application/gzip` and types it does not know, and leaves `application/json`, `image/webp` and `application/wasm` alone. A browser keeps the type together with the file, so a changed type needs a new address too: raise `FORMAT` in `tools/packMap.mjs`. `pnpm site` stops when a file on the site ends like an archive or an installer
- Four other rules for guessing a height from its neighbours were tried, and other settings of gzip: all came out larger. Without losing anything there is little left to gain here
- Heights in steps of 3 cm would bring the ground to 1.91 MB, with errors up to 1 cm. Not done: a low sun could show the steps on the lawns as terraces. Look at a sunset before trying it
- The first view now needs 10.004 MB, the limit is 10. The code of the crafted buildings is 0.88 MB of that and grows with every building, so the next gain is there: load what stands far from the start after the first view

## Far buildings come after the first view (2026-12-30)

- The code of all crafted buildings (0.88 MB) used to load before the first view, though a visit starts in one place and only what stands within 120 m is raised for it. A school can now collect those buildings in `landmarks/nearStart.ts` (files named `crafted/*.near.ts`); the others load when the campus is already seen. A school without that file loads everything first, as before
- **Splitting the files alone saves little.** What the first view needs of every building (decks, plants, which ones bring their own roof) comes out of the same files as the walls: 282 files of `ui`, and only 0.12 MB would have moved. So `pnpm site` works these lists out once (`tools/craftedPlan.mjs`) and writes them to `crafted.json`, 0.15 MB. Railings are in it only within 80 m of the start; the body gets all of them with the other buildings. **All walls are in it**: they also say what is indoors. For one day only the near ones were, and 33 ha inside the other crafted buildings counted as outdoors: grass grew in them, and the campus did not know how high they are. `pnpm site` now compares the indoor area with that of the whole campus and stops when a single square meter differs
- `crafted.json` has a version of its own in its address, so a changed building does not make visitors load the ground again
- On a desk (`pnpm exec vite`) there is no `crafted.json`, and everything loads at once. Try this on a built site: `pnpm site <school>`, then `pnpm opening <school>`
- An address that names a place (`#x,z,...`) still loads all buildings first: any of them may stand there. `pnpm opening` measures both ways in. Before this day it measured only the named place, which is not where a visit starts
- The materials that near and far buildings share are made once per campus (`landmarks/campusKit.ts` in `ui`); made twice they could not be drawn in one go
- A building beyond 120 m that shows over the others belongs to the near ones too. In `ui` this is the water tower behind the stands
- Starting vite inside a tool sets `NODE_ENV` to development for every program the tool starts afterwards. The site was then built as a desk and asked for memories that are not online; `tools/site.mjs` now says `production` itself
