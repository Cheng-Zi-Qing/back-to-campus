# Back to Campus

A harness for Claude Code and Codex that rebuilds a real university campus as a 3D place you can walk through in the browser.

You are not meant to write the campus yourself. You name a school and the buildings you remember. Your coding agent does the work, and this repository gives it what it needs to do it well: public data, measuring tools, ready-made parts, step-by-step workflows, and checks that catch its mistakes.

`ui` (University of Iowa) is the worked example built with it. It is there to show what the harness produces and to copy from.

![Old Capitol at sunset, realistic look](docs/images/old-capitol-realistic.jpg)

| Drawn look | Sunset over the west side |
|---|---|
| ![Old Capitol at sunset, drawn look](docs/images/old-capitol-drawn.jpg) | ![Sunset seen from the hill behind Old Capitol](docs/images/sunset-west.jpg) |

## How it works

```
 your school + your memories
            │
            ▼
   new-school ────► a walkable campus from public data
            │
            ▼
   make-building ─► one real building at a time, measured from photos
            │
            ▼
   polish-campus ─► patrol, fix one fault, prove it, record the lesson ─┐
            ▲                                                           │
            └───────────────────────────────────────────────────────────┘
```

Every session starts with one command, which tells the agent where the school stands and what to do next. A new session, or a different agent, picks up at the same place:

```
$ pnpm harness ui
done  programs              all here
done  school files          here
done  map                   here
done  alignment             measured
done  remembered places     45 listed
NEXT  remembered buildings  38 made, 3 to make
      open faults           122 open

next:   Van Allen Hall is still a guess: pnpm building ui van-allen
follow: .claude/skills/make-building/SKILL.md
```

| Part of the harness | What it does | Where |
|---|---|---|
| Next task | Reads the state from the files and names one next step and its workflow | `pnpm harness <school>` |
| Workflows | Three entry points with an order of work and a definition of done | `.claude/skills/` |
| Rules | What the agent must read first and must never do | `CLAUDE.md`, `AGENTS.md` |
| Generator | Turns map, laser and aerial data into terrain, roads, trees and buildings | `factory/` |
| Parts | Walls, windows, doors, columns, roofs, sky, water, grass, shared by all schools | `src/` |
| Checks | Tests, missing doors and blocked driveways, broken paths, before-and-after pictures | `tools/` |
| Lessons | What worked, what failed and why, updated every round | `docs/` |
| School | Facts, progress, hand-made buildings and photo addresses of one school | `schools/<id>/` |

## Try the example

You need Node, `pnpm`, [`uv`](https://docs.astral.sh/uv/) and, for the agent's pictures, Google Chrome.

```
pnpm install
pnpm school ui
pnpm dev --port 5199
```

Open `http://localhost:5199/`.

`pnpm school ui` downloads the finished map once, about 35 MB, and the page is then rendered entirely on your computer. The map is a release asset, not part of the repository.

The raw laser, map and aerial data are only needed to generate a map yourself: for a new school, or with `pnpm school ui --rebuild`. That is a large download, and the public map server can be slow; if it stops, run the command again and it continues.

## Build your own school

Any campus in the United States with a public USGS laser survey can be generated. Open this folder in Claude Code or Codex and say:

```
Add my school to this project: <full name>, middle of campus at <latitude>, <longitude>.
I remember <three to five buildings or spots>.
```

In Claude Code this starts the `new-school` skill. Codex finds the same workflow through `AGENTS.md`. The agent then runs:

```
pnpm school:new grinnell "Grinnell College" 41.7491 -92.7203
pnpm school grinnell
pnpm school:align grinnell
```

At this point terrain, roads, trees, and building outlines and heights are measured; walls and windows are still guesses. Continue with:

| Say to your agent | Workflow |
|---|---|
| "Make `<building>` look like the real one" | `make-building` |
| "Keep polishing the campus" | `polish-campus` |
| "Continue" | whatever `pnpm harness <school>` names next |

## Commands the agent uses

| Command | Purpose |
|---|---|
| `pnpm harness <school>` | Show the state of a school and the next task |
| `pnpm building <school> <place>` | Measure a building and start its parts list |
| `pnpm photo:measure <json>` | Work out real sizes from one photo |
| `pnpm building:check <school> [place]` | Find doors, driveways and signs that are missing or blocked |
| `pnpm outlines <school>`, `pnpm links <school>` | Check outlines, and the paths between buildings |
| `LOOK=both pnpm shots <folder> both` | Same views in both looks, by day and at sunset, on one sheet |
| `pnpm patrol <school> <seed> <folder>` | Photograph ten random buildings to look for faults |
| `pnpm check` | Types, tests, bundle and data tests in one run (needs the `ui` map) |

## What stays private

Photos, conversations, downloaded data and personal memories are never committed. The repository keeps only web addresses, measurements and methods. Your memories live in `private/`, which Git ignores.

## Status

This is a beta. You can walk, fly, switch between a realistic and a drawn look, and change between day and sunset.

- `ui`: runs today, with hand-made buildings
- `nu` (Northwestern University): generated from public data, no hand-made buildings yet

## Documentation

The skills are in English; the detailed documents are in Chinese.

- [Design](docs/DESIGN.md), [adding a school](docs/ROLLOUT.md), [finding photos](docs/PHOTOS.md)
- [Buildings](docs/BUILDING.md), [ground and roads](docs/GROUND.md), [connections between buildings](docs/CONNECTIONS.md), [one feature at a time](docs/FEATURE.md)
- [Techniques and lessons](docs/DETAIL_PLAYBOOK.md), [the loop](docs/LOOP.md), [progress of the example](schools/ui/PROGRESS.md), [long sessions](docs/SESSIONS.md)
- [Asset sources and licences](data/SOURCES.md)

「推测」 in the documents marks anything built without photographic evidence.
