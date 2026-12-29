# Where buildings stand and how they connect: method (2026-12-24)

For how to make a single building see `docs/BUILDING.md`, and for a piece of ground see `docs/GROUND.md`. This one covers two things: whether each building stands in the right place, and whether one can walk between two buildings.

The order must not be reversed: **building position → doors → path in front of the door → path between two buildings → things beside the path**. If the position is off by 2 meters, the doors and paths that follow are all off with it.

## 1. Which source to trust for each fact

| Fact | Trust | Do not trust, and why |
|---|---|---|
| Where a building is and how big | the roof scanned by laser | the outlines on public maps were traced from aerials. Tall buildings lean outward in aerials, and the outline shifts with them by 1 to 3 meters |
| Whether there is a door | photos, then entrances marked on public maps, then footpaths leading to the wall | "looks complete" in the model does not count |
| Which stretch of wall the door is in | the entrance point on the map dropped to the nearest wall; for a crafted building, measure that wall from the model | coordinates judged by eye |
| How wide a path is and what surface | photos plus an aerial cross-section | when the public map states no width or surface, the program guesses by category |
| Whether a path goes through | the links on the public map (connected only if they share the same point) | looking adjacent in a top view |

## 2. Commands

| Command | What it answers |
|---|---|
| `pnpm outlines <school>` | which building is shifted, missing a piece or has an extra one; whether the whole map is shifted |
| `pnpm links <school>` | which entrance has no door, which footpath runs into a wall, which path goes through a building, which door has no path in front of it |
| `pnpm links <school> "<building A>" "<building B>"` | which doors each building has, which paths lie between, which widths and surfaces are guessed, how far the walk is door to door |
| `pnpm school <school>` | regenerates the map after the data is changed; outline correction happens automatically in this step |

The lists are leads, not conclusions. Look at the view or a photo for every item before acting.

## 3. Steps for a pair of buildings

1. Run `pnpm outlines`; go on only when neither building is in "moved"
2. Run `pnpm links <school> A B` and note the paths marked `surface GUESSED`
3. Find photos: one of the front of each building, plus one taken standing between them. Check school facilities pages first, then event photos on dormitory or department pages; the backgrounds of pictures of people often show the clearest doors and steps
4. Work back the camera position from the photo: find three points whose coordinates are known in the model (column, wall corner, foot of a step); the computed position must fit all three at once
5. Measure the path: on the aerial, take a color every 1 meter perpendicular to the path; where the color changes is the edge. For a stretch covered by tree shadow, measure somewhere else
6. List what you step on in turn walking from A's door to B's door: threshold, steps, landing, sidewalk, kerb, roadway, opposite sidewalk. Give the evidence for each
7. Change things according to the list; what can go in the data does not go in the code:
   - a path's category, surface and width: `streetFixes` in `school.json`
   - a path's course: `path` in `streetFixes`, with the way number; a walk the public map does not have: `addedWalks`. Both in map meters, both with evidence. Steps end where the photo shows the last step; the flat part after them is a walk of its own
   - paths with no surface marked across the whole school: `usualRoadSurface` in `school.json`; look at five or more streets in Street View before writing it, and attach the evidence; if not written, they are drawn as asphalt. The aerial cannot tell asphalt from concrete, so do not use it to decide
   - parking lines seen in photos: `paintedStalls`
   - paving in front of doors, grass slopes: `pavedAreas`, `plantedAreas`
   - doors of crafted buildings: `schools/<school>/landmarks/entranceDoors.ts`
8. Stand at the photo's position, take a screenshot and compare, then walk from A's door to B's door
9. Rerun the commands of steps 1 and 2; the numbers must improve

## 4. How this one was thought through and fixed

The example is `Stanley Residence Hall` and `Burge Residence Hall`. The user said, "Doors are missing, and the path between them is wrong too."

| What was seen at first | Real cause | Where it was fixed | Rule it became |
|---|---|---|---|
| The `Stanley` connecting section was a blank wall, with a footpath running into it | this building's outline was hand-drawn, the entrance on the map was 4.5 meters from the new outline, and the program dropped it without reporting | added the door; made `pnpm links` | dropped data must be listable |
| Parking ramps, shops and block buildings all had no doors marked on the map | the doors were already in the map data, but only "campus buildings" read them when the model was built | removed the type restriction in `massing.ts` | first check whether the data exists, then who fails to read it |
| Footpaths of crafted buildings (arena, indoor track) led to a brick wall | the generation process skips crafted buildings, assuming they have their own doors | measure walls from the model and add doors uniformly | wherever "someone else will do it" is assumed, there must be a check |
| The path in between was narrow and black | the map marks it as a private driveway with no surface, so the program drew 5 meters of asphalt | `streetFixes` | a guessed value must be marked as guessed |
| Still dark after changing to concrete | not a wrong type; the generic concrete path color was too dark: in photos the brightness ratio of road to sidewalk was 0.87 to 1.08, on screen it was 0.70 to 0.74 | colors in `ground.ts`, plus dark joint filler | compare colors by "the ratio of two materials in the same picture", not by absolute value |
| Several buildings matched the aerial but were 2 meters off the laser scan | tall buildings lean in aerials | `roof_alignment.py` moves them automatically to under the laser roof | when two data sets disagree, first ask which one would be systematically biased |

### Walk every way in a test

For a crafted building with its own decks, write one test in `schools/<school>/tests/` that walks every way to every door, there and back, with `walkRoute` (`src/world/walkRoute.ts`): it reports a wall across the way, a drop and a rise, with their coordinates. `pnpm bridges` sees only the bridges of the public map. `schools/ui/tests/catlettWalks.test.mjs` is the model.

- Walking the middle of a way misses its edges. The same test also runs `deckFaults` over the building's own decks: every deck end has to lead on, or stop at a wall or a railing
- A wall in `walls` stops people at every height, so a railing on a landing would also bar the ground below it. Give railings to `rails` instead: `railBlocks` (`src/world/railBlocks.ts`) turns the paths that draw them into barriers that work at their own height only
- A stair and its landings are **one** deck line. A deck reaches half its width past each end, so a landing made as a deck of its own hangs over the first steps
- A bridge line on the map is not always an open bridge. Compare its scanned heights with the ground at both ends: 3 to 4 m too high at an end means that they are the roof of a closed bridge, and the floor is a storey lower
- A short bridge line beside a parking ramp is mostly a link from a stair landing to one floor of the ramp. The landings of the stair in the scan tell which floor
- Steps on the map lie on the ground. When the scan is 2 m or more above the ground there, it is a raised stair and has to be crafted; take the mapped lines out with `ownedAreas`

### Bridges

1. Run `pnpm bridges <school>`: every bridge end must meet the ground across the whole width; it sorts by "height difference times road width", so start from the first. Then run `pnpm decks <school>`: a bridge that lies flat on the street below it meets the ground at both ends and passes the first check, only the laser scan shows it
2. For every frequently used bridge, look at three things in Street View: deck (material, lane lines, barriers), railing (horizontal bars or vertical pickets, color), and the underside seen from the bank (arches or piers, how many)
3. Write what you see into `bridgeLooks` in `school.json`: `way` is the public map id, `look` may set `railing`, `color`, `hasBarrier`, `arches`, `piers`, plus one line of evidence. Those not written are drawn with a gray horizontal-bar railing; spans over 34 meters get piers automatically, which is a guess
4. After the changes run `pnpm school <school> --rebuild`, run `pnpm bridges` and `pnpm decks` again, and take one picture each from both ends, the middle of the bridge and the riverside

### Walk it, do not only compute it

**A way that leads under or through a building from the template:** when Street View shows it open, write it into `passages` in `school.json`: `{"building", "ring", "clearance", "columns", "evidence"}`. The ring is the open ground in meters and stays inside the outline, `clearance` is the head room over the highest ground under it, `columns` are the middles of the columns you saw, round unless `columnShape` says `square`; square ones turn with the first side of the ring. The walls open there, the ways get side walls and a ceiling, and a walker gets through. A corridor inside the house or under the ground goes into `golden/walkways.json` instead, with its evidence. `pnpm walkways <school> --shots <folder>` takes a picture in front of every fault.

`pnpm links` and `pnpm bridges` compute on the map; `pnpm walkways <school>` walks every mapped walk, stair and bridge in the scene as it is drawn. Run it after changing a building, a bridge, a stair or the trees. It reports:

| Report | Usual cause |
|---|---|
| a tree grows through a bridge | the tree was planted without looking up; `clearOfBridges` draws the crown in to the edge of the bridge |
| something stands through the bridge | a railing where another bridge joins, a neighbor's wall, a porch in the way of a corridor |
| a wall across the walk | the outline is too large, the passage under a building is closed, the map draws the walk a meter too close to the wall (`path` in `streetFixes`), or the map has an indoor walk: look at Street View to tell which |
| a walk under water | the scan put the bank below the river; `factory/dry_walks.py` raises it when the map is built, so rebuild the map |
| a sudden drop | two pieces of ground of different height meet without a stair or a wall |
| free in one direction only | the ground before a stair lies lower than its lowest step, often because a lowered court next to it (`terrainGrades`) pulls it down; or a deck ends above the ground that follows. A deck that ends over water, such as a floating dock, ends there |

Service drives are walked too, so a ramp into parking that ends at a wall or falls off an edge is reported. Every open place counts in `pnpm score` as worth a round of its own.

The last one is measured with the real body (`src/physics/`), on every mapped way and every deck a crafted building lists, 4 m past both ends of the deck or up to a wall that closes it. Decks marked `isBed`, the soil of planted beds (`bedFloors`), are no ways and are not walked. `surfaceAt` cannot see it: it lifts a walker 1.4 m, a foot lifts 0.35 m. Only the places where the floor rises more than 0.2 m within 0.3 m are walked, 2.5 m before and after, once there and once back, on up to five lanes as far as the way is wide. Two rules decide what is no fault:

- On a mapped way nothing is excused: the map says that people walk there both ways
- The end of a deck is the edge of a terrace, not a stair, when it is more than 0.75 m high **and** the body finds another way up within 45 m. These places are printed, not counted. A lower edge is a step that is too high, whatever else leads up

A walk that is really indoors goes into `schools/<school>/golden/walkways.json` as `{ "indoors": [{ "x", "z", "evidence" }] }`; without evidence the check refuses the entry.

Three causes explain most bridge ends that `pnpm bridges` reports. The map ends the bridge on the slope: `src/world/bridgeBanks.ts` carries the deck on to the top of the bank. The laser grid rounded a narrow bank off: `factory/abutments.py` fills its shoulders to the width of the bridge when the map is built. Stairs and ramps drawn as two short lines on top of each other: no rule can guess these, look at the satellite picture and Street View and make the structure by hand.

A roof over the landing of a footbridge hides the end of the deck from the laser. `factory/roofed_ends.py` carries the deck on under it; without that, one roofed landing once threw away the measured height of a whole overpass and put it on the highway.

For every building check what is easy to forget: ways into parking under the ground, loading docks, outside stairs, covered corridors, and whether each walk, lawn and road around it meets the next one.

## 5. Limits of automatic correction

`factory/roof_alignment.py` moves a building only when all of the following hold:

- The move is no more than 3 meters; farther than that it has most likely matched the building next door
- After the move the roof covers at least 75% of the outline, and clearly better than before
- It does not run into the neighboring building
- Buildings that share walls move together; if one of them is hand-made, the whole group stays
- Doors and the ends of footpaths move with the building, because they share the same points on the public map

## 6. Where I judged wrong

- **The first version of the check was all false positives**: the roof height map used had flattened the flat roofs, so every flat-roofed building showed "no roof". Try the checking tool itself first on a building that is certainly fine
- **Cells with no laser points were treated as height 0**: low-lying open ground all became roof. Empty values and zero must be kept apart
- **Half a pixel off when drawing outlines**: every building appeared shifted 1 meter to one side. For a small deviation in the same direction across everything, suspect the tool first
- **Buildings moved, hand-written points did not follow**: the street-front point of `FilmScene` fell inside a wall, and the door opened onto the back street. Before moving something, list what references its position
- **A new door pushed the name plate into a parking stall**: an old test caught it. When a test fails, check the code first; both times here the code was wrong

## 7. Not finished yet

Most of the "moved" entries left in `pnpm outlines ui` are hand-made buildings with coordinates hard-coded, to be fixed one by one: `MacLean Hall` is off by about 1 to 2 meters, plus `Hancher Auditorium`, `John W Eckstein Medical Research Building`, `Hawkeye Indoor Track Facility`. `Stead Family Children's Hospital` was completed after the laser scan and cannot be judged with it.

Among the entries left in `pnpm links ui`: the door of `Jacobson Athletic Building` is halfway up a slope, with only 1.2 meters of wall showing; `Theatre Building` is classed as a shop; `Seamans Center` has two places marked inside the building; a few others are marked where the map has no building.
