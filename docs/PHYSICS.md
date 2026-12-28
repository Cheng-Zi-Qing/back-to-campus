# How a body moves on the campus

What you see must also be what you feel: a trunk stops you, a kerb is a step, a wall is too high, a slope costs breath. Buildings and ground are made elsewhere; this page is about the body that walks among them.

## Rules

| Part | Real | In the campus |
|---|---|---|
| Pace | 1.2 to 2.2 m/s on foot; faster on the skateboard, kick by kick, up to 13 m/s on the flat, see [FIGURE.md](FIGURE.md) | Weight: speed grows and fades, never jumps |
| Up | A step of at most 0.35 m | Kerbs and stairs are walked, higher edges are jumped or walked around |
| Slope | Slower uphill, no foothold above 50 degrees | The same |
| Down | 9.81 m/s2, 3 m in 0.78 s | The same |
| Jump | 0.25 to 0.7 m | The space bar; it never flies, see [MOTION.md](MOTION.md) |
| Things | Trunks, lamp posts, walls, railings of bridges | A solid for each, made from the map package and the landmark files, never placed by hand a second time |
| Crowns of trees | The drawn crown | A hull around the profile of the species, placed by the same matrix as the picture (`src/world/crowns.ts`). Only the hawk feels it; `pnpm physics` flies at 300 of them |
| Buildings, in flight | One cannot fly through a wall or a roof | The same body and walls as on foot; a roof can be landed and walked on. `src/world/buildings/volumes.ts` gives footprint and measured roof |
| Water | Wading gets slower with depth, then one floats | The same; no wall at the waterline |

- **Shapes come from the data.** One list of solids for every school; if something can be walked through, its shape is missing in that list
- **Never lock anyone in.** A solid that is a little wrong is worse than none if it closes a path: the way from the start to every named place must be open
- **Only what is near is computed.** The rest of the campus costs nothing
- **The same input gives the same path**, so the check can walk for an hour in seconds

## The check

`pnpm physics <school>` (about a minute, no browser; four walkers share the walks) sends a body through the campus:

1. Pushes against trees and every lamp from 2.5 m away
2. Measures pace, stopping, a jump and a fall
3. Walks against the edges of decks 0.5 to 1.4 m high, and up slopes over 55 degrees
4. Runs all the walks that lead to the named places, going around what is in the way, and reports where it gets stuck
5. Flies against 300 buildings from four sides and from above, at half their height; without solid buildings it came into 300 of 300
6. Walks onto 400 drawn steps and platforms of crafted buildings from four sides; feet lower than the step they are in are a fault
7. Measures the time of one tick

The first run, on a point that slid over the ground, failed in ten ways: 235 of 235 trees and 27 of 27 lamps walked through, 57 of 120 edges climbed at once, 104 of 120 slopes walked up, 15 places to get stuck.

A walk that the public map draws through a building is named in the report but is not a fault: nobody can follow it outdoors.

## How it is built

- `src/physics/solids.ts` lists the solids, `src/physics/nearbySolids.ts` keeps only the cells of 32 m around the body in the physics engine (Rapier), `src/physics/campusBody.ts` moves the body, `src/motion/` decides the way of moving and the wanted speed, `src/walk/travel.ts` hands the keys to the body
- The engine is loaded after the first view; until then the plain walker in `src/walk/walker.ts` is used
- Where a mapped walk is steeper in the terrain than one can climb, `src/physics/easedSlopes.ts` lays an unseen slope over it; where a mapped walk crosses a railing or a thin kerb wall, there is an opening

- **What a crafted building draws low over the ground is felt as it is drawn.** `src/physics/drawnSolids.ts` takes the faces up to 3.2 m over the ground from the finished meshes, without plants and small ornaments, and `src/world/whatStands.ts` hands them over a few milliseconds a frame. No building lists its stairs by hand; mapped walks stay open through railings. Where a building lists its own decks, the list wins and drawn faces within the way are left out: it knows which door is open

Still missing: the sound and sway of steps, things that move.

## Lessons

- **Stand on what is drawn.** The body used the height grid of 1 m, the picture triangles of 2 m, and nobody had told the body about raised sidewalks: 1439 places were 9 to 39 cm off. Both now take the ground from `src/world/streets/drape.ts` and the kerbs from `kerbSections`
- **A step needs a level tread.** On a ramp of 38 degrees each tick counted as a step, and one walked up at 6 m/s
- **Do not feed the moved distance back as the speed.** The slope takes a share of it every tick, so on 35 degrees the body came to a stop. Only a real collision may take speed away
- **Test the body on a plain ramp first.** Ten places on the map looked like ten faults in the data; one ramp in a unit test showed one fault in the body
- **Time the preparation before joining it to the page.** Comparing each railing with every walk took 21 seconds; comparing it with the walks in its cell takes 0.1
- **Start every walk of the check from the same clean state.** The order in which solids were loaded changes the last digits, and where a walk begins against a wall those digits decide
- **Test a step at walking pace.** The step of the physics engine lifted a runner over an edge of 0.29 m, but a walker over nothing higher than 0.1 m, and every check ran. The body now lifts its own foot: only when something built stands in the way, only onto a level foothold, never up bare ground
- **A search must step further than its cells are wide**, or the walker in the check believes it has already been everywhere
- **Flat ground can stop a body too.** The engine now and then reports the seam between two ground triangles as a hit and takes the whole step away: a rider at 12 m/s stood still for one tick, about once in 1200 m. When only floor was touched, the step is tried again 2 cm higher (`moveOver`)
