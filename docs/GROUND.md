# Making a patch of ground: the method (2026-12-23)

Ground uses the same approach as buildings: **facts → recipes → parts → randomness → verification**.

- Facts come from public data and photos, and are written in the map package or the school's files
- Recipes say "how this kind of ground is made", shared by all schools
- Parts are ready-made things, such as kerbs, crosswalks and lawn edges
- Randomness changes only shade, cracks and wear, never position
- To verify, stand where the photo was taken and look

## 1. What is wrong now

Taking Iowa as the example:

| Fault seen | Cause |
|---|---|
| The edges between road and grass are blurry | The ground classification map is 0.5 m per pixel, and has been blurred |
| Paving joints on walkways do not turn with the path | Joints are laid over the whole map due north and east, ignoring the path's direction |
| Road and sidewalk merge into one | No kerb, no height difference |
| Roads are one gray sheet | No lane lines, crosswalks or parking lines |
| All walkways look the same | The data distinguishes concrete, asphalt, paving stones and red brick; now there are only concrete and asphalt |
| Grass grows right up to the wall | There is no rule to "pave a ring around buildings", so it can only be patched building by building |
| Slopes are bare | The data has retaining walls, walls, fences and hedges, none of them used |

Already in the public data but not used now (within the Iowa download area, slightly larger than the map area):

| Information | Count |
|---|---|
| Street crossings | 255 segments, 55 of them marked as zebra crossings |
| Retaining walls and walls | 42 segments, 9 with a height |
| Fences and hedges | 41 segments |
| Separately mapped grass areas | 138 |
| Flower beds | 4 |
| Roads with a lane count | 191 |

Not a single kerb is mapped, and only 663 ways have a surface material (of 3597). What is not mapped can only be inferred by rule, and is recorded as `guessed`.

## 2. Six layers, built from the bottom up

Do not build the next layer until the one below is right.

| Layer | What to do | Where the facts come from | Rule when there are no facts |
|---|---|---|---|
| 1. Terrain | Slopes, terraces, retaining walls, steps | Laser point cloud; `terrainCuts`; retaining walls in the map | No guessing; mark it and ask the user |
| 2. Areas | What each spot is: road, sidewalk, plaza, parking lot, lawn, flower bed, tree pit, railway | Public map first, aerial fills the gaps | Within 1 m of a building's outer wall, treat as paving |
| 3. Edges | How two kinds of ground are finished where they meet | Decided by the types on both sides in layer 2 | See the table in section 3 |
| 4. Laying | Direction of paving joints, slabs and asphalt | The path centerline gives direction, photos give size | A joint every 1.5 m on sidewalks, perpendicular to the path |
| 5. Markings and small items | Crosswalks, lane lines, parking lines, manhole covers, street lamps, benches, bike racks | Crossings and lane counts from the public map, small items from Street View | Markings follow common US practice; no small item without evidence |
| 6. Age | Cracks, patches, oil stains, grass worn bare, fallen leaves | How common they are at this school, from Street View | Random, with a fixed seed |

Layers 1 to 3 decide whether it looks like the place; layers 4 to 6 decide how fine it is.

### Every piece of hard ground has a name

Judge the ground as a whole before any single spot: `pnpm ground <school>` (about half a minute). It was written after 48% of Iowa's slabs turned out to lie where no walk, plaza or sidewalk is: everything gray in the aerial had become one plaza.

| Kind | Where | Made of |
|---|---|---|
| Road | Mapped streets, drives and parking lots | Asphalt, concrete or brick, by the map and the aerial |
| Walk | Mapped walks and 1.5 m beside them, plazas, `pavedAreas`, and 5 m beside a street (sidewalks nobody mapped, `guessed`) | Slabs |
| Yard | Any other hard ground: behind houses, loading bays, unmapped parking, between buildings | Plain concrete or asphalt without joints, by how light the aerial is in the sun |
| Lawn | Everything else | Grass |

- Hard ground that only walks and halls touch, and no road, belongs to the walk and has slabs: the strip along a shop front, a small square
- A yard is one material throughout, by the middle lightness of what the sun shows of it; one wholly in shade takes after the nearest yard seen (`guessed`)
- A drive whose surface nobody mapped is made of the same as the yard it runs through (Iowa: 1079 of its 1119 drives; seen in Street View 2022-11 behind E Jefferson St)
- A yard needs proof: hard ground seen in the sun. A thin strip, a piece under 25 m2, or one hidden in shade that mostly borders on grass is grass
- Limits: at most 5% of the slabs without a reason, at most 100 scraps under 25 m2 alone in the grass, road and walk, walk and yard at least 6 apart in lightness from above. More is not possible in a town of concrete streets: `pnpm streets` holds them to the aerial, where street and sidewalk are almost equally light
- The first channel of `roads.png` holds both facts: on a road concrete (above 128) or asphalt, elsewhere tar yard 0, slabs 100, concrete yard 255. A yard reaches 1.5 m under grass and halls, or a line of slabs shows along its edge
- Do not paint concrete streets as asphalt to tell them apart: tires and dirt make a concrete street a little darker than its sidewalk, and that is enough

## 3. Edge recipes

Whether ground looks detailed depends mostly on its edges. Wherever any two kinds of ground meet, use this table; do not write them one by one:

| Two sides | Finish |
|---|---|
| Road and sidewalk | Kerb, 15 cm high and 15 cm wide; dropped flush at street crossings |
| Road and lawn | The same kerb |
| Sidewalk and lawn | Grass 2 to 3 cm above the paving, sparse at the edge with bare soil, the edge line slightly uneven |
| Plaza and lawn | A 30 cm wide stone border |
| Parking lot and anything else | Kerb, broken at entrances |
| Building and lawn | A 30 to 60 cm wide band of gravel or paving |
| Building and sidewalk | They meet directly, with a dark water stain added at the foot of the wall |
| Two pieces of ground more than 50 cm apart in height and very steep | Retaining wall; without evidence, mark it first and do not add it automatically |

The sizes in the table are general defaults; where a school differs, write it in its `school.json`.

## 4. Shared parts and school parts

| Where | What |
|---|---|
| `factory/`, shared | Computes areas, edges, centerlines and crossings from public data and writes them into the map package |
| `src/world/ground/`, shared | One file for each of the six layers, reading the map package and drawing it |
| `src/assets/materials/`, shared | Concrete, asphalt, paving stones, red brick, gravel, grass |
| `schools/<school>/school.json` | Only what differs from the defaults: slab sizes, brick colors, which plazas are special |
| `schools/<school>/references/ground-<spot>.md` | Lists of parts for key stretches |

Areas and edges must be saved as **lines and faces**, not only as pictures. Pictures blur when enlarged; lines and faces stay sharp at any distance. Pictures are still used far away, to save performance.

## 5. Order of work for a key stretch

It matches a single building step for step:

1. **Ask what is remembered**: which way the user usually walks, and what they remember on the ground
2. **Find photos**: one Street View spot about every 30 m along the path, plus one recent aerial
3. **Make the checklist**: list by the six layers, each row with its evidence and status
4. **Measure**: take path widths, slab sizes and crossing positions from the aerial and Street View, verified against at least two places
5. **Build the six layers from the bottom up**
6. **Compare from the same angle**: stand at the Street View position, take a screenshot and view side by side, then one more looking down 30 degrees; ground faults show most when looking down
7. **Walk it**: cross the road, step up the kerb, go down the steps, with no snagging, floating or grass poking through
8. **Add the lessons**

## 6. What counts as matching

| Item | Standard |
|---|---|
| Areas | With the aerial laid over, edges differ by no more than 0.5 m |
| Edges | A clear line when standing 2 m away, and every segment can be traced to the row of the table it uses |
| Direction | Paving joints and markings follow the path and do not break at turns |
| Seams | No gaps between the ground and buildings, steps or bridges, no grass poking through |
| Speed | Measured at the same time and position as before the change, still 60 frames per second |

## 7. Where to try it first

The stretch of `Capitol Street` from `Seamans Center` to `University Capitol Center`: the buildings on both sides are done, there are three Street View shots, and it has road, sidewalk, kerbs, angled parking stalls and a slope. Once it is right, cover the whole map with the same rules.

A rule that looks right at only one school does not pass. Look again at a second school with the same rules and no special configuration; it is settled only when both are right.

## 8. How far it has got

Polish one feature at a time, write each as a general rule, try it in Iowa and verify it again at the second school.

| Feature | Code | Status |
|---|---|---|
| Areas: road, sidewalk, grass, railway | `factory/ground_plan.py` | `done` in Iowa |
| Edges: kerbs, street corner arcs, dropped kerbs at crossings, grass edges | `ground_plan.py`, `src/world/streets/kerbs.ts` | `done` in Iowa |
| Markings: double yellow lines, dashed lane lines, zebra crossings, two-line crossings | `src/world/streets/planMarkings.ts` | `done` in Iowa; stop lines and parking stalls `missing` |
| Laying: slab joints follow the path and meet | `src/world/pavingLay.ts` | `done` in Iowa, judged by `pnpm slabs` |
| Retaining walls, walls, fences, hedges | None | `missing`, data downloaded |
| Foot of walls | None | `missing`, patched building by building for now |
| Age: cracks, patches, fallen leaves | None | `missing` |
| Raising the walker when stepping onto a kerb | None | `missing`, the walker now moves at road height |

For the sizes in section 3, a path with no mapped width takes a default by road class, and with more than 2 lanes it is computed at 3.3 m per lane; a crossing that is mapped with no style is drawn as two transverse lines. All of these count as `guessed`.

## First thing for a new school: align the three data sets (2026-12-23)

The map, the laser scan and the aerial come from different coordinate datums and differ from each other by a meter or two. None of them shows it on its own; the result is building heights measured outside the wall, grass growing onto roads and trees shifted to the roadside.

1. Build the map once first: `python factory/survey.py <school>`
2. Measure the offset: `python factory/alignment.py <school>`, which prints the `sourceOffsets` to fill in
3. Fill them into `schools/<school>/school.json`, rebuild and measure again; the remainder should be within 0.1 m

- **Move only the laser scan and the aerial, not the map**: hand-made buildings, steps and name signs are placed by map coordinates
- Compare the laser scan with building outlines and the aerial with roads. Do not compare the aerial with buildings: building lean and shadows throw the result off
- First see whether the offset is in one direction: move the whole set only when the entire campus agrees; differences varying from building to building are tracing errors, handled one by one
- Verify after rebuilding: the number of buildings, how many changed height by more than 1.5 m, and whether anything shows in the hand-made places

## Check first for a new school: road widths and tree positions (2026-12-23)

- **Road width tags cannot be fully trusted**: `South Dubuque Street` is tagged 80, most likely the right-of-way width in feet, and reading it as meters paved a whole block as road. `line_width` now accepts at most 8 m per lane and above that takes the default by road class; ramps (`_link`) take that of the main road class
- **Adding a patch of paving**: `pavedAreas` in `school.json` is concrete by default, with a kerb where it meets a driveway; for loading bays and parking spaces that run into the driveway, add `"surface": "asphalt"`
- **A road with a median gets drawn twice**: the public map draws the two directions as two one-way lines, but the default width is that of the whole road, so the two halves overlap and cover the median and the roadside paving. `factory/carriageways.py` first finds the one in the opposite direction and narrows only if they overlap, computing from lane count and centerline spacing; connected segments with the same name narrow too, bridges stay. A "4 lanes" tag on each half may be the total of both directions; reduce it if it does not fit. The check is in `src/world/streets/dividedStreets.test.ts`
- **Before measuring positions on the Google satellite picture, subtract its own offset**: compare on a low building measured by laser (tall buildings lean). At Grand Ave here it was off 2.4 m east-west and 2.6 m north-south; with that subtracted, the kerbs differ by less than half a meter
- **What the laser point cloud finds is the highest point of the crown, not the trunk**: where a crown reaches over the road, the trunk would stand in the middle of it. `factory/trunks.py` moves it to the nearest open ground off the road (0.6 m from the road, 0.3 m from walkways), and deletes it if the crown cannot reach the roadside
- **A single tree that looks wrong beside Street View** goes into `knownTrees` in `school.json`: `x` and `z` of the tree on the map, its `species`, and, where the picture shows them, `height`, `crownRadius` and `crownBase` in meters, with the evidence. Without an entry the kind is drawn by lot, so a thin honey locust can come out as a dense oak that hides a door. Sizes for a spot without a tree stop the map build
- Pedestrian streets and brick plazas have trees planted in them anyway, so do not move those; leave parking lots alone for now too
- Look at extreme values in the counts one by one: a tree was 18 m from the roadside, and only on investigating did it turn out the road width was wrong

## Planted islands in parking lots (2026-12-23)

- `pnpm earth <school>` goes along every wall of every building, also those from the template, and reports a wall foot that hangs above the ground, earth piled against a wall, and earth that stands higher under a building than anywhere around it. A true slope seen on a picture goes into `trueSlopes` in `school.json` as `{x, z, evidence}`
- A floor inside a building that stands over the ground outside, seen by the laser through glass or on a terrace, must not heap earth against the wall: `without_wall_spill` lowers only a rise of more than 1.5 m, and only the 4 m by the wall: a rule that reached deeper took 1 m from the floors of thirty houses on real slopes
- The laser also calls rows of seats ground: `without_seat_heaps` keeps the earth under a stand no higher than the ground around it
- Laser points marked as water count as the river only near the level of the river (`river_points`). One pond 21 m above the Iowa River had been dug down to it, fifteen pits beside houses
- The laser calls the top deck of a parking ramp ground. `without_deck_tops` in `factory/grading.py` takes it out and closes the hole from the ground outside; before, a hill stood inside the ramp and came out under its walls
- The ground is drawn in cells of 2 m, while the height grid is finer. Beside a pit the whole cell slumps, up to 2 m past the edge, and a soil slab that ends sooner shows its side. `slumpedCells` in `src/world/drawnGround.ts` lists these cells; test that a slab, wall or stair covers each of them
- `factory/islands.py`: looks for yellowish soil and grass inside parking lots, and removes fragments narrower than 2 m or smaller than 10 square meters; where there is a tree, give at least an island of radius 1.7 m. Kerbs are drawn around islands automatically
- **Looking for grass must not rely on green alone**: aerials are mostly taken in autumn, when grass is yellow. Look at "red plus green minus twice blue": concrete is about 0.06, dry grass 0.12 or more
- For a new school, first view the aerial and the generated ground side by side at three parking lots; Iowa's islands take 3.6% of parking lot area, so if yours differs greatly, suspect the threshold first (this is from one school only; the normal range is not yet known)

## Parking stall lines (2026-12-23)

- Stalls read from a photo go in `paintedStalls` in `school.json`: `start`, `step` along the kerb, `depth` across it, number of `stalls`, and `look`: `accessible` for blue with the wheelchair, `hatched` for the aisle between two of them
- `factory/stalls.py`: places in the aerial whose color differs from the pavement and that have texture count as cars; a strip full of cars (5.2 m deep) must have an empty aisle (5 m) beside it to count as a row of stalls. The direction is taken from the lot's edge lines
- **Using a single direction for the whole lot and laying all rows at once was tried first and did not work**: the ring around the edge and large lots split into blocks were missed. Changing to finding row by row, fixing the longest and clearest first, and barring later rows from occupied space found them all
- Shadows also differ in color from the pavement, but are flat inside, so texture removes them
- Draw only stalls that cars prove, do not guess for empty lots; to check, lay the lines over the aerial and look at six lots of different sizes

## How things on a slope meet the ground (2026-12-23)

- Things with thickness (trunks, signs, lamp posts) must not take the ground height at the center point alone, but the lowest around the base (`lowestAround` in `trees.ts`)
- Count both ends: the highest float and the deepest burial. Something buried very deep sits on a retaining wall or a steep drop, and should be moved rather than sunk

## When the laser scan caught a construction site

Laser data for a new building was often scanned during construction: excavation pits, soil heaps, bare unpaved ground. Fix it in `schools/<school>/school.json`, with `evidence` on every entry:

- `retainingWalls`: retaining walls. The laser ground is a 1 m grid, so a vertical wall gets smeared into a grassy slope. Steps: `pnpm walls <school>` lists sudden drops without a wall near crafted buildings → look at Street View to confirm whether it is a wall or a steep slope; do not register a slope → with the middle height it gives, run `pnpm walls <school> <west,north,east,south> <height>` again, which prints the line of the wall → write into `school.json`: `path`, `look` (`stone` dry-laid stone, `concrete` concrete with vertical joints, `brick` red brick with a pale coping), `evidence`. Heights of the foot and top are derived automatically from the ground on both sides, and the high side is detected automatically; walls block people, and the top can be walked. Optional: `hasRailing` adds a galvanized railing on top of the wall; `spread` meters over which the laser smeared the drop (default 1.6; write 3 to 3.5 under trees or for a freestanding wall, and the grass heap at the foot disappears; leave it out when an upper and a lower wall are close together); `smooth` meters over which the wall top is leveled (default 1.5; write 7 for a long straight concrete wall)
  - `look` may be `stone`, `concrete`, `brick` or `whitewash`; `railing` may be `galvanized` or `black`
  - A wall modelled by hand with ground at two heights needs an entry too, or the ground runs up its foot. Give it one line from end to end, into the buildings at both sides and through below a bridge or gate: every end in the open leaves a hump, a hole or a bare edge in the walk beside it
  - Walls cut the ground in the order they are listed, the later one wins. Where a low wall meets a high one, list the low one first, or a hump of grass stays in the corner
  - Where two walls stand close together or a wall turns twice within a few meters, the smeared laser ground gives a wall that is far too low. Write the flat ground on both sides into `terrainGrades` with the heights read from the laser points, then the wall gets its real height
- `steepBanks`: drops confirmed in Street View to be steep slopes or already made by hand; write the extent and the reason, and `pnpm walls` no longer reports them
- `terrainGrades`: flattens a piece of ground (`height`), or makes it a slope (`from` and `to` are each `[x, z, height]`, level beyond both ends). Applied in order, later entries override earlier ones
- `goneBuildings`: a building that has been torn down but is still on the public map or in the scan. Give its OSM `id` and the evidence; it is left out, the scan does not bring it back, and no tree grows from its points
- `addedBuildings`: a building that stands there and that the public map lacks. Give its `ring` (corners in map meters, read from the scan), its `kind` as OpenStreetMap writes it (`house`, `shed`, `retail`), the evidence, and a `name` only if Google Maps shows one. The scan gives the height and the roof as for any other building, and `looks` can dress it by the number it has in `map.json`, which stays the same while its ring does. The build refuses the entry once the public map has the building: take it out then
- `felledTrees`: a tree the laser scan still shows and a newer photo does not. Give its point and the evidence; every tree within 2.5 m of it is left out of the map
- `addedTrees`: a tree a photo shows and the laser scan does not, because it was planted later or is too low. Give `x`, `z`, `species`, `height`, `crownRadius`, `crownBase` and the evidence; read the place and the sizes from a photo whose camera is solved (`pnpm photo:stand`). `knownTrees` only names the kind and size of a tree that is already on the map, it plants none
- **Grass is judged only where the ground is in sight** (`factory/lawns.py`): colors under tree crowns and in shadow do not count and are decided by the nearest visible ground; strips narrower than 2 m are removed, and edges traced from the aerial are straightened. Wide patches covered by big trees are kept. `pnpm lawns <school>` lists grass that does not match the aerial, runs automatically after every `pnpm school <school> --rebuild`, and fails on any error of 40 square meters or more; adding a folder saves comparison pictures (aerial on the left, ours on the right, red is suspicious grass), and `x,z` can follow to name a position. For what it reports, first look at the satellite picture and the latest Street View: write real grass into `plantedAreas` and paving into `pavedAreas`
- **A shaded lawn cut by a walk can turn to paving, and gets its own `plantedAreas` entry with evidence** (measured 2026-12-29 on `ui`). Grass that the aerial does not confirm is removed only in pieces of up to 400 square meters (`LARGEST_DOUBT`), so a larger lawn stays whole until a walk cuts it into pieces below that size. Do not weigh the pieces on both sides of a walk together: the walks join nearly all lawns into groups above the limit, and the check is switched off. Tried, it changed 322 places of 6 square meters or more, 308 of them to grass, and 37 of the 60 largest showed no green at all in the aerial
- **Pits and humps in paving are faults until seen** (`factory/hollows.py`, `pnpm hollows <school>`): the laser scan leaves holes beside tall glass buildings and under canopies, and they come out as pits in the road. Look at each in Street View: a real sunken drive or dock goes into `knownHollows` with the evidence and needs its walls; anything else is flattened with `terrainGrades`
- **Ground made by hand must hold up from standing height** (`tools/closeUp.mjs`, `pnpm closeup <school>`): a playing field or plaza painted as one picture turns into blur when you stand on it, however sharp it looks from the stands. Keep the picture for the layout only (stripes, lines, letters) and put a tiling grain over it in the shader, for both color and relief; `createTurfMaterial` in `src/assets/grass/turfTexture.ts` does this for artificial turf and frays the painted edges with the same grain. List one spot per such ground in `schools/<school>/closeups.json`
- `plantedAreas`: places the aerial judged as paving that are really grass or flower banks
- `pavedAreas`: the reverse, places the aerial judged as grass that are really paving

The code is in `factory/grading.py`; rebuild the map after changes.

## Shorelines (round 93)

- Sand: the beach areas in the map, plus the narrow gap between them and the water and a dozen or so meters under water. The ring near the water surface automatically turns wet and dark
- Rock: places within 17 m of the water that are mottled light and dark in the aerial and are not grass, road, building or sand; smooth quays are not taken for rock
- Rock positions are scattered when the map is generated and written in `rocks` in `map.json`; shape and color are random by seed in the page
- Beaches must slope gently into the water, without the steep riverbank step; rocks must continue down into the water
- Waterline (round 97): cutting hard by grid cell produces jagged lines and steps. `rounded_banks` first smooths the distance from shore, then lets the height pass continuously through the water surface by distance; ground more than 2.4 m from the water is left alone
- Vertical walls at the water (round 98, `factory/quays.py`): a wall is raised only when all four hold, all measured on the raw, unsmoothed ground. Hard paved ground, full height within one meter of the shore, flat from three to five meters, and more than two meters above the water. A rubble slope is only half height one meter from shore, and this rules it out
- The aerial has different pixels per meter horizontally and vertically; convert them separately when comparing
- Rubble revetments (round 99, `rubble_mask`): large boulders are recognized by light and dark variation in the aerial; rubble is too small for that. Look at four things instead: light colored, no green, sloping ground, paved continuously up from the water's edge; stop at roads, bridges and railways

## Lawns: what the eye sees (2026-12-24)

The aerial is the answer for how ground looks from straight above, for a lawn as for water (see [WATER.md](WATER.md)). `pnpm grass <school>` finds open lawns in the map, looks down on them and compares; the shared part of both checks is `tools/fromAbove.mjs`.

| What you see | The law | How to check |
|---|---|---|
| Color | The season is a decision, not a property of the data: aerials are mostly flown in autumn, when lawns are dull olive with dry patches. The season to draw is written in `SEASON` in `src/assets/materials/season.ts` (spring, set by the user 2026-12-24), and the lawn color of that season is a golden case measured in Street View of that time of year, `schools/<school>/golden/lawns.json`. The aerial then says only where a lawn is lighter or darker, never its hue. Without a golden case the lawn is judged against the aerial | `pnpm grass` |
| Mowing stripes | Stripes are grass leaning two ways. They show when you look flat along the lean and almost vanish from above. Most campus lawns show none in the aerial; a sports field may. Draw them only as strongly as the aerial shows them | `pnpm grass` compares neighboring strips with the aerial's |
| Blades near the viewer | Blades are detail on the same lawn. The ground under your feet, the ring where the blades thin out and the lawn beyond must have one average color, from the ground and from the air | `pnpm grass` looks down from 30 m and compares the three |
| Large patches | Lighter and darker patches come from the aerial, not from noise; in spring they stay green, only lighter or darker | Look at pictures |

- Stripes swap light and dark on the two sides of the viewer, so they cancel in an average over the whole picture; measure each half of the picture on its own
- One season for everything: lawns, leaves and leaves on the ground all follow `SEASON`. `pnpm trees` judges the crowns against the hues measured in Street View, saved in `schools/<school>/golden/leaves.json`
- `pnpm grass` judges the realistic look by day, on lawns at least 72 m across that are clear of trees and buildings

## Streets: what the aerial shows (2026-12-24)

Pointed out by the user on South Clinton Street beside the mall: the public map called it asphalt with three lanes, and that is what was drawn. The aerial and Street View show pale concrete, angled parking on both sides, a painted median, zebra crossings and planted kerb bulges. The public map is a starting point; what is seen from above and from the street overrules it.

| What you see | The law | How to check |
|---|---|---|
| Surface | A street from above is as light as the same street in the aerial. Concrete is pale, asphalt dark; old asphalt bleaches but stays darker than concrete | `pnpm streets <school>` looks down on every named street and compares with the aerial |
| Width | The paved width runs from kerb to kerb, and includes parking. `lanes` counts moving lanes only | Aerial, then `streetFixes` |
| Markings | The double yellow line lies between the two directions. The public map often says where: `lanes:forward` and `lanes:backward`. Only without them does an odd number of lanes mean a middle turning lane with yellow on both sides. `cycleway=lane` is a painted bike lane with a white line beside it; a shared lane has none | `factory/road_lanes.py`, `src/world/streets/planMarkings.ts`; look at Street View, correct with `streetFixes` |
| Crossings | Bars (zebra) or two lines, as seen. Where the public map says only that there is paint (`crossing:markings=yes`), the crossing gets the style most crossings of this school with a known style have | Street View |
| Parking | Angled or parallel stalls along the kerb are part of the street, with white lines | Aerial |

- With `roadsFromAerial` in `school.json` (`concreteFrom`: how light sunlit concrete is in this aerial, with the evidence) the map build turns a street that the aerial shows pale into concrete, whatever the public map says (`factory/road_surfaces.py`). Surfaces written in `streetFixes` and all brick surfaces stay
- Pale proves concrete, dark proves nothing: concrete under trees is as dark in the aerial as asphalt. Never turn a street into asphalt from the aerial alone; look at Street View
- Brick streets (`bricks`, `brick`, `paving_stones`, `sett`) are drawn as bricks laid across the street in broken courses, `src/world/brickRoads.ts`
- Bricks laid in a pattern go in `brickPatterns` in `school.json`: `colors` by name, and `areas`, each a list of `layers` painted one over the other (`ring` with a `color`, or with a `weave`: strips of squares at an angle, `rows` of color names that repeat, `seam` for a line between strips). `copies` lays the same drawing in several places. `"finish": "slabs"` makes a layer colored concrete slabs instead of bricks: from above a gray band looks the same in both, so look at it from the street; on Iowa Avenue the borders of the crosswalks and the bands of the sidewalks are slabs. Measure on the satellite picture at 30 m, where a pixel is about 5 cm, but find its shift first: at Clinton St it lay 1.7 m west of our aerial and the laser scan, elsewhere less than half a meter. Read one post, kerb or wall corner nearby in both, and correct by the difference; take the colors from Street View: from above the bricks look redder than from the street
- Before writing a pattern down, read ten or more spots with their color into `golden/paving.json`; the test in `schools/<school>/tests/` compares the pattern with them. A weave is found by numbering the squares of the odd color along and across the strips: the same step every time is the pattern
- Painted lines and concrete joints stop at a pattern by themselves; stalls painted on bricks (`paintedStalls`) stay
- A street whose parking lies between the kerbs gets its whole width as a `pavedAreas` ring with `"surface": "asphalt"`, with the kerb bulges in it; the public map gives only the driven width
- A fault found by `pnpm streets` is corrected in `streetFixes` in `school.json`, with the way number, the tags and the evidence (place and month of the Street View picture), then the map is rebuilt
- A parking lot is asphalt until its `surface` tag says concrete. When Street View shows concrete, add the lot to `streetFixes` with its way number, the same as a street; a driveway through a lot takes the look of the lot, so the lot must be right first
- Shadow is not asphalt: in the aerial the shade of buildings and trees is dark and bluish, sunlit paving always has more red than blue. The check judges only sunlit spots, takes their middle and needs at least three; a street wholly in shade is not judged. A street drawn lighter than the aerial is a fault only if the aerial is nowhere as light: under trees one sunlit spot shows the true surface
- Cars in the aerial are left out by taking the middle color of the patch, not the average

## Street lamps

- Lamps are drawn only where they were seen. There is no rule that spreads them along walks: such a rule once put a lamp in front of the steps of the Old Capitol
- List them as `lamps` (`x`, `z`) in a file of `schools/<school>/landmarks/crafted/`, save the same places with their evidence in `golden/lamps.json`, then run `pnpm lamps <school>`
- The laser scan hits a post too rarely to find lamps by it. Measure them from Street View, see "Finding posts from many views" in [DETAIL_PLAYBOOK.md](DETAIL_PLAYBOOK.md)

## Grass blades and where they end

- Blades stand only around the viewer. From the air their edge was a circle that travelled along, and looked like a huge body of one's own. They now thin out with height too, from about 5 m up, and are gone at 10 m, where a blade is thinner than a pixel
- No blades grow inside a building (`indoorCells` in `src/world/buildings/volumes.ts`), while what one can walk under keeps its ground

## Light through the blades (2026-12-29)

- A blade is thin and the sky lights it from both sides. Counting one side only hardly shows by day, but without direct sun the realistic lawn went nearly black
- `src/world/thinBlades.ts` adds the light of the sky from the other side, for the blades and for the lawn under and beyond them, so that no ring shows around the viewer. Paving, walls and sky keep their light; the drawn look is left alone
- The amount, as much again as from the first side, is `guessed`: chosen by eye and by `pnpm visibility`, not measured in a photo of a lawn at sunset
