---
name: polish-campus
description: Do one round of improvement on a campus - find a fault, fix it, prove it with pictures and checks, record what was learned. Use when the user points out a fault or asks to polish, patrol or continue the campus. For many rounds without the user, use campus-loop.
---

# Polish the campus

This is one round. To keep going round after round, use `campus-loop`.

Start with `pnpm harness <school>` and do the task it names; it wins over notes in other files. When that task has to wait for the user, say so and take the next one. The loop is in `docs/LOOP.md`, the open list in `schools/<school>/PROGRESS.md`; one round follows `docs/FEATURE.md`.

1. Pick one fault: what the user just pointed out first, then the top of the open list. When the list is empty, `pnpm patrol <school> <seed> <folder>` with a new seed finds more
2. Take pictures before: `LOOK=both pnpm shots <folder> both`
3. **Tool before fix.** Make a check report this fault first: `pnpm inspect` on the spot, or a new general check when none reports it. See it fail before you touch the model; commit the check on its own
4. Find the rule that is wrong before changing how anything looks. For something made of several parts follow "One base before the parts" in `docs/FEATURE.md`; a second patch in one place means stop and go back to the base. School facts go in `schools/<school>/`, rules in `src/`
5. Write the failing test, fix, take the same pictures again and compare them side by side; go through "Before the user sees it" in `docs/FEATURE.md` before reporting
6. `pnpm inspect <school> <place id, or x,z,meters> <folder>` on the spot you changed: no missing parts, nothing floating, photos compared. Open the Street View links it prints for sides without a photo yourself with Claude in Chrome; ask the user for a screenshot only when that fails
   After changing trees or rebuilding the map, `pnpm trees <school>`; after changing sky, sun, shadows or haze, read `docs/SKY.md` and run `pnpm sky <school>` and `pnpm facades <school>`; after changing water, read `docs/WATER.md` and run `pnpm water <school>`; after changing grass, read the lawn rules in `docs/GROUND.md` and run `pnpm grass <school>`
7. `pnpm check`; read its exit code, not filtered output
8. File what was learned where the table in `docs/FEATURE.md` says, tick the item in `PROGRESS.md`, add any new fault you saw, and record the round with `pnpm round`

**Stop and ask** before deleting the user's work, committing, publishing or spending money. A fault that survives two rounds is marked stuck; move on to the next.
