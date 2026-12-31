# Polishing one feature: the general steps

Drawn up from the round on "street edges and markings" (2026-12-23). Kerbs, water, retaining walls, the foot of walls: any feature goes through these steps. For a single building see [BUILDING.md](BUILDING.md), for ground see [GROUND.md](GROUND.md).

## Build the tool first, then fix

When you see a fault, do not touch the model yet:

1. **Ask which check should have caught it** (`pnpm inspect`, `pnpm building:check`, `pnpm links`, the tests in `pnpm check`)
2. **If there is none, write it first; if there is one that did not report it, change the check first**. Write it as a rule that holds for all schools and all buildings, without the coordinates of this spot
3. **Run it on the unfixed version and see it fail with your own eyes**
4. **Then fix**, until the same check no longer reports it
5. **Sweep elsewhere with the new check**, and write what it finds in the checklist
6. Commit the tool and the fix separately, the tool first

Only what cannot be measured (likeness, good looks) is left to human eyes; then add it to the fixed questions of `pnpm inspect`.

## One base before the parts

For anything put together from parts: a person, a building with its porch, a street with its kerb. On 2026-12-28 a human body was forced onto the old skeleton and dressed in the old clothes. Every part was right for another body, so all of them were out of place, and each screenshot added one more patch.

1. **Write the design before the model**, half a page: what is the one base, how is every other part worked out from it, which old parts are thrown away. Cannot write it, cannot start
2. **A part made for another base is not reused as it is.** Make it again from the new base, or measure that it fits
3. **The check looks for what the user would see**: is the sock around the leg, does the cloth cut into the body, is the joint inside the limb. A test of what is easy to count (points, heights, totals) proves nothing about the fit. It must fail on the broken version first
4. **The second patch in one place means stop.** An offset, a cover or a number tried by eye hides the fault; go back to the base
5. **Say of an estimated number that it is estimated**, in the design and in the report

## Before the user sees it

The maker accepts the work first; the user is not the tester.

1. Look at it large, one picture at a time, from the front, the side and the back, and while it moves. A sheet of small pictures hides faults
2. Write down every fault you see. Repair it, or do not show it yet. When the user asks to see unfinished work, put the faults first
3. Do not write "done", "fits" or "natural" about something with a fault you saw. "All tests pass" is only worth as much as what the tests look for

## Golden cases: save checked facts as answers

For questions such as "is it there", "where", "how big", once you have checked a photo or Street View, save the answer in `schools/<school>/golden/<feature>.json`, and a check compares the picture against it. The first one is `schools/<school>/golden/signs.json` (set by the user, 2026-12-24).

- **Write only what you saw yourself**: each entry states from which point and in which direction you looked, and the year and month of the photo. Commit only coordinates and conclusions, not screenshots
- **"None" is also an answer**, and must state which sides were looked at
- **If you cannot see clearly, write `unclear`**, treated as absent in the picture; do not guess one to fill the gap
- **Having seen only one side, you cannot say there is none**: writing `none` requires having looked from two directions more than 60 degrees apart, otherwise write `unclear`; for a shopfront with only one face, state the reason with `oneLookIsEnough`. `pnpm signs` checks this
- **Answers and model are obtained separately**: do not copy numbers from the model into a golden case, or it will always match
- When a golden case and the picture disagree, change the picture; to change an answer, look again first

## Steps

1. **Set the scope**: do only one feature at a time, and pick a stretch within 200 m with the fullest material as the pilot
2. **Record the current state**: screenshots from three or four fixed positions, one of them looking down up close. Every later round shoots from the same positions
3. **Find the faulty rule first**: facing the screenshots and the aerial, ask "why is it like this here", find which rule computed it, then decide what to change. Do not swap textures first
4. **Take stock of unused data**: whether the public data has a field that states this directly
5. **Keep three things apart**: facts go in the map package, rules in shared code, one school's exceptions in the school's files. No school or building names in code
6. **Write the test before the rule**: at least one normal case and one "should not appear" case
7. **Shoot again from the same positions**, list the visible faults, fix them all in one go, then shoot again
8. **Run `pnpm inspect`**: the spot you changed must pass; write what does not pass in the checklist, and do not say it is done
9. **Check whether anything else got broken**: compare terrain and building heights cell by cell with before; chase any difference to the end
10. **Measure the time**: compare "with" and "without" at the same moment, and keep the extra time around 1 ms
11. **File what was learned**, see below

## Filing what was learned: at the end of every round

| What was learned | Where it goes |
|---|---|
| A practice that also holds for another feature | This file |
| Techniques and failures for one kind of thing | `docs/lessons/<lane>.md` of your lane ([LANES.md](LANES.md)); older ones are in [DETAIL_PLAYBOOK.md](DETAIL_PLAYBOOK.md) |
| How far it got and what is still missing | GROUND.md section 8, or that building's checklist |
| A part used a second time | Move it into `src/architecture/` or `src/world/` |
| A script used a second time | Move it into `tools/` or `factory/`, and give it a name in `package.json` |
| A mistake that will recur | Write it as a test, not only as text |
| Facts seen in photos or Street View | `schools/<school>/golden/`, see "Golden cases" |

Write each lesson in one place only, and link from elsewhere.

## Tools

```
LOOK=both pnpm shots <folder> both
pnpm shots <folder> day name=x,z,heading,pitch ...
pnpm cost src/world/streets/createStreets.ts createStreets x,z,heading,pitch ...
```

The first uses the first two places in the school's `places.json`, shoots both looks, by day and at sunset, includes the back and a looking-up angle, and combines them into one `sheet.jpg`; shoot a set before and after changing the sky, lighting or materials. The second shoots only the given positions; `day` can be replaced by `sunset` or `both`. The third compares the time per frame with and without a feature. All need `pnpm dev --port 5199` running first.

## Lessons that keep holding

- **If it does not look like the place, the rule is probably wrong, not the material poor**. A slope that looks wrong is wrong in the buildings on the slope; coarse ground is wrong in the classification
- **Storing "how far from the edge" is more useful than storing "is it or not"**: one set of data gives clean edges, rounded corners and kerb positions at once. Lake shores, lawn edges and paving edges can all use it
- **Infer what cannot be seen from what is beside it, and stop when inferring too far**, and record it as `guessed`
- **Data is stored in segments**: when judging joins, turns and intersections, first consider that one line may be broken into several segments
- **Things lying on the ground take their height from the drawn surface**, not from measured values
- **Draw repeating patterns fine up close and fade them far away**, or they flicker or break up in the distance
- **When slow, look at the number of objects first, then triangles**: the same content split up is much slower than merged
- **Measure the opening on the built site, not on the dev server**: `pnpm opening <school>` has the limits for time, megabytes, files that wait and freezes
- **When loading is slow, record it once before changing anything**: `pnpm load <school>` lists the most time-consuming functions. The very first recording found eight seconds spent re-judging the same point; after the change, compare the output of the old and new code, which must be identical byte for byte
- **Absolute frame rates cannot be trusted while the computer is busy**; compare only differences measured at the same moment

## Tests themselves need verifying too (2026-12-23)

- **A new test must be seen to fail first**. For a test that passed before the change, find out why
- **`await` must be written before `fc.assert`**, and the test function declared `async`. Without it, the failure is counted outside the test, and that test still shows as passing
- **Check only with `pnpm check`**, which judges by exit code. Do not pick a few lines out of the output to judge a pass

## Do not stare at one spot (2026-12-23)

Five rounds in a row fixed the same building, and a single patrol then found that nine in ten school buildings had default outer walls.

- **First see how much is default**: for anything filled from reference material (outer walls, roofs, doors, signs), first count how many buildings use the default. When that is the bulk, add material before refining details
- **Patrol on schedule**: `pnpm patrol`, every three rounds, with a new seed

## Setting the outer walls of a school's buildings (2026-12-23)

1. **First find the building directory of the school's facilities department** (search `facilities building directory`). US public universities mostly have one page per building, with a photo and year built, much faster than searching for pictures building by building. First check that `robots.txt` allows it
2. Write the address in `buildingDirectory` in `school.json`, and run `factory/facade_photos.py <school> <folder>` to get comparison sheets sorted by size. Make requests slowly; keep the photos only locally as reference, never on the web page
3. Look at the sheets and fill in `looks`: `wall` (brick, stone, concrete, metal, siding), `tint` (the color of the lit face in the photo; the program darkens it automatically), `windows` (sash, punched, small, narrow, band, strip, glazed, few)
4. Run `factory/describe_buildings.py <school>`, then compare before and after with `pnpm patrol` using the same seed

- **A wrong name match is worse than no match**: an out-of-town clinic was matched to the main hospital. At the end the tool lists names that are not exactly the same; go through them one by one
- **Search by the official name after renaming**; names in the source data may be old

## Side-by-side photo comparison for large buildings (2026-12-23)

`python factory/photo_pairs.py <school> <folder> "building name" "building name"`: the official photo on the left, our view from the street side on the right, saved as `pairs.png`.

- **Only side by side do systematic deviations show**. Looking at our picture alone, the red brick seemed fine; next to the photo, its saturation was almost double. After finding this, measure with numbers, then change the shared color conversion, fixing the brick across the whole school at once
- Measure brick color with `python factory/wall_colors.py pictures…`: the same yardstick for photo and screenshot; `middle` is the whole face, `sunlit` the lit face
- First find the differences common to several buildings and make them a field that can be filled in `looks`; those found on only one building go in the list of special volumes
- Optional `looks` entries often used on old buildings: `gables` (`{ "pitch": 1 }`, puts a gable on each outermost projecting wall segment 5 to 14 m wide), `friezeMeters` (height of the wide frieze under the eaves, colored by `trim`; flat roofs also get a projecting stone cornice), `floorMeters` (floor height counted from photos), `tall` in `windows` (tall windows)
- Optional `looks` entries: `floorLines` (color of the horizontal line at each floor), `base` (walls of the base; effective only when the map has it in layers)
- **When a screenshot is all white, shoot again first**: check the dev server log; all shaders failing in the same second with no error text most likely means the graphics card is saturated. The screenshot tool reports failure in this case
- Do not open a new browser tab every round; a page already open refreshes itself

## Different walls of one building (2026-12-23)

Fill in `sides` in `looks`; each entry gives the direction `facing` (`north`, `east`, `south`, `west`, several allowed) and that wall's `wall`, `tint`, `windows`.

- When projecting segments differ from recessed walls, add `"isOutermost": true`: it selects only walls within 3 m of the outermost edge of the whole building. Small set-back structures on the roof are not selected by mistake
- Do not write coordinates or edge numbers: the order of edges changes when map data is updated, directions do not
- For a building with `base` filled and layers, `sides` covers only what is above the base
- Fill in only faces visible in photos; leave unseen faces at default and write them in the checklist
- `glazed` is a full glass wall, with no curtains; for strips of windows use `strip` or `band`

## Precast panel walls (2026-12-23)

- `panelJoints`: color of the panel joints. One horizontal joint per floor and one vertical joint on each side of every window column, avoiding windows automatically. Fill in the joint color from the photo, slightly darker than the wall is enough, not black
- `bayMeters`: center spacing of windows. Count the ratio of one floor's height to window spacing in the photo and multiply by the floor height; if not filled, the window type's default is used
- Both can be written on the whole building, `base` or `sides`
- When comparing with photos, look at **both ends** first: the long faces are panels, the short faces are often a different brick

## A test fails first, and you must see it

In this project `fc.assert` needs `await` and the test function needs `async`; if they are missed, a failed assertion still shows as passing. Run a new test once right after writing it; if you did not see it fail, the test is not working.

## Optional parts for small houses (2026-12-23)

Written in `looks` in `schools/<school>/school.json`, with no code needed:

| Key | Values | When to use |
|---|---|---|
| `porch` | `none` / `full` / `portico` / `balcony` | No porch / across the whole front / only at the door, white columns with a small balcony / across the whole front, with a railing on top |
| `dormers` | `{ "count", "width", "height" }` | A row of dormers; `count` of 1 with `width` 3 m or more is a large front gable; `height` under 0.9 has no window |
| `trim` | Color | Color of porch, window frames and cornice; fill in when it contrasts strongly with the wall in the photo |

- Left unfilled, random rules apply; once filled, the photo governs
- Count how many windows wide the front is in the photo and compare with the length of each side of the map outline; a mismatch means the facing is wrong
- First see in the photo which way the front door faces: a small box projecting from the map outline is often the porch; if the facing is wrong, change it in `frontsToward`
