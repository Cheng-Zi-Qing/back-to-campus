# Long polishing sessions: conversations and temporary files

A session that runs for many rounds grows mainly through pictures: screenshots and photos make up most of its size. A large session is slow to open and hard to examine, and what was only said in it is lost when it ends.

## Rules

1. **Progress lives in the project, not in the session.** Update `schools/<school>/PROGRESS.md` at the end of every round, so that a new session can take over at any time
2. **Start a new session about every 10 rounds.** Open it in the project folder and say "run `pnpm harness <school>` and continue"
3. **Look at contact sheets only.** `pnpm shots` and `pnpm patrol` write a compressed `sheet.jpg`. Open a single original only when a detail matters, and never several large PNG files in a row
4. **Send long command output to a file and read its end.** Do not print a whole log into the session
5. **One session per lane, each in its own worktree.** Buildings and surroundings may go on at the same time by the rules in [LANES.md](LANES.md). Within a lane, close the old window before you open a new session
6. **Agents that build side by side do not run the whole-campus checks.** At a desk only the types, its own tests, `building:check`, `inspect`, and once at the end `paper`, `flicker` and `footing`. The main session runs everything once after joining the desks. On 2026-12-30 two finished buildings waited more than an hour in a queue of checks that had to be run again after the join anyway
7. **One browser for the whole computer, and nobody keeps it for good.** A waiting command says which process has the browser and for how long. A script whose browser dies ends with `browser.lost`; after 45 minutes a turn ends with `turn.tooLong`. Open browsers only with `launch()` of `tools/openMap.mjs`, which does both. On 2026-12-30 a script kept the turn for 23 minutes after its browser had died, and four others waited without knowing for whom

## Cleaning up

- Claude Code removes session records after 30 days by default; `cleanupPeriodDays` sets the number
- `claude purge <project path>` removes all local records of a project, including the automatic memory. Run it with `--dry-run` first and read the list
- No conclusion in the documents may depend on a temporary screenshot. Look at temporary files and ask the user before you delete them

## When a session hangs

1. Close its window, so that it cannot wake up later and write over the work of the new session
2. In a new session run `pnpm harness <school>`, then read the last lines of `PROGRESS.md` and the files that changed most recently
3. Read only the end of the old record, never all of it
