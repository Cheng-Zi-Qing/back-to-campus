# Detail Playbook

What was tried for each detail, which way worked and why, is all recorded here. The goal is that the next building and the next school do not repeat the same detours.

- The process and acceptance criteria are in section 4.4 of [DESIGN.md](DESIGN.md); this file only covers methods and lessons
- What a given building still lacks is written in `schools/<school>/references/<building>.md`
- **How to maintain it**: after each round of changes against photos, add the newly tried methods that worked and those that failed, then report to the user. Write down failures too, and state clearly why they failed

## 1. Measure first, then build

| Problem | What does not work | What works | Why |
|---|---|---|---|
| The two do not line up, and you cannot tell where the error is | Estimate a camera position and compare side by side by eye | Take control points such as stone joints and wall corners to solve the camera position, push the error down to 1–2 pixels, then overlay the two images semi-transparently | If the camera position is slightly off, every size is off with it, and you will mistake it for a model problem |
| The photo is a cropped corner | Aim the camera straight at the center of the cropped area | Keep the camera oriented as for the whole photo and take only one part of the frame (`setViewOffset`) | Turning straight to it changes how the perspective leans |
| No reference for scale | Guess the building height | Find repeated, equally spaced elements, such as stone course height | With many repeated elements the error averages out; but the absolute value still has to be calibrated with the measured building height |
| Cannot tell how far something projects | Guess from common proportions (cornice guessed at 0.58 m) | At a corner the projection is equal in both directions, which solves to a single number (0.38 m) | A wrong guess of 20 cm puts the whole entablature into shadow |
| Cannot tell how deep a wall is set back | Write down what it looks like | Cross-check with the center lines of windows aligned above each other and the length of shadows | In a single photo, depth and left-right position get confused with each other |
| Recessed or raised | Go by impression (window surrounds were made as raised frames) | Look at which side the bright edge is on: the face toward the sun is bright, the face away is dark | When the sun direction is known, the bright edge uniquely decides recessed or raised |
| Automatic position check | Frequency matching on the whole image: thrown off by foreground branches, it reported 71 cm on images that coincided | Compare the direction of light-dark changes, match nine cells separately, and mark unreliable matches as "cannot tell" | A checking tool also has to be verified with a known offset before you trust the numbers it reports |

## 2. The texture of stone

| Tried | Result | Conclusion |
|---|---|---|
| Tiling a generic stone texture everywhere | Looks like a sticker | Do not use |
| Procedurally generated grain | Looks like stucco, not stone | Only add a little when viewed up close |
| Scanned limestone texture | Has marble-like veining that does not match the real building | Only use on sides with no photo |
| Cutting 85 real stones out of photos and assembling them at random | The grain is right, the arrangement is wrong | Use on walls the photos did not capture |
| Rectifying the whole wall with the solved camera position and pasting it back in place | Stone joints, color differences, water stains and curved stone grain correspond block by block | **First choice**. Fill the parts hidden in the photo with the previous method |

Key points:
- Stone faces taken from photos carry their own lighting; normalize by the average brightness of each orientation, or it doubles up with the scene light
- Unroll cylinders along the cylindrical surface, then divide out the left-right light gradient; fill the back by mirroring and hide the seam on the side that cannot be seen
- When taking a stone face, the dark edges of the joints come along; shrink each block by 2 cm at the top and bottom
- Vertical joints already in the texture need no modeling; horizontal joints wider than 2 cm must really be recessed, because they cast a shadow
- Avoid areas blocked by shrubs, street lamps and branches, or leaves get printed on the wall

## 3. Moldings and carved ornament

- **Moldings**: draw the profile and sweep it along the wall, and corners join automatically. Every turn in the profile must be there; one missing turn means one missing shadow line
- **Projecting above, receding below**: whether a molding should read dark depends on how far the layer above projects. Make the lower layer bulge out and it gets lit, the opposite of the photo
- **Margin on the wall face**: the border around a stone pier stands out only 2.5 cm, but the two vertical lines, one bright and one dark, depend entirely on it
- **Scrolls**: one tube tapering from thick to thin, wound 2.7 turns, plus the roll behind it. Cap both ends of the roll, or the shadow is hollow
- **Egg-and-dart**: identify the name of the pattern before making it. When it was not identified, it was made as leaves, and no amount of adjusting made it look right
- **Nested square fret frames under the eaves**: tried three times. Raised bent lines got lit and came out light; thin dark strips flush with the soffit looked painted on; both times work started without identifying the pattern. The third time the ceiling was rectified with the camera position, which showed concentric squares stepping inward. The photo shows only two dark edges, left and back, because looking up from the front right you can only see those two side walls of the recess
- **Rectify unclear patterns first**: horizontal ceilings and vertical walls can both be rectified with the same camera position, then measure the cell size and spacing. For repeated patterns, check the spacing against the adjacent bay
- **How fine to make ornament**: go by the closest viewing distance; do not model anything smaller than 1 pixel

## 4. Light and shadow

- Infer the sun direction from the photo: the vertical shadows of the stone piers fix the horizontal angle, the horizontal shadow of the cornice fixes the elevation. After the sample went from 25° to 53°, the shadows immediately had the depth of the photo
- Compare color separately for lit and shaded faces. Comparing only the average, a lit face that is too dark and a shaded face that is too bright cancel out, so the numbers look right but the picture is flat
- Shadows too bright, reduce ambient light; lit faces too dark, raise the stone base color. Do not try to solve both at once by adjusting exposure
- Jagged shadow edges: shrink the shadow projection area and raise the shadow resolution. Thin sheet elements cast shadows from both sides

## 5. Windows

- A window frame is a three-step molding, not a flat board; the center mullion is more than twice as wide as the sides
- Glass must not be gray-green, nor pure black. A dark base plus a layer of reflection of the trees opposite, which moves with the view angle
- Size the tree reflections for the viewing angle of one window; too large looks like clouds, too small like noise
- Air conditioners, boarded panels, louvers and curtains are the details that make this building recognizable; write them window by window from the photos, not at random

## 6. Common picture faults

| Symptom | Cause | Fix |
|---|---|---|
| A column of dirty spots at a wall corner | The stone blocks of the two walls overlap exactly at the corner, and the shading calculation is buried | Stagger each side by 3–4 mm |
| A black gap along the window frame | The side of the stone does not extend behind the frame | Extend the side stones 15 cm further in |
| Shadows look like openwork flowers | The roll is not capped, or a thin sheet casts shadow from one side only | Cap it, and cast shadows from both sides |
| Page goes white | Blurring hundreds of thousands of strokes one by one; the GPU cannot take it | Blur the whole image once after everything is drawn |
| The whole entablature below turns black | The cornice moldings project too far in layers and block the sun | Pull in the cornice profile first; do not adjust the lighting |
| Model generation time swings between long and short, as if hung | The computer is asleep and the process is barely running | Compare the process CPU time with elapsed time; use `caffeinate -i` while generating |
| Model generation gets slower and slower | Every added stone rescans all the stones | Compute the vertices of each block directly |

## 7. Order of work

1. List the parts before starting. Working without a list is sure to miss things (the first time missed the meander band, the roundels, the air conditioners and the louvers)
2. Match position first, then recesses and projections, then light and shadow, and color last. Doing it in reverse means rework
3. In each round, look from at least three distances: the whole, one bay, one element
4. Change only the items on the checklist, and afterwards write on the checklist what is still missing
5. Do not say "it matches" without checking item by item

## Recipe for buildings in bulk (2026-12-23)

- **Classify first, then assign a recipe**: the type is set when the map is compiled (`factory/describe_buildings.py`), and the recipe in the web page draws random numbers by building number (`src/world/buildings/recipe.ts`), so the same building is the same every time
- **Do not use the edge height measured by the laser scan directly as eave height**: on a pitched roof, measuring slightly in from the edge reads high. Use the median roof height minus half the roof height difference
- **Split pitched roofs into rectangles**: find the largest rectangle first, then add the wings. The end of a wing that runs into the main roof must not get a gable or fascia board, or an extra slanted line appears on the wall
- **A tower stacked on a roof is not the ground floor**: give storefronts, doors and porches only to the floor that touches the ground
- **Remove tree canopies before taking roof color from aerials**: when trees cover most of it, better not to take a color at all
- **Cut holes in the wall for distant windows; do not stick them on the outside**: depth precision is not enough at a distance, and stuck-on windows flicker
- **When frame rate drops, measure by part first**: this time new buildings were thought to be the slowdown, but measuring showed most of it was trees. It returned to 60 fps only after adding a third tree level beyond 420 m

## Slopes, doors and signs (2026-12-23, reworked after the user pointed them out)

- **A correct total drop does not mean a correct slope**: the west side of `Old Capitol` drops 13 m in total, which had long been right, but the retaining walls and steps were smoothed into one incline when the map was compiled. Where there are retaining walls, look at cross-sections of the laser point cloud and layer by elevation (plaza −0.8, middle level −1.5, lower walkway −3.0, lawn −3.4); looking only at the height difference between the two ends is not enough
- **Method**: `terrainCuts` in `school.json` digs that patch of ground lower, then a separate model builds the platforms, steps and railings (`schools/<school>/landmarks/westTerrace.ts`)
- **Done only when it can be walked**: in the test, have a person walk from the plaza down the steps on both sides to the lawn, and confirm they cannot fall off the curved wall
- **Ordinary steps follow the ground**: the height of each step comes directly from rounding the ground height at that point, not from a straight line between start and end, or the middle floats or is buried in earth (`src/world/stairs.ts`)
- **Crafted buildings also have to be compared with photos item by item**: the ground floor of the two buildings on the west side had been made 9.7 m, about 6 m in the photos; window spacing of 3.5 m should have been 4.2 m; there was not a single door. The photos had been on hand all along; they had not been checked item by item
- **The four sides of a building differ**: `MacLean Hall` and `Jessup Hall` have round columns on the west side and square pilasters on the east; the doors are in the 4th and 12th bays on the east side, and in the middle of the west side are three arches
- **Doors with no source get a uniform treatment**: campus buildings get a projecting porch in the middle of the side facing the street, with its elevation taken from the ground outside the door, and the windows it covers are removed. The position is a guess; correct it from photos when crafting the building
- **Signs**: put up only those actually seen in photos or Street View, with position and evidence written into `signs` in `school.json`; the program does not put up signs on its own. It once automatically gave every university building a sign, and only 14 of 133 had any evidence. Sign text is generated only when you walk within 70 m, to save video memory
- **Measure sign positions from Street View**: `fov` is the vertical field of view, focal length = half the frame height ÷ tan(fov ÷ 2); measure a bearing from each of two points, and where the two lines cross is the position. Seeing which side the stone edge is on tells which face is the front (seen from the front, the stone edge is on the left)
- **Check machine load before measuring frame rate**: when other programs fill the CPU, absolute frame rates are unusable; switch to toggling items one by one at the same moment and comparing

## Buildings that step down a slope (2026-12-23, pointed out by the user with `Seamans Center`)

- **If a slope "looks wrong", check the buildings on it first**: ground elevation differed from official data by only a few centimeters; the error was in the buildings. The roof of `Seamans Center` steps down the slope in three levels, but the whole building was pulled to one height, adding three floors on the west and blocking the slope from view. 106 buildings had the same error
- **Cause**: the median of roof edge heights was used as the height of the whole building, which raised the low part
- **Method**: start from the lowest roof level with a large enough area and stack upward level by level (`lowest_level` in `factory/tiers.py`); when an upper wall is close to the outer wall, snap it to the outer wall line
- **The main entrance may be on an upper level**: the low part is buried in earth on the uphill side, and the door has to open in the upper wall (`withHillsideEntrance`); when choosing the door, prefer walls close to the street, or an inner courtyard gets chosen
- **A user's lived memory is the best test**: one sentence, "three floors are inside the slope", converts into a height difference to check. The memory stays only on the local machine; documents record only the numbers that were verified

## Large buildings on a slope must be crafted from photos (Seamans Center)

- **Look at photos before starting**: one building is assembled from five sections of different periods (the old stone building, the `Mechanical Engineering` wing, the modern building, the glass hall, the raised addition), and a generic recipe would give only one uniform wall. The photos are in `data/raw/photos3`, with sources and licenses in `sources.json`
- **The laser scan sees only roofs, not overhangs**: measured by its roof, the addition is one continuous strip, but in fact the north section has two floors and the south section three, and you can pass underneath. Any building with an overhang, a passageway opening or a glass hall must have frontal photos
- **There must be things behind the glass**: build the study room, the building-name wall and the intermediate floor slabs, and only then does clear glass look real; dig the terrain lower for the indoor floor, or grass pokes through
- **Measure section sizes with the laser height map**: overlay the outline on a height map with one cell per meter and split it into rectangles of equal height, without relying on aerials, where tall buildings lean
- **Windows are fixed to floors and do not follow the ground**: clip the part buried by the slope, and if less than 0.9 m remains, open no window. Then, going down the slope, the floors come into view one by one
- **Pitfalls hit**: measuring the ground only at the middle of a window leaves the uphill corner of a wide window buried, so measure both ends; an upper volume must not carry a foundation, or it covers the windows below; before overlaying, check the aspect ratio of the aerial, because a wrong ratio puts the outline on another block

## `University Capitol Center`: the door with no photo (2026-12-23)

- The door facing the engineering building has not a single public photo, but it is on the floor plan the university publishes. The plan gives the door's position, width and how deep it is set back; the door on the other side of the same building has a photo and the same shape, so it was used to set the style. **When no photo can be found, look for the floor plan first, then see whether the same building has a matching one**
- Converting the floor plan to meters: set the scale with two known wall corners on the outline, then check with a third corner. Measure depth from the wall the doorway is in, not from the outermost corner (the first version set it back 3 m too far because of this and was stopped by a test)
- When the user says "this door", first confirm which side it is on. The side with the most photos is often not the side the user remembers
- Brick on a slanted wall gets stretched. Lay flat materials along the true direction of the wall, using the `planar` list of `createMeshKit`
- The doorway was made into a shared part: `src/architecture/recessedEntrance.ts`
- **After the user sent two Street View pictures, half of the guessed part was wrong**: the long wall actually has a row of windows and four loading bays, there is a sign with blue lettering beside the door, and the north section has a second door (`International Programs`). A matching part can set the style, but it cannot settle a whole wall
- Solving the camera from a Street View screenshot: two known wall corners plus the roof line give an error of a dozen or so centimeters. Window spacing of 3.23 m and column spacing of 9.7 m were both read this way
- Recessed parts need double-sided materials, or they look empty from the side; pave from the wall base to the road edge, or grass pokes through

## Joining: how steps and platforms meet buildings and the ground (2026-12-23, the platform on the west side of `Old Capitol`, pointed out by the user)

- **Digging the terrain lower collapses about 2 m further out**: the ground in the picture has one cell per 2 m, and the edge of a pit drags the neighboring cell down with it at a slant. A slab laid over it has to extend 2.5 m beyond the pit on every side and bury into the undug ground, or the edge floats and shows its side
- **The platform must run all the way to the wall base**: check cell by cell in the laser point cloud how far the flat ground extends; do not estimate from the width of the steps. A gap left between the building and the steps is bound to show
- **Where two pieces of ground at different heights meet, there must be a wall, railing or slope between**: the point cloud there has a row of points 0.3 to 1 m above the ground, which is the wall top or railing
- **The ground under and around slabs must be marked as paving** (`pavedAreas` in `school.json`), or grass grows out of the slab, and the slab edge and lawn intersect in a sawtooth
- **How to check**: walk a circle along the edge of each slab and see whether the drawn ground is higher than the slab surface; this is now a test

## Stone balustrades (2026-12-23, west side of `Old Capitol`, photos 27, 35, 37)

- **Shared part**: `src/architecture/balustrade.ts`. Use `addBalustradeRun` for straight runs, `addBalusters` to place balusters equally spaced along a polyline for curved runs, and `addPedestal` for piers
- **Read five things from the photos**: the baluster profile (the belly is in the lower third), the square blocks above and below the baluster, the sunken frame of the pier, how many layers the coping has, and whether the wall below the pier is layered
- **Do not assemble a curved wall from straight segments**: the outer side of the joints opens into black gaps. Sweep the cross-section along the whole arc and make it one piece
- **Curved faces must be smooth**: `sweepGeometry` automatically treats a polyline with turns under 20 degrees as an arc, laying stone joints by arc length; turns over 20 degrees stay sharp. Divide an arc into at least 24 segments
- **The sunken frame must be deep enough**: a 3 cm recess cannot be seen in the picture; 5.5 cm is needed for a shadow
- **The relief of stone shows mainly through grime**: facing the light there is no shadow, and deepening alone is useless. In the photos, under the coping and along the top of the sunken frame are black. Mark where grime collects with `withGrime(geometry, position => 0 to 1)`, and `weatherStone` darkens it automatically; heaviest on the top edge, next on the sides, lightest on the bottom edge, none at the wall foot
- **Small parts use whole stone**: the wall texture has a joint every half meter, which looks very fake cutting across piers and balusters. Mark parts `"whole"` when adding them and use `createWholeStoneTextures`; walls, copings and steps still use the jointed one
- **Walls and piers must penetrate each other**: two segments each compute their own start, and a gap is easily left between. The test fires a row of horizontal rays from outside, one every 5 cm, and all must hit the wall

## Street edges and markings (2026-12-23, worked out on `Capitol Street`)

- **Rough ground: check the rules first, do not swap textures first**: all three original faults were wrong rules. Everything under a tree canopy counted as grass, so clumps of grass grew on the street; concrete roads and sidewalks counted as one class and merged into one sheet; edge lines came from a blurry image
- **Store "how far from the edge" in the image, not "whether it is"**: at the same 0.5 m per pixel, the former is a clear line up close and the latter is mush. The kerb also takes its outline from the same data, so it cannot be offset from the road surface
- **Ground hidden under a canopy counts as the visible ground beside it**; only if too far away (6 m or more, inside woods) does it count as grass
- **Rounded street corners**: add rounding only where two roads of different directions cross; it cannot be done on the whole map at once, or narrow central medians get filled in
- **One street is often stored as several segments**: judge an intersection by whether directions differ; looking only at "how many lines meet" breaks the yellow line for no reason
- **The kerb needs no terrain change**: the terrain mesh has one cell per 2 m and cannot make a 15 cm step. Stand a strip of stone at the road edge and join it back to the ground behind with a gentle slope, using the same ground material, and no seam shows
- **Lines stuck on the ground must take their height from the drawn triangles**, not from finer measurements, or one stretch floats and another is buried
- **Concrete road surfaces cannot use an enlarged sidewalk texture**: the scratches become a meter long. Use asphalt grain with concrete color
- **Make chunks large**: cutting streets into 110 m pieces is slower than 160 m pieces; the finer the cut, the more objects to manage each frame. Measure before deciding how fine to cut
- **Draw paint wear only up close**; far away it makes solid lines look dashed

## Random numbers: each thing uses its own (2026-12-23)

- With one random sequence that everyone takes from in turn, taking one more earlier changes everything after. It showed as changing one building and distant trees changing color
- Use `createRandomStreams(seed)` in `src/random.ts` and take by name: `streamOf("river")`. A new system gets a new name; do not borrow another's
- Things placed in bulk take by their own position or number: `streamOf(`tree ${x},${z}`)`. Add or remove one and the rest do not move
- This way every change in before-and-after pictures comes from the current change

## Roof height: remove the trees first (2026-12-23)

The code is in `factory/roof_cover.py`, usable as is for another school.

- **The laser can pass through leaves**: in one cell the high point is the canopy and the low point is the roof. When the difference exceeds 1.5 m, use the low point. Look only at points more than 2.2 m above ground, or the wall base gets taken
- **Canopy too dense to see through**: the roof of a small building will not be higher than the middle of the roof surface by more than "half the building width plus 2 m"; fill the excess from the surrounding roof. Churches are excepted
- **Tall buildings get hit by mistake**: glass and outer walls can reflect false low points. Anything taller than 28 m cannot be a tree; a large building where more than 20% "lets light through" is not a tree either
- **Removing one error exposes another it was hiding**: once the trees were gone, pitched roof tops were treated as "another level on top", and porches pulled the eaves down. So every time the map is rebuilt, compare eaves, roofs and levels building by building, before and after; do not look only at the target number
- **Photos can serve as the reference answer**: counting floors from photos and then calibrating the eave algorithm is more reliable than tuning parameters by feel
- Aerial green is not much help in judging trees on roofs: among the small buildings that stick up, more than half the roof surfaces have almost no green

## The shape of pitched roofs (2026-12-23)

Code: `factory/roof_form.py` judges, `src/world/buildings/pitchedRoof.ts` draws.

- **Fit models to the whole roof surface**: try a gable, a turned gable and a hip roof in turn, and the one with the smallest error wins. Looking only at the two ends of the ridge does not work: map outlines include porches, and the ends often fall on a porch
- **Choose the scoring for the question**: when judging ridge orientation, ignore the worst quarter (porches); when judging a hip roof you cannot ignore it, because what gets ignored is exactly the slopes at the two ends, so instead cap the error at 1 m per point
- **When unsure, keep the gable**, and change the verdict only when clearly better (error below 73%). When there is a photo, write `"roof": "hip"` or `"gable"` in `looks`; the photo takes priority
- Results of the automatic judgment against photos: 1 of 8 gables wrong (`110 East Bloomington`), 1 of 5 hip roofs recognized, the rest relies on photos
- **A wing roof stops at the main ridge**, or it pokes out of the slope on the other side

## Unlit walls: what is missing is light reflected from the ground (2026-12-23)

- Symptom: unlit brick walls look bluish and blackish. In photos, brick that is likewise unlit is warm brown
- Cause: the sky image has only sky. Half of a vertical wall faces the ground, the sunlit ground reflects warm light up, and the picture lacks that half
- Method: in daytime add a hemisphere light that shines only upward from the ground (`DAY.fill` in `atmosphere.ts`), with the sky half set to black to avoid brightening twice
- **Do not rescue it by raising exposure or ambient light**: then sunlit faces overexpose and shadows turn gray and blue
- Measure before tuning: find an official photo of a fully unlit side, measure the wall brightness, then try three intensities and take the closest. Shadows in photos are dark to begin with, about one third of the lit part on the same brick wall; do not raise them until they look comfortable

## Roofs with unusual shapes: fit the laser first, then look at photos (2026-12-23)

From the eight-petal folded-plate entrance hall of `Stanley Residence Hall`.

- At first glance I got the positions of peaks and valleys in the photos backwards (thinking the sharp points were in the middle of each side). Grouping the raw laser points by angle made it clear at once
- Method: write out the formula of the roof (center, mid height, slope of ridges and valleys, rotation angle) and fit it to the raw points. A median error of 0.05 m means the shape was guessed right; if the error is large, try another shape instead of forcing the tuning
- For a regular symmetric building, solving the camera from a photo has several equally good solutions. Use something asymmetric nearby (stairs, the wall corner of the next building, a tower) to pick the single one
- Once the camera is solved, the height of any line in the photo can be computed, for example the top of the wainscot at 5.5 m
- Part: `src/architecture/foldedPavilion.ts`; number of corners, ridge and valley heights, projection and wainscot are all parameters
- When a generic volume overlaps a crafted part, remove the crafted piece from the outline in `outlines` in `school.json`

## Pitched or flat roof: measure the flat area, not the steep area (2026-12-23)

- **Lesson**: the old rule counted "whether more than half the cells are steep enough", missed all the low-slope apartments and drew them as flat-topped boxes; moving the data by 1 m flipped more than a hundred buildings
- **Method**: fit a plane to each cell within 5 m around it; a slope under 0.12 counts as flat; if less than 40% is flat, the roof is pitched. Flips were cut by half
- **Measure the slope too**: with the pitched roof judged right but drawn with a fixed slope, gentle roofs become sharp. `roofPitch` is the measured median of each building
- **How to choose a metric**: do not look only at stability. Draw the buildings on which several rules disagree into one sheet (aerial, height, hillshade, section), mark true or false by eye, then count which gets more right
- Using detached houses and shops as references is unreliable: the back half of many shops really is pitched

## A thin bright line on a wall: suspect a gap first (2026-12-23)

- From afar it looks like a reflection or a molding; only on walking to the wall base and looking up do you find you can see the sky: the upper level is wider than the lower, and the overhang has no underside
- **How to judge**: move the camera closer, tilt up 25 degrees and take another shot. A gap gets wider, a reflection does not
- **Rule**: for all stacked volumes, every block must carry its own underside; the test checks every level of every stepped building

## The same kind of part must be sized to the building (2026-12-23)

- One nameplate size for the whole campus is just right in front of a large building, but in front of a small house it is taller than the door
- Buildings with a front under 30 m and height under 9.5 m use a 0.52x low sign, preferably placed by the road about 7 m from the wall
- For repeatedly placed parts such as street lamps, steps and entrances, pick the largest building and the smallest building for each and look at both

## When one building looks odd, first count how many on the whole campus (2026-12-23)

- `Kuhl House` had no door, thought to be an isolated slope problem; counting showed nearly three hundred buildings with no door or storefront, and more than three hundred others with doors floating at windowsill height
- **Method**: write a script that classifies each building as "none, buried, floating, normal" and counts them; count again after fixing; finally keep it as a test
- Doors and windows cannot share one line's height: windows follow the floors, doors follow the ground in front

## A building has several "grounds" (2026-12-23)

- A building's `ground` is a low point inside the outline, and the sidewalk in front of the door is often 0.4 to 0.7 m higher; everything along the street (storefronts, garage doors, shop doors, signboards) is computed from the street-side ground, not the building's `ground`
- The rule "delete if buried" silently eats whole storefronts. Every rule that deletes things needs a test that counts across the whole campus (`campusDoors.test.ts`, missing-door limit 2%)

## How to assemble a shopfront (2026-12-23)

- All the parts are in `src/world/buildings/shopfront.ts`: `withShopDoors` gives one door for every five storefront windows, the door takes the left side of one pane, and the rest is left as a narrow window; `planFascia` computes the position of the fascia band, shared by drawing the band and writing the shop name
- Shop names are in `src/world/signs/shopNames.ts`, and text is drawn only when you come within 90 m. Write only names that are in the map; those ending in `Building` are building names and are not written; with no name, leave it blank, do not invent one
- Awnings are computed by whole storefront windows, and a door and the narrow window beside it share one (`awningSpans`)

## Entrances depend on the era (2026-12-23)

- `entranceStyleOf` (`src/world/buildings/entrance.ts`): 1945 and earlier use a stone doorframe, 1946 to 1989 a flat concrete canopy on thin steel posts, 1990 onward a glass vestibule; with no year, sash windows count as old, curtain walls, vertical strip windows and metal walls count as new, and the rest as the middle group
- The evidence is directory photos: `Medical Laboratories`, `Daum Residence Hall`, `Bowen Science Building`, `College of Public Health Building`, `Petersen Residence Hall`; the test names these buildings
- The `metal` material has the corrugation of wall panels; small parts such as thin frames, thin plates and handles use `paint`

## Use and size are two different things (2026-12-23)

- Not every building the university owns is a teaching building: ones like `128 Grove St.` are bought houses. Look at size first to set the scale of doors and windows (`isCottage` in `recipe.ts`); name and use only decide whether to put up a sign
- Pitched or flat roof still uses the measurement, not the residential default

## Roof and walls do not line up (2026-12-23)

- The roof is assembled from a few regular rectangles while the walls follow the real outline, and a difference of a few tens of centimeters shows the sky. Leave the roof alone and extend the walls up to the underside of the roof (`underRoof.ts`)
- The first version of the test passed completely, but the gap was still in the picture: the area near wall corners was mistaken for a gable and skipped. **Even when the test passes, go back and look at the picture where the problem was first found**
- For gables, position alone is not enough; also check whether the wall is perpendicular to the ridge
- Counting gaps across the whole campus: fire a horizontal ray from 6 cm above the wall top, and passing through means a gap; first exclude points that fall within the roof slab thickness, or false alarms are over 90% (only 28 of 839 were real)

## Sports venues (2026-12-23)

- A plain wall is only a placeholder. Once a photo is found, take the building name out of `types.venue` in `school.json` and write one line in `looks`, and it gets doors, windows and signs the way school buildings do
- Two window types common in venues: `high` (one row of windows on the top floor only, solid wall below), `hall` (solid wall on the ground floor, one sheet of glass above)
- **When spikes grow out of a roof, first check in photos whether it has exposed steel trusses**: the laser hits the trusses and they are taken as roof surface. Write `roofScan` in the look: `none` means the roof does not use laser data, `tiers` keeps only the large sections; draw the real trusses with `roofTruss` (spacing, height, color)
- The project pages on architects' websites have the most complete photos; search "building name + architect" first

## Modern buildings with curved cantilevers (2026-12-23, `Hancher Auditorium`)

- The laser scans from above and sees only the outermost outline, so it cannot show how far things project or where they overhang. For such buildings first find the **ground floor plan and sections**: architects' project pages, ArchDaily and Archello often have them
- Drawings without readable dimensions can still be used: set the scale of a section with two heights measured by laser, then check with a third; align a plan to the map outline with three or four corners and look at the remaining error
- The dashed line on a floor plan is the edge that projects above, the solid line is glass
- Break the whole building into "a band + recessed glass" stacked repeatedly: write one outline, one bottom height and one top height per floor, not one solid volume
- The outline has a point only every dozen or so meters, and drawing it directly shows kinks. `smoothOutline` rounds only gentle bends and keeps sharp angles over 35 degrees
- The glass must be clear, with a ring of warm-lit inner wall behind it and the soffit used directly as the ceiling, so that at dusk it glows as in the photos
- The shades of the steel panels differ only very slightly (brightness 80 to 83); a difference of 8 looks like stone
- **When you see a thin gap, compare with photos before changing anything**: the orange crescent gap seen from the riverside is the soffit of the upper level, and it is in the photos too; I first changed it as clipping, then reverted

## A roof wrinkled like sheet metal (2026-12-23, `Lindquist Center`)

- Roof wrinkles are mostly not reflection error: first print the laser heights as a table of numbers on a 5 m grid, and the three flat sections are obvious at a glance
- To judge whether a raised area is really a section of the building, compare **its own lowest level** with the edge step, not the higher part of the whole area, or a two-level setback is rejected entirely (`factory/tiers.py`)
- After changing a generic rule, list which buildings on the whole campus changed, before and after, and check one by one whether they got better or worse
- A new test must be run once under the old rule and seen to fail; this time the first version of the test passed before the change, which amounts to no test

## Cross-gabled roofs (2026-12-23, `Hawkeye Indoor Track Facility`)

- Several red ridges crossing in the laser image with a row of green valleys along the wall is a cross gable. Only three heights are needed: valley, gable peak and center, plus the number of cross ridges
- Fit the formula to the laser data first and write the model only when the error passes; for this building 97% of points are within 0.28 m
- Write the roof height as a single function (`roofHeightAt`), and take the tops of walls, glass and brick piers from it, so no gap opens between roof and walls
- For repeated decorative panels (diamond lattice), count the rows and columns in the photo instead of sizing by feel; the diamonds must meet tip to tip, and too much empty space does not look right

## Large buildings assembled from several volumes (2026-12-23, `Hansen Football Performance Center`)

- In `roofs.i16`, places already split into sections get flattened and cannot be used to measure height; to measure a crafted building, go back to the raw laser data (`survey.read_cloud`) and take the highest point per 1 m cell
- First print the laser heights and the aerial as two images at the same scale, and read volume boundaries straight off them: corner coordinates, eaves, ridges, parapets
- Where the roof edge and the wall edge do not coincide is an overhang: subtracting the two images measures how far it projects, and also shows whether it is slanted
- Architects' axonometric drawings have no dimensions, but window positions can still be laid out by proportion
- Team logos are trademarks and are not drawn; plain lettering can be made

## Exposed steel trusses and repeating grids (2026-12-23, `Carver-Hawkeye Arena`)

- Run `factory/building_scan.py` first when starting; in seconds it outputs two images at the same scale, from which volumes, elevations and overhangs are read directly
- Do not eyeball grid spacing and direction: project the high laser points into rotated coordinates, sweep angles and spacings, and take the set with the strongest repetition. Here that gave 9.1 m and 20.3 degrees
- Separate the small corner volumes by laser height, then trace their outlines; more accurate than estimating from photos
- Building shapes are often centrally symmetric, so measuring half lets you check against the other half
- For additions, look for the project pages of the architect and the curtain wall company, which have frontal photos and material names

## Old stone buildings with towers and round turrets (2026-12-23, `Johnson County Courthouse`)

- For old public buildings, check the Wikimedia Commons category page first: there is often a full set taken on the same day, covering all four sides and details, and the API fetches them all at once
- For a small building, print laser heights cell by cell as a table: ridges, slopes, turret centers and tower sides are read by counting cells
- Measure the levels on a tower from photos: first set the scale with the tower width from the laser, then measure down from the tip
- The historic register nomination form states the stone, roofing material and period, which is more reliable for color than looking at photos
- Break a complex roof into several "four corners plus one ridge" blocks that interpenetrate, with no need to compute intersection lines
- Turrets use 18 faces, with windows on some of them, and look round even up close; eaves and cone roofs use 32 faces

## Plant rooms and spikes on flat roofs (2026-12-23)

- Laying laser data directly as the roof surface turns plant rooms into tents, and a strip bleeding in from a tall neighbor becomes spikes several meters high. Method: first remove the neighbor's part (`without_next_door`), then recognize each block that stands more than one meter above the roof and replace it with a box (`factory/roof_boxes.py`, `src/world/buildings/roofBoxes.ts`)
- Remove thin tall things (masts, branches) outright instead of drawing them as boxes; keep gentle slopes as the laser has them
- Keep boxes at least one cell from the outer wall, or they hang outside the wall. Small ones use light gray metal panel; those over 160 square meters use the building's own wall
- **Data for the picture and data for judgments must be stored separately**: feeding the flattened `roofs.i16` to the pitched roof judgment fails to recognize any pitched roof like `Danforth Chapel`. Judgments always read `data/raw/<school>/roof_scan.i16`
- When changing data for the whole campus, back up `map.json` before the change, and afterwards compare fields building by building; it is done only when only what should change has changed
- When you see something odd in a screenshot, first check whether the camera is standing inside a building

## High sections sticking out past the outer wall (2026-12-23)

- Snapping only the corners to the outer wall line is not enough: the straight line between two corners cuts across a recess. The stretch that steps outside must follow the outer wall (`kept_inside` in `factory/ring_fit.py`)
- When a wall line and the outer wall differ by only a centimeter or two, intersections get missed, so outer wall corners lying on the wall line also count as dividing points
- For rules that change only outlines, try them directly on the existing `map.json` first, with results in two seconds; rebuild the map once they are right
- A new test that passes on the first run tested nothing; switch to the kind of shape that actually went wrong

## Doors at the end of driveways (2026-12-23)

- Where the end of a `service` driveway in the map lands on a wall is the position of a garage door, loading bay or boathouse door, with no need to guess (`factory/gates.py`). Those running along the wall do not count; through a parking ramp, open one for entry and one for exit; through an ordinary building, treat it as a drawing error
- Which wall level the door is drawn on depends on the ground height of the driveway (`src/world/buildings/gates.ts`): lower than the first floor is an underground garage, opened in the foundation section; higher than the ground floor opens one level up
- When the main entrance and a garage door compete for the same spot, move the garage door aside, at most 3 m
- A campus-wide rule comes with a campus-wide test (`campusGates.test.ts`) that on failure lists which building, how high the ground and how high the wall, so the cause of the miss is visible at a glance

## Lit windows at dusk (2026-12-23)

- The integer part of the texture coordinate is "which room", the fractional part is "position within the room" (`src/architecture/windowRooms.ts`). The shader rolls dice per room to decide whether it is lit and what color, with no need for a separate material or light per window
- Glass wider than 4.6 m is split automatically into bays of 3.6 m; the glass and curtain of one window use the same room, so they light up and go out together
- A whole window lit evenly looks like pasted white paper: make the top bright and the bottom dim, darken both sides, and lean the color toward orange; the picture washes out bright colors, so the color must be richer than what you want
- On a new crafted building, naming the glass material correctly gives it lights

## Stadium stands (2026-12-23)

- Laying the point cloud directly as surfaces turns railings, people and the scoreboard into spikes. Read a section for stands (median height per meter from front edge to back edge), record it as a few break points, then let `addSeating` make the steps
- Stands shaped as a polyline are split into blocks along the bends of the back wall, and adjacent blocks share the corner edge, so no cracks appear
- When a place consists of several buildings, write `madeOf` in `places.json`, and all count as crafted
- The ground under the stands pushes up through the seats: `under_stands` in `survey.py` presses it to 1.2 m below the seats
- The test compares laser heights at a dozen or so points directly against seat heights, so a missed block is found at once (this is how the middle section of the north stand was caught)
- Check the year of photos first: the north stand was rebuilt in 2019, and earlier photos cannot be used
- Do not run three or more browsers at once for photos and patrol; the GPU drops frames, and the errors look as if the model is broken

## Skywalks and annexes (2026-12-23)

- Buildings with no name cannot be classified by area alone. Look at map tags first: `man_made=bridge`, `corridor`, and `layer` greater than 0 are all elevated; then look at neighbors: one that shares a wall with a large building is an annex, not a house
- The laser can verify whether it is elevated: if the outline has both large areas of ground returns and roof returns, with the middle nearly empty, it is a skywalk; if every meter in the middle has returns, it is a solid building
- The skywalk's walkway is also a line in the map, and unless removed it draws a second bridge inside the building
- Columns must be computed where the roads are known (`factory/skywalks.py`); if a road is in the way, move along the wall, and if it cannot be moved clear, do not place it
- When floating frames or broken thin lines appear in the picture, first check whether the camera is standing inside a building. `pnpm shots` now warns about this

## Canopies and shelters (2026-12-23)

- The map tag `building=roof` is a flat canopy, `amenity=shelter` is a park shelter, and the two cannot share one look
- The canopy surface scanned by the laser mixes with the buildings and trees above, so take the median roof height and draw it as a flat slab, without the scanned undulation
- Everything elevated (skywalks, canopies, shelters) must be walkable underneath, decided uniformly by `blocksWalkers`
- A small lamp lights up at dusk by writing a piece of glass with `LAMP_UV`; no extra light source is needed

## Folded concrete buildings (`Hardin Library for the Health Sciences`, 2026-12-23)

- When a building looks wrong however windows are added, find photos first: not looking right is often a wrong shape, not missing windows
- The `named-building` pages of the university's facilities office have large photos of the main entrance, clearer than the directory images; library and archive pages often have old photos from completion and elevation drawings
- Read a row of laser heights 0.7, 1.7 and 3 m in from each outer wall, and whether the wall top is flat, folded or slanted is visible at a glance; the average height of the whole building does not show it
- Solve the camera position from a photo: measure the horizontal position of a few wall corners in the photo, convert to angles, and match them to the corners on the map. This determines which side the photo shows and which inside corner holds the main entrance
- The end of a walkway is a door. Walkway endpoints in the map and photos corroborate each other
- The concrete texture itself is yellowish, and multiplying it by a color taken from the photo turns it cork-colored; shift the base color toward gray and add a few horizontal joints, and it looks like cast-in-place concrete
- Run at most one photo program at a time: with three started together the pictures are all white, and it is not the model being broken

## Where the door opens (2026-12-23)

- Evidence has four grades: verified by photo or text (`knownDoors`) > entrance point marked on the map (`entrance`) > walkways and steps that reach the wall > guess toward the nearest road
- At first doors were guessed from roads only, and among 52 Iowa buildings with evidence, the main entrance had been guessed wrong by 6 m or more for 42. For a new school, take entrance points first, then walkways
- A building has only one main entrance (the house number follows it); the rest are side doors
- When a building has been renamed, search the old name by address: `Graduate College Building` is the old `Art Building`, and only the old name finds the photos

## The old Art Building (2026-12-23)

- A photo facing the elevation head-on can serve as a ruler: divide the elevation width on the map by the pixel width to get pixels per meter, then measure the heights of doors, windows and stone lines; finally check against the laser eave height, and use it only if the two differ by less than 0.2 m
- When adding a stone doorway with an opening in front of a wall, leave an equally large hole in the brick wall behind, and break the horizontal stone lines on both sides of the door, or you see brick in the opening
- When a building is made of many flat-topped blocks, first tabulate the top height of each from the laser data, then write the model; low connecting corridors are the easiest to miss
- Old photos taken from indoors looking out show latticework and door divisions more clearly than those taken from outside

## Pappajohn Business Building (2026-12-23)

- Small squares jutting out one meter at intervals along the map outline are mostly corner towers; after checking against aerials and the laser, use the projecting corners directly as tower positions
- When a building's walls have a fixed rhythm, first write "how one stretch of wall divides into bays", then list the start and end of each stretch; then 18 stretches have only one method
- A projecting tower must have its sides built from ground to top too, or a strip of sky leaks through when viewed at an angle; head-on viewing does not reveal it, so look from the corner
- When tuning stone with a colored texture, make the tint much paler than the photo; the texture itself is already yellowish

## Brick walls too dark overall (2026-12-23)

- Compare color on faces lit the same way: measure both the photo and our picture with `factory/wall_colors.py`, comparing only the `sunlit` column. This time the photo was `#9a6d5c`, and after the change it is `#886352` to `#9d6753`
- If the sunward face matches but the shaded face is still dark, the problem is the sky light; do not tune the brick color again, or the sunward face becomes too bright
- Brick color is darkened and then desaturated before it reaches the picture; before changing the default color, look at these two steps, and do not compare photo colors directly with the numbers in the code
- Buildings whose category was filled in by hand were once skipped by the image fetch tool as "known", and as a result some twenty of the most famous had no photos. "Filled in" does not equal "filled in from a photo"
- A script that recomputes the map must give the same result when run twice in a row; this time the second run lost one door, because the outline had already been replaced

## Shaded walls too dark (2026-12-23)

- Measure before tuning: box a patch of shaded wall and of sunward wall in the photo and compute the brightness ratio; do not include windows in the box, and do not box obliquely lit faces, both of which distort the ratio
- A wall in daytime has three sources of light: sun, sky texture, ground bounce. A shaded wall gets only the last two; tune `skyIntensity` and `fill` in `DAY` in `src/atmosphere/atmosphere.ts`, and do not touch exposure, or sky and grass change together
- After tuning, look at three things together: shaded brick wall, sunward brick wall, porch shadow of a white stone building. If the shadow depth is gone, you have overdone the fill
- Daytime and sunset are two sets of parameters; after changing one, shoot the other too to confirm

## One building with a high and a low section, each with its own roof (2026-12-23)

- Judge pitched roofs by "section", not by "building": a pitched main building with a flat annex is common. The method is in `factory/tier_roofs.py`, the result is stored in the `slope` of each section, and drawing uses it automatically
- The raised sections in `roof_scan.i16` have been wiped to ground height and cannot be used to measure the roofs of these sections; measure the raw laser data when `survey.py` splits the sections
- Telling pitched roofs from plant room clutter: it is pitched only if over 60% of faces have consistent slope and there is almost no flat part. Looking only at "is there any slope" counts all parking ramps and equipment rooms; this time there were more than 50 false alarms
- Photos take priority over the laser: if `roof` is filled in `looks`, follow it, for flat and pitched alike
- When tuning the criterion, first store the raw height of each section in a file, and repeated trials take only one second; do not rebuild the map after every change
- Push the eave back to the wall edge before using it: what the laser measures a meter or more inside the wall is already high, and the slope gets pressed lower with it

## Window glass black in daytime (2026-12-23)

- In three.js the material's `envMapIntensity` has no effect on `scene.environment` and is overridden by `scene.environmentIntensity`; writing it is the same as not writing it, with no error. It works only when `envMap` is set on the material itself
- Tune glass reflection with the `ior` of `MeshPhysicalMaterial`. An ordinary material reflects only 4% head-on; double glazing has four surfaces, about 15%; set it by the real reflectance, no tuning by feel
- Uniformly use `createWindowGlass` in `src/architecture/windowGlass.ts`, passing only the base color; night lighting is recognized by material name, so creating your own material misses the light
- If a parameter is changed and the picture does not change, first check in the renderer source whether it is used at all, then keep tuning

## Does an old teaching building look right at a glance (2026-12-23)

- Look at four things first and add them in this order: roof gables, number of floors, the wide frieze band under the eaves, which side the door is on. With these four right it is recognizable; window hoods and carving come later
- Count floors from photos and do not trust the default floor height. A floor in an old building is often 5 m, and the default 3.9 m draws two extra rows of small windows
- Gables need no per-building coordinates: wall segments that stick out furthest and are 5 to 14 m wide are gable positions, found automatically by `src/world/buildings/projectingGables.ts`
- In high sections split out by the laser, places that run along the outer wall must use the corners of the map outline (`follow_ring` in `factory/tiers.py`), or a wall segment projecting one meter is flattened or slanted

## Adding styles to a batch of old buildings together (2026-12-23)

- First lay the photos of buildings of the same kind into one large sheet, find the one thing they all lack, make it an option, then fill in numbers building by building; much faster than working on them one at a time. This time what they all lacked was the stone cornice of a flat roof
- School buildings from before 1930 almost all have cornices: a frieze band of about 0.8 to 1.4 m, with the coping projecting half a meter or more. Without it, red brick buildings all look like warehouses
- Four numbers per building are enough: `floorMeters`, `friezeMeters`, `trim`, `windows`. Do not fill in what photos do not show clearly; keep the default

## Buildings on a slope: do not just delete ground floor windows (2026-12-23)

- Floors are counted from the lowest ground of the whole building, so the ground floor sills on the uphill sides fall below ground. Deleting whole windows leaves a large blank wall, the most common fakery on a sloping campus
- The method is in `planHillsideWall` in `src/world/buildings/wallPlan.ts`: if 0.8 m or more shows, shrink to a low half-basement window; if not enough, raise it within that floor; window heads aligned, sill 0.3 m above ground
- Floor lines must not follow the ground of each wall, or the two sides of a corner do not match; move only windows, not floors

## Why pitched roofs get missed (2026-12-23)

- First output the laser height map and view it beside the aerial (`factory/building_scan.py`), and you know at a glance which wings are pitched, then go change the judgment
- Three ways of missing: pitched and flat mixed in one height section; a small stair tower standing on top; dormers breaking up the slope. They correspond to the splitting in `factory/sloped_wings.py`, `MOST_ON_TOP`, and `climbs_from_the_eaves` in `factory/tier_roofs.py`
- The most reliable basis for judging a pitched roof: whether height rises with distance from the eaves (correlation 0.75 or more), which resists noise better than comparing slope cell by cell
- Cut only when the remaining part really is flat, or a hip roof gets chopped up (`Calvin Hall` hit this)
- After changing the judgment, list the buildings across the university that differ before and after and look at each; this time only 7 changed, with no collateral damage
- With 5 or more `dormers`, they line a full circle facing outward along each wing; with fewer than 5 they go only on the main roof

## How to break down a large building added in phases (2026-12-23, `Iowa Memorial Union`)

- Buildings such as student unions and hospitals were extended phase by phase, each in a different style. First check the timeline of additions in the university history, then split the laser height map into blocks, one set of windows and cornices per phase; one window type on the whole building is sure to look wrong
- One oblique photo is enough for two sides: use the laser-measured wall top height and ground height difference as a ruler, compute pixels per meter first, then read the top and bottom edges of each row of windows
- Do the two visible sides window by window; for the other phases use `addWindowedBlock` to lay out windows by spacing, and mark them `guessed` on the checklist
- Curved glass hall: take only the few projecting points on the map outline, smooth them into a curve with `smoothOutline`, and add a projecting metal edge above and below

## How to size buildings with large overhangs (2026-12-23, `Main Library`)

- The roof edge measured by laser is a ring larger than the map outline, and the excess is the overhang; a strip around the roof edge higher than the middle is the thick edge of the fascia
- Pull the whole ring of the main walls inward first, then add piers and fins on each side separately, and the recesses and projections come naturally; corners need not be computed one by one
- When an ordinary building becomes crafted, it disappears from the "ordinary school building" statistics: doors on the map no longer manage it. Where photos show signs, write them into `signs` in `school.json`; make the doors in the model yourself
- When an old test uses a real building as an example, the test goes red as soon as the building becomes crafted. First check whether something is really missing; ask the user before changing assertions

## For a new building, first find the architect's page (2026-12-23, `Stanley Museum of Art`)

- For buildings of the last twenty years, the project pages of architects and museums often have frontal elevation photos of all four sides, cutaway drawings and even measured dimensions, more useful than Street View. Search "building name + architect" first
- Frontal elevation photos have almost no perspective and can be measured directly like drawings: set pixels per meter from the building width on the map, then measure each floor height. Measure two sides once each, add up the floor heights and check them against the published total height
- If the building's position in the laser image is lower than its surroundings, the scan caught the excavation pit, and neither height nor ground is usable
- For buildings with many cutouts and notches, write each floor as a polygon outline (`edgesOf`), and the notches naturally get walls; glass sits one layer outside the solid wall, with no need to really cut holes

## The front of a classical brick building (2026-12-23, `Chemistry Building`)

- Count the window columns first and write it as a test, then set the spacing; the column blocked by a street lamp must be counted too
- Quoins only on true outer corners; the inner corners where the two wings meet the middle section have none; check corner by corner against photos
- When a stone facing is applied over a brick wall, the inside of the window openings is still brick, and stone linings must be applied separately
- The laser ground dips a meter or two at the base of long walls (no points next to the wall). In photos the wall base is level, so use `terrainGrades` to raise it flat along the wall base

## Measuring sizes from an obliquely taken photo (2026-12-23, `Halsey Hall`)

- The ratio of the heights of the vertical lines at the two ends of a wall is the distance ratio `r` (near end height divided by far end height). A horizontal proportion `t` counted from the far end in the photo converts to the true proportion on the wall as `s = t·r / (t·r + 1 − t)`
- Check with the windows first: after conversion the window spacing should be equal, left and right symmetric, the door in the middle. If not, `r` was used backwards
- Vertical sizes: measure by proportion on the same vertical line, using the laser-measured eave height and ground height to set meters per pixel
- Steps before the door: compute the number of steps at each end from the ground height difference, so the two flights on a slope differ in length; also write them into `landmarkDecks` so a person can walk up, and write the low outer walls into `landmarkWalls`

## Modern buildings with glass halls (2026-12-23, `Voxman Music Building`)

- Project pages on architecture media (such as metalocus, arch2o) often have dozens of photos and floor plans. First assemble a thumbnail sheet to pick front elevations, material close-ups and plans, then enlarge them
- Night views of the front are the most useful: window positions, glass divisions and interior colors all at once, measured directly in pixels
- There must be things behind clear glass: floor slabs, back wall, ceiling, white columns and one slanted stair are enough, no need for fine detail
- Interior light comes on only at dusk: fully bright in daytime turns yellowish. Name the material `ROOM_SURFACE`, and `windowLights.ts` adjusts it uniformly
- Horizontal joints of terracotta panels must be left wide enough in the texture (about 4 cm), or from afar it looks like wood grain

## Buildings where every floor differs (2026-12-23, `Visual Arts Building`)

- When there are floor plans, read corner coordinates directly from them: convert the scale with the total building width, set one corner as origin, write "so many meters along the front, so many meters in", then convert all to map coordinates. Even a building set at an angle needs only two directions to think about
- To verify the plan was read correctly: compare the area difference between the top floor outline and the map outline, written as a test (under 6% for this building)
- Match floor heights from two places: the laser-measured terrace height, and the proportions at the left and right ends in the frontal photo, taking the middle value
- Do not place terrace parapets by hand: the stretch where the lower floor's wall edge falls within the light well of the upper floor is the parapet position
- Windows behind perforated panels are almost invisible in daytime and light up only at dusk: stick a thin sheet with a cool color to offset the little warm light left in daytime
- Metal panels must not use the stains and light-dark blocks of the stone texture, or they look like masonry
- For walls set at an angle, lay textures along the wall direction with `createMeshKit(new Set([material]))`, or they get stretched horizontally

## How to measure spacing from obliquely taken photos (2026-12-23, `College of Pharmacy Building`)

- A wall shrinking into the distance: first measure the heights hn and hf of the near and far ends of the wall in the photo. At the point t (0 to 1) along the photo, the actual proportion from the near end is t·hf ÷ ((1−t)·hn + t·hf)
- The measured windows should be equally spaced (one every 6.6 m for this building), and equal spacing shows the calculation is right; fill blocked windows at the same spacing and mark them `guessed`
- For long boards, keep the shade difference down (lightness difference within 6) and row height 0.4 m; with a large difference it looks like rubble stone from afar
- Do not run patrol and photos at the same time: two browsers plus one scan overload the GPU, report "Shader Error", and the pictures are unusable. Rerun alone first; only if it still errors is the material broken

## Elevations with staggered, irregular windows (2026-12-23, `Psychological and Brain Sciences Building`)

- Find a photo taken square-on to the wall, use the height of the whole wall to get pixels per meter, then read the left and right edges of every window in meters and write them as a table by floor (`psychologyWindows.ts`). Keep the table apart from the modeling, so fixing a window only changes the table
- Measure floor height from a photo first, then check it against the section drawing; if the two differ by less than 5%, go with the photo measurement
- Treat a window and the sunshade above it as one group: the shade runs from the window head to the sill of the floor above
- For a wall where you cannot make out every column, write it as "one string of 0s and 1s per floor row", and mark it `guessed`
- Architects' websites often have floor plans and sections; look for drawings before measuring photos, it saves a lot of working out
- Map outlines may be old or off: compare with the laser scan, and if they are off, go by the laser scan and state the offset in the test
- Do not tint concrete from the sidewalk texture, it turns yellowish

## Square up a building set at an angle before measuring (2026-12-23, `Pappajohn Biomedical Discovery Building`)

- Take one of the longest straight edges, work out its angle, rotate the laser points and the aerial together, then print the highest point in 1 m cells. Once squared, the boundary of every section is a clean row or column and can be copied straight into a plan table
- Build the model in the squared coordinates too and rotate the whole building at the end (`turnedSite.ts`), so you do not work out a slant angle for every wall
- Map outlines can miss low wings, towers and drums: check the laser scan for whole blocks standing above ground outside the outline
- Floor height: divide the spacing of a column of windows in a photo by the height of the whole wall, then check against the roof measured by the laser scan
- Do not jitter a blended panel around one color; count five or six colors in the photo, use them as a palette and pick at random; if it is too vivid, lower the saturation first
- The building name on the map can be wrong; go by the school's website and correct it with the sign's `title`

## Walls and glass that lean outward (2026-12-23, `Carver Biomedical Research Building`)

- Give one line at the foot of the wall and one at the top, and interpolate by height in between; put windows, lettering and doors into coordinates that lie on the slope, and do not work out angles by hand
- Ordinary curtain wall glass, once tilted outward, reflects the light-colored ground, and the whole face turns into a gray-white solid wall. For glass that faces the ground use `groundFacingGlass`: dark color, weak reflection
- Old copper panels differ very little in shade: keep brightness within 10 between colors and saturation below 13. With bigger differences it turns into multicolored brick
- The sign canvas has a fixed width of 1024 pixels, and the font size is computed as "letter height ÷ sign width × 1024"; when you widen a sign, the font size has to go down with it, or the top half gets cut off
- The second time you write the same thing, extract it into a part: the square sunshade window from the last round was used again this round, so it has been extracted and both buildings share it

## Tipped-up sloping roofs (2026-12-23, `Medical Education Research Facility`)

- For each sloping roof pick three widely spaced points in the laser scan and solve the plane directly; the roof, the top edge of the glass and the test all use the same plane
- Printing the laser scan cell by cell shows how many leaves the roof is split into: where two neighboring cells suddenly differ by more than 1 m, that is another leaf
- When a roof is pulled in from the wall, the edge that meets another mass must not be pulled in; it has to reach into that mass, or a see-through gap is left
- For a building where the glass band reaches the ground, make the bottom strip a separate stone base; do not let the material of the belt course drag down to the ground
- A flat sign stuck on a curved face sinks in at both ends: push it out by more than the height the middle of the curve bulges

## Links and skybridges (2026-12-23, medical school courtyard)

- Event and news photos on the college website often catch the back of a building: after finishing one, look through the other photos on the same page too; this time that filled in two walls that had been marked `guessed`
- Count repeating bays from the laser scan: print every 2 m along the direction of the gallery, and the projecting boxes show up at a fixed spacing
- For a gallery you can walk past under, put collision only on the piers, and write a test for "walk through the opening"
- At acceptance, work out where the photo was taken from and take a screenshot from the same position; it is done only when the two match
- Run at most one set of screenshots alongside `pnpm check`. With two sets running, the stadium stands test exceeded its 5 second timeout; on a timeout, first rerun it alone, do not change the test's time limit

## Symmetrical buildings set at an angle (2026-12-23, Eckstein)

- When a building is at an angle, first work out the angle of the longest edge and print the laser scan heights in the squared coordinates; the boundaries of setbacks, towers and vaults show at a glance
- The map outline may cover only part of the building: this time the colonnade and brick pavilions in the laser scan were all outside the outline; go by the laser scan and add collision for them separately
- Glass close to the ground reflects the light-colored ground and looks like a gray wall; swap the lowest row for dark ground-facing glass
- If a screenshot reports "standing inside a building", move the camera; that picture cannot be used for acceptance

## Doing a group of buildings together (2026-12-23, medical school administration building)

- Before starting, check building names by map ID, do not guess from position: the last round called `College of Medicine Administration Building` by the name of its neighbor `Medical Education Building`
- Neighboring buildings often share one set of materials. When making the second one, extract the walls and door kiosk of the first into shared parts, switch the first to use them too, and take another screenshot of the first to confirm nothing changed
- For lettering on a wall, write a "faces the street" test; if the two end points of `facadeFrame` are written the wrong way round, the lettering faces the back and nothing shows on the front

## Old buildings under big trees (2026-12-23, Medical Education Building)

- When tree crowns cover the roof, the laser scan treats the trees as building and the generated roof comes out a mess. First compare with the aerial to tell which parts are trees, and take the ridge height only from the stretch not covered by trees
- For most old buildings you can find an old photo from when they were just built, when the trees were still small and the front was most fully visible; check against the laser scan outline that it is the same building
- The texture of a pitched roof has to run along the eaves; the generic tiling cannot be used, or on roofs with a north-south ridge the slates stand vertically
- The slate colors in photos actually differ very little; keep the shade difference between the colors within 8, any more and it looks like mosaic

## Small stone houses (2026-12-23, Obermann Center)

- What gives a small house away first is the stone size: neat large stones look like toy blocks. In a rubble wall every course height and every stone width is different, and about three in ten stones are further split into an upper and a lower piece
- Cut only about 10% off the stone corners; at 30% they turn into cobblestones
- If the patrol finds the same fault on two buildings, change the shared texture, do not fix one building alone
- Adding a new wall surface kind means changing four places: the allowed values in `mapPackage.ts`, `recipe.ts`, `meshWriter.ts` and `surfaces.ts`; the type check will remind you about `looks.ts`

## Details of ordinary small houses (2026-12-23)

- Add random parts only to buildings with no photo evidence; for a building whose appearance is written in `looks`, the photo decides and nothing random is added
- New randomness must use its own seed and must not be inserted into the existing random sequence, or the colors and windows of houses across the whole campus change
- All brick colors go through the same desaturation; if a newly added brick color skips this step, it is far more vivid than the brick next to it
- If the house number on a sign looks like a ZIP code (five digits starting with 52), check the school's directory page first, then write it into `addressFixes`

## A large building with a chamfered street corner (2026-12-23, Currier Residence Hall)

- Give each of the three wings its own section of pitched roof, and make the roof over the corner higher and deeper so it covers the roof ends of the two wings; then you do not need to compute roof intersections
- Before building steps, check whether the map has `steps`: if it does, the map draws them automatically, and building them again makes the two overlap
- When the gable and the wall are not in the same plane, there is a thin slit between them, and looking up you can see things in the attic. Carry the gable 0.25 m further down; the vertex order of the outward face must match the gable's, and reversed it is as if it were not drawn
- When you cannot find where a small stray object comes from, enlarge the screenshot: color and shape tell you what you are looking at, faster than guessing

## L-shaped old house and diagonal gable (2026-12-23, Bedell Entrepreneurship Learning Laboratory)

- First work out which corner the photo was taken from: the closer to the camera, the higher the top edge of the wall. If the top edge rises to the right, it is the left wall; if it falls to the right, it is the right one. Then check against the chimney positions in the laser scan image
- A ridge in the laser scan image may be diagonal: the gable where the two wings meet faces 45 degrees, so build it separately with `createTurnedSite`
- For a building not found in the directory, search under its old name: this one is listed as `Entrepreneurship Learning Laboratory`
- Before downloading a photo, confirm the ID is not empty; after downloading, use `file` to see that it is a picture

## Adding one crafted facade to an ordinary building (2026-12-23, Medical Laboratories)

- When only one face of a large building has photos, there is no need to redo the whole building: add a facade layer in front of that wall and leave the other faces to ordinary generation
- To fix the orientation, find at least two things present in both the photo and the aerial: this time the steel stairs on the inner sides of the two wings, the rooftop plant room and the big tree in front of the door
- A projecting stretch of wall in the facade must project by more than the window reveal depth (0.28 m), or the glass falls into the wall layer behind
- Put the model steps above the slope measured by the laser scan, and mark the ground below as paving so grass does not grow up through
- The limestone in the photo is grayish; use `agedStone` with `precast`; `buffStone` is too yellow
- After changing the brick color of a new facade, adjust the color of this building's ordinary walls at the same time, or the two sides do not join up

## Measuring a wall from an angled photo (2026-12-23, Trowbridge Hall)

- In a photo taken at an angle, the wall gets shorter the farther away it is. First measure the wall height (in pixels) at the near end and the far end, with a straight-line change in between; the real distance along the wall is proportional to "pixels from the near end ÷ wall height at that point", and then set the scale with the wall length measured by the laser scan
- When the map outline differs a lot from the laser scan, correct it first in `outlines` in the school config, then add the facade, so the two wall layers do not end up offset
- If you see odd slabs overhead, first check whether the camera is standing inside a building's outline: walls are drawn only on the outside and can be seen through from inside
- Carved lettering over a door may be an old name; enlarge the photo and read it before writing it

## Small chapel (2026-12-23, Danforth Chapel)

- Ordinary generation cannot make small buildings with a spire or bell tower; there are only a few on the whole campus, so craft them directly
- The coping of `addGablePeak` sits 0.12 m higher than the height given; when a pitched roof goes on top, lower the gable by about 0.3 m, or the brick pokes out through the roof; the brick moulding under the eaves must also be below the roof surface
- When a building is turned 45 degrees, first state in the checklist which face `South side` refers to

## Changing small houses to match photos (2026-12-23)

- First decide which way the front faces: compare the chimney, big trees and driveway in the directory photo with their positions in the aerial and the laser scan height map. The automatically chosen street may be wrong; change it with `frontsToward`
- Map outlines often count the porch as part of the main building, and the wall then runs all the way up to eave height. Use `outlines` to keep only the main building and leave the porch to `porch`
- `doorAt` and `porchEnds` are both counted from the left hand of a person standing outside, 0 to 1
- An outline with a porch drags down the average roof height, so measure wall height directly from the door height in the photo (about 2.03 m) and write `wallMeters`

## Changing a cluster of small buildings together (2026-12-23)

- First combine each building's directory photo, aerial, laser scan height map and current rendering into three large sheets and view them together; one round can change four buildings
- When trees cover a building and the edges cannot be read from the laser scan height map, measure the width of the front using the door in the photo (about 2.03 m high) as a ruler
- A nearly square hip roof needs `ridge` written, or the dormer opens on the side
- The door opens on the wall segment that scores highest as a front; to switch segments, move the `frontsToward` point that way
- Running screenshots and the full check at the same time makes the stadium stands test time out: run the check first, then take screenshots

## One map record drawing two buildings (2026-12-23, 110 East Bloomington)

- When the same ID appears twice, `looks` and `outlines` written by name change both together. Use `unnamed` to remove the name from the one that is not the building in the photo
- The order is to remove duplicates first, then remove names: the other way round, the unnamed duplicate outline stays, and two wall layers overlap and flicker

## Riverside building (2026-12-23, C. Maxwell Stanley Hydraulics Laboratory)

- The foot of the wall has to go all the way down below the riverbed for the water surface to meet it; for a battered foot use `addLoft`, small at the top and large at the bottom
- When the photo looks level from the opposite bank, use two heights from the laser scan height map (tower top, wing top) to work out pixels per meter, and the top and bottom of every window can then be read
- Use `darkRoof` for dark openings, not `interior`: that is a lit indoor color and looks washed out
- When frame lines with no start or end float in the view, first check whether the camera has stepped inside a building
- Names in the directory often differ from the map; do a fuzzy search by keyword, then fetch the photo by ID

## Old house with a tall-columned portico (2026-12-23, Presidents Residence)

- `back` and `front` of `addBox` are both coordinates from the wall face, positive outside the wall and negative inside it; they are not "how far to set back". Writing them the wrong way round now raises an error; but when `back` is positive the box floats outside the wall without an error, so look for yourself
- The two layers, front and back, have different scales in the same photo: the portico columns are one layer and the wall another, so work out pixels per meter separately from a known width for each
- For roof overhangs, use the form "push the outline out and set the eave overhang to zero", so the cornice mouldings do not poke through the roof
- Measure the cornice height: made too high it covers the stone lintels of the second-floor windows

## Boathouse and riverbank (2026-12-23, Beckwith Boathouse)

- When comparing against a photo taken from the opposite bank, the camera must be above the water; the water has only an upward face and is transparent from below, which makes it look as if there were no water
- Walking rule: you are blocked if the ground underfoot is below the water level, and if already in the water you can walk out; bridges and docks are `Deck` and are not affected (`src/world/surface.ts` `withWater`)
- Where the roof starts to tip up can be read row by row from the laser scan height map after squaring it to the building's orientation; one diagonal line shows it
- For slate color, look at whether it reads warm or cool in the photo before choosing the material; the default light slate looks washed out in the sun

## The sun must not pass through buildings (round 86)

Symptom: rows of neat bright squares in a building's shadow, or broken bright lines in the seams of walls facing away from the sun.

- Bright squares: the window glass casts no shadow, so sunlight comes out through the window on the opposite side. Crafted buildings always use `createParts` from `src/architecture/partMeshes.ts`; all opaque parts cast shadows, and they are not picked by name
- Bright lines: a flat roof is a single sheet facing only up, and three.js by default draws the back face when computing shadows, so a single sheet facing the sun is culled, which is the same as having no roof. Single-sheet faces need `shadowSide: DoubleSide`
- How to check: stand on the shaded side of the building and take a daytime picture; there should be no regular bright patches in the shadow

## Several buildings in one outline (round 86)

- The map often draws a whole hospital complex as one outline. In `splitFootprints` in `school.json`, write the two points of each cut (`between`, corners of the outline), the bends of the cut when it is not straight (`along`, in order from the first point to the second), and for each piece the ID, the name and a point `inside` the building; after cutting, give each its own `looks`. A building without a name is cut the same way: leave `name` out of its pieces
- `inside` must not fall in a courtyard; a wrong placement raises an error directly
- For a tower rising above the roof, make only the exposed part, and leave the building itself to ordinary buildings
- Shoot distant towers with `ZOOM=3 pnpm shots …`; work out the positions where the tower can be seen from the roof height, do not guess

## Ribbon windows on concrete hospital ward blocks (round 87)

- Write `"windows": "ribbon"` in `looks`: one section every 8.2 m with a 1 m pier between sections, and a mullion every 1.05 m within a section; add `panelJoints` to draw the precast panel joints
- Use `base` only when the map shows a separate low ground floor; when the whole building is one height, it gets applied to the whole wall. Always take a picture after changing it
- A building with no name can use its map ID as the `looks` key, and can also be written into `types`
- A boarded "house" squeezed in beside a tall building is most likely a glass link; compare with a photo first

## Scraps and signs on the roads (round 88)

- Where several roads and parking lots are pieced together, small holes of less than 5 square meters are left between them, and every hole gets ringed with a kerb and a tactile warning pad. `without_potholes` fills them when computing the pavement; those with a tree inside are kept
- Automatically placed things must avoid parking lots (`lots` in the map package) as well as roads and buildings. First look for a position under strict rules, and relax them only if none is found
- When the patrol sees something wrong in one place, first count how many there are across the whole campus, then change the rule; do not move just that one

## When switching to another school, suspect the data first (round 90)

- Generating without errors does not mean it is right. First look at a few totals: trees, buildings and water cells, compared with what is obvious at a glance in the aerial
- The color thresholds were tuned on one clear aerial. Calibrate other aerials to the same colors first; do not change the thresholds for each school
- If an offset lands on the edge of the search range, it was not measured; widen the range and measure again

## Before separating tree types, see which day the laser scan was flown (round 91)

- Flown in the leafless season: where few points reach the ground, it is a conifer. Flown after leaf-out: broadleaf trees block the light too, so look at the shape as well; conifers have many points low down, while broadleaf points concentrate at the top of the crown
- Color in summer aerials cannot separate conifers from broadleaf trees; both schools were tried, and the groups showed almost no difference

## Filling in houses the map does not draw, from the laser scan (round 92)

- Rotate the roof points into the house's own direction first, then trace a grid outline, and merge edges that lie roughly on one line into one; where 80% of the bounding box is filled, use a rectangle directly
- Close gaps of only one cell; closing more joins neighbors into one building; those still joined are broken at thin necks
- Clean up noise with a square, not a diamond; a diamond cuts off right angles
- Fragments touching existing buildings are kept only when they are large squarish blocks; courtyards and terraces are often marked as roof by the laser scan
- After every change, overlay the outlines on the aerial and look at six places; totals do not reveal joined or missing buildings

## Lake surface (round 94)

- Find real photos before adjusting color. The river's blackish olive green had been used as is, so far off only the sky's reflection was left, and it looked gray
- Colors measured from photos: far from shore `(70,125,172)`, middle `(79,142,175)`, near shore `(128,158,167)`, inner lake `(114,150,144)`. Sources: Wikimedia Commons aerial of the Northwestern University lakefront, 2021-05-07; student lakeside photos from Northwestern University, 2023
- A photo color cannot be filled in directly as the water color: reflection and tone mapping are still added on top. Fill it in, take a screenshot, put it side by side with the photo, then change it
- The color grades with distance from shore, not with water depth: the laser scan cannot measure the bottom
- Waves must be fine, stretched and aligned in one direction; big round waves alone look like oil
- Breaking waves appear only on shores connected to the big lake (`findOpenWater`); narrow channels with a half width under 8 m let no waves through, and the inner lake has none. Judging by "is it wide enough 150 m out" misses the beaches in bays
- The two photos given by the user are the final standard: seen from high up with the sun behind `(65,168,180)`, close up facing the light `(28,84,90)`, and dark blue only right along the horizon. Going by the aerial alone and graying it down is wrong
- The same water differs in brightness by two or three times between sun behind and facing the light; adjust the water color by the angle between the view and the sun, it cannot be a single color

## Water surface texture (round 95)

- Why it "looked like a sticker": one small ripple image stretched over and over, blurry up close, with no light and dark between faces
- Tried and did not work: adding twenty-odd sine waves produces a criss-cross grid; bending the coordinates on top of that turns into marble swirls
- What works: `createWaveTile` stacks several thousand waves following a wind-wave distribution, with sharp crests and flat troughs, and tiles on all four sides; the same tile is layered four times at sizes of 53, 17, 6.7 and 2.3 m, each with its own direction and speed
- The reflection must be averaged over several points according to roughness, and must not sample below the horizon, or thin lines like contour lines appear
- Shallow water needs a drawn bottom: stones, sand ripples and caustics, fading with depth and view angle; beaches have only sand along the edge, other places have stones
- To judge texture, enlarge a portion and put it side by side with the photo; looking at the whole thumbnail does not show it

## River surface (round 96)

- River and lake cannot share one set of parameters; they share only the method for the wave surface and reflection (`waterShading.ts`). The user pointed out clearly that the two differ in both texture and color
- Iowa River: the bottom is not visible, close up `(109,107,103)` to `(139,142,136)`; reflections are clear and stretched vertically; only a few patches are ruffled by wind. Source: Wikimedia Commons `Iowa River` category
- At sunset the water body has to be much darker than in daytime for the reflection to look like a mirror; otherwise the near water turns pink and murky
- Wave slope: lake about 0.04–0.14, river about 0.01–0.06

## Shore stones (round 100)

- Stone faces are not textured; the grain is computed in the stone's own coordinates, offset per stone, so it does not repeat
- **The grain needs coarse, medium and fine**: coarse alone looks like cloud blotches, pits alone look like holes in cheese. Three layers of 31, 72 and 170 grains per meter stacked together look like stone; anything finer than a pixel must be faded out, or it flickers in the distance
- Wet marks darken according to height above the water, with the edge broken up by the relief of the stone face
- Steep slopes: add stones by the actual area of the slope face, not the plan area; set stones perpendicular to the slope, or they get buried in it
- Stone size, color and wet mark height have no close-up photo and are `guessed`

## Making the page open faster (2026-12-24)

The time until the view appears dropped from about 8.1 seconds to 3.5 seconds, and everything is filled in by about 7 seconds; the finished view did not change (compared pixel by pixel, only clouds, leaves and grass move).

- **Compute the position of things that do not move only once**: the campus has more than twenty thousand objects, drawn several times per frame and recomputed every time. Now `scene.matrixWorldAutoUpdate = false`, and each frame updates only the few groups in `moving`. When you later add something that moves to the ground, buildings, trees or crafted buildings, call `updateMatrixWorld` yourself
- **Decide large patches of points by row**: to tell whether a patch of cells is inside an outline use `insideAlong`, do not call `isInsideRing` point by point; after changing it, use a checksum to prove the geometry is byte-for-byte identical
- **Load images with `loadPicture`**: they are decoded on a background thread; each large image is loaded only once, where the aerial used to be loaded twice
- **Turn off `transparencyAware` in ambient occlusion**: otherwise every frame draws twice more and walks the whole scene four more times, while the only transparent objects here are sign lettering and road markings. Setting it to `false` is not enough: the package looks for see-through things in every picture and switches it on again; `src/look/cornerShading.ts` sets `autoDetectTransparency` to `false` too
- Tried and useless: compiling the shader programs in advance did not change the total time, and it has been removed
- **Near first, far later**: buildings, roofs, streets and crafted buildings all hand over `Piece`s with a position; `src/world/growth.ts` first builds those within 120 m of you and fills in the rest from near to far at about 30 ms per frame. New large items also hand over a `Piece`, do not build them outright. For crafted buildings use `pieceAt(id, () => [...])` in `landmarks/index.ts`
- `document.body.dataset.grown` has a value only after everything has been filled in; the screenshot and patrol tools wait for it, so they never capture a half-built scene
- **Compare extents before comparing pairs**: with `reachOf` and `touches`, choosing step positions dropped from about 306 ms to 27 ms, with the same result

## Positions, doors and connections (2026-12-24)

The method and the reasoning from this time are in `docs/CONNECTIONS.md`. Parts ready to use:

- `src/architecture/wallDoors.ts`: give it a point on a wall, the outward direction and the ground height, and it opens a glass door. Any angle works
- `factory/roof_alignment.py`: moves building outlines under the laser scan roofs automatically, and doors and paths follow
- `src/world/links.ts`: how entrances, paths, doors and the way between two buildings are looked up
- A scaled-down tree placed within 3 m of the camera shows very large leaves; tree pits at a door must be more than 5 m from the door

## Garages, flying and blue-hour sunsets (2026-12-24)

- **A doorway cannot be a dark panel stuck on the wall**: leave a hole in the wall (`gateways`), build depth, floor and ceiling inside, then cut the terrain inside the building flat with `terrainCuts`, or grass shows through the door
- **Find the original image first**: thumbnails on web pages do not show entrances clearly; the original of the same photo is often right under the `files/` directory, and enlarged it shows the retaining wall, clearance sign and columns
- **When one thing is wrong, suspect the dimensions of the whole wall first**: when the garage was wrong, measuring showed the base and sills were both about 1 m too high
- When checking whether a line on the map reaches a wall, first filter out distant lines by extent, then compare end points; in the reverse order a 3-second check runs for more than a minute
- **To tune a sunset, first look at the user's own photos in `docs/reference`**, measure the color at each height, then write it: high sky `#2664c0`, middle `#5da0eb`, cloud bases `#e55466` to purple, and orange only on the horizon in the direction of sunset. The first version, tuned by feel, was grayish and was rejected
- **Do not compute clouds in code, and do not pile them up from spheres**: volumetric clouds, stretched strip clouds and cumulus piled from spheres were all tried, and the user said each looked unreal and that the distribution did not match nature. The distribution in real panoramas is naturally right and only needs color correction
- There are only two kinds of weather: clear (`sunny_cumulus.jpg`, blue sky with cumulus) and sunset (`evening_scattered.jpg`, scattered clouds). The colors are in `src/atmosphere/photographedSky.ts`; the farther from the sun, the darker and more blue-violet the clouds, or the whole sky is pink
- The clouds of the drawn look are the same clear-day panorama passed through a brush stroke filter (`factory/sky_pictures.py`), stored as two layers, light-and-dark and occlusion, with the color decided by `drawn` in `src/atmosphere/weather.ts`
- The sun in the panorama must be rotated to the bearing of the scene's sun (`sunTurn`)
- After changing the sky, always take one picture looking up and one toward the side away from the light; looking only at eye level misses problems
- **Retune the lighting after changing the sky**: the sun at 6.2 and ground bounce at 4.6 used for a gray sky, put under a blue sky, light stone walls into a white sheet with no shadows; they are now 4.7 and 2.2. After a change, look at one lit stone wall and one shaded brick wall
- Use a blue-gray with no orange light for fog, or the distance turns yellowish
- **The suns at the two times must be far apart**: clear day at bearing 144°, height 47°, sunset at 257°, height 4°
- Sound is in `src/sound/`, synthesized by code. A gentle wind = remove the rumble below 210 Hz and the hiss above 900 Hz, rise and fall in gusts, with the left and right ears out of step; only turning the volume down does not help; a bell was made, the user does not want it

## Bridgeheads, decks and comparison checks (2026-12-24)

- **Use only `survey.read_cloud` to measure the laser scan**: `sourceOffsets` has to be subtracted. Writing a separate conversion of your own got the sign backwards and shifted the whole bridge by 2.0 m and 1.4 m; it could not be seen in pictures, and the first run of `pnpm inspect` reported it
- **A newly made deck buries what used to be placed automatically underneath**: signs, street lamps, the lowest row of first-floor windows. After making one, first check `pnpm score` for "buried under a floor", then stand on the deck and look at the foot of the walls
- **Piece together the "walkable" area of a deck from a few wide strips**: if a corner is missed between strips, the person falls through; if a strip presses onto a ramp, the person is lifted onto the deck all at once. The tests must walk every ramp, stair and corner
- **Confirm guessed stairs with laser scan heights taken along the run**: sample every 0.7 m from one end to the other; high in the middle and low at both sides means a double-flight stair
- **Map outlines count the open courtyard in front of a building as part of the building**, which generates as a solid block more than 1 m high. `pnpm score` reports "extra", and the aerial shows paving: remove those courtyard corners in `outlines` in `school.json`, then `pnpm school <school> --rebuild` (about 1.5 minutes)
- **The surface of a flat roof is inside the parapet, not level with the top of the wall**: the layer with the most points in the laser scan slices is the roof surface, and the layer with very few points is the top of the parapet. `addSlabRoof` uses `surface`, `addFlatTop` and `addParapetBlock` use `drop`
- **A straight-walled deck gets smeared into a mound by the 1 m ground grid**: when there is a "bulge" in the ground, first look at the laser points; if it is a deck, flatten it with `terrainGrades`, then build the straight walls by hand
- Where bridge deck height was not measured at the two ends, it has to come down to the ground and cannot copy the nearest height; otherwise the end of the ramp floats
- When walking on a polyline bridge deck, take the height from the nearest segment; taking the first segment causes a jump at the bend
- Handmade parts replace the automatically generated bridges and stairs: write the range in `ownedAreas` of `landmarks`

## Shared tools, moving clouds and fresh installs (2026-12-24)

- **All the numbers for one kind of weather are in `src/atmosphere/weather.ts`**: sun, fill light, exposure, fog, water surface, brightness of lamps and windows. When changing the sky, look at the whole set together, do not change just one
- Use `createSkyDome` for the sky sphere, and `glowOf` in the shader for the bright band toward the sun; use `src/world/segments.ts` for distances from a point to a segment, route or outline, and `tiers.nearest_on` in Python; do not copy the formula again
- **How clouds in a photographed sky move**: the sun is in the photo, so rotating the whole thing would give two suns. The realistic look lets the clouds move slowly back and forth within 10 degrees, moving less the closer to the sun; the sun of the drawn look is drawn separately, so the clouds keep drifting in one direction. Both are in `cloudDrift.ts`
- **Proving a cleanup did not change the picture**: take two sets before the cleanup and one set after. Sky and buildings should match pixel for pixel; grass and leaves move with the wind and differ even between the two sets taken before, so compare in height bands
- **Running on this machine does not mean others can run it**: this machine always has the old map data, so a broken download cannot be seen. After changing downloads, generation or dependencies, pull a fresh copy from GitHub and follow the README through once
- A large OpenStreetMap query for a given date runs the public server out of memory, so ask in separate categories. When the server gives up partway it still returns 200 and part of the data, and only the `remark` field says it did not finish; it must be treated as a failure and retried
- **Use real recordings for wind sound, not code synthesis**: the synthesized noise was tuned four times and the user never found it gentle. Judge a recording on three points: steady rise and fall, no birdsong or voices, even highs and lows. `Freesound` and `BigSoundBank` do not allow automated downloading; use recordings marked public domain in the Internet Archive
- **Grass, leaves and wind sound share `breezeAt`** (`src/atmosphere/breeze.ts`): when a gust comes, the grass moves more and the sound gets louder and brighter, and in the lulls they all go quiet together. The interval, strength, speed of rise and fall and wind direction of each gust are random, different every time the page is opened; every 54 seconds always has one strong, one medium and one weak gust in shuffled order, so it is random but never blows hard nonstop or stays windless. Anything newly added that moves with the wind must use it too
- **Few clouds at sunset**: the user found the cloud area too large. When choosing a panorama, first measure cloud cover by bearing and look in all four directions; the white glare around the sun is taken for cloud, so the closer to the sun, the higher the threshold for counting something as cloud

## Tree crowns, sunset cloud color and fog (2026-12-24)

- **With the tree height right, a tree can still look wrong**: the total height of the street trees on Iowa Avenue matched the laser scan; the fault was that the crowns hung all the way down to 1 m, while the real trees start at 3 to 4 m. `pnpm trees <school>` compares both the treetop and the lower edge of the crown; the lower edge is stored in `crownBase` in the map
- **Both sides must use the same measure**: the laser scan measures the 5% point of leaf heights, and the model was first matched by its single lowest leaf, which raised the crowns by 2 m and turned them into mushrooms. Now both take 5%, computed in one place by `crownEdges`
- When a crown is raised, the trunk needs an extra length below ground, or the tree floats
- **Take cloud color by the angle from the sun, not by the cloud's own brightness**: by brightness alone the whole sky is three colors. The five color stops are in `lowSunClouds` in `weather.ts`
- Light through cloud edges: walk a few steps toward the sun and count how much cloud lies between; places with little are bright
- **Fog density cannot be judged from the ground alone**: fog that is just right on the ground makes the whole campus gray when looking down from the air. The drawn look used to keep only 33% of the color beyond 500 m
- For rules and checks see [SKY.md](SKY.md)
- **The loudness of the wind sound follows what the user approved** (2026-12-24): gusts at about -40 dB, 14 dB louder than the lulls. After changing the wind sound run `pnpm wind`. When the user says it is too loud or cannot be heard, first ask them to check the computer volume, then decide whether to change it

## Names follow reality (2026-12-24)

- The name under the minimap used to take the building with the nearest wall within 60 m, so standing right in front of the gold dome showed `Macbride Hall`; around 45 landmarks, 39% of points reported the wrong building. Now a building name shows only within 15 m of the building, otherwise the name of the grounds underfoot, and otherwise nothing
- Building names in public maps go out of date (`Spence Laboratories of Psychology` was renamed long ago). Compare with Google Maps once and write the differences into `nameFixes` in `school.json`; after a rename, the `looks` and other entries in the same config written under the old name have to change too. A building without a name on the public map is named by its OSM id: `"723237457": "316 Maddie"`
- Boundaries of grounds: parks and stadiums are taken automatically from public maps; write the missing ones into `grounds` in `school.json`, with the source

## Sunset (2026-12-24)

- Measure photos first, then set the target: in the user's photos the brightness of the ground is only 0.00 to 0.05 of the sky, ours was 0.36 and 0.78. Changing cloud color cannot save it; the fault is that the ground is too bright
- Ground and trees in the drawn look do not go through the realistic sky and have to be darkened separately (`drawn.light` in `weather.ts`), and the light through leaves has to be multiplied too
- To find whether cloud or sky is brighter, take as clear sky the color that appears most often in the same direction. Taking "the moment with the least red" treats dark cloud as clear sky, and dark cloud is then reported as glowing

## A gust of wind (2026-12-24)

- Wind direction was scattered across the shaders of seven files: lake waves and grass differed by 115 to 155 degrees, and the grass waves even ran opposite to the gusts in the trees. With numbers hard-coded in shaders, checks cannot see them; once lifted into data, they were all reported at once
- The pattern of `noise(position + time × v)` travels toward -v, and `sin(time + k·position)` also travels toward -k
- The map was generated by an old version, so a new check reports errors (29% of tree crowns at `nu` fail). First `pnpm school <school> --rebuild`, then judge

## Stadium (2026-12-24)

- The laser points on the upper half of the stands are unclassified. Using only the "ground" and "building" classes, a whole block of stands is skipped as "unknown"; to look for missing blocks use points of all classes
- Check the center of the field with the midpoint of the front edges of the stands on both sides: in the Google satellite picture the gaps east and west of the field are almost equal, and ours was off by 3.4 m, visible at a glance
- On the west edge of the school the aerial is about 5 m east of the laser scan. There, go by the laser scan for sideways position, and use the aerial only for shape
- Street View screenshots can be converted to dimensions: first calibrate with a known wall height and distance from the wall, then measure arches and flagpoles. A spacing counts only when two neighboring Street View pictures give the same value
- Stands cut at a slant cannot be trimmed only along the front and back edges; after trimming, the sides are skewed and a triangular hole shows; the corner needs its own patch

## Sunset clouds and shadows (2026-12-24)

- A check has to look at the picture it captured first. The first version of the check for vertical stripes did not wait for landing after the teleport, the camera stayed in the street and it measured a building; it reported the same number after the fix, which is how the wrong measurement was found. A new check must give different numbers on the old and new versions
- Brightening the shadows of a photo directly reveals compression blocks. When judging cloud by color ratios alone, first see which side the haze falls on
- A backlit cloud in a photo is dark in the middle and bright at the edges. With sunset colors swapped in it looks like a doughnut; lower the share of the photo's light and dark, and recompute light and dark mainly from the sun direction

## Measuring an entrance from Street View (2026-12-24, `Pappajohn Business Building` garage)

- If it has been changed once and is still said to be wrong, stop adjusting by eye and compare the pixels of every edge in the photo, one by one, with the view from the same camera position. In the first version of the garage 23 of 31 edges were wrong, by up to 3 m
- The camera position given by Street View can be off. This time it was off by 1.8 m, and using it directly makes every dimension 9% too small. Work it back from two towers measured by the laser scan, then verify with the pavement height
- For an edge hidden in an angled photo, writing `guessed` is not enough: that is how the south edge of the doorway went wrong. Once you move to a place where it can be seen square-on, measure it again
- For something standing in front of a wall, its distance is known only by intersecting two camera positions
- Finding edges only by "a break between front and back" misses folds where two faces meet (side walls of a doorway, column bases), so the tool looks at changes of slope, not breaks
- Stone color and reflection are related: with yellowish ambient light, even an accurate stone color looks yellow. Fix the sky first, then tune the stone

## Done is not the same as done well (2026-12-24, `Kinnick Stadium` redo)

- The checklist of the previous version itself said `missing` and `simplified`, but no check stopped it, so it was taken as done. Now `building:check` fails when a single building is named
- Look at the laser scan shadow image before starting: the 36 stand entrances, six high-mast lights and two passages on the south side cannot be made out in the height map, and can be counted at a glance in the shadow image
- Do not be quick to write off the last few places a check reports as exceptions. The upper north stand reported only one small gap; unrolling the laser scan along the stand showed that a whole row of six entrances had not been made
- Do not leave joints reaching the ground: the slits in the laser scan have a bottom. Left too deep, the "extra narrow slit" check reports it
- A photo from the wrong year is worse than no photo. The north stand was rebuilt in 2019, and the Street View stretch beside it still stops at 2015. First look at the capture month, then compare with the year the laser scan was flown
- Work back the camera position in Street View from immovable things measured by the laser scan; things that get moved (light poles) cannot serve as a reference
- Between floors there is often open dark space, not wall. When unsure, find photos from inside the venue; do not patch holes with brick wall
- A comparison from the same camera position needs the buildings in the picture to be the same size; a position that is too close makes everything look "about right"

## Grime and massing of old stone buildings (2026-12-24, `Seamans Center`)

- Real stone walls are very even, with black marks only under sills and mouldings. Scattering cloud blotches at random over a whole wall looks like mildew from a distance. Cut the blotches in the texture to three tenths, and use `addSillStain` for run marks
- When comparing wall colors, the two boxes must be the same actual size and contain no leaves, windows, sky or watermark. The first time leaves got into the box, and the tool said it passed, which was wrong
- Walk the laser scan once along the eaves to find the gable position: the highest meter is the gable peak. The estimate by perspective was off by 8 m, cutting right into the windows on both sides
- Measure roof surface and parapet separately: the median of a laser scan cell is the roof surface, and the highest point is the parapet. Mixed together, the whole building comes out 1 m too high
- Windows are not evenly spaced. Take a Street View picture square-on to the wall, convert pixels into the position of each window and write them as an array

## Roofs of stone academic buildings (2026-12-24, four buildings on the quad)

- A roof that cannot be seen from the ground is seen at first glance once you fly. Buildings with handmade walls are flat-topped by default, so draw the roof yourself: give `addHippedQuad` four corners and a pitch, stack several pieces, and the valleys come out right on their own
- Measure pitch along the cross section: the median of each 1 m cell, from eave gutter to ridge, divided by the distance. All wings of one building have the same pitch
- When the public map outline has small half-meter notches at the corners, the facade is cut into several segments and windows go missing. When the outline is a neat rectangle like in the aerial, write the four corners directly
- Take roof color from the aerial, not the laser scan; in the aerial, roofs lean out by a meter or two, so go by the laser scan for position

## What material the road surface is (2026-12-24)

- Most roads in public maps have no surface written, and those that do can be wrong: `West Washington Street` is tagged asphalt, and Street View shows concrete
- Tried separating asphalt from concrete by brightness in the aerial: tested on 155 tagged roads, the two kinds had the same median (176), so it cannot tell them apart and was given up. Before drawing conclusions, test the method on known answers first
- The way: first look at five or more streets and write `usualRoadSurface`; single ones that differ go into `streetFixes`; both need evidence
- Weathered asphalt is light gray, not black. How to measure: in the same overcast Street View picture, the brightness ratio of pavement to sidewalk. `Jefferson Street` is 0.85 and had been drawn as 0.33. In sunny photos avoid building shadows

## Ordinary buildings drawn too low (2026-12-24)

- Boarded houses used to be capped at 6.4 m across the board, for fear that tree crowns would make the measured roof too high. As a result, four-story apartments with clearly visible roofs were also squashed to two stories, and 210 buildings across the campus were more than 1.5 m too low
- Now every building carries `isRoofClear`: if in eight tenths of the 1 m cells the highest and lowest laser points differ by less than 1 m, it is drawn to the laser eave height. In woods this difference is 15 to 25 m, on a roof surface 0.2 m
- Try a measuring method on a known tree and a known roof first. This time the first version gave every building full marks, and one try on woods exposed it: a numpy write in reverse order gets turned back into forward order; use `np.maximum.at` and `np.minimum.at` for max and min
- The score books a fault under the name of the nearest landmark, which is not necessarily that building's fault; first see who is at the coordinates

## Bridges (2026-12-24)

- Water showing at the bridgehead: the bridge in the public map stops at the edge of the abutment, where the bank already slopes into the river. The deck has to keep extending onto the bank until the whole road width rests on the ground; looking only at the centerline misses one side (`src/world/bridgeBanks.ts`)
- Press the last meter at the bridgehead into the pavement so that no step shows; change only the drawing, not the walking height
- Railings stepping out of line section by section come from a 0.1 m jitter in the laser heights, and each section being placed level. Smooth the heights first, then run the railing along the deck
- Sidewalk and roadway are two lines in the public map, and water leaks between them. Those that are parallel, at the same height and less than 2.6 m apart are merged into one (`src/world/bridgeNeighbours.ts`)
- Some skybridges are not marked as "bridge" by the laser scan and used to be drawn flat on the ground. Look for a flat layer among ordinary points (45% within 0.35 m); those next to buildings do not count, to avoid catching gallery roofs; those connected to confirmed bridges count
- A path passing under a bridge measures the height of the bridge above and must be removed; but the points at both ends are connections and cannot be removed
- How many spans a bridge arch has: work it back from the bearing angles of two piers in Street View and the known bridge ends

## Slab joints on concrete roads (2026-12-24)

- Drawing a grid in a shader from world coordinates gives itself away as soon as a road runs at a slant. Joints must follow the road: like lane lines, draw one set of thin strips along the road and one across it (`src/world/streets/planJoints.ts`)
- How it looks in Street View: the joints are straight, about one every five meters; four tenths are filled with black asphalt sealant, about 5 cm wide (the ratio is estimated), and the rest are very thin light-colored saw cuts
- Thin lines flicker in the distance, so fade them out between 25 and 75 m; do not draw them inside intersections

## Slab joints on sidewalks (2026-12-24)

- Sidewalks are like roads: the slab joints must follow the path. The ground is one whole shader and cannot be drawn strip by strip, so compute a small image in the browser from `lines`: for each square meter record the joint direction, slab width and where the edge starts (`src/world/pavingLay.ts`), with no extra file to download
- Coordinates are more than a kilometer from the origin, so a slight error in angle or slab width shifts the joint by half a meter. The phase has to be computed with the angle and slab width after compression
- Isolated grass patches on sidewalks, under 8 square meters and with no tree, are aerial misreadings and are paved over when the map is generated; look only at whole isolated patches, do not grind off the sharp corners of lawns

## Roof and wall coordinates of an old dorm (2026-12-24, `Currier Residence Hall`)

- For a pitched roof, look at the section before choosing parts: take one median per meter in the direction perpendicular to the ridge. 18 → 22 m on the street face and 21 → 22 m on the courtyard face show that the courtyard half has one more story and its roof is nearly flat, not a symmetrical pitch
- When one cell has laser points at both a high and a low level (mostly 5.2 m, a few 0.9 m), it is a light well covered with a grating, not an open pit and not flat ground. For the high level look at the median, for the low level the bottom 20%
- `facadeFrame(start, end)` walks the outer wall clockwise, and 0 of the wall coordinates is at the end point. Written the wrong way round, the window openings are still there, but the frames and stone courses all shrink into the wall; one picture of the front shows it
- Old university buildings were often built in several stages: there are quoins at the joint and the window spacing differs on the two sides, so do not space the whole face evenly
- Find a Street View picture taken square-on to the wall: when the image is parallel to the wall, pixels and meters are in a fixed ratio, and one picture measures the window columns, doors and joints of the whole wall. First use two window columns with a known spacing to get pixels per meter, then measure the rest
- When a check says "not built" but it is clearly there in the view, suspect the check first: when a building was returned in several pieces, `building:check` once saw none of them

## Laying out the windows of a long wall correctly (2026-12-24, `Hansen Football Performance Center`)

- When windows will not line up, check the wall length first. The brick joints measured 7.5 m on one face and 7.75 m on another because the model's wall was 4 m short, not because the photo measurement was wrong
- When a wall measured from Street View is longer than the real one (24.45 m against 22.1 m), every position on that wall has to be scaled down by the same ratio
- Read the four edges of the roof from the laser scan row by row (the leftmost and rightmost at that height every 2 m), which is more accurate than looking at the cell image; the range taken must be larger than the roof, or what you read is the crop edge
- White glass stuck a few centimeters in front of clear glass is fine up close, but beyond a hundred meters it flickers into jagged edges. The two panes must sit one after the other, not stacked
- When one wall is split into an upper and a lower section, overlap the two by a few extra centimeters instead of aligning them exactly, or a string of bright dots leaks through at the joint
- When planting shrubs along a wall, first write a "does not go into the wall" test: with the outward direction written the wrong way round, the shrubs are planted inside the building, and from outside you only see "not planted"

## A whole building from rough to crafted (2026-12-24, `Van Allen Hall`)

- Start with one Street View picture square-on to the whole wall; with both wall corners in the frame, one run of `pnpm photo:wall` measures the panel joints, window columns and floor heights; the camera height worked back should be 2 to 3 m above the pavement, trust it only when that matches
- Public map outlines can be off. Count the roof-height laser points in 0.4 m cells, and where the count drops to zero is the edge of the wall; this building is 1.3 m wider than the map, and the low part is off by 0.7 m
- An aerial texture floats above the low roof: the model draws its own roof but its ID is not in `LANDMARKS_WITH_OWN_ROOF`. It cannot be seen from the ground, and `pnpm proportions` reports it
- Before a golden case says "no sign", every entrance must have been looked at; "none" was written after looking at only one face, and later one was seen on another street
- A segmental arch canopy can be put together from a few dozen narrow boxes: with pieces 0.18 m wide, no steps show from the street
- When the back cannot be seen, try several street corners: from a block away, through the gap between two buildings, the whole wall can often be seen
- A rough model next door drags down the whole picture and is also counted by the proportion check. After finishing one building, put the one right beside it next in line
- When the same mistake is made a second time, it goes into a tool: writing "no sign" after looking at only one face was wrong on two buildings, and now `pnpm signs` does not accept such an answer
- Replace the generic street-crossing skywalk with the real thing: add its ID to the `madeOf` of the building it belongs to, draw its roof yourself, keep only the posts for pedestrian collision, and the deck does not block people
- Colored metal panels and glass look more cyan and vivid in the view than their color codes; lower the saturation first, then tune side by side with Street View
- Check the camera before heights measured from a photo: if the worked-back camera is less than 1.9 m above the pavement, low values will be off by half a meter to a meter; take wall-edge coordinates from the outermost edge read from the laser scan, not the lines of the public map. `pnpm photo:wall … road=` checks this
- When comparing floating point numbers in shared parts, leave a margin: vertices are stored in single precision, and 1.62 becomes a tiny bit larger
- `fc.assert` of `fast-check` is asynchronous, so the test must use `async` and `await`, or the failure only surfaces as an unrelated error
- For a face blocked by another building, first try Street View points in the courtyard and on the walkways: put `viewpoint` right in the middle of the courtyard and Google jumps to the nearest walking Street View. That is how the south face of `Biology Building` was found, and the arched top previously guessed from a distant view was wrong
- When the measured window columns are all offset by about 1 m from the adjacent face while the column spacing is the same, first suspect that you clicked on the outer edge of the eaves instead of the wall corner
- For a very long repeating facade, count the bays first: find a Street View picture showing the wall corner from each end, and join the counts at a recognizable place in the middle (the post where the glass turns into brick wall); then divide the total length measured by the laser scan, and the resulting span should differ by less than 5% from the one measured by `photo:wall`
- Public map wall corners can be off by more than 2 m. Before making a long building, rotate the laser scan to the building's direction, read the outermost edge every meter and set the wall line by the median, so tree crowns do not pull it off
- When tinting brick, compute in linear brightness, do not guess from hexadecimal digits: convert the target color and the current color to linear values and then divide
- Street View and satellite picture coordinates can both be off by 1 to 2 m together. First work out the offset from a wall corner in the photo that the laser scan has measured, then subtract that offset from the other things in the same photo
- **For buildings where the laser scan is out of date, work back the elevation from the Street View car**: add `road=<pavement height>` to `pnpm photo:wall`, and with the wall width known the camera height can be computed. A camera more than 3.2 m above the pavement means the whole building was made too tall; check again with the height at the wall ends and the number of steps. Shift the whole thing only when all three agree
- A group of turned boxes: first work out the angle from one long edge in the public map, re-tabulate the laser scan at that angle, and the edges and roof heights of each box can be read directly, with no guessing
- Picking the wrong wall in a photo gives absurd numbers (a height of -78 m). This is a good signal: switch to the perpendicular wall and read again
- Stainless steel looks blue under a blue sky, so give the panels a little warm color to counter it; keep the light-and-dark difference between limestone blocks within 8 percentage points, or it looks like camouflage
- When a building seems to have "an entrance standing in mid-air", there is most likely a sunken courtyard and ramp wall next to it; look at one Street View picture at each of the two ends of the building
- Satellite pictures are taken at an angle, and the gray band at the foot of a building may be wall surface, not a walkway. First work out the lean from the distance between the roof edge and the wall foot, then identify things on the ground

## Old dorm plus new dining hall: `Hillcrest Residence Hall` (round 26)

- For a long, repetitive dorm, write it as "masses × a window list for each edge": one outline and one top height per mass, and each edge only says where the windows are and how many rows. More than three hundred windows take less than a hundred lines
- The adjacent low wing must reach a little into the tall mass, not line up exactly: in the first version the two dining hall wings stopped at the edge of the setback, leaving a slit on the front through which grass could be seen; the proportion check did not report it, a screenshot showed it
- Once a base 10 cm thick has been applied to a panel, windows and doors added later have to be measured out from the surface of the base, or the base covers them
- Tree crowns make `pnpm proportions` report "something is there that we do not have": first check in Street View whether it is a tree, and if so write it into `scanExceptions`
- For screenshots use `CLEAN=1 pnpm shots <folder> day "name=x,z,heading,pitch=rise milliseconds"`, two pages shoot at once, about 25 seconds for ten pictures
- The fire escape `addFireEscape` and window air conditioner `addWindowCooler` are shared parts, which `Currier Residence Hall` also uses

## Open garage: `Cambus Maintenance Facility` (round 27)

- For a building you can walk into, do not give the whole building as the collision area, only thin strips for the walls and small squares for the posts; the test walks along the driveway every half meter to confirm nothing blocks it
- There has to be something to see inside, or it is empty: floor, posts and light strips on the ceiling are enough. Do not lay a separate slab for the floor, it interpenetrates with the terrain; include the inside of the building in `pavedAreas` and use the terrain directly
- When `photo:camera` reports "WRONG CORNER?", delete that corner before trusting the height: this time the ridge corner pulled it off by 0.4 m, and it was replaced by converting with both ends aligned on the ground and eaves measured by the laser scan

## Go back to `guessed` faces: `Hawkeye Indoor Track Facility` (round 28)

- Faces that had no photo when made were marked `guessed`, and later, when Street View could be seen, nobody went back. Faces marked "`guessed`: waiting for Street View" in the checklist are looked at first on patrol
- How far the eaves overhang can be seen by reading one row of laser points every 2 m along the wall: this one overhangs 3.6 m at the gable peaks and 0.6 m at the valleys. The `prow` of `CrossGableHall` is this difference
- For slanted concrete buttresses use `src/architecture/slopedButtress.ts`, with the collision area from `buttressRing` on the same data
- For things like canopies that stand some distance from the wall, one Street View picture alone measures them wrong; measuring once in each of two pictures from different positions solves both the position and the overhang

## Correcting Street View with symmetry and floor height: `Parklawn Residence Hall` (round 29)

- When only one wall corner is visible in a Street View picture, the camera's distance from the wall cannot be worked back, and window spacing comes out uniformly small (this time 10% on the east side, 20% on the west)
- First count the order of the windows across the whole face from an angled photo and see whether it is symmetrical; if it is, the centerline must fall at half the wall length, and the floor height should be about 3 m; the correction is successful only when both conditions give the same ratio
- For a symmetrical building write only half of the window table, generate the other half by mirroring, and guard it with a test

## Curved wall and two Street View pictures checking each other: `University Services Building` (round 30)

- Split a long curved wall by window: one flat wall per window, with sections meeting midway between two windows. With a radius of 69 m and sections of 3.7 m, the flat walls differ from the true arc by only 2 cm, and windows and parts can all be those for ordinary flat walls
- Compute the arc radius from the laser scan: measure the edge at both ends and at the most bulging point, `radius = (half length² + bulge²) / (2 × bulge)`, then verify with three or four points in the middle
- Compute the same wall once from each of two Street View pictures; the half near the camera has the smaller error, so take the near half from each, then see whether the sum for the two symmetrical sides is the same number
- At first this round took only one wall top as a known point, and vertical dimensions came out 8% large; afterwards, giving both ends of the wall top and both ends of the wall foot to `pnpm photo:camera` got it right in one go, with 3.77 m window spacing. From now on measure like this directly
- For the sunshade frame outside the glass use `src/architecture/sunshade.ts`; where the laser scan drops suddenly by 1.5 m or 6 m one cell outside the glass, that is it

## Tall towers and low buildings out of sight: `Rienow Residence Hall` (round 31)

- The laser cannot reach the ground on the shaded side of a tall building (it is empty in `building:scan`). For the corner of the low building use two Street View pictures instead: work out the direction of the corner in each, and the intersection of the two sight lines is the position; this time it differed from the public map by 3 m, and the intersection matched the aerial
- For the number of floors, count air conditioners or windows first, then compare "top of first-floor window + floor height × number of floors" with the roof in the laser scan; it counts as right only when the difference is under 0.3 m
- For top-to-bottom window bands use `src/architecture/windowStrip.ts`: first cut a full-height opening in the wall, then place windows, spandrel panels and air conditioners floor by floor. The part hidden by the low roof also has to be carried half a meter further down, or the whole lowest window disappears
- When the checklist is stopped by a check, first ask "was the thing actually made"; do not change the wording or switch the status to get it through: this round wrote the benches and planters that had not been placed as `simplified`, the previous two buildings had been merged that way too, and the checks and the things were added later
- For benches, trash cans, picnic tables and stone planters use `src/architecture/yardFurniture.ts`, and for red brick paving `src/world/brickPaving.ts`; before placing them, check that the sidewalks on our map match Street View, or they end up on the road
- When the Street View is from 2015, take another look at courtyards and roofs in the satellite picture: this round's red brick courtyard has since become a planted area, and the roof truss of `Hillcrest` is gone too
- The "© 2026" on the Google satellite picture is the copyright year, not the capture date. The satellite picture south of `Slater` still shows demolition rubble, while the August 2025 Street View shows the new building nearly finished. When the two differ, use the Street View with a capture month to decide which came first; in the evidence write "viewed in 2026", not as the capture year
- When one known point is mislabeled, `photo:camera` drags the other walls off with it; delete it and recompute, do not split the difference

## Buildings of the same design: `Slater Residence Hall` (round 32)

- First compare all four walls with the laser scan: of two buildings of the same design, one can be the other flipped north to south, differing only by a translation. Once that matches, extract the building body into a shared part (`stripTower.ts`) and flip it with `mirrorParts` from `src/architecture/mirroredParts.ts`; it also turns the face orientation the right way round
- Same design does not mean identical: which side the air conditioners are on, how wide the recess is, how many steps, the low building beside the entrance; all have to be checked one by one in Street View and made parameters or written separately

## Building with vertical panels between brick piers: `Wendell Johnson Speech and Hearing Center` (round 34)

- Academic buildings of the sixties and seventies often have this kind of wall: windows and light-colored panels alternate vertically in narrow strips, with brick piers between the strips. The part is `addPierWall` in `src/architecture/pierWall.ts`; for each strip write where it starts and which segments are windows
- Measure the spacing first, then count the strips: three cameras each measured 2.23 m, and dividing the wall length gives exactly 28 bays, which settles that they are equal divisions and gives evidence for the strips hidden by trees as well
- For a building set at an angle, first convert both Street View and the laser scan to the building's own axes before measuring, so the numbers come out neat
- When a building makes its own walls and porch, also register it in `LANDMARKS_WITH_OWN_WALLS`, or the generic outline blocks people outside the steps; `ownWalls.test.ts` checks this, and it caught `Slater Residence Hall` from the previous round

## Slopes: retaining walls and outdoor stairs (`Hillcrest Residence Hall`, round 35)

- Half of whether a building looks right is the slope: the building was not changed, only the grass slope was replaced with three retaining walls, and the view matched Street View
- The top of a wall cannot be taken directly from the ground height behind it: behind the wall there is often still a slope, so measure two points and project down the slope back to the wall face, or the wall comes out half a meter too high and the upper and lower walls run together
- Zigzag stairs: `steps` in the public map gives the plan, `pnpm scan:slice` reads landing heights at 1 m, and the part is `src/architecture/stairFlight.ts` (steps, handrails and walkable surfaces generated in one go)
- Railings must be registered as edges that cannot be crossed, or people walk off a landing into the air; write a test that "walks from top to bottom and back again", which is more reliable than looking at pictures
- When Street View for one place has several years, look at the latest: the fire escape door looked red in 2015 and is gray in 2024
- The ground mesh used for display has 2 m cells, coarser than the 1 m of the laser scan terrain: behind a wall, push the terrain a further 2.8 m down and back and cover it with a strip of fill, or triangular clumps of grass poke out at the wall foot
- A driveway going down: a wall on each side, a wall at the end and a black doorway turn "a hole in the grass" into a garage entrance
- Grass showing on sidewalks as round spots and thin strips: the old rule treated everything "not bright enough" as grass, so building shadows and tree crowns became grass. Color cannot separate grass in shadow from concrete, so judge by patch: keep those connected to lawns that can be seen, remove those that are isolated and that nobody can see
- For a cleanup change, produce a comparison picture of "what was removed" before trusting it: the first version wrongly deleted real lawn under the big trees north of `Seamans Center`, which looking only at the fixed junction would not reveal
- Calibrate a Google satellite picture before measuring on it: find a building whose outline is known and divide its real width by the pixels. The "60m" or "70m" in the address is not a scale, one zoom level covers several such numbers. In round 37 two lawns were registered a third too small because of this

## Outdoor steps with planters: the south plaza of `Main Library` (round 39)

- One frontal Street View is enough when its camera is checked first: compute where a known building corner should appear, and go on only when it agrees within a meter. The spacing of repeated things (planters 6.0 m apart) came out the same from Street View and from the satellite picture
- On the satellite picture, tall roofs lean, so the roof edge is no reference for things on the ground. Take the width from the roof for the scale, then measure from one thing on the ground to the next; the absolute position comes from the laser scan
- Lower the ground 0.3 m under the treads with `terrainGrades` (`from`, `to`) and add a thin slab at the head and the toe, because the drawn ground is a 2 m mesh and leaves a notch there
- Shared parts: `src/architecture/globeLamp.ts` (lamp with five globes), `src/architecture/slopingPlanter.ts` (brick bed along a flight, with flowers), `addStairFlight` with `railAt: "middle"`

## Correcting a template building from one Street View (round 40)

- Measure the window spacing instead of guessing it from the look: spacing in pixels, divided by the focal length in pixels, times the distance from the camera to the wall. `Phillips Hall` had 2.4 m written down, the picture gives 1.4 m, so the front showed little more than half of its windows
- Focal length in pixels = half the height of the picture / tan(half the vertical angle). The number before `y` in the address is the vertical angle
- A rule for the ground floor (`lowerWall`) must stop at parts that stand on a roof; look at a building with several tiers before calling such a rule done

## Making one building look like its photo (round 41)

- A checklist full of `done` says the parts exist, not that the building looks like the photo. Put Street View and ours side by side from the same spot (`pnpm inspect`, `pairs.jpg`) and measure the colors (`surfaces`), before believing your own answers
- Measure a color in a zoomed picture of the surface alone. A box of a few pixels in a wide picture mixes in stone bands and windows
- A camera in bright sun overexposes. Compare the wall with the pale stone next to it in the same picture, and keep that ratio, instead of copying the wall color alone
- Shade makes a wall darker, grayer and bluer: mark such a surface `isOtherLight`
- Glass under a clear sky is blue because it mirrors the sky; if the photo was taken under clouds, the glass there is gray. Change the glass (tint, how much it mirrors), not the sky
- A flat dark panel in a doorway reads as a painted door. Give the opening depth: side walls, a ceiling, a back wall some meters in, something standing inside, and the gate in front
- Large plain surfaces need their joints: metal panels with `addPanelJoints`; photo textures that repeat every meter with `mottleBrick`, which lays uneven patches and streaks over them

## A tower with an overhanging crown (`Stead Family Children's Hospital`, round 42)

- The laser scan sees a tower from above, so its outline is the edge of the crown, not the wall. Trace the roof edge from `heights.npy` of `pnpm building:scan`, use it for the crown, and set the wall back by the overhang seen in Street View
- The outline on the public map was off by up to 5 m and had no cut at the north-east corner. `pnpm inspect` showed it as "ONLY in ours" at roof height on one side and bare ground under the crown on the other: when both appear, the outline is wrong, not the height
- A ring traced by rays from the center has small bumps that `smoothOutline` turns into a wavy wall. Average each point with its two neighbors before using it
- A pit beside a building younger than the scan is the building site. Check the year of the scan against old Street View, then level it with `terrainGrades` and write both dates in the evidence
- Count one segment of windows in a close picture (field of view 30) and repeat it round the building; put the color boxes of `surfaces` on that close picture too, a wide picture gives bands only a few pixels high
- Rows of windows in pale panels: one closed glass wall set back 0.25 m behind the wall line, spandrel bands on the wall line, and piers between the windows. Use material `blueGlass` for slate-blue glass
- `pnpm inspect` reloads the page when a source file changes while it runs and then stops with "Execution context was destroyed": wait for the edit to settle and run it again
- A long thing beside a road (wall, canopy, fence): take its line from the aerial, then find each end from one Street View by the heading of the end in the picture: the ray from the camera meets the line at the end. Check one end against the aerial; here both gave z 298 to within 2 m
- The oblique aerial pushes a roof sideways by about 0.4 m for every meter of height, so a tower hides what stands at its foot on one side: read that side from Street View
- A raised planter behind a wall is a `terrainGrades` ring that starts behind the wall face; a ring that starts on the wall line lifts the sidewalk in front of the wall
- Anything cut out of rows (a way into a stand, an aisle) must end on whole rows: decide by the rows the hole touches, not by where the middle of a row lies, or the row at the edge runs through the side wall
- Look at every repeated part once with a field of view of 12: a strip that reads as one dark sheet in a wide picture was banded glass
- A ground picture of 26 pixels per meter is 13 screen pixels per texel from standing height: speckles painted into it become blobs. Paint only the layout and add a tiling grain in world coordinates (tile about 2 m, strokes 2 to 5 mm wide) for color, relief and frayed line edges; a tile under 1 m averages away to nothing at walking distance
- A check that reads a picture must fail when the picture did not draw: with a broken shader the field vanished, the lawn under it showed, and the grain check passed on the wrong ground

## Water that looks like soil (2026-12-24)

- The rules for water are in [WATER.md](WATER.md); this is what went wrong. The river body was mixed from two browns by a noise tens of meters wide, and both browns were picked from a photo taken flat across the water. From above, where no sky is mirrored, that is a brown surface with cloudy patches: soil
- A color picked from a low photo of water is mostly sky and far bank. Take the body color from the aerial, at spots that `pnpm water` finds in the terrain, and tune the school's `water` colors until the picture from above matches
- Keep variety in water for what causes it in reality (ripples, wind streaks, shallows, shadows), and keep those out of the body color
- Scripts that judge a surface from above must skip spots where the aerial itself is uneven: a bridge, a boat or a shadow stands there

## Lawns that look painted (2026-12-24)

- The rules are in [GROUND.md](GROUND.md), "Lawns: what the eye sees". Three causes were found by looking straight down and comparing with the aerial: stripes drawn at full strength at every angle, lawn colors picked by eye, and thatch under the blades darker than the turf beyond
- Whatever colors the turf must color the blades the same way. The aerial tint was on the turf only, so every change of it would have drawn a ring around the viewer; both now call `lawnTint`
- A GLSL snippet in a plain string does not fill in `${...}`. The page still loads, the material just is not drawn, and a color check then measures the ground under it. Read the first lines of a check's output: `drawing failed` means every number after it is void
- A check that stands on "the aerial is even here" must skip places where it is not: a bridge over water, a painted sports field

## Streets with the wrong surface (2026-12-25)

- The rules are in [GROUND.md](GROUND.md), "Streets: what the aerial shows". The public map's `surface` was wrong on about 40 streets of one school; correcting them one by one hides that it is one fault
- A rule that passes its own check can still be wrong. The first version also turned dark streets into asphalt, and `pnpm streets` was content, because the check and the rule read the same aerial with the same bias. Street View of four changed streets showed three wrong. Whenever a rule and its check share a source, look at some of the changed places in another source, and look in both directions of the change
- A check that takes minutes is a check that is skipped. Flying the camera to 300 spots took over 25 minutes; drawing the same spots straight from above inside the page (`colorsFromAbove` in the inspector) takes 30 seconds
- A new ground surface that follows the lines of the map needs no new picture from the factory: work out its edge at runtime from `lines`, as `brickRoads.ts` does
- Before measuring something from a picture, read all the tags the public map has for it: lane directions, bike lanes and crossing paint were in the data and thrown away by the map build
- `fc.assert` is asynchronous here: without `await` a failing property prints an unhandled error and the test still counts as passed. A new test that does not fail before the code is written has not been tested; break the code on purpose and see it fail
- Run only one check that opens a browser at a time: three together starve each other of the graphics card and time out

## One season for everything (2026-12-25)

- Colors that belong to a season live together in `src/assets/materials/season.ts`: lawns, leaves of each broadleaf species, leaves on the ground, and the warm light of the drawn look on leaves. Changing one word changes them all
- A tint tuned for one season spoils the next: the drawn look warmed all leaves for autumn and turned spring green into olive. When colors change, look at both looks and both times of day

## Look at a stadium from the inside too (2025-12-25, `Kinnick Stadium` corners)

- **What went wrong:** the four outer sides were compared with photos, the inside never was. The ground swelled through the corners and two green banks were missing until the user sent pictures
- **Why:** the laser scan takes rows of seats for ground, so the terrain rises under the stands; and `pnpm inspect` only asked for the outside
- **Now:** `groundThroughStand` in `src/architecture/grandstand.ts` reports ground above any step; flatten the bowl with a `terrainGrades` ring. `pnpm inspect` asks for the inside corners
- **Position of a corner:** measure it on the satellite picture, with the edge of the turf and an outer wall of known position as the scale, then check against the scan. One wing was 4 m off
- **User panoramas** (`!2e10` in the address) can have a wrong position and heading; find north from the buildings around. Prefer Google's own (`!2e0`)
- **Aisles are fixed lines** through all rows (`aislesThrough`), not a new count for every row

## Slab joints of neighboring walks (2026-12-25)

- When every walk lays its own slabs, the joints break wherever two walks come close, and a plaza crossed by many walks turns into rubble. Walks within about 12 m that run nearly parallel or square to each other share the grid of the longest one
- Judge "nearly" by how far the slabs slip sideways along the walk, not only by the angle: 4 degrees do not show on a stretch of 10 m, on 80 m they carry the joint right across the walk
- Carry the slabs 8 m past the edge of a walk, so that the paving beside it does not fall back to a grid of its own. Further out gives nothing: breaks against plain paving turn into breaks between walks
- A measure of joints that meet is best satisfied by one grid over the whole map, which is wrong. Check in the same run that the slabs run with their walk

## Finding posts from many views (2026-12-25, lamps around the Old Capitol)

- Google also walked the paths of many campuses, and visitors leave photo spheres. Ask for a viewpoint on the walk itself, the nearest picture opens
- In a picture with pitch 0 a post of known height gives its distance: height in meters times focal length in pixels, divided by its height in pixels. The focal length is half the picture height divided by the tangent of half the `y` angle in the address
- The place Google gives is 1 to 4 m off. Solve all cameras and all posts together, with building corners as fixed points; a post seen from two or more places is then good to 1 or 2 m
- When one direction from two places meets nowhere near the other, two different posts were taken for one

## The blue hour, bright enough (2026-12-25)

- A phone exposes for the sky, so the ground in a sunset photo is black. Take the sky and the clouds from the photos, never the ground
- A cloud lit from below is told by its ridges: compare each spot with the photo about 5 degrees around it. Dividing red by blue finds clouds away from the sun, but beside the sun everything is reddish and the cloud turns into one flat veil
- Half orange and half blue make gray lilac. Keep the step from the glow to the blue narrow, or the sky beside the sun turns pale
- If some buildings stay black, measure every wall before touching a material: nearly all of the dark ones faced away from the sunset, so the light was missing and not the color. Light thrown back from the ground lifts the walls while the ground stays dim
- Do not edit a file while pictures are being taken: the page reloads and the picture shows the loading screen. When only the contact sheet looks broken, open the single pictures first

- Before polishing the surface of a finished building, check where its windows and pilasters stand. Solve the camera of an official Street View picture from roof corners in the laser scan, then read every edge in meters: on the first crafted building the windows were 0.7 to 1 m off for weeks because each picture was compared only by eye. Panoramas uploaded by visitors are bent; use them for materials and doors, not for sizes
- Rubble stone needs little contrast: most blocks within 5 points of lightness, a tenth of them brown and gathered in patches. Strong contrast looks like a patchwork

## The ground as a whole (2026-12-25)

- Everything gray in an aerial is not a plaza. Give every piece a kind first (road, walk, yard, lawn), then a material; fixing spots one by one never ends
- What touches a piece tells its kind: only walks and halls, it is part of the walk; a road, it is a yard; mostly grass and no sun on it, it is grass
- One yard is one pour. Judge its material once for the whole piece, since shadows and trees make spots if every cell is judged alone
- Two facts packed into one channel of a picture blend at their border and show a third one: a line of slabs appeared between tar and road. Put the values so that a blend passes quickly through the wrong one, and let one side reach under its neighbor
- A default surface for "nobody mapped it" hides how much is guessed: 1079 of 1119 drives had it
- Save the inputs of one slow step and try the rule on them; a full rebuild takes 2 minutes

## Opening the page faster (2026-12-25)

- Measure on the packed site with an ordinary line (`pnpm opening`), and make the check fail when the page itself failed: a page that broke early looked like a page that opened in 4 seconds
- Look at when a file is asked for, not only at how large it is. Pictures were asked for after the map had arrived, the sky after the aerial; asking for all at once saved more than two seconds
- When the line is full, the order decides. With 18 files sharing it, the ground heights came last and the processor waited for them. Asking for the pictures only once the map is there lets them travel while the ground and the buildings are computed: 6.3 s became 5.7 s
- A small file behind large ones can hold up everything. The buildings waited 0.8 s for 164 KB of leaf photos; asked for at the start, 5.7 s became 5.0 s. Profile the idle time too, not only the busy time
- Nothing has to wait for a picture: make the texture at once and let the picture arrive in it, wait only before the first frame
- A long call to the graphics card is often a wait for earlier work. Setting the size of the canvas took 1.4 s because it stood behind the sky; the wait moved on to the next call until the work itself was started earlier, during the download
- Send only what is read: roof heights are needed on and around buildings, 22 percent of the map
- Before making a step faster, keep a fingerprint of its output; afterwards it must be the same byte for byte
- Other programs change the times by seconds. Judge megabytes, order and freezes first, and compare times only when taken one after the other
- To find who keeps the graphics card busy, ask for a fence (`fenceSync`) after every step and note when each one is done. Canvases drawn in 2D share the card's queue: a `filter` set for every single leaf kept it busy for 1 to 3 s, while leaf photos lit once in a few steps cost nothing and look the same
- Compile the shaders first, wait for the fence, then send the pictures one by one; the other way round one call blocks the page for up to 2 s
- Prove that data left out is not missed by computing the result with and without it, number by number. Pictures looked right while roofs across the edge of the map had changed
- `pnpm check` writes an unpacked `dist`: build with `pnpm site` before timing
- Cut long loops at places where nothing is half done and let the page breathe there, a dozen pieces at a time: a pause after every single piece adds up

## Sun on water at sunset (2026-12-25)

- A glitter that is only added to the surface shines through trees and houses. Work out once from the map which water the low sun reaches (highest things toward the sun, one sweep over the grid, under half a second) and let it glitter only there; the shadow map cannot say it when the light stands higher than the visible sun
- With the camera level, a piece of water mirrors the piece of sky as far above the horizon as it lies below. That gives a check without knowing the scene
- Lifting dark water with its body color makes it muddy again. Lift it with a cool light, or leave it dark
## Dormitory tower with a round lobby (2026-12-25, Stanley Residence Hall)

- Old notes that say "no photo of this side" are worth testing again: the walks around the building had official Street View pictures of three of the four sides
- Solve the camera even when Google gives a position: here it was off by 5 m on one walk and 9 m on another. A camera that is solved from two corners of the roof puts window columns within 0.2 m
- Count the windows storey by storey. The top two storeys had narrower windows in pairs with another spacing, and repeating the lower storeys would have been wrong
- A mapped way in is not proof of a door: the walk that ends at the wall on the public map goes under a bridge in the photo, and the door drawn for it was invented
- Laser ground read as the lowest height in cells of half a meter shows walls, docks and flights of steps at once: a column where the number jumps is a wall, two jumps with a flat between them are two flights
- A sign with its base behind a low wall is right, a sign standing in the wall is not. `pnpm signs` now shoots rays at the lettering and through the body; the same command finds low walls with open corners
- Look once more from straight in front with a narrow field of view: a door "hidden by the canopy in every picture" was visible between the canopy and the stair, and a chimney nobody had listed stood behind the tower
- Ask the laser for the ground line in front of a wall and a stair before trusting a position read from one photo: both stood two meters too far out, on top of the mapped sidewalk, and `pnpm walkways` reported exactly that
- A low wall with a raised lawn behind it is a retaining wall, not an ornament: register it in `retainingWalls`, then the lawn, the trees and the sign behind it stand at the right height

## A tall dormitory with glass towers, and the stairs beside it (2026-12-25)

- Window frames that break into dashes far away are fighting with the glass for depth, not too thin. One step of depth is distance squared / 3.4 million meters: 3 cm at 320 m, just the 3 cm a frame stands in front of its glass. `createWindowGlass` pushes the glass back by 4 steps, `stackedDepth.test.ts` guards it. Any other sheet a few centimeters in front of another needs the same, or a real gap
- The number before `y` in a Street View address is the **vertical** field of view. Read as horizontal, every distance comes out twice as long
- Measure a turned building in its own frame (origin at its center, axes along its walls). A wall is then one number and repeated windows line up at once; `createTurnedSite` turns the finished model
- Where a face shows no corner the scan knows, solve three panoramas together with shared unknown windows: one camera alone was off by up to 1 m, together they missed by 4 pixels
- A depth push for glass must not grow with the slope of the view (`polygonOffsetFactor` 0): seen from the side it pushed door panes behind their solid frame and doors turned into black boards
- Compare from the solved camera of the owner's photo as well. From one spot across the river the wrong color of the tower tops and of the skybridge was plain at once, after eight close views had missed it
- A `terrainGrades` ring also pulls down the ground about 2 m outside it. Drawn to the edge of a terrace it left a ditch 1 m deep across the footway beside it: end the ring 2 m inside the wall and run `pnpm walkways <school>` after the rebuild
- Before calling a wall unseen, search for pictures as well (`docs/PHOTOS.md`): the owner's own page about the building had a 4032 pixel photo of courts that no panorama shows. Solve its camera from roof corners like that of a panorama, with the focal length as one more unknown. It also showed that windows copied from memory of the neighboring wall were 0.11 m off per column
- A scanned ground that climbs toward a garage or a tall wall is smeared by the scan. If the pavement in Street View is level, flatten it with `terrainGrades`

## A dormitory and what lies around it (2026-12-25, Burge and Daum)

- "What is behind the door" is a question for the ground plan first: two halls joined by a tunnel have no corridor above ground, and drawing one would be invention. Read the housing pages for the words tunnel, skywalk and lobby before looking for a corridor in pictures
- A covered walk hides at the end of a curved front, where no picture taken from the street looks. Step along the front with the viewpoint every 5 m and look back along the wall
- Heights read from one picture were 0.6 m too high on a street that slopes. Take floors and sidewalks from the laser scan and only the count of steps from the picture
- Steps vanish when the smoothed ground keeps its slope through them. Give the foot of every flight and of every low wall its own `terrainGrades` area, then look at it from the street
- Silver panels made with a white material look like plaster. Compare them with something white in the same picture, such as the roof edge
- Before trusting an aerial for a bed or a walk, take off the lean: here roofs stand about half their height too far north, while the ground is in its place


## A dormitory on a slope, with a dock, terraces and outside stairs (2026-12-25)

- Compare the outline on the public map with the laser scan before the first wall: the dining wing of the first such building was up to 4 m off. When you correct it with `outlines` in `school.json`, a mapped driveway may stop short of the new wall, and `building:check` then says "0 of 0 mapped ways in". That is not a pass; write a test for the doors of the dock
- The building smears into the scanned ground up to 3 m from its wall. A dock, a terrace or a paved yard next to a wall needs its own `terrainGrades`, with heights read further out. Keep the ring as small as the smear: a ring that is too large tilts good ground
- A deck and the ground must share the end point: start the deck of an outside stair on its landing and end it one step into the walk, and read the ground height there after the map is rebuilt
- A retaining wall drawn as two pieces leaves a hole at the corner. Draw one path around the corner and offset it with `offsetPath`
- Solve the camera from four roof corners of the scan once per Street View picture, then read lamps, posts and doors from the ground or wall plane; keep the camera in `golden/sightlines.json` so the check can use it again. Throw the camera away when a corner misses by more than about 15 pixels. One bad corner bends the whole answer: a dock measured with a camera that missed one corner by 297 pixels stood 0.35 m off, with doors a quarter of a meter too low. For a flat wall seen head-on the share between two scanned corners of that wall is enough and safer
- Compare a brick by three photos in different light before settling its color: every one of them showed the dark brick of the hall grayer than ours, by a different amount. Take the shared direction, not one photo
- Map tags may lie about curbs: bollards measured in Street View stood in our road because our curb is 1 m further south. Move the bollards with the curb and write it in the checklist
- After changing `school.json`, run `pnpm school <school> --rebuild`; without `--rebuild` it keeps the old map
- A terrace wall may stand higher than its floor. Read wall top, railing top and floor as three numbers; the laser scan shows the wall as a thin line 0.3 to 0.5 m above the floor, and `pnpm sightlines` caught it after the pictures side by side had looked right
- `pnpm proportions` reads `score.json`. A building made for the first time has no entry there: run `pnpm score <school>` and keep only the entry of your building when other desks work at the same time

## A check that measures by chance

- `pnpm ground` compared the middle lightness of 80 random spots of road and walk. Streets are half dark asphalt and half pale concrete, so the middle of 80 spots jumped between 62 and 69, and a small change of the map drew 80 new spots: the check passed or failed by luck. With 400 spots it stays within 2. Before believing that a change broke a check, measure the version before the change with many more samples
- A check in the browser fails without a number when the source is edited while it runs (the page reloads) or when the computer is overloaded (the page does not open in 60 seconds). That is no result: do not read it as a pass or as a fault
- A mapped walk is a hand drawn line and can be a meter off. `pnpm walkways` therefore steps up to 1.5 m aside before it reports a wall, but never through one

## Two materials in one plane

- Brick and stone of the student union lay in one plane over 65 m2 and flickered; `pnpm flicker` then found 1311 such places in 50 buildings. The screen picks one of the two at random for every pixel and every frame
- The cure for most of them is one rule instead of 1311 repairs: `src/architecture/materialLayers.ts` gives every kind of material a fixed place in line (rooms, glass, blinds, brick, concrete, precast, stone and panels, roofs and sheet metal, trim and doors), and `createParts` draws the higher one a hair nearer. Few layers and small steps: with a step for every material, trim would show through walls from a hundred meters
- Glass stands behind everything solid. Placed before stone, it would cover stone frames 3 cm in front of it from 160 m on, because one step of depth grows with the square of the distance
- **Glass and letters vanish behind their wall from afar** (Kinnick press box, 2026-12-25: panes 8 cm out were gone at 200 m). The fixed order pulled the wall forward by an amount that grows with distance and slant, and `pnpm flicker` took the pair as settled. Now the page draws with a reversed floating point depth (`reversedDepthBuffer`, `FloatType` for the depth of the shading pass) and `src/architecture/layerDepth.ts` keeps the layers one millimeter apart at every distance, by moving each face along its own normal. A browser without `EXT_clip_control` falls back to the old way; the tool counts the places that suffer there
- When the user says something flickers, look at it from 200 m and at a slant, not only from the walk
- **Never correct depth per vertex by a value that depends on the distance.** The first version did; a stadium step 90 m long, near at one end and far at the other, got a push many times too large in between and came through the panel in front of it. A shift along the normal is the same for the whole face
- **A position measured to 1 or 2 m can land on the wrong side of a wall.** Three lamps of the Old Capitol terrace stood one level too low, 0.2 to 1.4 m outside the balustrade. Beside a drop write down the `level` where the thing was seen; `pnpm lamps` asks for it and compares
- **A thin tall block on a roof is a crane until seen** (`Roy J. Carver Pavilion`, a wall 52 m long, 5 m wide and 16 m high). Street View of 2021-11 shows the construction crane. `factory/foreign_heights.py` takes long thin arms out of the scanned roof
- **A tower made by hand on a template building needs a `roofCaps` entry** in `school.json` (`building` id, `ring`, `height`, `evidence`), or the scan of the tower itself becomes a block around its shaft (`Boyd Tower`)
- What `pnpm flicker` still reports are two materials of the same layer, and windows in the plane of their wall. There the model has to say which one is in front
- Layers are moved 1 mm apart, so a face set 1 to 6 mm in front of another can land exactly on it. Set one part before another by 2 cm or more, or leave them in one plane and let the layers decide. `pnpm flicker` compares the places after the move
- Glass on glass can mean a window too many. At Petersen Residence Hall the corner window was repeated on the ground floor over the tall strip; Street View shows brick there. Look at the photo before moving one of the two aside
- A lawn that climbs a wall in the laser scan (the grid mixes the terrace above with the ground below) gets an entry in `terrainGrades` in `school.json`, not a change to the wall
- Before trusting a picture of a fault, make sure the camera stands outside: from inside a porch the window bars are behind their glass and show as a row of dots
- The first list was full of false alarms: samples on the round quarter meter counted walls that only meet along an edge (all 107 at Carver-Hawkeye Arena), and undersides closed up inside a building. Look at the model of the largest group before repairing any building; when nothing overlaps there, repair the check
- A check must name what it could not look at. A missing import kept one building from being built, and the list became shorter as if it had been repaired
- When two blocks of one building share a plane, ask which one really stands out: the satellite picture showed 1 m between the two bars of the pharmacy building, the laser scan 1.2 m

## One bridge above another

- The laser looks down and sees only the upper deck. A spiral ramp that dives under itself got the height of the upper turn (3.7 m of climb in 3.4 m of way), and a riverside trail under a railway bridge got the height of the rails. `factory/stacked_decks.py`: where two decks cross on the plan, the covered part keeps the slope between the heights seen on both sides; with nothing seen outside, it has no height and lies on the ground
- "A walk under water" four times, four causes: beyond the edge of the ground, a drive that was not raised like the walks, a borrowed bridge height, and a walk that slides down the bank beside a bridge end instead of meeting it (a real gap of 1.7 m). Look at the aerial first: none of the four was in the river

## A side that was "guessed, no photo" (2026-12-25, Iowa Memorial Union)

- The walk check named a stone wall across a raised walk. In truth it was a glass vestibule with doors on both sides, on a side marked "no photo" months of work ago. Before believing such a mark, open Street View on the **walks** around the building, not only on the streets
- One view square to a wall gives every window: pixels between centers divided by the known length between two corners from the laser scan. Two parallel planes (the vestibule and the wall behind it) check each other
- A fault list that is mostly false hides the true one. Four of nine "something stands through the bridge" were porch columns; with those gone, the real one was looked at the same day

## Side-by-side pictures with the same camera (2026-12-25)

- A comparison is only fair when both pictures have the same camera. Street View `fov` is the angle from top to bottom, usually 90 degrees or whatever the picture was zoomed to; our camera has 58. Seen with 58, a blue stall, a seat wall and a name sign were all out of the frame and looked missing
- Solve the camera of the photo first, then stand there with the same angle. If an opening fills 16% of the photo and 6% of ours, the angle or the place is wrong, not the building
- Paint wider than half a metre must be laid in strips: one wide band only follows the ground at its two edges and can cover the marks on top of it
- The next name on that list, "a part without a name", was the ground itself: a ray also met the rough shape that is only drawn far away. A check that looks at the scene must take the nearest level of an `LOD` and nothing else, and must say the kind and color of a part that has no name
- Halsey Hall had the same mark on two sides (2026-12-25). Street View from the alley and the street behind showed a whole shed, a door with a canopy, windows of glass blocks, and one window and three doors more on the side that counted as done. Count bays by the ratio between the end margin and the spacing, then let the scan decide between two counts: here a chimney had to stand between the sixth and the seventh window

## A hand-made building with a repeated front

- Find the grid before measuring single windows: read one bay from the squarest photo, then test the pitch against the far corner of the laser scan. Seven bays of 6.1 m came out within 5 cm of the wall found by the scan, and every window follows from four offsets
- A door drawn on the public map at the end of a path may stand lower than the path. Look at the lowest points of the laser scan beside the wall: a patch 2.7 m below the lawn was a stair to the basement, hidden by yews in every street picture
- `terrainCuts` works on a grid of one meter, so ground slopes for a meter beyond the ring. Start the cut one meter after the first step, make it one meter wider than a narrow pit, cover the dip outside its walls with a bed or a slab, and let the cut run on under the building beside it, or the ground shows in the corner of the pit. `pnpm walkways` also meets the coarse ground drawn for the far distance (cells of 5 and 10 m) and reports a narrow pit as pierced; look at a picture before believing it
- A wall set forward from its neighbor needs its short return walls too. From the front nothing is missing; walk past the corner once
- Cut the laser scan into strips of a quarter meter before calling a passage flat. At one meter a ramp 1.6 m wide and the lower strip beside it blended into level ground, and its railing was drawn on the wrong side. A height read once from one strip is not the height of the passage
- Look again at the oldest photos after the model stands: a railing, a door sign and a ramp were in pictures taken hours before and had been passed over, and the checks said nothing
- `pnpm sightlines` sees steps in depth of 2.5 cm and more, no change of color. Measure a flush band by hand from the solved camera and keep it out of `golden/sightlines.json`
- Low walls around a bed block as thin strips along their edges, not as one filled ring, or `pnpm inspect` reports every plant in the bed as standing inside a wall

## Old masonry halls (`Calvin Hall`, `Gilmore Hall`)

- **The symmetry of an old hall is a second ruler.** A camera with few good corners was off by 25 pixels on the west side of Gilmore; the columns and bays repeat every 4.2 m about the middle, so the spacing from the good front plus the middle from the scan placed every window. Say in the checklist which numbers come from symmetry
- **Zoom in before drawing a door from memory of a wide picture.** The side door of the annex was first drawn with a pediment. A picture with `fov=15` from the same spot showed a flat cornice, a double door with a glass strip and a stone diamond above. The same picture showed that the lane was concrete, not asphalt
- Steps that the public map draws beside a wall may lead through it. Look at both ends in Street View, make the flight by hand, lower the ground 0.3 m under it with `terrainGrades`, and turn the mapped way into the walk that goes on from its top
- A landing and the flight below it are one deck with three points. As two decks, the check looks past the end of the wide landing, lands far down the flight and reports an end in the air
- A planter as one closed collision ring puts its own trees "inside a wall". Use the rim only: `slottedWallRings` around the closed outline
- A new plaza is grass until `pavedAreas` says otherwise: the aerial sees tree crowns, not concrete. Look at the first picture of the ground before trusting the model around it
- `pnpm shots` counts headings against the compass: a positive one turns west. Compass 110 is -1.92

## Two buildings joined by a skywalk (2026-12-25, Becker and Adler)

- Write down `heading`, `pitch` and `fov` with every Street View picture. The angle is the one from top to bottom, and 90 taken for 100 moved a whole wall by a window
- Solve all pictures from one place as one camera. A round tower is the best test of it: both edges of its outline must touch the circle found in the laser scan, and no corner can be mistaken there
- A satellite picture at 18 pixels per metre, laid on wall corners from the laser scan, gives the paving of a plaza in minutes. Cold gray stripes were stone setts, warm ones concrete; Street View named the material once and the colors gave every edge
- Compare the light and dark of paving with a photo before anything else. Setts tinted from red brick stayed dark brown whatever the tint: a tint can only take light away, so a paler stone needs its own texture
- Count steps in the photo and check them against the doors above them: seven steps left doors 1.6 m high under the canopy, five gave 2.1 m. A pair of numbers that share an edge finds the wrong one
- Follow a recess with the paving down to the doors. The ground of a recessed entrance belongs to no walk on the public map and grows grass right up to the glass
- Standing name signs go into `signs` in `school.json`, where `pnpm signs` can check them. Do not build one by hand
- Test the eye height of a solved camera: it stands 2.3 to 2.5 m over the scanned ground. A camera solved from far roof corners alone came out half a metre too high, and then the roof, the foot of the glass and everything between them moved by the same amount. Put the eye right with one scanned height near the part that is being measured
- Measured edges find what two pictures side by side hide. The slits and the stone ring of the tower sat 0.4 m too high, and the concrete band under the brick 0.26 m too low, after both had been looked at and called right

## Glass and panel buildings of the 2000s (`Pomerantz Center`)

- **Solve every camera together, then read every number from two of them.** Twelve panoramas shared about forty corners of the laser scan. An edge read from one camera on a guessed plane was wrong three times by one to two meters: the doors stood in front of the glass, not in it. An edge seen from two cameras gives its own plane
- **Find the grid of levels first.** Sill, bar, sunshade and head repeat every 4.27 m on all wings, also where the plan turns by nine degrees. One table of levels in the plan file placed every window, bar and shade
- A glass bay whose foot and head are not parallel is a twisted surface. As one quad it folds along its diagonal and swallows half of its bars. Divide it into small panes along the straight lines between foot and head
- Planted shrubs stand on the ground of the map. In a raised bed they sink below the rim, and only the tallest one shows. Use `addBedShrubs` with the soil height
- The laser scan smears a wing into the ground beside it. Before drawing a bed, compare its soil with the ground on a half-meter grid in a test: too low is grass coming through the mulch, too high is a floating bed
- An outline that steps around a recess is easy to close at the wrong corner, and then the roof has a slit no picture from the street shows. `pnpm proportions` found it, `pnpm inspect` did not; look at the plan picture for thin strips of ground color, and test one point behind the recess
- An edge to measure in `golden/sightlines.json` must be long and nearly level or upright at that spot. The tip of a thin panel seen end on moves 24 pixels in height for 5 pixels sideways and calls a good model wrong
- A building turned by a few degrees needs only one function from its own two axes to map meters. Every part takes a frame between two points, so nothing else has to know about the turn
## A building on a turned grid with folded walls (`Lindquist Center`)
- **Find the grid in the scan, not in the photo.** The tips and corners of the roof edge fell on one grid of 7.315 m (24 ft) turned 0.57 degrees, and every bay, column and window followed from it. With the grid, one table of faces described 13 walls, and the first picture from the camera of the photo already fitted within a few pixels
- One solved camera makes a wall flat: project the photo onto the plane of the wall and read windows in meters. Write the edges into `golden/sightlines.json` before the model exists
- A thing in the yard that the scan does not show (a sign, a lamp, a light bollard) is placed by two pictures with solved cameras. Its height near the ground comes out about 0.3 m too low when the camera was solved from the roof: take the ground from the scan
- Street View `fov` in the address is the angle from top to bottom. Read as the angle across, a window landed 17 m behind its wall
- A dark triangle on the wall below a pointed bay is its shadow, not a part
- A flight, its landing and the next flight are one deck. A deck reaches half its width past its ends, so a wide flight is laid as several narrow lanes, or it lifts the ground 7 m away
- Plants stand on the terrain. A raised bed needs its soil height in `terrainGrades` too, on a ring that stays 1 m inside the walls, or its shrubs vanish behind them
- A graded sidewalk beside a plaza wall climbs for a meter. Let the low ring run on behind the wall and cover the dip in the plaza with a slab
- A roof that meets a drum with cut corners also fills the triangle behind the cut. `pnpm proportions` reports it as a gap that the scan does not have
- When `pnpm walkways` reports a wall or a drop on steps that can be walked, look at where the public map draws the line first: it can run 1 m beside the steps or through a stair shaft. Move the line with a `path` in `streetFixes`
## A building of the 1960s beside a plaza newer than the scan (`English-Philosophy Building`)
- When Street View is newer than the laser scan, measure the new ground from cameras solved against the old walls. The walls did not move, so every new wall, ramp and planter follows from them to about 0.2 m
- A tree the scan still shows but a newer photo does not is written in `felledTrees` in `school.json` with the evidence; everything within 2.5 m of that point is left out
- `brickPatterns` paints one picture over all its areas. A band 400 m away from the others makes every pattern coarse; draw a lone band as a thin strip that follows `heightAt` instead
- An open brick crown on a roof (walls of one brick thickness with buttresses behind) looks like a solid block from the street. Slice the scan above the roof before closing it
- Shade on the aerial turns lawns into paving along the north and west side of a tall building. Write them in `plantedAreas` from Street View
- When a photo edge and ours differ, ask first which of three is wrong: the model, the pixel written down, or the camera. If known corners miss by unequal amounts, solve the camera again from scanned corners; a height you did not put into the solve (here the dock platform at -12.13) must come out right by itself
- `fov` in `golden/sightlines.json` is the vertical one. Reading a photo with it as the horizontal one moves everything by a metre or more
- Risers seen in one photo give the height of a landing only together with the distance. Compare with the treads in the laser scan before trusting either
- `pnpm sightlines` sees depth only: a name sign, a door flush with the wall or a step seen flat gives a fault although it is in place. Compare those by eye in the `pnpm beside` pair
- `pnpm building:check` looks for a door from the ground and from every deck over it, so a door at the end of a bridge walk counts. It reads the decks from the exports whose name ends in `Decks`. Prove the way over the deck with a walk test
- Things solved along rays from one camera can all be at the wrong distance and still fit the picture. Fix the distance with the point where one of them touches the ground, then scale the rest about the camera; a printed number (here a clearance of 10'-5") tells whether it is right
- **Count window bays in a second picture before drawing them.** Seen at a slant, the bays of a long glass front shrink with distance, and reflections and trees hide some bars. At `Blank Honors Center` the first count from one picture gave bays of 2.19 m; a picture taken straight on and a photo from the other end both gave 1.67 m, 26 bays instead of 20. Take the length of the front from the laser scan, count the bays in two pictures, and draw only when both counts agree
- Before a solved camera goes into `golden/sightlines.json`, test it on a spacing that is known from a picture taken far away. A camera close to the wall gave piers 5.8 m apart, a picture from 75 m gave 6.58 m: the close camera was wrong, not the piers
- A walk that is only a paved area is not kept clear of trees, so a trunk can stand in the middle of it. Give the walk an entry in `addedWalks`, then the map build moves the trunk beside it

## A small stone hall behind other buildings (`Sciences Library`)

- **Lay every picture on the plane of its wall and solve the cameras together.** Six pictures that share window edges held each other: a camera that saw few corners was 1.3 m too low, and only the shared sills showed it. Use such a camera for widths, never for heights
- Mirror the front about its middle before measuring twice. The two halves of the south front agreed within 5 cm, and trees that hide one half do not matter
- The splayed stones over a window are part of the course pattern: keystone, two wedges on each side and the shoulder of the next course. Draw fans and courses from one list of openings (`addRustication`), or their joints never meet
- Look behind the building for what the scan calls a wall. Three low boxes at the back were electrical cabinets, and the public map led a walk through them
- The satellite picture and Street View can disagree on trees. Write both dates down and report it; do not remove a tree that the newest satellite picture still shows
- `pnpm sightlines` sees jumps in depth, not colors. The side of a window whose reveal faces the camera is a gentle ramp and is not found; measure the other side, where the wall covers the glass
- Street View can be torn along a line between the upper and the lower half of a picture. The windows over the door of this hall were cut in two; measure everything below the tear against something else below it
## A large pavilion with wings on columns (2026-12-25, `Pomerantz Family Pavilion`)
- When a map outline seems to stand in a street, ask the scan first: here the street was right and the outline wrong at the cut corners. Trace the roofs in the scan and let the ground floor follow the pictures; upper floors on columns then leave the walks open by themselves
- The glass behind an arcade cannot be seen by the scan. One picture gives a line of possible depths; use the bearing of the pier and of the glass corner together, and compare with the matching wing on the other side. The first guess here was 1.6 m too shallow
- A map walk that ends at a wall with windows only goes into `unseenDoors` with the picture that shows it, not into a drawn door
- Windows that lie behind a yard wall in every picture are left out, not guessed: draw the wall blank and mark it in the checklist
- `sideDoors.test.ts` counts mapped doors on template buildings, so the number falls whenever a building with doors is made by hand
## A passage under a building, and ends that look the same (`Eckstein Medical Research Building`)
- **Split the storey that is open from the storey above it.** One outline from the ground to the roof cannot have a passage. Two outlines can: the rooms at the ground, and the wing above with its underside as the ceiling. Collision takes only the ground outline and the columns
- **An old test can hold the fault in place.** "Blocks a walker inside the west wing" had been written from the solid model, not from a photo, at a spot in the middle of the passage. Before trusting a green test about a wall, ask which picture shows that wall
- **Mirrored on the plan is not mirrored in the street.** The laser scan of the upper storeys fits a mirror line within 0.3 m, so both ends had been built alike. Street View shows open brick frames, a passage and no doors on the west, a cafe, a canopy and doors on the east. Look at each end before using one part twice
- **The place Google gives can be 5 m off, and a stitched picture can lean 3 degrees.** Solve the camera from round columns: they are plumb, have a known width and stand at several depths, so they give the lean that roof corners alone hide
- **Lay a new wall over an old photo before moving on to furniture.** From one solved camera the first picture showed at once that grass grew under the ceiling and that the neighbor's windows looked into the passage. Neither had been on the parts list
- Tile laid in straight columns reads as tile only with a joint of a centimeter and a joint color well apart from the tile. The thin joint of the panel texture vanished at 10 m
- **Lowest and highest scan points in the same cell tell a pit from a grating.** Where the lowest was 2.9 and the highest 6.4 the pit is covered at the ground; a list of lowest points alone would have dug a hole into the walk
- **"Too small to measure" was not true.** Tables and paving bands could be read from the satellite picture once it was fitted to six roof corners of the scan (rotation 0.02 degrees, 0.112 m per pixel). When the fit gives more than a degree of rotation, two corners are paired wrongly
- **Any glass counts as a door in `pnpm building:check`.** A mapped entrance on the east side passed for as long as cafe glazing stood there, and failed only when a grating came in front of it. It was the end of a skywalk one floor up. Two mapped entrances at the two ends of a bridge are the bridge, not doors at the ground

## A building over a pond, with a wing in the air (2026-12-25, `Art Building West`)

- Look the building up in `places.json` before adding it. It can be there under an older id with a template; a second entry gives two checklists and two sets of commands
- **Solve one camera with a free field of view when its corners miss by unequal amounts.** A zoomed picture (`fov 25`) solved with fixed numbers put the walk 2 m off; with the field of view free, five corners agreed within 5 pixels
- A thing seen from one side only looks straight. The red stair fitted two pictures as one straight flight; the third, taken along it, showed a bend. Triangulate the foot, each bend and the top on their own, each from two or more cameras
- When a lamp or bin that you measured lands in a walk, the walk is the one to measure again, not the lamp to push aside
- **A roof or underside whose rim lies in the plane of the wall shows as a line of dots.** Lowering the sheet is not enough: pull its outline a few centimeters inside the wall as well
- An underside that is a single sheet has no front: where a landing ends over steps, close its front down to the ground, or the grass behind shows between the top step and the landing
- Tag a pond in `streetFixes` with `water: lake` and a closed ring traced from the satellite picture; the map build then digs it and gives it water at the level of the river
- Bare rock: send rays from solved cameras onto the scanned ground to find where it starts and ends, then lay `addRockFace` over that ground. Keep its tones close together; tones far apart look like camouflage
- Pictures cut out of a screenshot need the offset of the cut added before they are measured. One forgotten offset of 60 pixels moved an underside by a meter
- `pnpm building:check` calls every exported `build…` function with the height of the ground alone, `(heightAt)`. A function that wants an object there fails, and the check then says `NOT CHECKED, no build function` and `NOT PASSED`: give the parts that need the ground a function of their own that takes `heightAt`
- A roof of skylight ridges is a row of saw teeth: read one north-south line of the laser scan with `pnpm scan:slice` and let each back slope run all the way down to the flat roof; ending it with a low wall halfway left a gap 1.5 m deep between two ridges
- A pale or blue strip where two walls meet is a hole until shown otherwise: zoom in on it. The drum ended half a meter short of the studio and one looked into the building; every check passed. A test that sends rays from the street camera at the joint now holds it closed
- A color box that a tool compares must be drawn on both pictures and looked at once: one lay over the search bar of Street View, one over shaded grass instead of the walk
- Run `pnpm sightlines` before calling a support right. The blade in the pond looked right in every pair and stood 1.2 m off; its left and right edge from three solved cameras gave the corners, and showed that it is square to the wing, not to the map
- An edge read off mirroring glass can be a tree in the glass: enlarge the strip of the photo before a number goes into `golden/sightlines.json`
- **Ground lowered under a deck must end inside the deck.** The lowered ring reached a meter past the boards, and a walk that is level with them in the laser scan ended at a step of 0.39 m. `pnpm physics` got stuck there; `pnpm walkways` allows a higher step and said nothing. Let the ground slope down under the first boards
- A planted bed listed as a wall must leave out the lamps that stand in it, or `pnpm score` counts them as lamps inside a wall
- Before working down the list of the score, sort it by kind: 22 of its faults were shrubs in planters counted as trees inside walls, a fifth of all points
- A check of the ends says nothing about the middle: an overpass that lay on the highway met the ground at both ends and passed for weeks. Compare the whole length with the scan
- When a measurement is thrown away as impossible, drop the odd points, not the whole row: two points on a roof cost a bridge its 60 good ones

## A glass hall with rooms behind it (`Campus Recreation and Wellness Center`)
- Clear glass at 0.46 opacity showed the wood ceiling as an orange wall across the whole front. By day the photo shows the sky in the glass and only shapes behind it: 0.66 opacity and dark ceilings keep the machines and the climbing wall in sight without that
- Solve every Street View camera in the building's own turned axes. One file of cameras then gave windows, beds, benches and the `golden/sightlines.json` views for all four sides
- A dark wall in haze or shade is not always the same dark wall. Beside the black panels stood brown brick and a red brick return; both were seen only after cropping two photos from different cameras side by side
- A picture taken almost along a wall (15 degrees or less) moved windows by 1 to 2 m. Measure the wall again from a camera that faces it before writing the numbers down
- Lowering the ground under a raised bed also lowers its plants, because plants stand on the terrain. Give them the depth of the soil as extra height
- A bed drawn by the model on a sloping walk needs its ground read from the map at several stops. One straight slope between the ends was 0.2 m too low in the middle and the paving covered the soil
## An apartment block with shops and a store on its corner (`316 Maddie`, `Kum & Go`)
- A building that was torn down is still on the public map and in the laser scan, and it leaves trees behind on the map where the scan hit its roof. Take it off with `goneBuildings` first and rebuild, then look at the lot
- A satellite picture can be older than Street View. Here it showed bare soil where Street View of the year before already had new concrete; let a dated picture decide what the ground is
- Balcony bays repeat over six floors, but their parapets do not. Three bays stood 0.5 m under the wall beside them and the fourth only 0.1 m; measure the top of each one
- When `pnpm inspect` reports the roof of the house next door, print the scan heights of that roof. A wing with a ridge of its own needs a cut in `splitFootprints`, not an entry in `scanExceptions`
- When a camera misses scanned corners by up to 6 pixels with every choice of corners and zoom, leave that view out of `golden/sightlines.json` and use a closer picture from the same spot
- A strip of grass 0.3 m wide along a wall means that the paved ring ends before the wall. Let the ring of a `pavedAreas` entry run 1 m under the building
- When `node_modules` in a worktree is a link to the main checkout and the two `package.json` files differ, every `pnpm` command in the worktree removes the packages it does not list from the main checkout. Set `pnpm_config_verify_deps_before_run=false` in that shell before the first command

## Where two stands of a stadium meet (`Kinnick Stadium`, 2026-12-26)
- The user saw gray plates hanging between the stands. They were patches: each deck had been cut off as a whole, which left a triangle open, and flat sheets were laid over the triangles. **A patch over a gap hides the fault, it does not close it.** Find out why the gap is there
- Two causes lay under it. The rows were not cut one by one along the line where the stands meet (now `cutSouthAt` in `grandstand.ts`), and the whole wing stood 1.5 m out of place
- To place a stand, take scan heights by distance from the back wall, in three strips along each side. Strips of one side must agree with each other (if not, the direction is wrong); sides of one stand must show the same profile, shifted (the shift is the error)
- Sample points in the middle of a stand say nothing about its corners. Put test points on both sides of every seam
- `pnpm paper` finds sheets with an open edge that can be seen from outside, also where a building meets its neighbor. Each line says where to stand to see it: look before fixing, a thin eave or the edge of a hidden ceiling is no fault. What the pictures showed most often on six buildings: a lower roof beside a higher one with no wall between them, a wing that overlaps its neighbor by a few meters with that side left out, a link whose end pierces the wall next door, and a flat roof that runs on over a folded corner. Close them with what is really there: a wall, a fascia, a kerb. Benches and other narrow sheets are left out
- The team's own website had a photo tour of the rebuilt stand, taken from exactly these corners. Search for the opening day or the media tour of a renovation before marking a corner as guessed
- Do not estimate a test height from a printed grid: take the median of the scan points within half a meter of the spot
- **Fit an upper part to the part it stands on, not to the outline of the building** (`General Hospital`, `Theatre Building`, 35 places in 17 buildings). Each upper part was cut from the laser scan by itself, so it reached up to 2.8 m out over the part below. The lower roof was then cut wrongly: a wedge was missing and its white edge hung in the air. `factory/standing_parts.py` sets every part on the one below, in order; a school can test its whole map for it, as `ui` does in `tests/standingParts.test.ts`
- **An open roof end often means the wing itself has the wrong size** (`Medical Education Building`). Before closing a hole with one more wall, print the scan across the wing every half meter: two links were 3 m too deep and 1.3 m too high, and a cross wing stuck out of the wall it should end in. With the right sizes most of the holes were gone
- **Ask the scan before adding the missing wall** (`Chemistry Building`). A hole under the edge of the link roof looked like one missing wall; the scan showed that the roof itself was 5.5 m too high there: a corner with two big ducts lies at 10.2 m, not 15.7 m. `pnpm paper` now prints the `pnpm scan:slice` command for the spot
- Give every wall the height of its own eaves. One shared wall height pushed bricks through the low roofs and left a gap under the high ones

## Opening the site sooner (2026-12-26, `pnpm opening`)

- **Ask for the map before the program runs.** The first byte of a file on the live site took 0.5 to 0.8 s (`curl`), and the map was only asked for once the program had loaded. `pnpm site` now writes links for the map, both height files and the code of the buildings into the page: 8.0 to 7.6 s in a local copy with 0.45 s of delay added to every request
- **More early downloads can be slower.** With the ground pictures and surfaces asked for early as well it took 8.4 to 8.6 s: they shared the line with the terrain, which everything waits for. Compare both versions under the same delay before keeping such a change; without the delay the local site hides it
- What is left is mostly the amount: 10 MB take 4 s at 20 Mbit/s. The heights are already stored as differences to their neighbors. Rounding the terrain to 2 cm would take it from 2.8 to 2.2 MB, but that changes the ground and has not been tried

## Stands that bend (2026-12-26, `Kinnick Stadium`)

- **Blocks that share an edge need the same number of rows.** Each block counted its rows from its own depth, 37, 36 and 35, so at the bends the steps had different heights and red brick showed through the slits. Give them one `rows`; `steppedSeams(blocks)` in `src/architecture/grandstand.ts` names every seam where the counts differ. It also found two seams that `pnpm paper` had not reported
- A sheet reported on top of a wall can be the lid of a hole: look down beside it. Between the side wall of the stand and the brick wall outside one could see the ground

## Roofs over a front with steps

At Campus Recreation the front has boxes that stand out and parts that are set back, but the roof, the ceiling and the floors behind it were plain rectangles up to the outermost line. Over every set-back part a sheet 0.85 m deep stuck out, 46 m long in all.

- Write the steps of the front down once, as a list of `[from, to, z]`, and derive the outline of every flat surface behind it from that list. A rectangle is right only behind a straight front
- When an edge is open, ask first whether the surface is too long, not where a wall is missing. The laser scan answers it: in front of the set-back part it found the ledge below, not the roof
- When a sheet has been closed, look at the place from straight above and from the gap beside it. The check had named 1.6 m of floor; the picture showed that the whole end of the hall was open

## Where a ramp leaves a terrace

At Iowa Memorial Union a ramp started 1.5 m inside the edge of the terrace, so there was a hole in the floor on one side and a missing corner on the other.

- Read the mouth of the ramp from `pnpm scan:slice` with a step of 1 m: the two parapets show as lines about 0.4 m above the floor, and the ramp lies between them. The outer parapet carries on the line of the terrace railing
- Build the outline of the terrace floor from the inner edge of the ramp itself, not from a second list of points, so that the two cannot drift apart
- Let the ramp floor reach a little under the terrace, 4 mm lower. Two edges that only touch leave a slit at every bend
- A walking deck ends in a half circle: it carries a walker half its width past its last point. A wide deck beside a ramp then holds the walker up and drops them later. End it half its width earlier and fill the corner with a narrow one
- Walk the ramp in a test, from the terrace to the ground. The paper check sees the holes, only the walk finds the step

## Five ways a flat roof shows as paper

Six buildings had a sheet with an open edge, and none of them needed a new wall.

- **It ends under a window strip.** At Rienow Hall the roof ran to the outer face of the wall and came out in the recess of the top windows. End the roof at the inner face of the parapet
- **It stops short of the neighbor.** At Petersen Hall and under the glass bulge of Voxman 25 cm were missing. Take the edge from the plan of the neighbor, not from a number typed again
- **It runs on over the neighbor.** The link roof of the psychology building was a rectangle across an L, and lay 5 cm above the next roof. Draw the L
- **It has no gable.** `addPitchedRoof` makes the two slopes only; close both ends with `addPlate`
- **It has a top and an underside but no edge.** Use `addThickRoof` in `src/architecture/thickRoof.ts`: any outline, any slope, closed all around

Before giving a new part a file name, list `src/architecture/`: a script that writes a file replaces an older part of the same name without a word.

## Closing the last paper edges

- `pnpm paper` names one place for each sheet, the middle of all its open edges. When the longest edge is closed the next one appears: run it again before calling a building done
- A test of one seam needs the neighbor too (`beside` in `closedSeams.test.ts`). Without it the edge at the neighbor also counts as open and moves the named place away, and the test passes on the unfixed version
- A roof that seems to hang over nothing may be right. At the Presidents Residence `pnpm scan:slice` showed the eave carrying straight on over a link that is set back 1.5 m; what was missing was the underside
- Where two walls meet with a step of 25 cm, the step needs a wall of its own: look along the joint from the side
- A round hub with few sides is narrower between its corners: start a fold at the middle of a side at `radius * cos(half the step)`

## A check that passes because it saw nothing

A missing import kept the courthouse from being built, and `pnpm paper` answered `0 sheets, PASSED`. The building had dropped out of the check with one line of text above the result.

- `pnpm paper`, `pnpm flicker` and `pnpm round` now fail on `BROKEN`: a builder that needs nothing and still cannot be built
- `not looked at` is a builder that asks for something the check does not know. It does not fail, so name these buildings in the report instead of saying the whole campus is clean
- Zero sheets is not zero holes. Beside the hall roof of Adler a gap 0.9 m wide let one look through to the lawn, and no flat sheet had an open edge there. Look at the pictures of every place that was closed

## Judge a material on a building, not on a sample wall

Metal and glass looked right as panels on the sample page. On Art Building West the weathering steel was a checkerboard and the channel glass nearly white, both plain to see beside the Street View picture; on most other buildings the new list made no visible difference.

- `createMaterialTrial` (`src/architecture/materialTrial.ts`) puts the old and the new materials on the same building and switches between them from one camera. A school opens it with `trial=materials` in the address; without it nothing changes
- Tune against a photo of that building, then show the switch to the user
- Where the switch shows nothing, do not move the building onto the new material

## Count what a check looked at

`pnpm paper` said zero sheets, and 26 sets of parts had never been looked at: buildings that return several sets were dropped without a word, and the four Pentacrest halls need the outlines of the map. With them in, the count went from 0 to 39 sheets.

- `loadCrafted` now takes a list of sets apart, hands every builder the ground and the buildings of the map, and calls anything else broken
- When a check says zero, compare the number of buildings it names with the number there are before reporting it
- A roof that is only its slopes has no eaves. `addPitchedRoof`, `addHippedRoof`, `addHippedQuad` and `addPointedRoof` take an `eave` (height, depth, material) that puts a board under the edge
- Before noting that a height is wrong, compare the model with the scan on the same grid, not one point: a point taken for the main roof of the courthouse was on the gable roof of its gate

## Flat roofs are a list, not one block (`Iowa Memorial Union`, 2026-12-26)

The walls had been checked against photos for weeks, and seven roofs were still 3 to 7 m wrong, each about 100 m2. Nobody walks up there, so nobody had looked.

- Print the scan of the whole footprint on a grid of one meter (`pnpm scan:slice`), and the model on the same grid; mark each cell higher, lower or equal. The borders of the roofs show up as lines and can be read off, also the slanted ones
- Write the heights read from the scan as a table in the test, one named point per roof, before moving anything. It fails on the old model and keeps the next change honest
- A corner cut off a pitched roof shows in the scan as contour lines that turn: compare a row near the ridge with a row near the eave
- Skylights and other things on a roof follow its slope. A flat box laid on the ridge floats at both ends
- A new block that stands on a lower one starts at the roof of the lower one, not at the ground: from the ground up it fills the room behind the windows
- One command for all checks (`pnpm health`) also compares how much each check looked at with the last time

## Print the model beside the scan before touching a roof (`pnpm levels`, 2026-12-26)

`pnpm levels <school> <part of a file name> <west,north,east,south> [step] [--numbers]` marks every cell where a building made by hand is more than 1 m higher or lower than the laser scan and lists the patches with both heights. No browser, about ten seconds.

- Start with a step of 2 over the whole building, then a step of 1 with `--numbers` over one patch. A number stands for the whole cell that begins there: a point for a test lies half a step further in x and z
- An open steel frame leaves hundreds of thin false lines; strips under three cells wide are therefore drawn but not listed
- Where nothing is built the ground counts as ours. The first version left such cells blank and missed a strip 4 m wide along the offices of the arena that was not there at all; trees and neighbors now show up in the list too
- Moving one outline opens slots beside the next one. Run `pnpm proportions` after it: it found five slots 2 to 3 m wide that no picture had shown
- Read the shape from the numbers, not only the height. The two skylights of `Carver-Hawkeye Arena` were cones; the scan shows the four middles of the sides high and the four corners low, which is two crossing gables (`crossGableGeometry` in `src/architecture/crossGable.ts`), turned 45 degrees to the frame above
- A fault that `pnpm proportions` names under one building can belong to its neighbor. Look up which outline the point lies in first: most faults listed for `Hansen Football Performance Center` stood on other buildings, but two were its own brick wing, 0.9 m too high, which the 1 m limit of `pnpm levels` does not list. Read `--numbers` for faults under 1 m
- When an entrance moves, look at it from eye height: a second block hid the doors, and the ground sloped away under them where the old outline had covered it

## A low block that stands too high may be an open yard (`College of Pharmacy Building`, 2026-12-26)

The map drew one outline around the tower and the walls of its machine yard, and the model filled it with a solid box. `pnpm levels` called it 3.3 m too high; lowering the roof would have been wrong too.

- When a low block is too high, look at the aerial before changing its height: machines, a duct and bare paving mean a yard, not a roof
- Then run `pnpm scan:slice` over it at 1 m, from just above the ground: a line of high points one cell wide is a wall, a filled rectangle is a machine
- Build walls, machines and floor one by one, and write a test that some points between them see the sky
- The same goes for a roof behind a tall front wall: the middle can be meters lower than its two ends, so test the middle and both ends

## One photo and the scan together give a whole front (`Iowa Memorial Union`, 2026-12-26)

The entrance had been modeled from one photo taken from the street corner. A stone wall seen end-on became a tower, and the glass, the canopy and the end of the brick wing were 1.4 to 5 m off, though every part was there.

- Slice the scan in thin bands (`pnpm scan:slice` at 0.5 m, a band 1 to 3 m high) around each ledge: a canopy, the sill under a bowed glass and a parapet each show up as a line of equal heights, and its outline can be read off
- Place windows from an oblique photo with the vanishing point: along one wall the picture position is `(start + vanish * k * t) / (1 + k * t)`, with `t` in meters from the corner. One point known from the scan gives `k`, then every window center follows
- A sloped roof is a plane when heights fall by the same amount per meter in both directions. Fit it with three points and test the middle and the corners (`Visual Arts Building`)
- In a wall frame `x` runs from left to right as seen from outside: on an east side it starts in the south
- After moving a front, run `pnpm health`: the deck of the platform ran into windows that had not been there before

## A Street View note plus a slice at half a meter is enough to build a yard (`Burge Residence Hall`, 2026-12-26)

Street View could not be opened, but an earlier look had been written down as one sentence: a walk between two walls with square holes, north of the sign. `pnpm scan:slice` at 0.5 m, from just under to just over the ground, showed the walls as lines of equal height one cell wide, the walk as a smooth slope between them, and the beds as raised ground. It also showed that three walls placed by eye stood 1 to 3 m off.

- Write down what was seen in Street View with the place, the heading and the month, even when there is no time to build it
- Low walls, kerbs and beds belong to a slice from 0.3 m under to 1 m over the ground; check the ones already built in the same slice
- Test that the walk is free of walls and shrubs: a hedge had been planted straight across it

## Turn the scan, not the building (`Jacobson Athletic Building`, 2026-12-26)

The building stands at 18 degrees. On a north-south grid every edge of it was a staircase of mixed numbers, and it had stayed a box with small windows. With `pnpm scan:slice ... --wall x1,z1,x2,z2` along its north wall each row became one height, and the whole plan could be read off in one look: an arched roof that rises from 11.6 to 14.7 m, a raised strip on the ridge, a flat roof behind.

- Write the model in the same turned coordinates, with one function that turns them into places on the map; the numbers in the code are then the numbers in the printout, and the test can use them too
- Look in the university's building directory first: `best_entry` in `factory/facade_photos.py` finds the photo by name, and one photo from a corner was enough for the whole entrance
- Two heights in the scan and two widths in the photo give the distance: the slanting wall was 27 pixels to the meter and the name wall 19, so the one stands 12 m in front of the other, as the scan says
- Eleven corners known from the scan also give the camera of an ordinary photo (least squares, with the focal length free): the eye came out 1.7 m above the ground, and a sign that is not in the scan could be put where its foot meets the ground
- A paved terrace may be the roof of a floor below. The sign is a path on the public map that ends under it: there is a door down there
- A roof box is found on cells of one meter, so a corner of it could stand beyond a slanting wall (13 of 537 boxes, up to 0.8 m). `within_walls` in `factory/roof_boxes.py` shrinks such a box until all of it stands on the roof

## A roof that is too low may have a wrong outline (houses beside `Voxman Music Building` and `Visual Arts Building`, 2026-12-26)

- The score blamed the crafted building, but the faults were the template houses next to it. Look at what stands on the spot before opening the model
- A house with decks or terraces drawn into its outline gets its eaves from them, here 2 m too low. Slice the scan along the house, and write the outline of the roof alone in `outlines` in `school.json`, under the number of the building when it has no name; it is then measured inside the new outline and not moved again
- A house that steps up a slope is one outline with three roofs: cut it with `splitFootprints`, then give all the pieces the same entry in `looks`, by number, or each gets a wall of its own color
- Try a rule for the whole campus on the saved scan (`roof_scan.i16`) before rebuilding: a rule that looked for decks by itself improved 37 houses and spoiled 115, and six gentler versions still spoiled more than they improved, so it was dropped. Count how many get worse, not only the one you looked at
- A row of higher points along the edge of a flat roof is a parapet: keep the wall and sink the roof inside it (`Pappajohn Biomedical Discovery Building`, 0.85 m)

## Three sides from the people who built it (`College of Public Health Building`, 2026-12-26)

The directory photo showed one corner. The engineers' project page, an award listing and the campus news about the opening gave the long front, the west entrance and a picture from the air within a few minutes, and the building could be made without Street View.

- Search for "<building> architect" first; the listing names the firms. Then open the project pages of the architect **and the engineers**, school design awards, and the gallery of the news story about the opening. Interiors tell something too: what one sees through the glass and where the floors are
- Long windows in a wall seen at an angle: take the height of the wall in pixels at both ends, `r` = near height / far height, and `f` = share of the way in the picture. The share on the real wall is `f / (r - (r - 1) * f)`. Each row was measured alone; they did not share a rhythm, and one common grid would have been wrong on every side
- The scan gives the box, the photo its underside: glass boxes that stick out show in the scan only as a lower roof, so read the height of their underside from the photo
- After a fix to a height, run `pnpm levels` on that spot before reporting it. The two sunk roofs of `Pappajohn Biomedical Discovery Building` were reported as done while a cover of the shared wall part still lay across them; `addRibbonTower` now takes `parapet`
- A roof window that looks like a pyramid from far away may be half of one: a slice in cells of 0.5 m shows whether all sides slope. At `Hardin Library for the Health Sciences` two plates rise from a corner and the third side stands upright, eight times in eight directions, so one part with a corner, two arms and a peak draws them all
- When the checklist limit refuses a new building, do not raise it and do not rename the row: close an old open row for which the scan or a photo is already on the computer

## A building on a grid of points (`Bowen Science Building`, 2026-12-26)

Forty corners, three roof heights and points sticking out at 45 degrees looked like weeks of measuring. Every corner lies on one square grid of 6 m, turned nowhere, so the outline is a list of whole numbers.

- Before measuring corner by corner, list the scan's wall lines in both directions and look at the gaps between them. When they share a divisor, write the plan in grid steps (`node([east, south])`) and check a few far corners. Architects of the 1960s and 1970s often drew like this
- Meeting papers of a university board hold floor plans and photos of every renovation, free to open. Search "<board> property and facilities <building> renovation"; a small plan of one floor gave what no photo shows: where the brick ends, how deep the windows lie, where the stairs stand
- `src/architecture/diagonalBays.ts` draws such a wall from its outline: brick panels, beams at each floor, a round column at a tip and at an outer corner, a pier in an inner corner, deep windows at both ends of a slanted side. The corner kinds follow from the turn of the outline; give only heights, storeys with a strip window and the entrance storey
- Blocks of different height share sides: name each side by its two grid points, and the side of the higher block starts at the roof of the lower one. No wall is drawn twice
- Compare the public outline with the scan first: this one lay 3.5 m too far east on one side
- An aerial leans: the oval planter beside `Pappajohn Biomedical Discovery Building` lies 3 m farther northwest in the scan than in the aerial. Take its shape from the aerial and its place from the scan
- A round, ragged mound of heights beside a building is a tree, not a missing part: look at the aerial before writing it into the list of faults

## A round building with a sawtooth roof (`Boyd Law Building`, 2026-12-26)

- **Fit the circle first.** Every corner of the outline then becomes a heading, and windows, wall ends and eaves are all written as headings on the same circle
- **Solve the camera of an air picture from roof corners.** Seventeen corners known from the scan and the aerial placed the camera mostly within 3 pixels, and each window on the curved wall could then be read as a heading and two heights. Before that the windows were spread by eye, and one was off by 7 degrees
- **A step in a sawtooth roof is one barrel vault.** From the front they look like one eave, from the side like a row of arches; both come from the same quarter cylinder with closed ends
- **A window facet in a curved wall is a chord.** A roof plane that follows the true circle sticks out in front of it: pull the plane in under the coping
- **Dig the whole sunken court, tiers included, and lay a slab over the ground around it**, or grass grows through the tiers and the plaza sinks at the parapet

## Making the checks and the map build faster (2026-12-26)

- **Record first, then change the two or three heaviest functions.** `pnpm walkways` asked every wall and deck of the campus at every step and tried every triangle for every ray: 52 seconds of walking became 6. The map build searched the whole laser scan once for every point of 40 bridges: a build of three to four minutes became two
- **The cure was the same each time: throw out what is far away first, by its extent, and keep the exact test for the rest.** `createCellIndex` (`src/world/cellIndex.ts`) does it for things on the ground, `trianglesBeside` for meshes, `beside_line` for the scan
- **Prove that a faster version is the same version.** The map build gives the same files byte for byte when run twice, so compare their checksums before and after; for a check, save its list of faults and compare the two files
- `pnpm school <school> --rebuild` already ends with `pnpm lawns`: do not run it again

## A building from the architect's floor plans (2026-12-26)

College of Nursing Building at `ui`, checked with `pnpm walkways`, `pnpm building:check` and `pnpm paper`.

- **Look for the project page of the office that renewed the building.** It often shows the plan of every floor and a section. Read the column grid from the plan (here 20 feet) and the storey heights from the section, fix both to two edges of the laser scan, and every wall, window and door follows from counting. Overhangs, which neither the scan nor the aerial shows, come with it
- **Model in the grid of the plan and turn the whole once.** One function takes plan meters to the campus, and mirrored halves are one list and its mirror
- **A photo with columns in a row solves its own camera.** Eight columns at known places and a few corners gave the camera within some pixels; the shrubs in front could then be found again in the scan at `pnpm scan:slice` with a step of 1 m, with place and height
- **Walls at two levels need `railBlocks`, not `walls`.** A ring in `walls` stops walkers at every height; a yard under a terrace needs walls that only stop who stands down there
- **Where a terrace covers the ground, lay the walkable decks around what stands on it**: cut each row at the glass, the porch and the towers, or the walk leads through them
- **The public map draws walks through buildings on another floor.** `pnpm walkways` reports a wall or a drop there: end the walk at the door or at the gap in the parapet with a `path` in `streetFixes`
- **A board-marked concrete wall is one color with faint lines.** Boards that differ by more than 3 percent in lightness look like wood

## A renewed building from the news, and a forecourt from the scan (2026-12-26)

`Dance Building` and `Hawkeye Indoor Track Facility` at `ui`, checked with `pnpm walkways`, `pnpm building:check` and `pnpm proportions`.

- **A department that moved in shows its new front in its own news.** Directory photos and the scan were years older than the renewal; the pages of the department and the university news had three sharp photos from the week of the opening
- **Read the focal length from the photo file before solving the camera.** A free focal length let one photo settle on the wrong side of the building. With the lens fixed, two photos that see the same window were solved together with one set of unknown sizes and agreed within 3 pixels
- **A solved camera that floats or stands underground means the model is wrong, not the photo.** Here it stood 5 m up because the eaves of the model reached 3 m out and those of the scan 4.7 m; the unexplained margin fault of `pnpm proportions` was the same mistake
- **Print the ground of a forecourt as a table in the axes of the building**, distance from the wall against distance along it, one middle height for each spot. Landing, steps and both ramps could be read straight from the numbers, and the door sill, set 0.8 m too low before, with them
- **A walkable path has a round cap half its width long at each end.** A landing that ends at the head of the steps covers the first two meters of them: let the steps' own cap reach back instead, and test that no step of a route rises more than half a meter
- **Washed pebble concrete is scattered stones, not courses.** Small bricks still look like brick; `createPebbleTextures` throws stones of 1 to 3 cm at random over one color
- **When the limit of unfinished buildings is reached, finish an old one.** Choose the one with a single open part and look for its photo again: what waited for "the ground stage" can often be made now

## A garden forecourt from one drone picture

- Search for the landscape architect, not only the building's architect: their pages show the ground, the walls and the beds that building photos cut off, and often a drone picture of the whole site
- Solve the drone camera from roof corners **and** ground points that the aerial shows too (tips of islands, a crosswalk, a road corner). With roof corners alone the roof fits and the ground is off by 10 m
- Then lay the picture flat on the ground height, bend it the last 1 to 3 m with the same ground points, and read the plan off a grid. Tops of low walls lie farther from the camera than their feet: pull a line that marks a wall top back toward the camera by its height divided by the slope of the view
- A checklist row can be wrong about what is there. Print the laser ground as a table first: a strip two meters wide that falls 0.9 m is a flight of steps, a slow fall beside it is a ramp
- Parts: `addWaveWall` (a low wall whose top rises and falls; with `clear` it is the seat of a curved bench), `addCurvedSteps`, `addDrapedBed` and `spotsInBed` (bark that lies on uneven ground exactly, because it is cut along the triangles of the drawn terrain). Builders in `landmarks/` take `heightAt`, never the whole terrain: the checks can call only those
- The drawn ground has a point every 2 m. Ground lowered under a flight must start 1.2 m behind the head, and the landing must reach 4 m back, or the slope between two points shows through the steps. A test compares both
- Make beds of bark `pavedAreas`, or blades of lawn grow through them; `pnpm overgrown <school>` lists every floor where they do, with its extent

## A round tower with glass, from an architect's project sheet

- The project sheet of the architects (a PDF beside the photos) can hold floor plans. A plan gives what no photo shows: where walls turn, how many bays there are, where corridors end in a door
- A round tower solves a camera too: its two outlines, the joints of the glass and the rings of the sunshades are points on a known circle
- An aerial leans. Here roofs lay 3.5 m west of their feet: take positions from the laser scan and only the pattern from the aerial
- Roofs that turn against the building need not end at a right angle. Read the wall under the edge in thin slices of the scan: three turned halls were all cut off along one straight line
- **Glass with a pattern is a `room surface`, not `window glass`.** The lights behind windows replace the coordinates in meters by rooms, and the pattern grows to several times its size. `windowLights.ts` now refuses it
- A stair is one deck from top to bottom, landings included. Cut into flights, every landing seems to end in the air
- A terrace drawn over lowered ground needs decks over its whole area, or one sinks in at the edge
- Lower the ground under a flight only as far as the public map's own line of steps reaches, or shorten that line: where the line leaves the lowered ground, a second flight with black rails is drawn on top of yours
- Low walls that meet at a corner run on by half their thickness, `pnpm signs` finds the open corners

## A camera can be wrong while every mark fits

- Round 84 set the forecourt of `Levitt Center` from a camera whose marks all missed by 1 to 6 pixels. All marks were on the building, far away and high up; the camera floated and the wall with the name stood 5 m off and turned by 40 degrees. The laser scan had shown that wall all along
- Before believing a position read from a photo, look for the same thing in the laser scan. Low walls, posts and curbs are in it even when they are not on the public map
- Hold a solved camera against something that is not a mark: draw the canopy or a curb into the photo. The right camera lies on it, the wrong one is off at a glance
- Shade on an aerial looks like asphalt: a pale street with a ragged dark strip beside a tall building is one street. Read its width from the curbs in the scan and give the way its `width` and `surface` in `streetFixes`

## A large old building from one good photo

- One corner photo with a solved camera (`pnpm photo:stand`, marks on roof corners of the laser scan) measures a whole front: every window head of one floor came out within 0.3 m. Buttresses and towers stand proud of the wall and look shifted along it; correct them by how far they stand out times the slant of the view
- Small archive pictures are enough for counts and rhythm (how many arches, how many doors), not for sizes
- Look at the owner's list of building projects: it tells whether a wing is about to be torn down, or only planned
- Young trees are lower than the scan sees, or newer. `addedTrees` plants them from a photo. Draw the three lines of their places into the photo first: each must run through a trunk or a crown
- Search the free picture archives again for sides marked `guessed`. The west entrance of `Carver-Hawkeye Arena` had waited for Street View for days, and a free photo of it was on Wikimedia Commons
- An open parking floor needs three things: a wall set back behind the piers, walls for walking that leave the bays open, and asphalt in `pavedAreas`, or lawn grows under the building

## Sides that no camera on the street has seen

Round 87 had to close old gaps before a new building could come in. What found the missing sides:

- Look inside. Pictures of a chapel for weddings showed the windows of both long walls and beside the altar, though no picture shows these walls from outside
- Ask the owner's paperwork. A county report on wheelchair access held the only picture of the new back entrance: smooth white panels, where the model had guessed stone
- Read the architect's floor plans. They give the place and width of doors, glass and garage mouths to 0.2 m, measured against a wall length already known. Heights are not in them
- Browse the whole category on Wikimedia Commons, not one search. Search by building name, one request at a time with a pause: when it answers 429, stop and do other work for some minutes
- **Two sides that look alike in the scan are not alike.** `Johnson County Courthouse` had been given its south door on the north gable as well; a photo shows four windows there. Mirror a wall only with a picture, or mark it `guessed`
- An aerial of the whole town is no help for windows: a building of eight floors is 60 pixels high in it
- An old picture from before the street trees shows the ground floor that a new one hides; the new one settles colors and what was rebuilt

Parts made for this: `addBrickArch` (upright bricks round an arch), `addSteppedRake` (stepped brick under a gable), `addScrollBracket` (cornice bracket), `isCrossed` in `lowArch.ts` (two curved bars that cross in a round window).

## Floor plans and sections close the sides nobody photographed

Round 88 made `Stuit Hall` and corrected `Voxman Music Building`, whose west side had been a guessed even row of windows.

- ArchDaily shows more than other sites: 72 pictures of one building, with a plan of every floor and the sections, where the page used before had six. Fetch the small pictures first, look at one sheet (`pnpm photo:sheet`), then only the useful ones large
- Read a plan by counting dark pixels along the wall: where the wall is thin there is a window. Take the scale from two ends of the building already known from the laser scan, and prove it on windows that a photo shows: the big south window came out where it had been measured
- The section gives the heights. Take its scale from the roof and the street, both in the scan. It showed that the windows of one floor are a narrow band under the ceiling
- Plans also correct what was called done. Nine square windows on the street were in guessed places, a stair door was missing, and the "roller door" was an open platform
- A height that comes only from the matching floor on another side stays `guessed`
- An architect's photo is straightened: `"straightened": true` in `pnpm photo:stand`. Two pictures then agree within 0.1 m
- An old archive picture may close a gap when there is no newer one; write the year into the evidence. Where two pictures disagree the newer one wins: the red bark and tall grasses of 2010 are dark bark and seven young trees today
- See a new test fail before believing it. The test for a cornice that ran through a wall passed on the faulty version as well

Parts made for this: `addBlockCornice` (cornice with a row of blocks, level or along a gable), `addArchedDormer`, `addSashWindow` and `addTripleWindow`.
- **What the visitor uses comes before what is far away.** Body and figure waited until the whole campus had grown: the first view stood after 2.7 s, the figure came after 20 s, and E did nothing in between. Loaded right after the first view they come after 6.5 s; what is not ready yet is dim, and an early key press is remembered
- **Seat a thing on all its feet.** The skateboard was placed by the height under the body and one slope: right on a flat floor, 2 to 9 cm in the ground in turns, on bumps and at kerbs. The check now rides at random and measures every wheel
- **Measure people, do not judge them by eye.** The figure looked wrong for many rounds and each round moved a number. Beside published body measures it was plain at once: upper arm 5 cm short, collar level instead of 8 cm lower in front, shirt narrower than a chest
- **A check for a flight through something needs the shape of the thing.** The first check for tree crowns took a cylinder and reported 108 of 243, all of them flights past the narrow top
- **What is added for one check can take something away elsewhere.** Floors laid in beds, so that feet no longer sink in, counted as bridges, and trees and shrubs are cleared from bridges: 282 plants in four places were gone for two rounds while every check passed. After adding a floor, a wall or a deck take the same picture again and look for what is no longer there. A floor that lies on the ground now keeps its plants
- **A list of missing parts can be wrong too.** The "concrete footbridge" at Trowbridge Hall was the parapet of the parking ramp behind it, and the limestone columns belonged to the neighbor. Check a missing part against the laser scan before making it
- A covered bridge that OpenStreetMap knows only as a footway is drawn flat on the ground, and `pnpm decks` reports it many meters below the scan. Write its outline into `addedWalks` with `building=corridor`, `man_made=bridge` and a closed path, and it becomes a closed walk on pillars. Where the roof of a tall neighbor is smeared over its ends, `roofCaps` with its (negative) id sets the height
- A flat roof with parapets and machines looks sloped to a slope measurement, and twelve large buildings got a gable they do not have. Real slopes spread over many heights; a flat roof keeps at least 60% of its area on two levels. The factory now asks both, for large buildings only: on small houses and garages the scan is too coarse to tell
- Playing fields and courts: compare every `leisure=pitch` of OpenStreetMap with the aerial once per school; the generator draws none of them, and a `building=yes` stadium stand becomes a brick house. `courtMarks`, `footballMarks`, `basketballMarks` and `pickleballMarks` paint the lines by the official sizes, `courtSurface` lays the sheet on the terrain with smooth shading, `chainFence`, `courtGear` and `goalPost` stand on it. A repainted court is newer than the aerial: look for news photos
- Floodlight masts look like slim tall trees to the laser scan: take them out in `school.json` with the evidence
- A side "without a photo" may be in a picture of something else: one drone photo of the campus showed the open sides of three buildings. Search by river, street and event (flood, new road) as well as by building name, then solve the camera from roof corners in the laser scan
- A check that opens the whole map once per view spends all its time on opening: `pnpm sightlines` took over 40 minutes for 121 views and takes 2 with one page that moves on. Open once, then ask again and again
- What the inspector measures is a list of things (`solids`, `boards`). A group added to the scene beside `builtOnce` is not in it: the name signs stood in the right place and `pnpm sightlines` called them 3 m off. When a check reports something that the picture shows in its place, ask first whether the check can see it
- A floor for walking listed short of its wall leaves a slot nobody sees: the physics slab ends flat, the drawn surface reaches half a width further. Let the listed floor run into the wall; `pnpm walkways` then stops reporting it as a way in one direction only
- Lettering can lie inside its wall and pass every test of place and direction. Test it with a ray from the reader: the wall must come 3 mm to 3 cm behind the words. And test that every board faces those who read it
- Measure the spacing of columns from a solved camera, not by counting panels in a slanting picture: 8.6 m became 7.33 m on the Dodge Street Ramp
- A window that sticks out past the end of its wall is now refused by `wallGeometry`. On its first run the rule found three buildings; on one, the windows of a whole front had been given to the short wall beside it, because walls were named by their number in the outline. Name a wall by its corners or its side, and look at every side of a finished building once, also the side without a street
- **A tree has two bases: its crown and its ground** (2026-12-29). The crown is lifted to where the laser saw it, so the height 0 of the wood is not the ground. Roots drawn at height 0 made bottles of the trunks, and one tree in five ended above the ground. The flare is a piece of its own (`src/world/treeFeet.ts`), placed on the real ground at the real thickness; `treeFeet.test.ts` measures trunk and foot together above the ground
- **Bark that looked like a sticker** (2026-12-29). One photo, wrapped once around whatever the girth, turned the same way on every tree: the same knot, moss and pale streak everywhere. `src/world/barkOnTrees.ts` takes only the strip of the photo without knots, lays it at its real size with every strip and every tree starting elsewhere, keeps the furrows and takes out the broad light and dark of the photo, and lets the pattern run on from trunk to foot. Laying the strip there and back, mirrored, showed as a kaleidoscope in the middle of the trunk. The size of the furrows and the differences between trees are estimated
- A tool that falls back to the usual page is wrong at a desk: it shows the main checkout, and the pictures of your own work are somebody else's. `tools/mapUrl.mjs` now stops there and asks for `MAP_URL`; a new tool that opens the page takes its address from it
