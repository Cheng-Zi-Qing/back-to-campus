# Long polishing sessions: conversations and temporary files

A session that runs for many rounds grows mainly through pictures: screenshots and photos make up most of its size. A large session is slow to open and hard to examine, and what was only said in it is lost when it ends.

## Rules

1. **Progress lives in the project, not in the session.** Update `schools/<school>/PROGRESS.md` at the end of every round, so that a new session can take over at any time
2. **Start a new session about every 10 rounds.** Open it in the project folder and say "run `pnpm harness <school>` and continue"
3. **Look at contact sheets only.** `pnpm shots` and `pnpm patrol` write a compressed `sheet.jpg`. Open a single original only when a detail matters, and never several large PNG files in a row
4. **Send long command output to a file and read its end.** Do not print a whole log into the session
5. **One session per lane, each in its own worktree.** Buildings and surroundings may go on at the same time by the rules in [LANES.md](LANES.md). Within a lane, close the old window before you open a new session

## Cleaning up

- Claude Code removes session records after 30 days by default; `cleanupPeriodDays` sets the number
- `claude purge <project path>` removes all local records of a project, including the automatic memory. Run it with `--dry-run` first and read the list
- No conclusion in the documents may depend on a temporary screenshot. Look at temporary files and ask the user before you delete them

## When a session hangs

1. Close its window, so that it cannot wake up later and write over the work of the new session
2. In a new session run `pnpm harness <school>`, then read the last lines of `PROGRESS.md` and the files that changed most recently
3. Read only the end of the old record, never all of it
