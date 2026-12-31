# The automatic polishing loop

To start: tell the agent "start the loop for <school>", and it works round after round by [campus-loop](../.claude/skills/campus-loop/SKILL.md). At the end of each round, record it in `schools/<school>/rounds.json` with `pnpm round`, which reminds you when it is time to patrol, to review the process, to report and to change sessions.

The order set by the user (2026-12-23): **map extent → core buildings → building groups → joining them → road details → interaction**. Every stage runs the same loop:

> pick a problem → change → check → file what was learned → next

For how to manage sessions and temporary files, see [SESSIONS.md](SESSIONS.md). Progress is written only in `schools/<school>/PROGRESS.md`. After a session is compacted or restarted, first run `pnpm harness <school>` and continue from the step it names; do not rely on memory.

## The four gates

Set by the user on 2026-12-25. A building, and the campus as a whole, passes them in this order; nothing of a later gate is worked on while an earlier one is open.

1. **Place:** position, direction, height and neighbors agree with the map of the whole campus. One or two meters off is fine: people do not see it
2. **Physics:** no wall through a wall, no earth through or under a wall, nothing floating, every door and passage reachable. This holds for every building on the map, also those from the template, and the goal is zero, not "no new ones": `pnpm earth`, `pnpm walkways`, `pnpm bridges`, `pnpm flicker`. No new building is started while this list is open
3. **Likeness:** size, colors, rhythm of the windows and place of the doors look right from eye height, far away and close by
4. **Detail:** only after the first three. Do not chase centimeters: an edge that is off by less than half a meter and looks right is right

## Each round

1. **Pick**: a problem the user just pointed out comes first; next, the lowest open gate; within it the worst measured one that `pnpm harness` gives; after that, the checklist. Items that need photos automatically go last. Do only one per round
2. **Change**: by [FEATURE.md](FEATURE.md); a single building by [BUILDING.md](BUILDING.md), ground by [GROUND.md](GROUND.md), weather by [SKY.md](SKY.md), water by [WATER.md](WATER.md). What can be written as a general rule must not be hard-coded for one school
3. **Check**: before and after screenshots from the same position, `pnpm check` (types, web tests, build and data tests in one run), and a timing comparison. Compare with photos or measurements, not with a feeling
4. **File what was learned**: put it away by the filing table in FEATURE.md; add newly found problems to the checklist of their stage, do not fix them on the side
5. **Pass the gate**: `pnpm round` measures the whole school again. With no progress, or with something else broken, it does not record the round
6. **Update `PROGRESS.md`**: move finished items to `done`, with one sentence on what changed and what is still missing

## How the score works

`pnpm score <school>` takes about 30 seconds: it compares every crafted building with the laser scan (lower is better) and saves the result in `schools/<school>/score.json`.

- Points per spot = area × height difference (counted up to 5 m). Narrow strips along a wall count at 0.2, high roofs at 0.3, spots more than 25 m from a walkway at 0.5; anything floating, poking through or growing inside a wall is 60 points per spot
- It also records one more number: how many school buildings still use the generic template (`plain`). Holding the score level while this number drops also counts as progress, and `pnpm round` records it
- The score covers only position, size and height, not doors, windows, colors or likeness; for those, see the photo questions of `pnpm inspect`
- **The laser scan is not the answer key; glance at the aerial first**: a building may have been demolished or newly built, and the laser passes through glass skylights. Once you confirm the scan is out of date, write it in `scanExceptions` with the evidence; never write one just to lower the score
- **When a whole outline is "extra" all round, suspect the tool first**: check the edges against the raw laser points before touching the model. The first scan said `Hancher Auditorium` was one ring too big; in fact the tool had dropped the points at the roof edge, and following it would have broken a correct building
- The score ignores trees and weather: after rebuilding the map or changing tree planting, run `pnpm trees <school>`; after changing sky, light or haze, run `pnpm sky <school>` and `pnpm facades <school>`; after changing water, run `pnpm water <school>`; all must pass
- After changing a check's rules, old and new scores cannot be compared; run `--keep` on the unfixed version first

## Important buildings first (set by the user, 2026-12-31)

Not every building is worth making by hand, and near is not the same as important. `schools/<school>/important.json` lists the names that matter, at most about twenty, chosen by the user: remembered, used every day, or a landmark.

- **Made by hand**: only what the user marked `planned` in `places.json`. Never take a building because it is the next one still from the template
- **Simple**: a building seen from the main walks keeps the template, with the right height, color and roof
- **Left alone**: small houses, garages, plant and service buildings

`pnpm harness <school>` puts faults of the listed buildings first, and leaves out measured faults of the others. A lower number of template buildings is no goal of its own.

## When to go to the user

**Goal: the whole campus in good shape (set by the user, 2026-12-23). Keep going as long as the list is not empty.**

- A stage's list is empty: open the page and ask the user to look, and keep working on the next stage meanwhile, without waiting idle
- Look at Street View yourself with the Chrome extension first, see [PHOTOS.md](PHOTOS.md). If you need what the user remembers, or Street View does not show it and you cannot go on without a screenshot from the user: mark the item `(waiting for the user)` and do the next one
- Still wrong after two rounds on the same item: write where it is stuck, mark it `(stuck)`, and do something else first
- Report after every five finished items, then carry on
- Deleting the user's things, committing code, publishing outside, spending money: ask first

### What counts as "the whole campus in good shape"

- Every stage's list is empty, with only `(waiting for the user)` items left
- Walking to each place from the landmark menu one by one, nothing up close is floating or clipping, no grass pokes through, there are no cracks
- Every school building has been checked against at least one photo; those without a photo are marked `guessed` and listed for the user
- Patrol every three rounds: `pnpm patrol <school> <seed> <folder>` picks ten buildings at random, takes screenshots and joins them into one `sheet.jpg`; use a new seed each time, and add the faults you see to the list. If the list is empty but a patrol still finds faults, it is not finished

## Where progress is written

One `schools/<school>/PROGRESS.md` per school: write an undone item as `- [ ]` and tick it when done; put `(waiting for the user)` on one waiting for the user and `(stuck)` on a stuck one, and `pnpm harness <school>` skips them, and it does not suggest a building that such an item names. The `ui` one is the example.
