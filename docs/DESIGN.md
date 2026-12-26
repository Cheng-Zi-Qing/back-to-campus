# Back to Campus · engineering design (discussion draft 2, 2026-12-23)

Status: under discussion. The map part has been partly implemented according to this document; see section 8 for the gaps. Update this file after each round of discussion, and move settled decisions to section 8.

## 1. What to solve

- Change school: only add one set of school data, without changing the engine or game modes
- Change game mode: skateboarding, skiing and driving can be added at any time, without changing the map
- Change visuals: sky, seasons and materials can be swapped without affecting the feel of the controls

## 2. One general principle

**The map only states facts; game modes give them meaning.**

| The map says | The game mode decides for itself |
|---|---|
| Here is a stretch of metal railing 0.9 meters high | Skateboarding: can be grinded. Driving: you crash into it |
| Here is grass, on an 8-degree slope, covered in snow | Skiing: can slide, with how much friction. Skateboarding: cannot roll |
| This road is 7 meters wide, one-way | Driving: passable. Skateboarding: watch for cars |
| This building has this name, and the door is here | Skateboarding: the next class is here |

So words like "grindable", "ski run", "spawn point" or "friction coefficient" do not appear in the map.

## 3. Five parts

```
school data ─► map factory ─► map package ─► world ─► game modes
(by hand)      (runs offline) (pure data)    (runtime) (pluggable)
                                              ▲
                                         atmosphere (sky, season, time)
```

| Part | Directory | Input | Output |
|---|---|---|---|
| School data | `schools/<school>/` | human judgment | config, model code for key buildings, manual corrections |
| Map factory | `factory/` | school data + public data | map package |
| World | `src/world/` | map package + atmosphere | the visuals, and answers to position queries |
| Atmosphere | `src/atmosphere/` | time, season | sky, light, snow cover |
| Game mode | `src/modes/<mode>/` | player actions + the world's answers | new state, camera, interface, win and loss |

There is also `src/app/`: pick a school and a mode and connect the parts above; it contains no rules.

## 4. Map factory: four steps, each written to files

0. **Delimit the area**: automatically compute how big the school is, see 4.1
1. **Gather material**: download raw data from public sources. One adapter per source; if a source goes down, switch to another, with no effect further on
2. **Survey**: unify into one format: terrain, outlines, roofs, roads, water and trees, with the campus center as origin and meters as the unit. From this step on, you cannot tell which country or agency the data came from
3. **Compile**: survey result + key buildings + manual corrections → map package, verified against measured data; too large an error is a failure

Each step reads only the previous step's files and can be rerun alone: changing one building's model does not require downloading the point cloud again.

When an automatic result is wrong, write it in `schools/<school>/fixes.json` (for example "this building has been demolished", "this tree does not exist"), applied at compile time. Do not hand-edit generated files, or a rerun loses the edits.

### 4.1 Delimiting the area (`factory/scope.py` → `schools/<school>/scope.json`)

A person gives only four things: school center, operator name, search radius and landmark list. The program computes the boundary:

1. On the public map, find buildings marked as university, dormitory or stadium, plus buildings whose operator is this school
2. Starting from the center, buildings no more than 260 meters apart join into one cluster
3. Landmarks are always included, however far away, and the school buildings next to them come in too
4. Expand outward by 100 meters to get the map boundary

`scope.json` states what was included, what was left out and how far away it was. If something was wrongly left out, add that place to the landmarks; do not change the boundary numbers.

The school code is the lowercase abbreviation in common use at the school, such as `ui` for `University of Iowa` and `nu` for `Northwestern University`, not a state or place name. Folders, URL parameters and commands all use it; the page shows the official full name.

### 4.2 Landmarks and personal memory spots

| | Where it goes | What is written | In the repository? |
|---|---|---|---|
| Landmarks | `schools/<school>/places.json` | building name, map id, visible facts, how far it has been made | yes |
| Personal memory spots | `private/schools/<school>/memories.json` | positions you remember, where you stood and why | no, each person has their own |

Format of personal memory spots: `{ "places": [{ "id", "name", "note", "x", "z", "heading", "pitch" }] }`. If the id equals a landmark's, only that landmark's standing position is replaced; if different, one more item is added at the end of the menu; entries with only a `note` are not shown and serve as reference for the assistant when making the building. It is read only when opened with `pnpm dev` on your own computer; the built web page does not have it. The page also opens fine without this file.

| Level | Meaning |
|---|---|
| `measured` | only the measured shape, height and generic walls |
| `planned` | decided to be made specially, not done yet |
| `crafted` | made specially against photos |

A landmark decides three things: the area must include it, the menu can go straight to it, and effort goes into crafting it first. To make sure a remembered building falls inside the area, add it as a landmark without writing the reason. When no standing position is given, the program picks an open spot with a clear view.

### 4.3 Asset library (`src/assets/`)

Recurring things such as trees, people and lamps are made only once, and recipes plus random numbers vary them into different individuals:

- The **recipe** fixes the species traits: crown outline, leaf shape, color range, branch angle
- **Randomness** changes only individual differences: facing, lean, thickness, color shade; the seed is fixed, so it is the same every time it is opened
- **Facts take priority over randomness**: position, height and crown width come from measurement; a confirmed species is no longer randomized. An unconfirmed broadleaf tree is drawn only from common species, so a ginkgo or pine never appears out of nowhere
- Assets belong to the engine and are shared by all schools; what is planted where belongs to school data

Materials are assets too, kept in `src/assets/materials/`, one name each, such as "limestone wall", "red brick wall", "concrete pavers", "asphalt", "lawn", "bark":

- One material = texture files + real size + parameters such as roughness, defined only once in the whole engine
- School data writes only the name: which wall a building uses, which surface a path uses
- When a school has a unique material, put it in `schools/<school>/materials/`, used the same way
- Differences in shade and wear of the same material at different places come from random variation; no extra textures are made

### 4.4 Restoring detail against photos

For the order of work see [BUILDING.md](BUILDING.md); this section gives the fine points of its "measure" and "compare from the same angle" steps. Key buildings always follow this process. The reason is that the first time classical columns were made, "it matches" was reported after looking only at the large shape and average color, and the user saw at a glance that the details had not been restored (2026-12-23).

1. **Choose photos**: at least one clear head-on or side-on photo per building, 3000 pixels or more on the long side, with a license that permits use
2. **Solve the camera position**: pick control points on the photo, write them in `schools/<school>/references/<building>.json`, and compute where the photo was taken with `factory/photo_pose.py`. If the error is over 2 pixels, pick the points again and do not go further
3. **Measure**: column diameter, window width, cornice height and wall depth are all computed from the camera position, not judged by eye. Cross-check depth using shadows and the symmetry between window openings and columns
4. **Break into parts**: enlarge the photo until 2 centimeters can be seen, list every part from top to bottom, and write them in `schools/<school>/references/<building>.md`. Finish the list before modeling
5. **Model and take stone faces**: large stone faces are taken in place from the photo with `factory/photo_facade.py`, without flipping or patching together
6. **Verify from the same camera position**: the web page uses the same camera, the checklist is verified item by item, then the two pictures are overlaid semi-transparently and viewed

Steps 2, 5 and 6 are done by one command:

```
pnpm replica schools/<school>/references/jessup_corner.json
```

It does in turn: fetch and verify the photo, solve the camera position, check the evidence, cut the stone faces, generate the model, take a screenshot from the same position, and produce a difference report. Steps with no change are skipped automatically, and the report is at `data/raw/replica/<name>/report.html`.

- The **reference file** states the photos, control points, measured points, parts, comparison views and color pick positions; the web page's compare button reads it too
- **Cases that get blocked**: photo and record disagree; camera position error over 2 pixels; a part has neither measured points nor a stated reason for guessing
- **Reported only, not blocked**: position and color over the limit, because a person has to judge whether it is really wrong or hidden by a tree
- What the command cannot cover: whether patterns were identified correctly and whether all parts are listed still need the overlay and the checklist

**What counts as matching**: all five items must pass.

| Item | Standard |
|---|---|
| Position | after overlaying, the main edges differ by no more than 5 centimeters |
| Parts | every item on the checklist has a conclusion: `done`, what the difference is, or why it is not done |
| Relief | whether each edge sticks out or in is read from which side the highlight is on, not guessed |
| Light and shadow | the sun direction is computed from shadows in the photo, and shadows fall in the same places |
| Color | compare lit and shaded sides separately, not the average of a whole face |

What was tried and the lessons are all recorded in [DETAIL_PLAYBOOK.md](DETAIL_PLAYBOOK.md), added to after every round of changes, including the failures.

Without verifying item by item, you may not tell the user "it matches". Write what was not achieved into the checklist, and say it in the report.

### 4.5 Data must be fresh

Take the latest available release of each source and record the year in `data/SOURCES.md`. When old and new data conflict, the new wins.

## 5. Map package: two layers, stored separately

- **Semantic layer** (game modes may use only this one): ground height and material, obstacles, edges, road network, water, places
- **Appearance layer** (only the world can read it): models, textures, tree placement

With the two layers separate, the feel of the controls does not change while the visuals are polished from coarse to fine; game mode tests can run without visuals.

Other rules:
- There is a format version number, and a version mismatch is an immediate error
- Split into square tiles, so however big the campus is it can load as you walk
- Key buildings become model files at compile time; the game contains no modeling code for any school
- A model writes only the material name (such as "limestone wall"); what it looks like is decided by the world's material library
- The source and license of every asset travel with the package, and the game shows attribution automatically

## 6. Two key contracts

### 6.1 What the world answers

```ts
type World = Readonly<{
  surfaceAt(point: Position): Surface | undefined;
  sweep(body: BodyShape, from: Position, to: Position): Contact | undefined;
  edgesNear(point: Position, radiusMeters: number): readonly Edge[];
  lanesNear(point: Position, radiusMeters: number): readonly Lane[];
  places: readonly Place[];
}>;
```

`Position` carries height, not just plane coordinates: on a bridge and under it are the same plane position with two grounds. There are bridges over the Iowa River, so this must be supported from the start.

### 6.2 What a game mode provides

```ts
type Mode<State, Event> = Readonly<{
  id: string;
  supports(world: World): Support;
  start(world: World, random: Random): State;
  step(state: State, tick: Tick): Step<State, Event>;
  createView(stage: Stage): ModeView<State, Event>;
}>;
```

- `Tick` contains the fixed time step, player actions and the world; `Step` is the new state plus the events that happened
- `step` does not touch the visuals, and the same input always gives the same result, so it can be tested automatically and replayed
- `createView` is responsible for the character or vehicle, camera, interface and sound; it only reads the state and cannot change it
- `supports` says whether this map can be played, and if not gives a reason, such as "no continuous downhill"

### 6.3 Content specific to school × game mode

By default the game mode arranges things automatically from the map; for example, skiing finds its own downhill routes and places its own gates. To fine-tune a mode at a school, add an optional file `schools/<school>/modes/<mode>.json`, in a format decided by the mode. It must be playable without this file, or every new school would need setup for every mode.

## 7. Test with changes

| Change | Only this should be touched |
|---|---|
| Add an American school | `schools/` |
| Add a school without a point cloud | `schools/`, plus one material-gathering adapter in `factory/` |
| Add skiing | `src/modes/ski/` |
| Add snowy days | `src/atmosphere/` |
| Make the Old Capitol finer | `schools/<school>/`, recompile |
| The aerial server stops | one material-gathering adapter in `factory/` |
| Adjust the skateboard feel | `src/modes/skate/` |

If doing it in practice requires touching a second place, the boundary was drawn wrong; fix the design first.

Rules guarded automatically by tests: game modes do not import each other; game modes do not import the appearance layer; the world does not import game modes; no school name appears in `src/` or `factory/`.

## 8. Settled decisions

- Map and game mode are separate, and modes are swappable (2026-12-23)
- Do the simple thing first: modes are switched only from the menu, not midway (2026-12-23)
- Pedestrians and buses are a separate mechanism, belonging to neither the map nor a game mode, to be done later (2026-12-23)
- The first step is only the map, and the environment must be right. Nostalgia is the point: alumni must recognize it at a glance; restore recognizable details first, then talk about game modes (2026-12-23)

- The school area is delimited by the program; landmarks are listed separately and crafted first (2026-12-23)
- Trees, people and the like are made as assets with random variation, made once and reused (2026-12-23)
- The sky must move; it cannot be a static picture (2026-12-23)
- Use only the latest map data (2026-12-23)

- Advance through four gates: area, iconic buildings, personal memory spots (skip if none), rollout (2026-12-23)
- The user has confirmed that gate 1, "area", passed for the University of Iowa (2026-12-23)
- Key buildings must restore detail by item-by-item comparison with photos; process and standard in 4.4 (2026-12-23)
- The school area covers only American universities for now: terrain and aerials from US public data, Street View compared using Google Maps (2026-12-23)
- **The goal is a framework that adapts by changing school. The University of Iowa is only the first example used to validate it**; its details are taken as far as proves the method works (2026-12-23)
- Both buildings and ground must have general methods, see [BUILDING.md](BUILDING.md) and [GROUND.md](GROUND.md) (2026-12-23; the ground method awaits the user's confirmation)

### Gaps between the current implementation and the design

- Key buildings are still generated by code at runtime and not yet turned into model files at compile time; `src/mapViewer.ts` imports `schools/<school>/` directly
- Material parameters have been collected into `src/assets/materials/catalog.ts`; limestone is generated by `src/architecture/stoneTextures.ts` and is not yet in the material library
- Maple, oak and ginkgo leaves are real leaf surfaces clipped to an outline, not real leaf shapes
- People can walk through walls into buildings; there is no collision yet
- The shrubs, clipped hedges and low chain fences around the lawns in front of the four Pentacrest buildings are not done yet
- Survey and compile are still combined in one file, `factory/survey.py`
- The visuals are already tiled and simplified at a distance, but every part has its own tiles and distances and the data is still loaded all at once; there is no format version number. How this gap is closed is in [RUNTIME.md](RUNTIME.md)
- The automatic check that "no school name appears" is not written yet

## 9. To be discussed

| # | Question | Suggestion | Cost |
|---|---|---|---|
| 3 | Do snowy days change the terrain | change only materials and appearance, do not pile up height | no snowdrifts or packed ski tracks |
| 4 | What language for the map factory | `Python` for gathering and survey (mature point cloud tools), `TypeScript` for compile (reuses existing building parts) | two environments; connected by files |
| 5 | Consider multiplayer or not | not now; `step` results are reproducible, leaving a basis for later | none |

## 9.5 How the framework counts as right (awaiting the user's confirmation)

Validate with a second and third school, not by Iowa proving itself:

| Check | Standard |
|---|---|
| Change school | only add files in `schools/`, without changing a line of `src/` or `factory/` |
| What a person must write | only school name, center, operator name and landmarks; the program finds the rest or has defaults |
| One command | `pnpm school <school>`: fetches data, delimits the area, generates the map, produces a health report, and can resume after interruption |
| No special config | with no wall list and no crafted building, it still opens, can be walked, and the campus is recognizable |
| Health report | automatically lists missing data, the share that is guessed, and suspicious buildings and ground, telling a person what to fix first |
| Checks | the same tests run for every school, without hard-coding any school's building names |
| Accumulation | new parts and rules made at one school move into the shared part the second time they are used |

The validation schools must differ from Iowa, or hard-coded assumptions cannot be found:

| School | What differs |
|---|---|
| Second: `Northwestern University` (chosen by the user) | on Lake Michigan, flat terrain, no river; the lake is to the east, so over the lake there is sunrise, not sunset |
| Third | different climate and building materials, for example stucco walls, palms and sand in the Southwest |

The approach set by the user (2026-12-23): first use Iowa as the pilot and **polish one feature at a time**, writing every feature by general rules without hard-coding Iowa. Below is everything to be done, in an order that follows the polishing:

1. Remove Iowa from shared code and add an automatic check to stop it being written back
2. One command and the health report
3. Run a second school as is, note every place it gets stuck, and change the framework without patching for that school
4. The six ground layers, validated together on two schools
5. Put building parts in their place, craft one building at the second school, and see how much can be reused
6. A third school, allowed only to add files

## 10. Order of delivery: four gates, pass one to enter the next

Every school follows this order, and each gate passes only after the user has looked at it:

| Gate | What to look at | What to show the user |
|---|---|---|
| 1. Area | the districts and buildings that should be there are inside the box | the area map generated by `factory/preview_scope.py` |
| 2. Iconic buildings | shape, materials and position are recognizable, and details pass the five items in 4.4 | view each from the landmark menu on the 3D map, plus same-position photo comparison and parts list |
| 3. Personal memory spots | whether the places the user remembers are accurate. Skip if there are none | same as above |
| 4. Rollout | the remaining buildings, roads and trees reach the general standard | walk freely on the 3D map |

For the building plan of gate 4 see [ROLLOUT.md](ROLLOUT.md).

Add game modes only after all four gates pass: skateboarding first, then the simplest skiing, to test that the map package format does not change. Finally validate with a second school: only add `schools/`.
