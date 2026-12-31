# Lessons: buildings, signs and the factory

Techniques, and failures with their cause, from the lane `buildings`. Rules that belong to one subject go into its own document: `docs/BUILDING.md`. Lessons up to 2026-12-31 are in [DETAIL_PLAYBOOK.md](../DETAIL_PLAYBOOK.md).

- **A number must not be a place in a list.** The water tower was "added walk number 24"; six new walks on another street moved it, and it would have turned back into a template box unseen (2026-12-30). Numbers now follow from where the thing stands, and a school test (`tests/ownIds.test.mjs`) asks that every building made by hand is on the map
- **One shared list is where parallel work collides.** `landmarks/index.ts` of `ui` had 740 lines and changed in 86 commits within five days. Moving it to one file per building was done by a script that read the old list, and proven by comparing the old and the new campus: all decks, walls, rails and plants line by line, and the geometry and materials of every building
- **A beam over an open parking level is low.** `Field House` had piers 5.6 m high before a black wall. Look for the pale beam in Street View, take its underside from the scan, and make the floor behind it real: columns, ceiling and a far wall. A black plane is seen at once
- **Look at the foot of the steps.** Between the porch steps and the walk there is often a landing as wide as the steps. Without it the ground beside the walk falls away and one can step down there but not up again (`pnpm walkways`)
- **A test can hold a wrong size in place.** `Old Capitol` was modelled after the public map, whose outline is the edge of the roof; its walls stand on that line, so the building is about 5 percent too large, and a test asserts it. Compare the walls of older buildings with the scan before trusting their tests
- **A deck takes away the plants within half its width**, silently: a wide terrace swallowed two spruces beside it. Count the plants in the picture after adding a deck
- **A cut in the ground pulls down the neighbouring cells of 2 m.** End it about 1.5 m before the steps end
- **What a color box measures is one spot.** A tint passed the check and turned the columns grey, since one stone served both. After a tint look at every side
- **After joining a desk run `pnpm health`.** Checks pass at a desk and fail on the campus: a strip without a floor between two decks, a corner left open, a rail without a wall. For ten rounds the known faults were picked out by eye although the command does it
- **"The same as the other side" hides a wrong front.** The street front and the west front of `Main Library` were both copied from a misread one and stood wrong for a week. Look at each side itself first
- **Rooms laid out from a floor plan can stick out of the walls.** Test that every vertex of the inside lies within the lines of the outer walls
- **When fitting a Street View camera, do not round inside the function being fitted**: the solver sees no change and returns its starting point without a word
- **The floor of a path deck ends in a half circle as wide as the deck.** On a terrace it reaches past the wall and lies over the plants below, unseen. Give a deck that ends at a wall `isFloor` (`pnpm score` found it as "buried under a floor" at the neighbours)
- **A drawn raised bed needs a floor and solid walls**, or it is a hollow box to a walker. Rails on top of each other stand at most 1.1 m apart. Run `pnpm walkways` at the desk of any building with steps
- **Run `pnpm score` after a move too.** The fault showed at the two neighbouring halls, not at the building that moved
