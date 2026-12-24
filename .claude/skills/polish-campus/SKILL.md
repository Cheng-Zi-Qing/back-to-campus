---
name: polish-campus
description: Run the improvement loop on a campus - patrol for faults, fix one, prove it with pictures and checks, record what was learned. Use when the user asks to keep improving, polish, patrol or continue the campus.
---

# Polish the campus

Start with `pnpm harness <school>` and do the task it names; it wins over notes in other files. When that task has to wait for the user, say so and take the next one. The loop is in `docs/LOOP.md`, the open list in `schools/<school>/PROGRESS.md`; one round follows `docs/FEATURE.md`.

1. Pick one fault: what the user just pointed out first, then the top of the open list. When the list is empty, `pnpm patrol <school> <seed> <folder>` with a new seed finds more
2. Take pictures before: `LOOK=both pnpm shots <folder> both`
3. Find the rule that is wrong before changing how anything looks. School facts go in `schools/<school>/`, rules in `src/`
4. Write the failing test, fix, take the same pictures again and compare them side by side
5. `pnpm check`; read its exit code, not filtered output
6. File what was learned where the table in `docs/FEATURE.md` says, tick the item in `PROGRESS.md`, and add any new fault you saw

**Stop and ask** before deleting the user's work, committing, publishing or spending money. A fault that survives two rounds is marked stuck; move on to the next.
