# Lessons: buildings, signs and the factory

Techniques, and failures with their cause, from the lane `buildings`. Rules that belong to one subject go into its own document: `docs/BUILDING.md`. Lessons up to 2026-12-31 are in [DETAIL_PLAYBOOK.md](../DETAIL_PLAYBOOK.md).

- **A number must not be a place in a list.** The water tower was "added walk number 24"; six new walks on another street moved it, and it would have turned back into a template box unseen (2026-12-30). Numbers now follow from where the thing stands, and a school test (`tests/ownIds.test.mjs`) asks that every building made by hand is on the map
- **One shared list is where parallel work collides.** `landmarks/index.ts` of `ui` had 740 lines and changed in 86 commits within five days. Moving it to one file per building was done by a script that read the old list, and proven by comparing the old and the new campus: all decks, walls, rails and plants line by line, and the geometry and materials of every building
- **A beam over an open parking level is low.** `Field House` had piers 5.6 m high before a black wall. Look for the pale beam in Street View, take its underside from the scan, and make the floor behind it real: columns, ceiling and a far wall. A black plane is seen at once
