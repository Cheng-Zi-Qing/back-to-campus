---
name: polish-campus
description: Do one round of improvement on a campus - find a fault, fix it, prove it with pictures and checks, record what was learned. Use when the user points out a fault or asks to polish, patrol or continue the campus. For many rounds without the user, use campus-loop.
---

# Polish the campus

This is one round. To keep going round after round, use `campus-loop`.

Start with `pnpm harness <school>` and do the task it names; it wins over notes in other files. When that task has to wait for the user, say so and take the next one. The loop is in `docs/LOOP.md`, the open list in `schools/<school>/PROGRESS.md`; one round follows `docs/FEATURE.md`.

1. Pick one fault: what the user just pointed out first, then the top of the open list. When the list is empty, `pnpm patrol <school> <seed> <folder>` with a new seed finds more
2. Take pictures before: `LOOK=both pnpm shots <folder> both`
3. Find the rule that is wrong before changing how anything looks. School facts go in `schools/<school>/`, rules in `src/`
4. Write the failing test, fix, take the same pictures again and compare them side by side
5. `pnpm check`; read its exit code, not filtered output
6. File what was learned where the table in `docs/FEATURE.md` says, tick the item in `PROGRESS.md`, add any new fault you saw, and record the round with `pnpm round`

**Stop and ask** before deleting the user's work, committing, publishing or spending money. A fault that survives two rounds is marked stuck; move on to the next.
