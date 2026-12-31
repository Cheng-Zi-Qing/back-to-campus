---
name: campus-loop
description: Keep improving a campus on your own, round after round, and improve this harness along the way. Use when the user says start the loop, loop mode, keep going without me, or work through the list.
---

# Loop mode

One round is one finished improvement. After a round, start the next without asking. The user can interrupt at any time; what they say then goes first.

## Before the first round

1. `pnpm harness <school>`. If the map is not ready or not lined up, finish `new-school` first
2. `pnpm check` must pass. If it does not, repairing it is round one
3. `pnpm score <school> --keep` when the school has no `score.json` yet
4. Ask everything you need in one message, then do not ask again: which `pnpm` commands to allow for the session, and may you commit each round to a branch named `loop/<school>`? Without a yes, leave the changes uncommitted

When another session works on the campus too, follow `docs/LANES.md`: `pnpm lanes` must have no open fault before a round begins.

## Every round

1. **Choose:** `pnpm harness <school>`. Do what it says is due, then the task it names: the worst fault the checks measured, then buildings to make, then the written list. Something the user just pointed out comes before all of these, and the four gates in `docs/LOOP.md` come before a new building. Check a measured fault against the aerial before touching the model: when the scan is out of date or saw through glass, write a `scanExceptions` entry with the reason instead of a fix
2. **Do:** (made of several parts: "One base before the parts" in `docs/FEATURE.md` first) a building by the `make-building` skill, anything else by steps 2 to 6 of `polish-campus`. For a fault, first a check that reports it, then the fix; after changing a check, `pnpm score <school> --keep` before the fix, so that the two scores can be compared
3. **Prove:** (by "Before the user sees it" in `docs/FEATURE.md`) the same pictures before and after, side by side, `pnpm inspect` on the changed spot (change no file while it runs: the page reloads and the run hangs), `pnpm health <school>` with no new fault, and `pnpm check` with exit code 0. A side that waits for a Street View screenshot from the user is noted, not a reason to stop. No proof, not finished
4. **Learn:** ask what would have prevented this fault, or made this round shorter, and write it where it will be used:

   | What you learned | Where it goes |
   |---|---|
   | A mistake that could happen again | a test |
   | A script needed for the second time | `tools/` or `factory/`, with a `pnpm` name |
   | A part needed for the second time | `src/architecture/` or `src/world/` |
   | A step that was missing, wrong or useless | the skill itself |
   | A technique, or a failure and its cause | `docs/lessons/<lane>.md` of your lane; older ones are in `docs/DETAIL_PLAYBOOK.md` |

5. **Record:** tick the item in `schools/<school>/PROGRESS.md`, add faults you noticed but did not fix, then

   ```
   pnpm round <school> "<what was done>" "<what was learned>" <file it was written in>
   ```

   It measures the campus again and refuses the round when another place became worse or nothing improved. A building that no longer comes from the template and fewer paper-thin sheets (`pnpm paper`) count as improvements; more sheets refuse the round. For work the score cannot show (windows, colors, sound) add `--unmeasured "<why>"` and prove it with pictures. Pass `"nothing new"` without a file when nothing was learned. The command refuses a lesson that was not written down, and tells you what is due: a patrol every 3 rounds, a review of the harness and a report every 5, a fresh session every 10

## Several buildings at once

When several buildings wait, give each one to its own agent; the main agent does not model, it judges.

1. `pnpm desk <school> <place>` for each building, at most four at a time. Commit first: a desk starts from the last commit
2. Tell each agent its desk, its port, the building's number and position, what the user said about it word for word, and to follow `make-building`. It changes its own landmark file, its references and only the lines of shared files that belong to its building; it commits on `building/<place>` and never pushes or merges
3. Neighbors that touch (a skywalk, a shared terrace) go to one agent
4. The main agent opens Street View itself and compares every side with the new pictures before accepting; what does not match goes back to the same agent with the picture named
5. Heavy work waits its turn by itself: one browser, and one of `pnpm check`, all tests or a map build, at a time on the whole computer (five at once made sound tests run into their time limit). Run them with `pnpm test [files]`: `vitest` started by hand does not wait. Never start `factory/survey.py` directly, use `pnpm school <school> --rebuild`, and put all changes to the map into one rebuild. When pages take a minute to open, look at `uptime` before looking for a fault in the model
6. Accepted branches are merged one at a time: `git merge building/<place>` here, `pnpm join <school> <place>` for the school, one map rebuild, `pnpm check` after the last one and `pnpm inspect` for every building again, since two correct buildings can still collide. Take the accepted pictures of the neighbours again as well, from the ground and from above: a desk that corrects a shared parking lot or street can pave the lawn next door, and nothing collides

## When something does not work

- Two rounds without success on the same item: write down what was tried, add `(stuck)` to the item, go on
- `pnpm harness` says there was no progress in two rounds: change the place, not the numbers
- It needs a photo: first look yourself on Google Street View with Claude in Chrome; for what you cannot see there, with the next report give the user the list from `pnpm photos <school>`, all at once, not one by one
- It needs a memory, a photo or a decision: add `(waiting for the user)`, go on. Never fill the gap with a guess that is not marked `guessed`
- Never make a check pass by loosening or deleting it

**Stop and ask** before deleting anything of the user's, publishing, pushing, merging or spending money. **Stop** when the user says so, when ten rounds are done, or when only waiting and stuck items are left and three patrols with new seeds in a row found nothing. Then report what changed, what is still a guess, and what waits for the user.

In Claude Code, `/loop /campus-loop <school>` also restarts the work by itself if a turn ends early.
