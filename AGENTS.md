# Back to Campus: instructions for agents

All rules are in [CLAUDE.md](CLAUDE.md); read it first. People read [README.md](README.md); this file is for you.

## Start here

Run `pnpm harness <school>` at the start of every session and after every finished step. The school is its short id, such as `ui`. It prints what is finished and the one thing to do now:

```
[x] Programs installed      yes
[x] School set up           yes
[x] Campus map ready        yes
[x] Map lined up            yes
[x] Your places listed      45
[>] Buildings made by hand  38 finished, 3 to do
[ ] Known problems to fix   123

Next task:    Van Allen Hall is still a rough shape, make it next: pnpm building ui van-allen
Instructions: .claude/skills/make-building/SKILL.md
```

`[x]` is finished, `[>]` is what to do now, `[ ]` comes later. Do the next task by following the file named in the last line.

## Workflows

What the user asks for decides which file to follow:

- Add a new school: [.claude/skills/new-school/SKILL.md](.claude/skills/new-school/SKILL.md)
- Make or change one building: [.claude/skills/make-building/SKILL.md](.claude/skills/make-building/SKILL.md)
- Keep improving the campus: [.claude/skills/polish-campus/SKILL.md](.claude/skills/polish-campus/SKILL.md)

Photos are not in the repository; find them by [docs/PHOTOS.md](docs/PHOTOS.md).

## Where things are

| Part of the harness | What it does | Where |
|---|---|---|
| To-do list | Shows what is finished and the one thing to do now | `pnpm harness <school>` |
| Workflows | Three entry points with an order of work and a definition of done | `.claude/skills/` |
| Rules | What the agent must read first and must never do | `CLAUDE.md`, `AGENTS.md` |
| Generator | Turns map, laser and aerial data into terrain, roads, trees and buildings | `factory/` |
| Parts | Walls, windows, doors, columns, roofs, sky, water, grass, shared by all schools | `src/` |
| Checks | Tests, missing doors and blocked driveways, broken paths, before-and-after pictures | `tools/` |
| Lessons | What worked, what failed and why, updated every round | `docs/` |
| School | Facts, progress, hand-made buildings and photo addresses of one school | `schools/<id>/` |

## Commands

| Command | Purpose |
|---|---|
| `pnpm harness <school>` | Show what is finished and what to do now |
| `pnpm building <school> <place>` | Measure a building and start its parts list |
| `pnpm photo:measure <json>` | Work out real sizes from one photo |
| `pnpm building:check <school> [place]` | Find doors, driveways and signs that are missing or blocked |
| `pnpm outlines <school>`, `pnpm links <school>` | Check outlines, and the paths between buildings |
| `LOOK=both pnpm shots <folder> both` | Same views in both looks, by day and at sunset, on one sheet |
| `pnpm patrol <school> <seed> <folder>` | Photograph ten random buildings to look for faults |
| `pnpm check` | Types, tests, bundle and data tests in one run (needs the `ui` map) |
