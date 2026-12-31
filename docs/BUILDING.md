# Making a building: the workflow

It comes from `Old Capitol` (the gold dome) and the `Jessup Hall` corner. Every crafted building starts at step 1, and no step may be skipped. Techniques and lessons are in [lessons/buildings.md](lessons/buildings.md) and, up to 2026-12-31, in [DETAIL_PLAYBOOK.md](DETAIL_PLAYBOOK.md), and the measuring commands are in section 4.4 of [DESIGN.md](DESIGN.md).

## Start command

```
pnpm building ui stanley
```

If you have a photo that shows two walls, measure before writing and do not judge by eye: in `schools/<school>/references/<id>_photo.json`, write 5 or more points with known positions (tower corners, eave corners) and their pixels in the photo, then the plane each point to be measured lies on, then run

```
pnpm photo:measure schools/<school>/references/pappajohn_photo.json
```

It solves for the camera position and lists how many pixels each point is off; a point that is off by a lot was marked wrong. First check that the camera is at the height of a person above the ground, and only then trust the measured sizes. The photo itself is not committed.

When there is only one wall and the photo comes from Street View, use `pnpm photo:wall`: give it the coordinates of both ends of the wall and one or two known heights, and it turns every pixel into "meters from the left end of the wall, and how high". Run it with no arguments to list the two ways of writing this. With `road=<road height at the camera>` added (read it with `pnpm scan:slice`), it checks that the solved camera is 1.9 to 3.2 meters above the road; if it is not, all sizes are off by a few percent, so fix the end coordinates or the known heights first. When measuring a long wall:

- Check both ends of the wall first. Read the edge of the wall top from the laser scan, not the corners in our model; with a corner wrong by 4 meters, the whole row of windows is wrong with it
- Measure once from each end and meet in the middle. If they do not meet, the wall length is wrong; do not split the difference between the two sides
- Evenly spaced things such as brick joints and columns are the best ruler: if the measured spacing is inconsistent, suspect the wall length first

### Default way to measure sizes from Street View

Measure every Street View picture with `pnpm photo:camera <json>`, even for a single wall: first use three or more wall corners measured by the laser scan to solve where the Street View car really stood, then turn the pixels on every wall into "meters from the left end of the wall, and how high". Put the file outside the project. It is written like this:

```json
{
  "pin": [-196.1, -269.2],
  "views": { "south court": [332, 6, 45], "mirrored": [45, 12, 80] },
  "known": [{ "view": "south court", "pixel": [328, 376], "at": [-223.7, -9.4, -284.9] }],
  "walls": [{ "name": "south wall", "view": "south court", "left": [-212.6, -289], "right": [-195, -299.2], "pixels": [[756, 430], [838, 500]] }]
}
```

- For the corners of benches, planters and paving use `"ground": [{ "name": "bench", "view": "south court", "level": -9.4, "pixels": [[690, 432]] }]`: `level` is the ground height there, and what comes out is directly in map coordinates. The camera position must be solved accurately first; a ground height wrong by 0.5 meters can put the position off by several meters
- `pin` is the camera position in the Google URL converted to map coordinates; `views` is heading, pitch and field of view; `screen` is the width and height of the screenshots, for example `"screen": [1310, 772]`, and without it they are taken as 1512×781. A wrong size moves the camera by meters without a warning, so read it off the screenshot
- Spread the known points out: they must cover both the left and the right end of the wall, and both the wall top and the wall foot (ground read from the laser scan). With only one wall corner the window spacing is off by 8–20%, and two rounds in a row failed here; if the tool reports "SCALE NOT FIXED", one end is missing
- If only one wall corner really can be seen: count the windows first, then correct by left-right symmetry and floor height; see "Correcting Street View with symmetry and floor height" in DETAIL_PLAYBOOK
- Take several headings from the same camera position; the corner points may be spread over the pictures, and solving them together is more stable
- It lists how many pixels each corner is off, and one that is off by a lot was marked wrong; also check the corner points first when the camera position is more than 4 meters from `pin`
- If a number read out makes no sense (tens of meters high, a negative length), the wall is not the one you thought: switch to the wall perpendicular to it and read again

### Any photo can be measured

For a photo from a directory, an architect's page or a drone use `pnpm photo:stand <json>`. Nothing has to be known about the camera:

```json
{
  "picture": "data/raw/references/<school>/<place>/east.jpg",
  "pin": [-160, -6, -1095],
  "standsOn": -7.3,
  "marks": [
    { "name": "wing top", "pixel": [3263, 254], "at": [-205.5, 17.4, -1099.5] },
    { "name": "wing foot", "pixel": [3280, null], "at": [-205.5, 3, -1099.5] },
    { "name": "tower, left edge", "across": 1028, "side": "left", "center": [-201, -1068.6], "radius": 7.7, "height": 16.5 }
  ],
  "ground": [{ "name": "name wall", "level": -8.1, "pixels": [[1840, 2120]] }],
  "walls": [{ "name": "east wall", "left": [-212, -289], "right": [-195, -299], "pixels": [[756, 430]] }],
  "rounds": [{ "name": "drum", "center": [-201, -1068.6], "radius": 11.3, "pixels": [[1052, 679]] }],
  "flat": { "box": [-206, -1096, -172, -1066], "level": -8.1, "to": "<folder outside the project>/plan.png" }
}
```

- `pin` is a rough guess of where the camera stood, 20 m off is fine. Marks are places from the laser scan: at least four points, or seven numbers in all (a point gives two, `null` leaves one out, the edge of a round tower gives one). Take them high and low, left and right
- **Do not trust the lens in the photo's own data.** At `Levitt Center` it was a third too short, and still every mark missed by less than 30 pixels. The tool solves the lens and says when the data disagree; then check with a corner that is not among the marks. With only three points give `"focal35"` by hand
- **Read roof edges at 0.25 m before marking a photo.** At `Dey House` the corners came from a scan slice with 1 m cells and were wrong by 0.5 to 1 m; the camera missed by 92 pixels. With `pnpm scan:slice … 0.25` the same marks missed by 16. An outline drawn after the eaves is too large by the overhang: take the walls from the slice below them.
- **Mark both edges of a garden wall.** The scan of the bare ground has no thin walls in it. At `North Hall` a curved wall placed by the outer edge of its top alone stood half a meter off. In the solved photo mark the outer edge at the height of the coping and the foot at the height of the paving; the wall runs between the two lines. A bed or wall on a slope goes down to the lowest ground around it, so look at it once from the low side.
- **A photo in which every upright line is upright was straightened**, in the camera or afterwards, as architects do. Its middle is not where the lens looked. Say `"straightened": true` and the tool also solves how far the picture was shifted; that takes nine numbers instead of seven, so mark ridge, dormers, window sills and heads on both ends
- **To read the ground, mark the ground.** With marks on the building only, the same camera floated 1.9 m too high and a wall in front of the door came out 5 m from its place, again with small misses. Give `standsOn`, the ground height at the pin, and the tool doubts an eye that is not a person's; take two or three marks from low walls and curbs near the camera. The laser scan shows them: `pnpm scan:slice` with 0.5 m cells prints a low wall as a column of equal heights, and a curb as a step of 0.1 to 0.2 m
- `flat` lays the picture on the ground as a plan: read steps, curbs, beds and painted lines from it. Things that stand up are smeared away from the camera, only their feet are true. When it is off by a meter or two add `"anchors": [{ "pixel": [..], "at": [x, z] }]`, ground points that the aerial shows too

### When the camera cannot be solved

A phone picture with a very wide lens bends the lines at its edges, and `pnpm photo:stand` then misses by 30 pixels and more. Leave the camera alone and take the walls one by one with `pnpm photo:plane <json>`:

```json
{
  "walls": [{
    "name": "west wall",
    "marks": [
      { "pixel": [1152, 178], "at": [465.6, 14.85] },
      { "pixel": [1172, 650], "at": [465.6, 4.2] },
      { "pixel": [562, 253], "at": [451.5, 14.85] },
      { "pixel": [556, 628], "at": [451.5, 4.4] },
      { "pixel": [72, 322], "at": [432, 14.85] }
    ],
    "read": { "window": [[595, 344], [677, 339], [677, 420]] }
  }]
}
```

- `at` is the place along the wall and the height; use x or z when the wall runs along the grid, and the answers come in the same numbers. Corners and the wall top come from `pnpm scan:slice`
- Give at least five marks: four always fit, only the fifth shows a mistake. The tool prints how far the marks disagree; a mark that is 1 m wrong shows as about 0.35 m, good ones as 0.1 m. Keep the wall foot apart from the wall top, both at the left and at the right
- It is true for one plane only. A dormer or a tower in front of the wall or behind it comes out shifted; take those from the scan
- At `Gerdin Athletic Learning Center` sixteen windows read this way came out equally wide and equally spaced within 5 cm

### Is the building still there?

Before choosing a building look it up in the school's list of building projects and in the news: a razing project that is approved or under way is a question for the user, not a reason to model it or to remove it. In round 98 five buildings of one campus turned out to be on such a list.

### A front seen squarely needs no solved camera

When the photo looks straight at a wall whose length the laser scan gives, pixels divided by meters is the same scale across and up. Check it with two heights the scan knows (ground and parapet); if both agree within 0.2 m, read every window, band and floor from it.

The same scale places what stands before the wall. The lens in pixels divided by the pixels to the meter is the distance of the camera; a foot on level ground, so many pixels under the horizon, is `lens * eye height / pixels` away. Do this for tree trunks: the laser scan sees crowns, and one wide crown becomes three or four trees that hide the front. A tree of ours with no trunk in the photo goes into `felledTrees` with the photo as evidence.

### Street View can also be measured: edge comparison

For places that show clearly head-on in Street View but where the model is always "slightly off" (entrances, porticos, columns, lamps), use `pnpm sightlines` and do not compare by eye:

1. Open Street View, `pitch=0`, `fov=30`, facing that wall squarely, and take a screenshot. Note the real camera position, angle and capture month from the URL
2. **Solve for the camera position**. The position Google gives can be off by 2 meters, and using it directly scales all sizes. Compute it from two things measured by the laser scan (tower center, wall corner) and one laser height; then check it by working back to a size you did not use (road height, another window)
3. Pick a few lines each way, horizontal and vertical, and write the pixel of each edge in the photo into `schools/<school>/golden/sightlines.json`: `row` is a horizontal line, `column` a vertical one
4. Before changing the model, run `pnpm sightlines <school> <place>`. It draws our model from the same camera position and reports each line's error in meters; more than 0.35 meters fails
5. For things standing in front of a wall (lamp piers, columns, signs), one photo cannot give the distance: find a second camera position to the side and intersect the two lines of sight
6. `pnpm beside <school> <place> <folder>` puts our model next to the photo, from the same camera. `sightlines` only knows the edges you measured; the pair shows what nobody listed: at `Chemistry Building` it showed at once that the grass verges along two streets were missing. Look at the ground in the pair as long as at the walls. Solve one camera for every side, also when there is nothing to measure straight on

Checks after finishing:

```
pnpm building:check ui                                  # all crafted buildings, about 3 seconds
pnpm building:check ui pappajohn                        # one building, with the unfinished parts in its checklist
pnpm building:check ui pappajohn --shots <folder outside the project>   # also shoot all four sides and every entrance
```

It casts rays into the walls from outside the model, regardless of what the checklist says:

| What it checks | What it reports |
|---|---|
| Driveways on public maps that reach a wall | `flat`: only a panel was stuck on; `too narrow`, `too low`: a car cannot get in; `nothing built`: there is no wall there |
| Doors marked on public maps, footpaths that reach a wall | `no door`, with the material that was hit |
| Signs | `SIGN INSIDE A WALL`: the sign is inside a wall of the model. Whether there is a sign at all, and whether there is evidence for it, is checked by `pnpm signs <school>` |
| Proportions | `pnpm proportions <school> <place>`: field size and the gaps on both sides, light masts and grandstand entrances missing where there is a field, narrow slots that are not in the laser scan, whole chunks missing or extra, sides that are still guesswork |
| Checklist | how many items are `simplified`, `guessed` and `missing`; when a building is named, it fails if unfinished |

`NOT CHECKED` means the model has no `build…` function, or the part is not near this building, and a person has to look. If a new building has a driveway reaching its wall, add it to `schools/<school>/landmarks/driveways.test.ts`.

### Required check after finishing: `pnpm inspect`

When the map marks an entrance but no door can be seen from any angle in Street View: do not draw it; write the position and a `reason` (which year's Street View, what blocks it) in `unseenDoors` in `school.json`. The check lists it separately as not seen, which does not count as done. If even one photo shows it, you may not write this.

`building:check` only checks doors marked on the map. A floor that ends at a drop is reported as `ends in the air`. When it is a loading dock, where a truck backs in, write the middle of its edge with the `evidence` into `loadingDocks` in `school.json`; for anything else close the edge. The same entry serves a porch or terrace that really ends open, and `pnpm walkways` accepts it too, within 1.5 m of the entry.

For missed platforms, floating ramps and places that do not match the photos, use this one:

```
pnpm inspect ui stanley <folder outside the project>          # one landmark
pnpm inspect ui -220,-262,45 <folder outside the project>    # any spot: x,z,radius
```

Have `pnpm dev --port 5199` running first. It takes about 20 seconds, and returns failure if any item fails:

| What it checks | How it checks | What to do if it fails |
|---|---|---|
| Things missed, extra, or shifted as a whole | Measures the scene actually drawn in the web page from straight above into a height map, compares it cell by cell with the laser scan, and marks the result on `scan.jpg` | Change the model. If the laser scan really is out of date (a newly built building, scaffolding), write the area and a `reason` in `scanExceptions` in `school.json` |
| Floating, ground poking through, trees and lamps growing inside walls | Steps one pace outward from both ends of ramps and bridges to see whether something meets them | Change the model |
| Missing doors, proportions, clipping, materials | Puts each photo side by side with the view from the same camera position into `pairs.jpg`, with every measured color box (`surfaces`) drawn on both pictures: check that a box lies on the same material in both before believing its numbers. Eight fixed questions are answered one by one | Write the answers in `answers` in `references/<id>_views.json`, starting with `ok`, `guess` or `fault`; writing `fault` counts as a fail |
| Colors of walls, glass, roofs and ground | Takes the average color inside a box in the photo and inside a box in our picture and compares hue, saturation and lightness. The boxes are in `surfaces` of each view in `references/<id>_views.json`: `{ "name", "photo": [left, top, right, bottom], "ours": [...] }`, each number a share of the width or height. A view with a photo and no `surfaces` fails | Change the material or the color. When the photo shows the surface in shade and ours is in the sun, or the other way, add `"isOtherLight": true`: lightness is then not compared, and the hue may differ more |
| Sides with no photo | Lists Google Street View links already aimed at that side | Find public photos first, then open the links yourself with the Chrome extension; only if you cannot see it, ask the user for screenshots, save them where it says and run again |
| The inside of a stadium | When a wide low floor has stands on all four sides, asks for a photo of each inside corner as well (`tools/insideViews.mjs`) | Street View has panoramas on the turf. Open the link, move the point 20 to 50 m if it lands indoors, and check the capture date against rebuilds |

- The first run writes four camera positions, east, south, west and north, automatically; change them to where the photos were actually taken; for public photos write the URL in `photo`
- Several deviations in the same direction appearing together mostly mean the coordinates are shifted as a whole, not that each place is wrong
- After changing the model, look again at the answered questions against the new pictures; do not keep the old answers

It automatically measures the length of the four sides, the ground height difference between the ends, how many storeys show and the roof sections, and generates `schools/<school>/references/stanley.md`; fill it in. For another school, change only the first word. An existing checklist is not overwritten.

## Ready-made parts (`src/architecture/facade.ts`, shared by all schools)

| What to make | Use |
|---|---|
| The four walls of one section of a building | `frameOf`, `addBox`; where one can walk through, report the collision area separately with `ringOf` |
| Garage entrance: a real opening, depth, low beam, height limit sign; leave the hole in the wall with `gateways` of `addBayWall` | `src/architecture/garageEntrance.ts` `addGarageEntrance` |
| Rows of paned windows | `centersOf`, `addPanedWindow` |
| Windows with vertical louvers, fluted panels | `addLouveredWindow`, `addFluting` |
| Glass curtain walls, glass doors | `addCurtain`, `addGlassDoors` |
| A wall that leans inward under a sloping or sagging roof, with boards in triangles; fins, glass and trim lying on it | `addPlankedWall`, `addLeaningSlab` |
| A large recessed entrance: slanted walls, overhanging second-floor glass, glass doors | `addRecessedEntrance`, `recessOutline` |
| Oval tower: crown ring, floors of windows between piers, full-height glass strips, canopy ring, all following one smoothed outline | example `schools/<school>/landmarks/childrensHospital.ts` (`spotsAt` places things by distance along the outline) |
| Dormitory wall in bands of different brick, with tall windows that cross the bands, windows that wrap a corner, fine shadow lines between courses | `bandedWall.ts`: `addBandedWall`, `addGridWindow`, `addCornerPost`, `courseSpans` |
| Terrace railing with panels of clear glass (or another material) between posts | `panelGuardrail.ts`: `addPanelGuardrail` |
| Things in the yard: benches, litter bins, raised beds, picnic tables, bicycle hoops, wave racks, street lamp with one or two heads (`isDouble`); a bench can have wooden slats (`slats`), a bin can be square or round | `yardFurniture.ts`: `addBench`, `addLitterBin`, `addRoundBin`, `addRaisedBed`, `addPicnicTable`, `addBikeHoop`, `addWaveRack`, `addPoleLamp` |
| A parked bicycle | `bicycle.ts` `addBicycle`: spot, turn and the material of its frame; leave the rack out when no picture shows its kind |
| Bed with a kerb that follows sloping ground: hedge beds, round tree wells, mulch along a wall | `kerbedBed.ts` `addKerbedBed`, with the ground height as a function of the spot; example `phillipsYard.ts` |
| Walls written in plan coordinates: which side a wall faces and where it stands, then from and to along the plan axis, so window edges measured in plan meters go in as they are; boxes, walls with openings and glass grids | `planFace.ts`: `PlanFace`, `addFaceBox`, `addFaceWall`, `addFaceGrid`; example `campusRecreationHall.ts` |
| Pipe railing along a ramp, up and round its corners | `pipeRail.ts` `addPipeRail`, given the path at foot height; the ramp itself is `addWedge` in `slopingPlanter.ts`; example `phillipsSteps.ts` |
| Stacked curved cantilevered slabs, downlights under the eaves, curved glass ribbons, round columns | `curvedBands.ts`: `smoothOutline`, `addBand`, `addDownlights`, `addGlassRibbon`, `addRoundColumns` |
| A hall with crossing gables: roof, sloped-top glass walls, brick piers, diamond lattice panels | `crossGableHall.ts`: `addCrossGableRoof`, `addGableWall`, `addPier`, `addDiamondScreen` |
| Large gabled shed (practice hall, warehouse) with a ridge skylight | `gabledShed.ts`: `addGabledShed`, `shedCorners` |
| Grouped windows wrapped in a stone frame | `framedWindow.ts`: `addFramedWindow` |
| Exposed space frame (square-grid top chords with slanted legs) | `spaceFrame.ts`: `addSpaceFrame`, `turnedGrid`; material `rustSteel` |
| Glass block, channel glass | materials `glassBlock`, `channelGlass`; `createGlassBlockTextures` takes a color of its own |
| Metal or stone panels whose joints run through in both directions | `isStacked: true` in `createMetalPanelTextures` |
| Slate-blue, smoke-gray and silver glass | materials `blueGlass`, `smokeGlass`, `silverGlass` |
| Measure a building: laser shadow map, height map and aerial, same scale with coordinates | `pnpm building:scan <school> <place> <folder>`, about 2 seconds |
| Any box of the campus: aerial beside the heights in numbers, a line every 10 m | `pnpm scan:map <school> <west,north,east,south> <picture>`, about 2 seconds |
| Read the numbers of a piece of the laser scan: height per cell, where the roof edge is | `pnpm scan:slice <school> <west,north,east,south> <low,high> [cell size in meters]`, about 1 second; only looks at points between the two heights. For a building that stands at an angle add `--wall x1,z1,x2,z2`: the four corners then count from the first point, along the wall and to the right of it, and every edge falls on a straight row or column |
| Braces on a wall, truss web members | `strut.ts`: `addStrut`, given two end points |
| Wall, plate or beam whose top and bottom slope on their own, and its ring for walking | `addSlantPanel`, `slantPanelRing`, `addSlantWall` in `src/architecture/slantPanel.ts`; example `artBuildingWestWing.ts` |
| Bare rock on a steep bank, laid over the scanned ground with its rim sunk in | `addRockFace` in `src/architecture/rockFace.ts`; example `artBuildingWestBluff.ts` |
| Pipe rail with two or three bars along any path, level or on a slope; `postsApart` for pickets | `addPipeRail` in `src/architecture/pipeRail.ts` |
| What a walker bumps into at a raised bed with plants in it | `bedRims` in `src/architecture/yardFurniture.ts` |
| Round tower or any curved wall: slabs, piers, rings and slits on one arc, flat frames along its chords for glass, sunshades and braces | `arcWall.ts`: `addArcSlab`, `chordFrames`, `onArc`, `arcPath`; angles in degrees, 90 is south; example `schools/<school>/landmarks/adlerTower.ts` |
| Curved stair round a tower with its sloping wall | `arcWall.ts`: `arcStairs` counts steps and landings, `addArcSlab` draws them, `addRakedArcWall` is the wall; example `schools/<school>/landmarks/levittRotunda.ts` |
| Walk lamp that is one upright tube, dark metal below and glowing above | `tubeLamp.ts` `addTubeLamp` |
| Handrail going down along steps | `addStepRail` in `src/architecture/stepRail.ts` |
| Brick wall framed by concrete columns and beams, one window band per bay | `addFramedWall` in `src/architecture/framedWall.ts`; `isBlank` is an end wall without windows |
| Grandstand: steps, aisles, entrance gaps, padding at the field edge | `grandstand.ts`: `openings`, `aisles`, `face` of `addSeating` |
| Black run marks under sills and mouldings | `sillStain.ts` `addSillStain`, used only on stone wall materials |
| Check wall color and patches | `pnpm photo:surface <photo> <box> <our picture> <box>` |
| High-mast lights, iron fences, disc lamp posts | `lightMast.ts`, `ironFence.ts`, `discLamp.ts` |
| Old stone buildings: stone walls with windows, dentil cornices, hipped and gable roofs, gables, half-round windows, large arches, round towers, cone caps | `romanesque.ts`: `addStoneWall`, `addDentilCornice`, `addRidgeRoof`, `addGablePeak`, `addHalfRoundWindow`, `addArchedPortal`, `addRoundTower`, `addCone`; materials `buffStone`, `buffTrim`, `copper` |
| Glass that lights up in the evening | set the material's `name` to `WINDOW_GLASS` (curtains: `WINDOW_BLIND`); `windowLights.ts` hooks them up automatically, nothing else to write |
| Grandstand: tiers of seats, benches, aisles, end walls | `addSeating`; split a grandstand that follows a polyline with `decksAlong` first (`grandstand.ts`) |
| Several arches in one wall | `archedWall` (`romanesque.ts`) |
| Lettering on plaques and banners | `createSign` (`lettering.ts`) |
| Skywalk over a street | type `skywalk`: `factory/skywalks.py` recognizes it and places the columns, `src/world/buildings/raised.ts` draws it |
| Flat-roofed canopy (drop-off area, gas station) | type `canopy`, also drawn by `raised.ts`; lamps under it use `LAMP_UV` |
| Concrete building whose wall tops fold into V shapes: raked-top walls, V walls, V walls with glass, white folded-plate roof | `foldedWall.ts`: `addRakedWall`, `addFold`, `addGlazedRake`, `addFoldCover`; material `boardConcrete` |
| Doors of ordinary school buildings: one main door, a few side doors | automatic: `factory/doors.py` finds the positions, `src/world/buildings/sideDoors.ts` opens the doors; doors confirmed by photos or text go in `knownDoors` in the school config |
| Vehicle entrances of garages and docks | automatic where a mapped driveway reaches the wall (`factory/gates.py`); an entrance seen in Street View where the map has no driveway goes in `knownGates` in the school config |
| Walls patched from several bricks and stones with many openings; openings that touch become one | `src/architecture/patchworkWall.ts` `addPatchworkWall` |
| Glass divided by bars at measured places, not evenly | `src/architecture/glassGrid.ts` `addGlassGrid` |
| Ramps, stair cheeks, walls with a sloping top | `src/architecture/profileSolid.ts` `addProfileSolid` |
| Slim railing along any path, level or sloping | `src/architecture/pathRail.ts` `addPathRail` |
| Clumps of tall ornamental grass | `src/architecture/tallGrass.ts` `addTallGrass` |
| Bark or gravel bed lying on uneven ground, and places for its plants | `src/architecture/drapedBed.ts` `addDrapedBed`, `spotsInBed` |
| Low garden wall with a rising and falling top, curved stone seat | `src/architecture/waveWall.ts` `addWaveWall` |
| Steps along a curve with their landing | `src/architecture/curvedSteps.ts` `addCurvedSteps`, `stepLines` |
| Shrubs and bedding plants in a raised bed, standing on the soil height you give (planted shrubs stand on the ground of the map and sink below the wall of the bed) | `src/architecture/bedShrub.ts` `addBedShrubs` |
| A row of arches: open, sealed or glazed | `src/architecture/arcade.ts` `addArcade` |
| Terracotta or metal screen | `src/architecture/piercedScreen.ts` `addPiercedScreen` |
| Flat-roofed block with parapet and coping stones | `src/architecture/parapetBlock.ts` `addParapetBlock` |
| Wall with bays that fold out at 45 degrees, pointed or flat in front, from the ground, hanging, or below the roof; windows that fill the slanting sides | `foldedBays.ts` `addBayFace`; `topEdge` and `roofOutline` give the outline for `addFlatTop` and for the collision walls; example `lindquistPlan.ts` |
| Wall of alternating wide and narrow bays: windows, pilasters, string courses | `src/architecture/bayWall.ts` `baysAlong`, `addBayWall` |
| Tower top of two stacked stone slabs | `src/architecture/slabCrown.ts` `addSlabCrown` |
| Portico with a pediment, column positions configurable | `src/architecture/templeFront.ts` `addTempleFront` |
| Window glass: reflects the sky, lights up at sunset | `src/architecture/windowGlass.ts` `createWindowGlass` |
| Flat-roofed brick building of any outline: windows laid out on every side, stone window frames, parapet; can also draw just one wall with windows | `src/architecture/windowedBlock.ts` `addWindowedBlock`, `addWindowedWall`, `gridOf` |
| Thick cantilevered concrete roof with a band of slit windows below, any outline | `src/architecture/slabRoof.ts` `addSlabRoof`, `slitsAlong`, `edgesOf` |
| Dark ironspot brick, flat and studded (Flemish bond); frosted glass that glows warm in the evening | material names `ironspotBrick`, `studdedBrick`, `frostedGlass`; `stoneTextures.ts` `createIronspotTextures` |
| Classical stonework: quoins, round windows, triangular or curved pediments, round columns with leaf capitals | `src/architecture/classicalParts.ts` `addQuoins`, `addRoundWindow`, `addPediment`, `addLeafColumn` |
| Stone cornice with a row of modillions | `src/architecture/classicalParts.ts` `addModillionCornice` |
| Wall with vertical fins beside, above and below the windows | `src/architecture/finWindow.ts` `addFinWall` |
| Slanted glass lapped like scales, top edge may slope | `src/architecture/shingledGlass.ts` `addShingledGlass` |
| White ribbed terracotta panels; lit interiors behind clear glass in the evening | material name `terracottaPanel`; `interior`, `litInterior`, `crimsonGlow` (hooked up automatically when the material name is `ROOM_SURFACE`) |
| Building whose floors each have a different outline and are offset: cantilevered soffits, terraces, glass guards and curved light wells are all computed | `src/architecture/shiftedLevels.ts` `addShiftedLevels`; per floor, fill in only the wall ring's corners and materials |
| Perforated stainless steel, zinc panels, pale channel glass; windows behind perforated panels that light only in the evening | material names `perforatedSteel`, `zincPanel`, `paleChannelGlass`, `veiledWindow` |
| Full-height narrow windows, sheets of glass recessed in the opening; evenly spaced | `src/architecture/glazedWall.ts` `addGlazedWall`, `evenly`, `setBack` |
| Long beige panels, long dark gray panels (both with shade variation and relief) | material names `sandPanel`, `slatePanel`; for another color or course height, add a `MetalPanel` in `stoneTextures.ts` |
| Horizontal sunshade louvers over windows, flat or flared out at the bottom | `src/architecture/sunScreens.ts` `addSunScreen` (`flare` is how many meters it flares), `mirrored` (converts windows measured from the other end) |
| Dark gray terracotta tile, light gray fair-faced concrete, light brown brick | material names `charcoalTile`, `formedConcrete`, `buffBrick` |
| Square wall tiles laid in straight columns, any color and size | `src/architecture/stackedTile.ts` `createStackedTileTextures`, `stackedTileMeters`: give hue, lightness, joint color and tile size, and use it in place of a material of the building; example `schools/<school>/landmarks/ecksteinMaterials.ts` |
| Two buildings inside one outline, and the sign must show the other name | add `title` and `address` in `signs` in `school.json` |
| Building at an angle to north-south | `src/architecture/turnedSite.ts` `createTurnedSite`: build it square to the axes, then `place` turns the whole building; use `ringAt` for collision, `matrix` for lettering |
| Tower of alternating solid-wall and glass bands, with sunshades | `src/architecture/ribbonTower.ts` `addRibbonTower` |
| Wall panels in a mix of several colors | add `palette` to a `MetalPanel` in `stoneTextures.ts`, example `TEAL_PANEL` |
| Beige stone panels, granite slabs, mixed blue-green panels, taupe panels | material names `limestonePanel`, `graniteSlab`, `tealPanel`, `taupePanel` |
| Walls and glass leaning out (or in), with windows and lettering on them | `src/architecture/leaningWall.ts`: `addLeaningBand`, `addLeaningGlass`; `leaningFrame` gives coordinates on the slanted face, and windows and letters are placed as usual |
| Glass-band tower whose outline is not a rectangle | `addRibbonWalls` in `ribbonTower.ts`, given the outline and the edges to make |
| Rows of square windows in a stone wall, each with a sunshade | `src/architecture/shadedWindows.ts` `addShadedWindows` |
| Patinated copper panels, slanted glass facing the ground | material names `patinaPanel`, `groundFacingGlass` |
| A whole tilted roof, with glass reaching right up under it | `src/architecture/tiltedRoof.ts`: `planeThrough` fixes the slope from three laser points, `addTiltedSlab` makes the roof slab, `addGlassUnderRoof` the glass |
| Scoop windows and boxes projecting from a wall, any side profile | `src/architecture/projectingBox.ts` `addProjectingBox`, just give the side profile |
| Brick walls between concrete beams, with points that stand out at 45 degrees, round columns and deep windows beside them | `src/architecture/diagonalBays.ts` `addDiagonalBays`; example `schools/<school>/landmarks/bowenPlan.ts` |
| Enclosed bridge: solid panels top and bottom, glass in the middle, mullions may slant | `src/architecture/enclosedBridge.ts` `addEnclosedBridge` |
| Dormitory wing of brick piers and metal panels: ribbed bands, sliding windows, window coolers, brick foot, glazed ends | `src/architecture/panelWing.ts` `addPanelWing`; just the band is `addRibbedBand`; material `greyMetal` |
| Door porch of a tall stone slab with a curved metal vault leaning on it | `src/architecture/vaultedPorch.ts` `addVaultedPorch` |
| Canopy with a zigzag edge on square columns, open to walk through | `src/architecture/zigzagCanopy.ts` `addZigzagCanopy` |
| Glass wall along any bent or curved line, with doors in it; a single glass door | `src/architecture/glazedPath.ts` `addGlazedPath`, `addSingleGlassDoor` |
| One building with connecting corridors and bridges | list all ids in `madeOf` in `places.json`, split the model into files, example `medicalEducationWalks.ts` |
| Building with two symmetric ends | write only one end and mirror the plan to the other with `ENDS`, example `ecksteinPlan.ts` |
| Ribbon windows near the ground turning white | `lowestGlass: "groundFacingGlass"` of `addRibbonWalls` |
| Quarter-circle vault on a roof | `addProjectingBox` with an arc as the side profile, example `eckstein.ts` `addVault` |
| Pale wall, ribbon windows, a line of different-colored brick under the windows | `src/architecture/stripedRibbonWalls.ts` `addStripedRibbonWalls` |
| Gate pavilion of four brick piers with a glass pyramid roof | `src/architecture/pyramidPavilion.ts` `cornerPiers`, `addPiers`, `addCover`, `addGlassPyramid` |
| Freestanding gate, stepped or with a pediment | `src/architecture/steppedGate.ts` `addSteppedGate`, just give a few skyline points |
| Pitched and pointed roofs, slates in rows following the eaves | `src/architecture/pitchedRoof.ts` `addPitchedRoof`, `addPointedRoof`; material `slateRoof` |
| Dormers, small roof vents | `pitchedRoof.ts` `addDormer`, given position and facing |
| Segmental-arch windows and doorways with stone frames | `src/architecture/lowArch.ts` `addLowArchWall` |
| Brick gable | `romanesque.ts` `addGablePeak`, `wall` picks the wall material |
| Rubble wall of uneven stones | crafted buildings use material `rubbleStone`; for ordinary houses write `"wall": "rubble"` in the school config; the texture is in `src/architecture/rubble.ts` |
| Half-timbered gables, wood-framed windows flush on the wall | `src/architecture/halfTimber.ts` `addTimberedGable`, `addSurfaceWindow`; materials `darkTimber`, `stucco` |
| Wood shingle roof | material `woodShingle`, with `addPitchedRoof` |
| Window of a concrete building of the 1960s: glass at the bottom of a projecting box with splayed sides, one or two side by side | `src/architecture/splayedWindow.ts` `addSplayedWindow` |
| Concrete parapet of deep coffers with ribs, open at the corners | `src/architecture/cofferedParapet.ts` `addCofferedParapet` |
| Low wall of precast panels with stiles and a rail, level or falling with a ramp | `src/architecture/panelledWall.ts` `addPanelledWall`, blocked with `panelledWallRing` |
| Low garden wall along a path with turns: closed corners, end caps, coping. Never lay it segment by segment, the outer corners stay open | `src/architecture/lowWall.ts` `addLowWall` |
| Brick or stone wall of an old hall with its windows: curved stone brow, flat lintel, or a stone fan with a keystone; several lights, transom, louver, deep reveal | `src/architecture/browedWall.ts` `addBrowedWall` |
| Railing along any path that climbs or falls (cheeks of steps, ramps, landings), with pickets or posts only | `src/architecture/slopedRail.ts` `addSlopedRail`; let people not walk through it with `slottedWallRings({ path, thick: 0.1 })` |
| Slab between two heights: ramp, landing, stone cheek, coping | `src/architecture/slopedSlab.ts` `addSlopedSlab`, walked with `slabDeck` |
| Freestanding stone wall on a curve with slots between piers | `src/architecture/slottedWall.ts` `addSlottedWall` |
| Old style lantern post; street lamp on a stone block with two bells and two banners | `src/architecture/lanternPost.ts` `addLanternPost`, `src/architecture/bannerLamp.ts` `addBannerLamp` |
| Round column for posters with a dome on top | `src/architecture/posterColumn.ts` `addPosterColumn` |
| Dormitory wall: white paned windows with an air conditioner in the pane where it was seen, no stone frame | `src/architecture/dormWindow.ts` `addDormWall` |
| Round pavilion with a folded roof; `bend` turns the wall once more under every tip, `skylight` puts a dome on the middle | `src/architecture/foldedPavilion.ts` `addFoldedPavilion` |
| Low sign for a small building | add `"scale": 0.52` in `signs` in `school.json` |
| Two brick colors, upper and lower, on an ordinary building | write `"lowerWall": { "tint", "meters", "isGrooved" }` in `looks` in the school config; `src/world/buildings/lowerWall.ts` |
| Photo options for small houses: wall height, pitch, ridge direction, overhang | write `roofShape` in `looks`; for an example see `Law, Health Policy and Disability Center` in `school.json` |
| Gable windows, closed gables; gables on only some sides | write `gableEnd`, `gables.facing` in `looks` |
| Flat-roofed porch: tapered columns on brick piers, enclosed as a room | write `"porch": "tapered"` or `"enclosed"` in `looks`, plus `porchEnds`, `doorAt`, `porchTint`; `src/world/buildings/flatPorch.ts` |
| Porch height, removing porch railings, eave brackets, window spacing | write `porchMeters`, `"hasPorchRailing": false`, `brackets`, `bayMeters` in `looks` |
| A backyard shed borrowing the front building's name | write its center point and the evidence in `unnamed` in `school.json` |
| Chimney seen in a photo | write `chimney` in `looks` (read the position from the laser height map) |
| Porch on stone piers (grouped round columns, with railing) | write `"porch": "piers"` in `looks`; `src/world/buildings/pieredPorch.ts` |
| Chimneys on ordinary small houses | added automatically, not for buildings with a photo-based look; `src/world/buildings/chimneys.ts` |
| Wrong house number on the map | `addressFixes` in the school config |
| Roof sloping up on four sides to a flat top | `pitchedRoof.ts` `addHippedRoof`, given the corners of the lower and upper rings |
| Gray-green shingles | material `greenShingle` |
| Front steps wider than the map draws them | `stepWidths` in the school config: give a point beside the steps and the width; do not build separate steps |
| Building with a cut-off street corner | build the corner piece separately with `createTurnedSite` and insert it between the two wings, example `currierPavilion.ts` |
| Round and pointed arches, glazed or open to see inside | `crown: "round"`, `"point"`, `isOpen: true` in `lowArch.ts` |
| Terrace on top of an arcade: brick piers, coping, iron railing | example `bedell.ts` `addPorchWall`, `addIronRail` |
| L-shaped roof | two `addHippedRoof` whose ridges meet at the corner; with the same pitch they line up |
| Collegiate Gothic stonework: octagonal turret with a patinated copper onion dome, canted bay windows, stepped corbels, shields | `src/architecture/collegiateGothic.ts` `addDomedTurret`, `cantedOutline`, `addSteppedCorbel`, `addShield`; use `addLoft` for stone blocks with any top and bottom outlines |
| Crafting just one wall of an ordinary building | example `medicalLaboratories.ts`: the facade sits about 0.6 meters outside the original wall, the building is not marked as crafted, and doors, collision and other sides stay as they are; steps and planters report their collision separately |
| Brick pilasters with stone capitals and bases, deep cornice, stone doorcase with scrolls and rosettes | `src/architecture/brickOrder.ts` `addBrickPilaster`, `addDeepCornice`, `addStoneDoorcase`; example `trowbridgeHall.ts` |
| Rusticated ground floor: courses with open joints, splayed fans with a raised keystone over every window or door, blind recesses, room for columns beside a door (`clear`) | `src/architecture/rusticatedWall.ts` `addRustication`; example `sciencesLibraryWalls.ts` |
| Flat fluted pilaster with an Ionic capital, standing on a string course | `src/architecture/ionicPilaster.ts` `addIonicPilaster`; example `sciencesLibraryFront.ts` |
| Small chapel steeple (arched louvers, concave spire, finial); opened arched window sashes | `src/architecture/steeple.ts` `addLouveredSteeple`, `addOpenShutters`; example `danforthChapel.ts` |
| Colonial Revival house: fluted Ionic columns, splayed stone lintels, stone urns, white wood railing | `src/architecture/georgian.ts` `addIonicColumn`, `addSplayedLintel`, `addUrn`, `addWoodRailing`; example `presidentsResidence.ts` |
| Sloped handrails and bars | `balustrade.ts` `addSlopedBar`, given the two end points |
| Red panels in a mix of light and dark | material `redPanel` |
| Roof raised at one end, glass up to the sloped roof, a terrace cut out diagonally | `tiltedRoof.ts`, example `beckwithBoathouse.ts` |
| A new building made by hand comes on the map | write one file `landmarks/crafted/<building>.ts` that exports `crafted`; `landmarks/index.ts` collects the folder by itself and has no list. A name ending in `.near.ts` loads before the first view, only for what stands within 120 m of the start. Two files with the same id are refused (`craftedPlaces.twice`) |
| The model draws its own roof or walls | name the id in `ownRoof` and `ownWalls` of its file in `landmarks/crafted/`, or the map's aerial roof floats above the lower floors; check this first when `pnpm proportions` reports "ours stands where there is nothing" |
| Docks and ramps one can walk onto | the model file exports a `Deck` list, named as `decks` in its file in `landmarks/crafted/`; walls, rails, plants, lamps and owned areas the same way |
| Gothic tower: stepped buttresses with gablets, blind tracery, crocketed turrets | `src/architecture/gothicTower.ts` |
| Turning parts into meshes and deciding shadows | `createParts` in `src/architecture/partMeshes.ts` |
| All the matching materials | `facadeMaterials` |
| Open parking decks, level or sloping, closed on every side | `rampSlab.ts` `addRampSlab` |
| Wall of glass panes in rows on posts and bars, with a gap left open | `paneScreen.ts` `addScreenRows` |
| Stone columns, cornices, balustrades | `parts.ts`, `balustrade.ts` |

Look here first for parts a new building needs, and write one only if there is none; move anything a second building can also use into the shared part. A single building's file keeps only the sizes and what is unique to that building.

## How to break down a building: six layers

The same thinking as for the ground (see [GROUND.md](GROUND.md)): **facts → recipe → parts → randomness → verification**. Work from the top down; if a layer is not right, do not start the next.

| Layer | What to do | Where the facts come from | When there are no facts |
|---|---|---|---|
| 1. Massing | how many sections, how tall each, where it overhangs, where one can pass through | outline and laser point cloud; overhangs only from photos | do not guess, find photos first |
| 2. Grid | floor height, bays, column spacing | worked back from Street View, calibrated by the known building height | defaults by type, marked `guessed` |
| 3. Openings | position and depth of doors, windows, doorways, loading docks | Street View, floor plans | copy the same kind on the same building |
| 4. Components | window frames, columns, cornices, canopies, signs | check the shared parts table first | write a new one and put it in the shared part |
| 5. Materials | brick, stone, metal, glass, with separate colors for the lit and shaded sides | colors picked from the same photo | type defaults |
| 6. Wall foot and wear | paving at the wall foot, water stains, color variation, things inside the glass | Street View | random, with a fixed seed |

All three tiers of building go through the same six layers; only the amount of facts differs:

| Tier | 1 Massing | Layers 2 to 5 | Count |
|---|---|---|---|
| Crafted | checked against photos | photos of each side | landmarks |
| Per-building recipe | measured | at least one photo | named school buildings |
| Type recipe | measured | all defaults | the rest |

## Order

1. **Ask about memories**: first ask which side the user remembers, which door they entered by and what was inside. Do the side the user remembers first. Write the answers only in this machine's `private/schools/<school>/memories.json`; the checklist contains only parts verified from public sources
2. **Find a photo of every side**: the checklist generated by the start command has Google Street View links for all four sides; first open them one by one yourself with the Chrome extension, and only send the user the ones you cannot see, asking them for screenshots. Street View is only for comparing and measuring; do not fetch it in bulk and do not put it in the game; before the project is released publicly, check Google's terms on the use of Street View. Look for other sources too: at least one each from east, south, west and north, and note the year taken. Architects' websites, school facilities pages and the student newspaper are often more complete than Wikimedia Commons. For a side with no photo, first look for floor plans and the same kind of part on the same building; if there is still none, mark it `guessed` and go on
3. **Look at the whole first, and count the repeated things**: run `pnpm building:scan`, look first at `relief.png` (the laser shadow map, where notches, walkways and parapets show at a glance), then at the Google satellite picture and Street View on all four sides; if there are courtyards or grounds, look at the Street View inside them too. Count how many entrances, light masts, flags and window groups there are and write them in the checklist. Check the date of every photo: if the building has been renovated, photos and Street View from before the renovation cannot be used
4. **Make the parts list**: run the start command first, then fill in `schools/<school>/references/<place>.md`, one part per line from top to bottom on each side, stating which photo it is based on. Do not write model code before the checklist is finished
5. **Measure**: one Street View screenshot is enough to work back sizes: solve the camera position from known points such as wall corners and roof lines, then read off the position of every window and column, keeping at least two points for verification. Use the laser point cloud for sections and heights; measure window width, floor height and door positions by proportion from photos facing the wall squarely, calibrated by the known building height
6. **Massing first, components later**: first match how many sections, how many floors, where it overhangs and where one can walk through; then do windows, doors and mouldings; color comes last
7. **Compare from the same angle**: stand at the photo's position, take a screenshot, put it side by side with the photo, and update the checklist line by line
8. **Walk it once**: walk to the door along the route the user remembers, with no sticking, no passing through and no grass poking through the ground
9. **Record the lessons**: write what was tried into `docs/lessons/buildings.md`, and only then report to the user. In the report, say first which items in the checklist are guesses

## Parking garages in a slope

- An open garage shows the earth inside. Cut the ground down to the lowest floor with `terrainCuts` and put a wall in front of the slope that is left; `pnpm heights` shows where it lies
- A sloping deck crosses a wall with a flat top, and the two flicker. Make the wall in stretches, one for each stretch of the deck, with seams 5 cm beside the ends of the slabs
- Outside steps vanish in the ground when the terrain rises as they do. Cut the ground in front of them to the height of the lowest step
- The ground one sees has a corner every 2 m, so a cut or a raised lawn pulls the ground up to 2 m beside it along. Keep the edge of a `terrainCuts` ring that far from the foot or head of a stair, and look at `pnpm heights` there
- A public map may draw cooling towers as small houses. Put their ids into `madeOf` of the building they belong to
- Solve the camera of every photo; when the marks are only high up, take the lens from the photo's own data
- The scan tells plain parapets from louvers: a parapet gives an even row of points, louvers a scattered one. The columns stand on the grid of the lamps on the top deck
- After the parapets are drawn, write their edges once more as rails (`ramp4Rails`): the picture was right and one could still walk off every floor

## Making a building one can walk into

Do this only for a building whose outside is finished. Worked example: `Main Library` (2026-12-27).

1. **Find the plan first.** Libraries, recreation centers and stadiums publish floor plans as PDF for visitors. Lay the plan on the outline of the laser scan: two corners give the scale, a function from plan pixels to campus meters keeps every room in one place (`mainLibraryPlan.ts`). The plan also corrects the outside: it showed a door in another bay and no west exit at all. A plan for visitors is a sketch: where it and a photo of the front disagree by a meter or two, the photo wins
2. **Read the building's page about access.** It says in words which doors are open to the public, which have a ramp and which have steps
3. **Write the ways before the rooms.** `golden/interiors.json` names for every building the ways a visitor takes, from the sidewalk to a room, and the walls that must hold. `pnpm interiors <school>` fails until they can be walked
4. **Floors from the window rows.** The rows of windows outside give the height of each floor; the ground floor is level with the paving at its doors
5. **Rooms from `src/architecture/rooms.ts` and `roomFurniture.ts`**: slabs with holes for stairs, walls, lamps, open door screens, bookcases, desks, tables. Rooms one cannot enter are closed boxes, but set back from their windows (`windowRoom`), or a white sheet seems glued behind the glass
6. **Open the shell.** Walls hidden inside the building begin above the ceiling; windows of the floors one can visit are `clearGlass`; the inside of an outer wall is a thin lining with the same openings
7. **Solids.** The outline of the building no longer blocks: thin strips along the walls, with gaps at the doors. A wall ring blocks in plan on every floor up to the roof, so only the outer shell is made of rings; every wall and piece of furniture inside is a rail (`roomRails`), one set per floor. A floor is a deck with `isFloor`: it ends square at its walls, a bridge ends round
8. **Halls from a plan.** Write each hall as a rectangle in the pixels of the plan; `wallLines` in `rooms.ts` gives the outline of all of them together. The same lines carry shopfronts, railings around openings and the rails that stop a walker, so what is drawn and what blocks cannot differ. Worked example: `capitolMallPlan.ts`
9. **The ground under a floor.** Once the outline no longer blocks, grass grows inside. Give the inside a `terrainCuts` ring below the floor, up to the outer wall, and look at the foot of every door from inside
10. **Every edge one can fall from needs a rail**, also where the picture already shows a parapet. `pnpm inspect` reports the ends of floors that hang in the air
11. **Look up.** A roof made for the view from above has one face only: from inside it is not there, and the sky shows between the ceiling and the wall. Take the ceiling to the wall or to the edge of the skylight, and give a skylight a second pane that faces down (`clearGlass`). `pnpm interiors <school>` looks up along every way and names each roof the sky shows through
12. Do not use the material `ROOM_SURFACE` inside: it is dimmed by day so that windows look dark from outside

**A stadium** (worked example: `Kinnick Stadium`, `kinnickPlan.ts`):

- Its outline is open. `shellWalls` turns the line of the outer wall into thin strips with gaps at the gates
- Take the ways over a stand from the seating block that draws it (`aisleWalk`, `openingWalk` in `grandstandWalk.ts`), never from numbers of your own. Rows are rounded to whole rows, so the floor of an entrance can lie below the row before it: then steps are missing, and `openingWalk` climbs them
- A stand that narrows toward its top has slanting aisles. The top of an aisle is not above its foot; put the steps there where the aisle ends
- Rooms under a stand need a `terrainCuts` ring that goes past their back wall: the ground is a coarse grid, and grass comes through behind the last row of lockers
- After laying a bed, a floor or turf over the ground run `pnpm overgrown <school>`: it reports grass coming through. A mulch bed on a lawn needs `lift: LIFT_OVER_LAWN` (0.08 m): blades are 0.055 m high, and a `pavedAreas` entry does not help where `plantedAreas` covers the same ground, the lawn wins. Lawn that is drawn as part of a building, because a wall cuts the ground sharper than its 2 m cells, gets `GROUND_STAND_IN` of `src/architecture/groundCover.ts` as its material and looks like the lawn around it
- After opening a building run `pnpm footing <school>`: beds and platforms that lay inside its outline were never looked at before. Read every line it prints: the largest place comes first
- A turf, a bed or a platform that is drawn needs a floor of its own (`floorDecks`, `bedFloors` in `kerbedBed.ts`). A bed on uneven ground is `isDraped`: a sheet held only at its corners sinks into the slope, and grass shows in the middle
- A storey over an open way needs all three: blocks one above the other as `rails` (each is 1.2 m high), a floor under them (`isFloor`), and the piers as `walls`. A block has sides but no bottom, so without the floor one flies up into it from below. Example `medicalEducationWalks.ts`
- After the first pictures lay the best photo beside ours from the same solved camera (`pnpm inspect`, view with `x`, `z`, `heading` of the camera). It shows in one look what a list does not: a tree felled since the scan, a sapling drawn as a grown tree, stone too white
- Glass under a terrace must block up to the ceiling, not only at the height of a walker: the hawk flies over a low rail

**When no plan is published**, the rooms follow from what is known: rows of windows, roof blocks, doors and docks outside, and photos of the rooms. Look at the edges of the photos for doors. First check the building's own checklist: the plan of `University Capitol Center` was already listed there as the source of a door.

**Do not trust an old photo of a front.** The photo of 1954 shows stone pylons above the roof; the laser scan has nothing there, and two photos of 2022 on the page of the plaza before the door show a different front. Search also for the name of the square, the street and the builder, not only for the building.

## Definition of done

A building is done, and may be called "done", only when all four of these pass:

| Command | Pass criterion |
|---|---|
| `pnpm building:check <school> <place>` | `PASSED`. It does not pass if the checklist has `missing`, if doors, windows, entrances or passages are only `simplified` or `guessed`, if one of the headings `East side`, `South side`, `West side`, `North side` is not there, or if a part has no evidence or no state |
| `pnpm proportions <school> <place>` | `PASSED` |
| `pnpm inspect <school> <place> <folder>` | `PASSED`, all four sides have side-by-side pictures from the same camera position as the photos, and the eight questions have been answered one by one |
| `pnpm check` | exit code 0 |

Running `pnpm building:check <school>` without naming a building lists all unfinished buildings (`UNFINISHED`). For a part that cannot be seen and really cannot be made, write `guessed` and give the reason in the column for what is still missing; it may not be written as `done`. If the whole thing was not put in at all, write `missing`, not `simplified`: `src/checklists.test.ts` checks this.

## Cases that get blocked

`src/checklists.test.ts` checks all schools: a building marked `crafted` must have a checklist, all four sides must be covered, and every line must have evidence and a status. The five buildings made before the rule are marked `madeBeforeChecklists` in `places.json`; that number may only go down, never up. The number of unfinished buildings also has a ceiling (`MOST_UNFINISHED`), reduced by one each time a building is finished.

## Counterexample: `Seamans Center` (2026-12-23)

Steps 1 to 3 were skipped, work started after looking at only four photos, the main entrance side was invented out of nothing, and the building was marked as crafted when finished. As a result the main door opened in the wrong direction and the overhanging building was made as one solid wall, visibly unlike the real one at a glance. The architect's front photo could have been found with a single search; the memories of the person using it could also have filled the gap, but nobody asked first.
