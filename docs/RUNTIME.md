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
