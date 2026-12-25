> For the engineering structure, [DESIGN.md](DESIGN.md) governs. This file records only the data and visual plan of the University of Iowa map.

# University of Iowa · version 2 plan: real map + realistic visuals (2026-12-23)

Feedback from playing version 1: the visuals are not realistic and do not match the map of the University of Iowa. Where this section conflicts with the text below, this section governs; it mainly overturns the "low-poly cartoon realism" and "no external assets" of section 3. Skateboard physics, controls and the sunset camera spot are kept.

## A. The map does not match: replace everything with real data

Extent: 41.6535 to 41.6735 north, 91.5290 to 91.5580 west, about 2.4 × 2.2 km, covering the main campus on both banks of the river, downtown and the athletics area. Coordinates are 1 to 1, not scaled.

| Content | Source | Verified |
|---|---|---|
| Buildings, roads, walkways, river, trees | OpenStreetMap | Downloaded: 898 buildings, 427 individually mapped trees |
| Ground | US Geological Survey aerial imagery (public domain) | Small tiles can be downloaded, about 0.4 m per pixel, need stitching in pieces |
| Terrain relief | Public elevation tiles | Can be downloaded: river surface about 200 m, the Old Capitol about 213 m, a 13 m difference |

- Building heights: only 89 buildings have a floor count and 2 a height; the rest are estimated by building type, and the agent checks the main academic buildings one by one
- Unmapped trees: planted from crown positions in the aerial imagery
- All hand-placed buildings, roads and bridges of version 1 are deleted; bridges are redone at their real positions and directions

## B. The visuals are not realistic: new materials and lighting

- **Ground**: aerial imagery as the base; photo materials (grass, asphalt, concrete, brick paths) and 3D grass blades layered on nearby, or the aerial imagery blurs up close
- **Walls**: photo-scanned brick, limestone and concrete materials with relief; windows with depth and glass reflections
- **Key buildings modeled in code one by one**: first write our own building part kit (window openings with depth, cornice moldings, dentils, columns, pediments, domes as solids of revolution), then write them by building number one at a time, replacing the auto-generated ones. Sizes follow real outlines and lidar, style is checked against public photos. No code from the reference work is used
- Order: the Old Capitol first, and after it passes, `MacLean`, `Macbride`, `Schaeffer`, `Jessup`, the student union, the English-Philosophy Building, Art Building West and `Kinnick` Stadium
- **Ordinary buildings**: real outlines; height and roof shape from lidar where possible, estimated by floor count only when not
- **Reference photos**: freely usable ones from Wikimedia Commons, for comparison only, with sources recorded in `data/SOURCES.md`
- **Trees**: switch to trees with real bark and leaf textures, with several levels of detail by distance. A single ready-made scanned tree is 100 MB, unusable on a web page, so tree shapes are generated procedurally and given photo textures
- **Sky**: a real photographed sunset panorama for the sky and light source; clouds are no longer drawn procedurally. Photos the user provides are used to choose it and match color
- **Light and shadow**: add ambient occlusion, so building corners, under trees and under the skateboard have natural shading
- **Character**: switch to a character model with normal proportions and cloth detail

Materials come from freely usable (CC0) sources such as `Poly Haven`, with each source recorded.

## C. How far it can go

The goal is "standing on the east bank, you recognize the University of Iowa at a glance, and the sunset is close to the photos". Real-time web rendering cannot reach photo quality; facades of non-key buildings only have realistic materials, and door and window positions will not correspond one to one with the real ones.

## D. Order and acceptance

1. **Real map**: terrain, aerial ground, all building outlines, river and bridges. Acceptance: side by side with the satellite picture, positions agree
2. **Riverbank realism sample**: make only the area from the Old Capitol to the west bank realistic, with sky, water and trees. Acceptance: the user looks from the sunset camera spot
3. After the sample passes, extend it to the whole campus, then replace the character

First load stays within 60 MB, and 60 frames per second is held on the user's machine.

---

# University of Iowa · version 1 development document (confirmed 2026-12-22)

Project directory: `~/Workspace/back-to-campus`.

## 1. The reference

The original post (@suraj3, 2026-12-22): skateboarding in a 3D replica of the University of Illinois campus, skating to a class building against the clock, with points for tricks. Elements seen in the video:

- Opens with a bird's-eye shot of the campus, sweeping over the main quad, the bell tower, the football stadium and the arena in turn
- Third-person follow camera; the character wears a jersey in team colors and rides a skateboard
- Target building name at the top left, countdown at the top center, total score at the top right
- The current trick score shows at the character's feet, such as `100 X 1` plus the trick name `Kickflip`, `50-50`, `360 Flip`
- Pedestrians and campus buses on the streets, shopfronts along the road
- A skate park set up inside the arena (half-pipe, rails, ledges)
- A result on arrival: "Arrived at such-and-such building, 10 seconds left"

What we make is an original work with the same gameplay moved to the University of Iowa campus: none of the original's code, art or interface style; the interface is designed separately.

## 2. Campus extent and landmarks

The extent is the main campus on both banks of the Iowa River, plus the adjoining center of Iowa City:

| Area | Landmarks | Use |
|---|---|---|
| East of the river | Pentacrest, made up of the Old Capitol (gold dome) and the four buildings around it | Star of the opening shot, spawn point |
| East of the river | `MacLean Hall`, `Schaeffer Hall`, `Van Allen Hall`, `Seamans Center`, `Pappajohn Business Building`, `Main Library` | Class destinations |
| East of the river | `IMU` (student union), `English-Philosophy Building` | Riverside landmarks |
| Downtown | The pedestrian street `Ped Mall`, shopfronts on `Clinton St` and `Washington St` | Has pedestrians and steps, good for tricks |
| On the river | Several bridges such as `Iowa Avenue` and `Burlington St` | Crossings between the east and west banks |
| West of the river | `Kinnick Stadium`, `Carver-Hawkeye Arena`, `Hancher Auditorium`, the art buildings | Bird's-eye shot and skate park |

A skate park goes inside the Carver-Hawkeye Arena, matching the easter egg in the original post.

Colors are black and gold. No school trademarks (the Tigerhawk logo, mascot figures); the jersey says only `IOWA` and a number.

## 3. How the campus is built

A two-level approach:

1. **The bulk of the buildings is generated from OpenStreetMap data**. Pull building outlines, floor counts, roads, sidewalks, rivers and green space within the extent from the `Overpass API` in one go, preprocess them into a `campus.json` kept in the repository, and extrude buildings from outlines at run time, with materials by type (red brick, limestone, glass). Building positions and sizes then match the real campus. The data license is ODbL; the game carries the attribution.
2. **Landmarks are modeled by hand**: the Old Capitol, Kinnick Stadium, Carver-Hawkeye Arena, several bridges and the front doors of destination buildings. Assembled from basic three.js geometry, with no external model files.

Terrain is treated as flat, the river is sunk, and bridges are ramps. The style is the original post's low-poly cartoon realism with soft lighting; the season is set in `src/assets/materials/season.ts` (spring).

## 3.1 Sunset over the Iowa River (the number one view)

The whole game takes place at sunset; the sunset over the Iowa River is the most important view of the work, with priority over all other art.

- **Camera spot**: the Iowa River runs roughly north to south downtown, and the sun sets west of the river. The best view is looking west from the east bank (around the student union to the English-Philosophy Building) or from the `Iowa Avenue` bridge, with the sun low over the buildings and treetops on the west side. The opening bird's-eye shot skims low over the river and ends at this view
- **Sun**: azimuth taken from the winter sunset in Iowa City, west-southwest (about 238°), altitude 2° to 4°, just grazing the western skyline
- **Sky**: our own sky shader, colored band by band by azimuth and altitude (no ready-made physical scattering sky, whose colors are hard to control band by band), with procedurally generated clouds on top. Distant haze uses the same color function, joining the horizon seamlessly. Cloud bottoms are lit from below by the sun: orange-gold and pink on the side near the sun, gradually purple and gray-blue away from it. This layer is the key to whether the sunset looks good
- **River**: the plane reflects sky, clouds and both banks in real time, normal perturbation makes fine ripples, and a golden band of broken light stretches below the sun
- **Lighting**: a low-angle warm orange key light with long shadows; purplish-blue skylight; warm haze in the distance, matching the horizon color
- **Post-processing**: cinematic tone mapping, bloom on the sun and highlights
- **Set dressing**: street lamps on both banks already lit with warm halos; scattered lights on in buildings; riverside trees become silhouettes against the light

Acceptance: the user opens it locally, stands on the east bank looking west and judges whether it looks good.

## 4. Gameplay

### 4.1 Flow of one game

State machine: `intro` (bird's-eye shot, skippable) → `briefing` (shows which building today's first class is in and how many minutes) → `skating` → `arrived` or `late`.

- Each game draws a random destination building; the countdown is computed from the distance from the spawn point to the destination, leaving room for tricks
- Reaching the trigger zone at the destination's front door succeeds; the result shows seconds left and total trick score
- A countdown reaching zero means late, also showing the total score
- An arrow at the screen edge points to the destination

### 4.2 Skateboard controls (keyboard)

| Key | Action |
|---|---|
| `W` / `↑` | Push to accelerate |
| `S` / `↓` | Brake |
| `A` `D` / `←` `→` | Steer |
| Space | Hold to charge, release to jump (ollie) |
| In the air `J` / `K` / `L` | kickflip / heelflip / 360 flip |
| Jump onto a rail or ledge when near it | Enters a grind (50-50) automatically; hold balance with the arrow keys |
| `V` | Switch to the fixed sunset viewing spot |
| `G` | Open the picture tuning panel (cloud amount, brightness, bloom, ripples) |

After a fall you recover automatically in 1.5 seconds; falling into the river returns you to the last spot you stood on the bank, with no key press needed to retry.

Landing with too large an angle between board and direction of travel, or before the trick finishes rotating, counts as a fall: the current combo score is lost and you stop in place for 1.5 seconds.

### 4.3 Scoring

- Each trick has a base score: ollie 10, kickflip 100, heelflip 100, 360 flip 300, grind 70 per second held
- Tricks done in succession before one landing make a combo; multiplier = number of tricks in the combo
- The combo score is added to the total only on a successful landing; a fall clears it
- The lower middle of the screen shows the current combo `score X multiplier` and the latest trick name

### 4.4 Things on the street

- Pedestrians walk along sidewalks; hitting one makes you fall
- Campus buses (`Cambus`-style black and gold livery, not copying the real livery) drive the main roads; hitting one makes you fall
- Rails, steps and flower bed edges can be ground or jumped

## 5. Technical plan

- `Vite` + `TypeScript` + `three.js`, front end only, built to static files
- Our own physics: the character is kinematically controlled, rays cast downward detect ground and slopes, rails and ledges are line segments for grinds to snap to. No physics engine, so the skateboard feel is easier to tune
- The character is assembled from basic geometry, with simple skeletal animation (push, crouch, jump, board flip)
- The OpenStreetMap preprocessing script is kept separately in `scripts/` and run once, during development only

Directories split by function:

```
src/
  game/        state machine, countdown, destination choice (pure logic)
  scoring/     trick recognition, combos, scoring (pure logic)
  skater/      character control, animation, grind
  campus/      map loading, building generation, landmarks
  traffic/     pedestrians, campus buses
  ui/          interface layer
  main.ts      assembly
scripts/
  fetch-campus.ts   pull and preprocess map data
```

Time and random numbers are injected from outside, to make testing easy.

## 6. Tests

- `vitest` tests the pure logic: every state machine transition, countdown, scoring, combos, landing judgment, clearing on a fall
- `fast-check` for property tests: the total score does not increase with a fall; the combo multiplier equals the number of tricks; the countdown decreases monotonically
- Map preprocessing tests geometry: outlines are closed, coordinate conversion is correct
- Visuals and feel are judged by the user opening it locally and playing

## 7. Delivery

- The project lives in `~/Workspace/back-to-campus`, run locally with `pnpm dev`; when done, the agent opens it in the browser to show the user
- Not put online, not published, until the user decides

In stages:

1. The sunset scene by the Iowa River (sky, clouds, river reflections, lighting, post-processing), plus skateboard feel on flat ground on the bank (push, steer, jump, three flip tricks, falling)
2. Generate the campus from map data, add the hand-made landmarks, and connect the sunset scene to the real river
3. The full flow of one game: destination, countdown, arrival and lateness, pointing arrow
4. Grinds, combo scoring and interface
5. Pedestrians, campus buses, opening bird's-eye shot, arena skate park

Each stage ends with the user playing it once.

## 8. Settled items

When confirming the document the user did not answer the following four separately; go with the recommended values for now, changeable at any time:

1. **Map precision**: use OpenStreetMap data, landmarks modeled by hand
2. **Platform**: version 1 is computer keyboard only
3. **Sound effects and music**: not in version 1
4. **Project location**: `~/Workspace/back-to-campus`

## Pictures a school can add

Put them in `schools/<school>/`; the page works without them.

- `look-real.webp` and `look-drawn.webp`: the same view of the school's best-known building in both looks, square, 224 pixels. They become the cards in the lower right that switch the look
- `logo.svg`: shown while loading. Only with permission from its owner

## The dream at the start

A school's `landmarks` may give `start` (where the eyes open) and `crowd` (one shirt per taken seat). While the picture is blurred the seats are full and cheering; the crowd leaves before the picture is clear. Times are in `src/app/opening.ts` and `src/app/dream.ts`. Browsers allow no sound before the first click, so the page waits for one. Clicks during the opening do nothing. Replay with `&opening`

## Counting visits

`site/worker.mjs` keeps one number per site, nothing about who came. A browser counts once. `pnpm site <school> try` runs the finished site with its counter at http://localhost:5313; the dev server has no counter, so the line stays empty there.

For charts of visits, countries and devices, add the site to Cloudflare Web Analytics and put the token of its snippet into `school.json` as `analyticsToken`. The token is public. Only `pnpm site <school> live` loads it.

## The two looks

Both looks live in one page, so that a switch needs no new loading. Shaders hold both versions behind `#ifdef DRAWN`; `dressIn` (`src/look/dressing.ts`) turns the define on or off for every material below an object. Anything added to the scene later must be dressed too, or it keeps the realistic look. Trees, the painted sky and the map drawing exist once per look and are made at the first switch.

## Filming a flight

`pnpm film <school> <name> <file.mp4> [draft|full]` draws every picture on its own, so the film never stutters however slow the computer is. `draft` is small, 10 pictures per second and takes about half a minute; judge the route on it first. `full` is 1080p at 60. Needs `ffmpeg` and the dev server. Keep films in `private/`, they are not committed.

The route is `schools/<school>/films/<name>.json`:

| Field | Meaning |
|---|---|
| `keys` | `at` in seconds, `x`, `z`, `up` in meters above the ground, `heading` and `pitch` in radians; two equal keys stand still |
| `cut` | Ends the film here even if the keys go on, so that it can stop in the middle of a movement |
| `nightfall` | `[from, to]` seconds in which day turns into sunset; hide it in a turn of the head |
| `shaded` | The spot with sharp shadows while the camera is near it |
| `sound`, `cheers` | Wind from `public/sound`; `volume` and `nearness` of the crowd over time |
| `blink`, `black` | `[from, shut]` closes the eyes; then this many seconds of black and silence |

What worked: push in until the building fills the picture before turning away; hold still for the one view that matters; end level at eye height, not looking up; let the picture and the sound stop on the same frame.
